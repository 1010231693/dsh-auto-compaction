/**
 * Settings transport for the node half (DSH 0.3.x).
 *
 * The bundle patch side opens every endpoint as a POST route in DSH's shared
 * connection Fetch registry (`connection.fetch.register`). The browser reaches
 * the same routes through the host's `/api` bridge, with the host's own origin
 * / auth handling, so no second transport or anonymous web-server route is
 * mounted here.
 *
 * Pure Node, no DSH imports, no Cordis types: the caller passes the scope,
 * the dispatcher and a trace sink, which keeps this module testable without
 * booting a host.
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
 */
export function effectOf(scope, factory, label, trace = () => {}) {
  try {
    if (typeof scope?.effect === "function") return scope.effect(factory, label);
  } catch { /* fiber refused the registration */ }
  trace("transport: no effect() reachable, route not retained across reload (" + label + ")");
  return undefined;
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
  const mounted = { fetch: false };

  /** Fetch-shaped answer for one endpoint; throws on malformed requests. */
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

  /**
   * Register every endpoint on the connection Fetch registry. Called once per
   * scope (the initial attempt and the connection inject waiter); later calls
   * are no-ops once the routes own the prefix.
   */
  function mount(scope, via) {
    const fetchRegister = capability(scope, "connection", ["fetch", "register"]);
    trace(
      "transport[" + via + "]: connection=" + (serviceOf(scope, "connection") === undefined ? "no" : "yes") +
      " fetch=" + (fetchRegister === undefined ? "no" : "yes"),
    );
    if (mounted.fetch || fetchRegister === undefined) return;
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

  return { mount, state: mounted, apiPrefix: API_PREFIX };
}
