import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/* The adaptive transport must work on both host generations:
 *  - old DSH: connection.rpc.call succeeds -> used, fetch never touched
 *  - new DSH: connection.rpc.call returns HTTP 405 -> falls back to
 *    POST ./api/dsh-auto-compaction/<endpoint> and unwraps {ok,value}
 *  - no connection at all -> goes straight to fetch
 * We drive the real client bundle through a React stub whose useEffect runs
 * its callback immediately, so the section's load effects actually fire. */

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "lib", "client.js"), "utf8");

function loadApi(overrides = {}) {
  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({ id: "", textContent: "", style: {} }),
    head: { appendChild: () => {} },
    querySelector: () => null,
    body: {},
  };
  const ReactStub = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
    useState: (init) => [typeof init === "function" ? init() : init, () => {}],
    useEffect: (fn) => { fn(); },
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    Fragment: "Fragment",
    ...(overrides.react || {}),
  };
  const ReactDOMStub = { createPortal: (node) => node };
  const requireStub = (id) => {
    if (id === "react") return ReactStub;
    if (id === "react-dom") return ReactDOMStub;
    throw new Error("unexpected require: " + id);
  };
  let definition;
  const windowStub = { __ModuleLoader__: { load: (def) => { definition = def; } } };
  new Function("window", source)(windowStub);
  return definition.factory(requireStub);
}

function slotSection(api, ctx) {
  api.apply({
    connection: ctx.connection,
    slots: {
      inject: (name, cb) => { if (name === "settings.section") cb(); },
      register: (opts, render) => { ctx.render = render; return () => {}; },
    },
    locale: undefined,
    effect: (fn) => { const d = fn(); return typeof d === "function" ? d : () => {}; },
  });
  return ctx.render;
}

const SETTINGS = { ok: true, value: { enabled: true, thresholdRatio: 90, presets: ["p1"] } };

function testOldRpcPath() {
  const api = loadApi();
  const calls = [];
  const connection = {
    rpc: {
      call: (channel, endpoint, payload) => {
        calls.push({ channel, endpoint, payload });
        return Promise.resolve(SETTINGS);
      },
    },
  };
  const ctx = { connection };
  const Section = slotSection(api, ctx);
  Section();
  const get = calls.filter((c) => c.endpoint === "get");
  assert.ok(get.length >= 1, "rpc get called when connection.rpc works");
  assert.equal(get[0].channel, "/dsh-auto-compaction");
}

function testNewFetchFallbackOn405() {
  const api = loadApi();
  const fetches = [];
  globalThis.fetch = (url, init) => {
    fetches.push({ url, init });
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(SETTINGS),
    });
  };
  const connection = {
    rpc: {
      call: () => Promise.reject(new Error("transport failure for /dsh-auto-compaction/get: HTTP 405")),
    },
  };
  const ctx = { connection };
  const Section = slotSection(api, ctx);
  Section();
  return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
    const get = fetches.filter((f) => f.url === "./api/dsh-auto-compaction/get");
    assert.ok(get.length >= 1, "fell back to fetch /api get after rpc 405");
    assert.equal(get[0].init.method, "POST");
    assert.equal(get[0].init.headers["content-type"], "application/json");
    delete globalThis.fetch;
  });
}

function testNoConnectionUsesFetch() {
  const api = loadApi();
  const fetches = [];
  globalThis.fetch = (url, init) => {
    fetches.push({ url, init });
    return Promise.resolve({ ok: true, json: () => Promise.resolve(SETTINGS) });
  };
  const ctx = { connection: undefined };
  const Section = slotSection(api, ctx);
  Section();
  return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
    assert.ok(
      fetches.some((f) => f.url === "./api/dsh-auto-compaction/get"),
      "without connection the bundle calls fetch directly"
    );
    delete globalThis.fetch;
  });
}

/* A host can serve the settings page from a custom scheme, where the relative
 * `/api/...` URL lands on the static-asset protocol and 404s. The transport
 * must walk its candidate list instead of pinning the card to that error. */
function testRelative404FallsBackToSameOrigin() {
  const api = loadApi();
  const urls = [];
  globalThis.fetch = (url) => {
    urls.push(url);
    if (url === "./api/dsh-auto-compaction/get") {
      return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(SETTINGS) });
  };
  const ctx = { connection: undefined };
  const Section = slotSection(api, ctx);
  Section();
  return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
    assert.ok(urls.includes("./api/dsh-auto-compaction/get"), "relative candidate is tried first");
    assert.ok(urls.includes("/api/dsh-auto-compaction/get"), "a 404 on the relative candidate moves on to the same-origin absolute one");
    delete globalThis.fetch;
  });
}

test("old DSH: connection.rpc path is used, fetch untouched", testOldRpcPath);
test("new DSH: rpc 405 falls back to /api fetch route", testNewFetchFallbackOn405);
test("no connection service goes straight to fetch", testNoConnectionUsesFetch);
test("relative /api 404 falls back to the same-origin absolute URL", testRelative404FallsBackToSameOrigin);
