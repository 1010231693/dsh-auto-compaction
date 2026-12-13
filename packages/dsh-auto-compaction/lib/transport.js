/**
 * Settings transport for the node half.
 *
 * The settings card is a browser-side surface; the endpoints behind it live
 * here. Three host generations publish those endpoints differently, and they do
 * not share one surface:
 *
 *   1. `connection.fetch.register` — exact Fetch route under `/api` (DSH 0.2.x+)
 *   2. `connection.rpc.handle`     — generic RPC channel, the browser calls over rpc
 *   3. `webServer.register`        — a prefix route this module bridges itself
 *
 * Shell 3 is the generation-proof floor. When DSH moved from 0.2.x to 0.3.x the
 * connection brick was rebuilt, so on that host neither shell 1 nor 2 runs: the
 * route is simply never mounted and the card opens to a 404. `webServer` stayed
 * put, so bridging it ourselves keeps the card working across the jump.
 *
 * Pure Node, no DSH imports, no Cordis types: the caller passes the scope, the
 * dispatcher and a trace sink, which keeps this module testable without booting
 * a host.
 */

/** Message of anything thrown, without caring whether it is an Error. */
export function describe(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Read a service off a Cordis scope, without the inject requirement.
 *
 * Cordis 4.2 guards its context proxy: reading an undeclared property raises
 * `cannot get property "root" without inject` (likewise every service name the
 * plugin did not declare). So the only safe reader is `ctx.get(name, false)` —
 * the documented "without the inject requirement" accessor, with `strict: false`
 * skipping the "providing fiber is active" filter. Property access is kept as a
 * guarded second try for hosts whose context is a plain object.
 */
export function serviceOf(scope, name) {
  if (scope === undefined || scope === null) return undefined;
  try {
    const viaGet = typeof scope.get === "function" ? scope.get(name, false) : undefined;
    if (viaGet !== undefined && viaGet !== null) return viaGet;
  } catch { /* get raised (no store, disposed fiber): fall through */ }
  try {
    const viaProperty = scope[name];
    if (viaProperty !== undefined && viaProperty !== null) return viaProperty;
  } catch { /* proxy refused the read: nothing else to try */ }
  return undefined;
}

/**
 * Read a callable capability off a service without letting a proxy throw.
 * Returns the function when it is callable, `undefined` for every other
 * outcome (missing service, raising getter, non-function value).
 */
export function capability(scope, name, path) {
  try {
    let value = serviceOf(scope, name);
    for (const key of path) {
      if (value === undefined || value === null) return undefined;
      value = value[key];
    }
    return typeof value === "function" ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Register a disposer on the scope's effect surface. `effect` is a context
 * method rather than a service, so it is readable without an inject
 * declaration; the read is still guarded because a disposed fiber refuses it.
 * Losing the registration is not fatal — the route keeps answering until the
 * next reload — but it is traced, because a silently unretained registration is
 * what makes a host upgrade look like a plugin bug.
 */
export function effectOf(scope, factory, label, trace = () => {}) {
  try {
    if (typeof scope?.effect === "function") return scope.effect(factory, label);
  } catch { /* fiber refused the registration */ }
  trace("transport: no effect() reachable, route not retained across reload (" + label + ")");
  return undefined;
}

/**
 * CORS headers for the bridged shell. Only relevant when the settings page and
 * the API sit on different origins (some hosts wrap the UI in a custom scheme).
 * A concrete Origin keeps credentialed calls legal; without one, `*` is the only
 * value browsers accept, and it forbids credentials — which is exactly the
 * trade-off, so the echo branch is preferred whenever an Origin exists.
 */
export function corsHeaders(request) {
  const origin = request?.headers?.origin;
  const echo = typeof origin === "string" && origin.length > 0;
  return {
    ...(echo
      ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", vary: "origin" }
      : { "access-control-allow-origin": "*" }),
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}

/** Collect a node:http request body as text. */
export function readBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", rejectBody);
  });
}

/**
 * Build the mount for one plugin instance.
 *
 * @param options.channel - RPC channel / route suffix, e.g. `/dsh-auto-compaction`.
 * @param options.endpoints - endpoint names the dispatcher answers.
 * @param options.dispatch - `(endpoint, payload) => Promise<{ok, value|error}>`.
 * @param options.trace - one-line diagnostic sink (an array-push works too).
 * @param options.logger - optional Cordis logger for info-level breadcrumbs.
 */
export function createTransportMount({ channel, endpoints, dispatch, trace = () => {}, logger }) {
  const API_PREFIX = "/api" + channel;
  const endpointSet = new Set(endpoints);
  const mounted = { fetch: false, rpc: false, web: false };

  /** fetch-shaped answer shared by the native shell and the bridge. */
  async function answerFetch(endpoint, request) {
    try {
      const contentType = String(request.headers?.get?.("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
      if (contentType !== "application/json") return new Response("content type must be application/json", { status: 415 });
      let payload;
      try {
        payload = await request.json();
      } catch {
        return new Response("body is not JSON", { status: 400 });
      }
      const result = await dispatch(endpoint, payload && typeof payload === "object" ? payload : {});
      return Response.json(result);
    } catch (error) {
      return Response.json({ ok: false, error: { code: "auto-compaction/failed", message: describe(error), details: {} } });
    }
  }

  /** node:http carrier for the bridged shell: same envelope and status codes as
   * the fetch shell, so the browser half cannot tell the two apart. */
  async function serveHttp(req, res) {
    const target = new URL(req.url ?? "/", "http://x");
    const endpoint = target.pathname.startsWith(API_PREFIX + "/") ? target.pathname.slice(API_PREFIX.length + 1) : "";
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(req));
      res.end();
      return;
    }
    if (!endpointSet.has(endpoint)) {
      res.writeHead(404, { "cache-control": "no-store" });
      res.end("unknown endpoint");
      return;
    }
    let payload = {};
    try {
      const raw = await readBody(req);
      if (raw.length > 0) payload = JSON.parse(raw);
    } catch {
      res.writeHead(400, { ...corsHeaders(req), "cache-control": "no-store" });
      res.end("body is not JSON");
      return;
    }
    try {
      const result = await dispatch(endpoint, payload && typeof payload === "object" ? payload : {});
      const body = JSON.stringify(result);
      res.writeHead(200, {
        ...corsHeaders(req),
        "content-type": "application/json; charset=utf-8",
        "content-length": Buffer.byteLength(body),
        "cache-control": "no-store",
      });
      res.end(body);
    } catch (error) {
      const body = JSON.stringify({ ok: false, error: { code: "auto-compaction/failed", message: describe(error), details: {} } });
      res.writeHead(200, { ...corsHeaders(req), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(body);
    }
  }

  /**
   * Mount every shell the given scope can serve, in priority order. Called once
   * per scope (one waiter for `connection`, one for `webServer`); later calls
   * are no-ops once a shell owns the route.
   */
  function mount(scope, via) {
    const fetchRegister = capability(scope, "connection", ["fetch", "register"]);
    const rpcHandle = capability(scope, "connection", ["rpc", "handle"]);
    const webRegister = capability(scope, "webServer", ["register"]);
    trace(
      "transport[" + via + "]: connection=" + (serviceOf(scope, "connection") === undefined ? "no" : "yes") +
      " rpc=" + (rpcHandle === undefined ? "no" : "yes") +
      " fetch=" + (fetchRegister === undefined ? "no" : "yes") +
      " webServer=" + (webRegister === undefined ? "no" : "yes"),
    );

    if (!mounted.fetch && fetchRegister !== undefined) {
      let ok = 0;
      for (const endpoint of endpointSet) {
        try {
          const dispose = fetchRegister({
            path: API_PREFIX + "/" + endpoint,
            methods: ["POST"],
            requestBody: "buffered",
            fetch: (request) => answerFetch(endpoint, request),
          });
          effectOf(scope, () => dispose, "auto-compaction settings fetch " + endpoint, trace);
          ok += 1;
        } catch (error) {
          trace("transport: fetch route " + endpoint + " failed: " + describe(error));
        }
      }
      if (ok > 0) {
        mounted.fetch = true;
        trace("fetch gateway ready on " + API_PREFIX);
        logger?.info?.("[handoff-ui] settings fetch routes ready on " + API_PREFIX);
      }
    }

    if (!mounted.rpc && rpcHandle !== undefined) {
      try {
        const dispose = rpcHandle(channel, (endpoint, payload) => dispatch(endpoint, payload));
        effectOf(scope, () => dispose, "auto-compaction settings rpc", trace);
        mounted.rpc = true;
        trace("rpc ready on " + channel);
        logger?.info?.("[handoff-ui] settings RPC ready on " + channel);
      } catch (error) {
        trace("transport: rpc channel failed: " + describe(error));
      }
    }

    /* Floor for hosts that expose neither shell above. Skipped once a native
     * shell owns the path, so the usual case keeps the host's own
     * authentication and framing instead of ours. */
    if (!mounted.fetch && !mounted.rpc && !mounted.web && webRegister !== undefined) {
      try {
        const dispose = webRegister({
          kind: "prefix",
          path: API_PREFIX,
          auth: "anonymous",
          handler: (req, res) => serveHttp(req, res),
        });
        effectOf(scope, () => dispose, "auto-compaction settings prefix", trace);
        mounted.web = true;
        trace("webserver prefix mounted on " + API_PREFIX);
        logger?.info?.("[handoff-ui] settings prefix mounted on " + API_PREFIX);
      } catch (error) {
        trace("transport: webserver prefix failed: " + describe(error));
      }
    }
  }

  return { mount, state: mounted, apiPrefix: API_PREFIX };
}
