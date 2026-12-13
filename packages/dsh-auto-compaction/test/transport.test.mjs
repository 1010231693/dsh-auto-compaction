import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter } from "node:events";
import { createTransportMount } from "../lib/transport.js";

/* The settings card must open on every host generation, and each generation
 * publishes the route through a different shell:
 *   1. connection.fetch.register  (DSH 0.2.x)
 *   2. connection.rpc.handle      (DSH < 0.2.x and some 0.2.x builds)
 *   3. webServer.register         (DSH 0.3.x, where the connection brick moved)
 * These tests drive each shell with a stub scope and assert that exactly one
 * shell owns the route, that its handler really answers the dispatcher, and
 * that a later mount on another service does not double-register. */

const CHANNEL = "/dsh-auto-compaction";
const ENDPOINTS = ["get", "status"];
const REPLY = { ok: true, value: { enabled: true } };

function makeTransport(overrides = {}) {
  const seen = [];
  const transport = createTransportMount({
    channel: CHANNEL,
    endpoints: ENDPOINTS,
    dispatch: (endpoint) => Promise.resolve({ ...REPLY, value: { endpoint } }),
    trace: (line) => seen.push(line),
    logger: overrides.logger,
  });
  return { transport, seen };
}

function fakeRequest({ method = "POST", url, body, headers = {} }) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = headers;
  process.nextTick(() => {
    if (body !== undefined) req.emit("data", Buffer.from(body, "utf8"));
    req.emit("end");
  });
  return req;
}

function fakeResponse() {
  const res = { statusCode: 0, headers: {}, body: "", ended: false };
  res.writeHead = (code, headers) => {
    res.statusCode = code;
    res.headers = headers || {};
  };
  res.end = (chunk) => {
    res.body += chunk === undefined ? "" : String(chunk);
    res.ended = true;
  };
  return res;
}

function testFetchShellOwnsTheRoute() {
  const { transport, seen } = makeTransport();
  const routes = [];
  const scope = {
    connection: {
      fetch: {
        register: (route) => {
          routes.push(route);
          return () => {};
        },
      },
    },
    webServer: { register: () => assert.fail("bridged shell must stay unused when the native one works") },
    effect: (factory) => factory(),
  };
  transport.mount(scope, "connection");
  assert.equal(routes.length, ENDPOINTS.length, "one exact route per endpoint");
  assert.deepEqual(
    routes.map((route) => route.path).sort(),
    ENDPOINTS.map((endpoint) => "/api" + CHANNEL + "/" + endpoint).sort(),
  );
  assert.equal(routes[0].methods[0], "POST");
  assert.equal(routes[0].requestBody, "buffered");
  assert.equal(transport.state.fetch, true);
  assert.equal(transport.state.web, false);
  assert.ok(seen.some((line) => line.startsWith("fetch gateway ready on /api" + CHANNEL)));
}

function testRpcShellAlone() {
  const { transport, seen } = makeTransport();
  const channels = [];
  const scope = {
    connection: { rpc: { handle: (channel, handler) => { channels.push({ channel, handler }); return () => {}; } } },
    effect: (factory) => factory(),
  };
  transport.mount(scope, "connection");
  assert.equal(channels.length, 1);
  assert.equal(channels[0].channel, CHANNEL);
  assert.equal(transport.state.rpc, true);
  assert.ok(seen.some((line) => line === "rpc ready on " + CHANNEL));
}

function mountBridge() {
  const { transport, seen } = makeTransport();
  const routes = [];
  const scope = {
    /* 0.3.x shape: no usable connection surface at all. */
    connection: {},
    webServer: { register: (route) => { routes.push(route); return () => {}; } },
    effect: (factory) => factory(),
  };
  transport.mount(scope, "webServer");
  return { transport, seen, routes };
}

function testBridgeShellWhenConnectionIsGone() {
  const { transport, seen, routes } = mountBridge();
  assert.equal(routes.length, 1, "prefix route mounted once");
  assert.equal(routes[0].kind, "prefix");
  assert.equal(routes[0].path, "/api" + CHANNEL);
  assert.equal(routes[0].auth, "anonymous");
  assert.equal(transport.state.web, true);
  assert.ok(seen.some((line) => line.startsWith("webserver prefix mounted on /api" + CHANNEL)));
  assert.ok(
    seen.some((line) => line.startsWith("transport[webServer]:")),
    "the probe line records which capabilities the host exposed",
  );
}

function testBridgedHandlerAnswersTheDispatcher() {
  const handler = mountBridge().routes[0].handler;
  const res = fakeResponse();
  return handler(
    fakeRequest({
      url: "/api" + CHANNEL + "/get",
      body: JSON.stringify({ sessionId: "s1" }),
      headers: { "content-type": "application/json", origin: "http://127.0.0.1:4312" },
    }),
    res,
  ).then(() => {
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/json; charset=utf-8");
    assert.equal(res.headers["access-control-allow-origin"], "http://127.0.0.1:4312");
    assert.deepEqual(JSON.parse(res.body).value, { endpoint: "get" });
  });
}

function testBridgedHandlerRejectsUnknownEndpointAndBadBody() {
  const handler = mountBridge().routes[0].handler;
  const missing = fakeResponse();
  let bad;
  return handler(fakeRequest({ url: "/api" + CHANNEL + "/nope", body: "{}" }), missing).then(() => {
    assert.equal(missing.statusCode, 404);
    bad = fakeResponse();
    return handler(fakeRequest({ url: "/api" + CHANNEL + "/get", body: "{oops" }), bad);
  }).then(() => {
    assert.equal(bad.statusCode, 400);
  });
}

function testSecondMountDoesNotDoubleRegister() {
  const { transport } = makeTransport();
  let registered = 0;
  const scope = {
    webServer: { register: () => { registered += 1; return () => {}; } },
    effect: (factory) => factory(),
  };
  transport.mount(scope, "webServer");
  transport.mount(scope, "webServer");
  assert.equal(registered, 1, "a second waiter must not mount a duplicate prefix route");
}

function testRaisingServiceGettersAreSurvivable() {
  const { transport, seen } = makeTransport();
  const scope = {
    get connection() { throw new Error("service not ready"); },
    webServer: undefined,
  };
  transport.mount(scope, "connection");
  assert.equal(transport.state.fetch, false);
  assert.equal(transport.state.rpc, false);
  assert.equal(transport.state.web, false);
  assert.ok(seen.some((line) => line.startsWith("transport[connection]: connection=no")));
}

test("0.2.x: the native fetch registry owns every endpoint", testFetchShellOwnsTheRoute);
test("legacy: a plain rpc channel still mounts", testRpcShellAlone);
test("0.3.x: the bridged prefix route is the floor", testBridgeShellWhenConnectionIsGone);
test("bridged handler answers with the dispatcher envelope", testBridgedHandlerAnswersTheDispatcher);
test("bridged handler rejects unknown endpoints and malformed bodies", testBridgedHandlerRejectsUnknownEndpointAndBadBody);
test("a second mount is a no-op", testSecondMountDoesNotDoubleRegister);
test("a raising service getter never breaks the apply", testRaisingServiceGettersAreSurvivable);
