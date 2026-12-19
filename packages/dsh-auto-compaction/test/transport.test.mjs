import assert from "node:assert/strict";
import test from "node:test";
import { createTransportMount, serviceOf } from "../lib/transport.js";

const CHANNEL = "/dsh-auto-compaction";
const ENDPOINTS = ["get", "status", "windows"];

function makeTransport(dispatch) {
  const calls = [];
  const trace = [];
  const transport = createTransportMount({
    channel: CHANNEL,
    endpoints: ENDPOINTS,
    dispatch: dispatch || (async (endpoint, payload) => {
      calls.push({ endpoint, payload });
      return { ok: true, value: { endpoint } };
    }),
    trace: (line) => trace.push(line),
    logger: { info() {} },
  });
  return { transport, calls, trace };
}

function fakeScope(routes, opts = {}) {
  const effects = [];
  const connection = opts.noConnection ? undefined : {
    fetch: {
      register(route) {
        routes.push(route);
        return () => { const i = routes.indexOf(route); if (i >= 0) routes.splice(i, 1); };
      },
    },
  };
  const scope = {
    get(name) {
      if (opts.throwGet) throw new Error("cannot read without inject");
      return name === "connection" ? connection : undefined;
    },
    effect(factory, label) {
      const dispose = factory();
      effects.push({ dispose, label });
      return () => {};
    },
  };
  if (connection !== undefined) scope.connection = connection;
  return scope;
}

function request(body = "{}", contentType = "application/json") {
  return new Request("http://127.0.0.1/api" + CHANNEL + "/get", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

test("mount registers every endpoint in the connection Fetch registry", () => {
  const routes = [];
  const { transport } = makeTransport();
  transport.mount(fakeScope(routes), "connection");
  assert.equal(transport.state.fetch, true);
  assert.deepEqual(routes.map((r) => r.path), ENDPOINTS.map((e) => "/api/dsh-auto-compaction/" + e));
  for (const route of routes) {
    assert.deepEqual(route.methods, ["POST"]);
    assert.equal(route.requestBody, "buffered");
    assert.equal(typeof route.fetch, "function");
  }
});

test("registered handlers answer the dispatcher envelope and validate requests", async () => {
  const routes = [];
  const { transport, calls } = makeTransport();
  transport.mount(fakeScope(routes), "connection");
  const getRoute = routes.find((r) => r.path.endsWith("/get"));

  const ok = await getRoute.fetch(request('{"sessionId":"s1"}'));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true, value: { endpoint: "get" } });
  assert.deepEqual(calls[0], { endpoint: "get", payload: { sessionId: "s1" } });

  const wrongType = await getRoute.fetch(request("{}", "text/plain"));
  assert.equal(wrongType.status, 415);
  const badBody = await getRoute.fetch(request("not json"));
  assert.equal(badBody.status, 400);
});

test("a throwing dispatcher still answers with the error envelope", async () => {
  const routes = [];
  const { transport } = makeTransport(async () => { throw new Error("boom"); });
  transport.mount(fakeScope(routes), "connection");
  const getRoute = routes.find((r) => r.path.endsWith("/get"));
  const response = await getRoute.fetch(request());
  const body = await response.json();
  assert.equal(body.ok, false);
  assert.equal(body.error.code, "auto-compaction/failed");
  assert.equal(body.error.message, "boom");
});

test("a second mount is a no-op and keeps the original routes", () => {
  const routes = [];
  const { transport } = makeTransport();
  transport.mount(fakeScope(routes), "connection");
  assert.equal(routes.length, ENDPOINTS.length);
  const second = [];
  transport.mount(fakeScope(second), "waiter");
  assert.equal(second.length, 0, "no duplicate routes on a later scope");
  assert.equal(routes.length, ENDPOINTS.length);
});

test("missing or raising connection services never break mount", () => {
  const routes = [];
  const { transport } = makeTransport();
  assert.doesNotThrow(() => transport.mount(fakeScope(routes, { noConnection: true, throwGet: true }), "x"));
  assert.equal(transport.state.fetch, false);
  assert.doesNotThrow(() => transport.mount(fakeScope(routes, { noConnection: true }), "y"));
  assert.equal(transport.state.fetch, false);
});

test("serviceOf reads get() first and falls back to the guarded property", () => {
  assert.equal(serviceOf({ get: () => "via-get" }, "connection"), "via-get");
  assert.equal(serviceOf({ get: () => { throw new Error("no"); }, connection: "via-prop" }, "connection"), "via-prop");
  assert.equal(serviceOf({}, "connection"), undefined);
});
