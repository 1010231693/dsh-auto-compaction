import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/* The client bundle runs inside DSH's ModuleLoader with React provided by the
 * host. apply() only registers slot callbacks (it never renders), so a minimal
 * React/ReactDOM stub is enough to load the factory and exercise the wiring.
 * CompactionTabView is exposed by the bundle so its pure render structure can
 * be asserted with a fake React (state queue, no effects, no DOM). */
globalThis.document = {
  getElementById: () => null,
  createElement: () => ({ id: "", textContent: "" }),
  head: { appendChild: () => {} },
  querySelector: () => null,
  body: {},
};

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "lib", "client.js"), "utf8");

let stateQueue = [];
const ReactStub = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
  useState: (init) => [
    stateQueue.length > 0 ? stateQueue.shift() : (typeof init === "function" ? init() : init),
    () => {},
  ],
  useEffect: () => {},
  Fragment: "Fragment",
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
const api = definition.factory(requireStub);

function textOf(node) {
  if (node === null || node === undefined || node === false) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node.children) return node.children.map(textOf).join("");
  return "";
}
function findByClass(node, className) {
  if (node === null || typeof node !== "object") return null;
  if (node.props && node.props.className === className) return node;
  for (const child of node.children || []) {
    const hit = findByClass(child, className);
    if (hit) return hit;
  }
  return null;
}

const SAMPLE_EVENT = {
  startedAt: 1794301932136,
  durationMs: 93000,
  summaryMs: 81000,
  cjk: 1312,
  words: 52,
  provider: "qwen",
  model: "strata-60K",
  beforeTokens: 30210,
  contextWindow: 60000,
  afterTokens: 13600,
  thresholdTokens: 30000,
  summaryTokens: 1905,
  shadowedNodes: 27,
  shadowedTokens: 4200,
  attempts: [{ missing: [] }],
  trigger: "manual",
  summary: "## 用户主要请求与意图\n测试摘要正文",
};

const cases = [];
const test = (name, fn) => cases.push({ name, fn });

test("bundle loads through the ModuleLoader wrapper", () => {
  assert.equal(definition.id, "dsh-auto-compaction");
  assert.equal(typeof api.apply, "function");
});

test("exports the name and inject list the host expects", () => {
  assert.equal(api.name, "dsh-auto-compaction");
  // `locale` is what makes the page follow the DSH language switch.
  assert.deepEqual(api.inject, ["slots", "connection", "locale"]);
});

test("apply registers the settings, dock and conversation-view slots", () => {
  const registered = [];
  api.apply({ connection: undefined, slots: { inject: (name) => { registered.push(name); } } });
  assert.deepEqual(registered, ["settings.section", "conversation.input.dock", "conversation.view"]);
});

test("apply survives a missing connection service", () => {
  assert.doesNotThrow(() => api.apply({ slots: { inject: () => {} } }));
});

test("the settings nav label follows the host locale on the same tick", () => {
  // The host recomputes its settings navigation inside its own locale
  // notification, which can run before this plugin's subscriber refreshes the
  // mirrored copy. A label that reads the copy is then one switch behind, so
  // it must read the host snapshot at call time.
  const entries = [];
  let active = "zh-CN";
  let revision = 0;
  api.apply({
    connection: { rpc: { call: () => Promise.resolve({}) } },
    locale: {
      getSnapshot: () => ({ active, revision }),
      subscribe: () => () => {},
      register: () => () => {},
    },
    effect: (fn) => { const off = fn(); return typeof off === "function" ? off : () => {}; },
    slots: {
      inject: (name, cb) => cb(),
      register: (opts) => { entries.push(opts); return () => {}; },
    },
  });
  const section = entries.find((entry) => entry.id === "auto-compaction");
  assert.ok(section, "settings section registered");
  assert.equal(section.label(), "会话压缩");
  // Host switches to English and redraws before the plugin hears about it.
  active = "en-US";
  revision += 1;
  assert.equal(section.label(), "Session Compaction");
  active = "zh-CN";
  revision += 1;
  assert.equal(section.label(), "会话压缩");
});

test("the conversation-view callback registers no tab by default and cleans up", () => {
  let viewCb;
  const registrations = [];
  api.apply({
    connection: undefined,
    slots: {
      inject: (name, cb) => { if (name === "conversation.view") viewCb = cb; },
      register: (opts) => { registrations.push(opts); return () => {}; },
    },
  });
  assert.equal(typeof viewCb, "function");
  const dispose = viewCb();
  assert.equal(typeof dispose, "function");
  // Default position is "chat", so the tab must not be registered.
  assert.equal(registrations.length, 0);
  assert.doesNotThrow(() => dispose());
});

/* Every component calls useLocaleRevision() first, so its useState slot leads
 * the queue: state values below start at index 1. */

test("tab view renders the loading state before history arrives", () => {
  stateQueue = [0, [], -1, false];
  const tree = api.CompactionTabView({ connection: null, sessionId: "s1" });
  assert.equal(tree.props.className, "dsh-ct-empty");
  assert.match(textOf(tree), /读取压缩记录中/);
});

test("tab view renders the empty state with guidance", () => {
  stateQueue = [0, [], -1, true];
  const tree = api.CompactionTabView({ connection: null, sessionId: "s1" });
  assert.equal(tree.props.className, "dsh-ct-empty");
  const text = textOf(tree);
  assert.match(text, /还没有压缩记录/);
  assert.match(text, /\/compact/);
});

test("tab view renders the master-detail layout for a compaction event", () => {
  stateQueue = [0, [SAMPLE_EVENT], -1, true];
  const tree = api.CompactionTabView({ connection: null, sessionId: "s1" });
  assert.equal(tree.props.className, "dsh-ct");
  assert.equal(tree.children.length, 2);
  const rail = tree.children[0];
  const detail = tree.children[1];
  assert.equal(rail.props.className, "dsh-ct-rail");
  assert.equal(detail.props.className, "dsh-ct-detail");
  // Rail: one selectable event row in the chosen style, active by default (latest).
  const eventsWrap = rail.children[1];
  assert.equal(eventsWrap.props.className, "dsh-ct-events");
  const list = eventsWrap.children[0];
  assert.equal(list.props.className, "dsh-tlf dsh-tlf--ember");
  assert.equal(list.children.length, 1);
  assert.equal(list.children[0].props.className, "dsh-tlf-ev dsh-tlf-ev--ember on");
  // Detail: ring and metric rows sit side by side, the doc fills the rest.
  const split = findByClass(detail, "dsh-ct-top");
  assert.ok(split, "split top section");
  assert.ok(findByClass(detail, "dsh-tl-ring"), "ring figure");
  assert.ok(findByClass(detail, "dsh-tl-rows"), "metric rows");
  const doc = findByClass(detail, "dsh-tl-doc");
  assert.ok(doc, "summary document");
  assert.match(textOf(doc), /测试摘要正文/);
  const text = textOf(detail);
  assert.match(text, /第 1 次压缩/);
  assert.match(text, /30,210 tokens/);
  assert.match(text, /手动 \/compact/);
  // Timeline word count = CJK characters + English words.
  assert.match(textOf(rail), /1,364 字/);
  // The gate row is gone, and the duration no longer repeats the summary time.
  assert.doesNotMatch(text, /闸门/);
  assert.doesNotMatch(text, /（摘要/);
});

test("the tab rail applies the selected timeline style", () => {
  for (const style of ["ember", "capsule", "ring", "quiet", "bars"]) {
    stateQueue = [0, [SAMPLE_EVENT], -1, true, { enabled: true, position: "tab", style }];
    const tree = api.CompactionTabView({ connection: null, sessionId: "s1" });
    const list = tree.children[0].children[1].children[0];
    assert.equal(list.props.className, "dsh-tlf dsh-tlf--" + style);
    assert.equal(list.children[0].props.className, "dsh-tlf-ev dsh-tlf-ev--" + style + " on");
    assert.equal(list.props.style["--tlf-accent"], "#f14b0b");
  }
});

test("mid-task compaction is labelled as mid-turn, not idle", () => {
  stateQueue = [0, [Object.assign({}, SAMPLE_EVENT, { trigger: "midtask" })], -1, true];
  const tree = api.CompactionTabView({ connection: null, sessionId: "s1" });
  const text = textOf(tree);
  assert.match(text, /自动（任务中途）/);
  assert.doesNotMatch(text, /自动（空闲时）/);
  // The document header carries the two font-size controls.
  const zoom = findByClass(tree, "dsh-tl-zoom");
  assert.ok(zoom, "font size controls");
  assert.equal(zoom.children.length, 2);
  assert.match(textOf(zoom), /[−+]/);
});

const SAVED = {
  enabled: true,
  thresholdRatio: 0.9,
  scope: "preset",
  presets: ["local"],
  templateFile: "",
  displayStyle: "orbit",
  timelineEnabled: true,
  timelinePosition: "chat",
  timelineStyle: "ember",
  midTaskEnabled: true,
  midTaskTriggerTokens: 30000,
  windowTriggers: {},
  defaultSummaryMaxTokens: 12288,
};
const INVENTORY = {
  enabled: true,
  scope: "preset",
  source: "bundle-patch",
  presets: [
    { id: "standard", covered: true, effective: true },
    { id: "local", covered: true, effective: true },
    { id: "ptc", covered: true, effective: false },
  ],
  total: 3,
  covered: 3,
  mounted: 3,
  effective: 1,
  reason: "",
};
const WINDOWS = {
  windows: [
    { tokens: 512000, models: [{ name: "SC117-500k" }, { name: "SC117-生图-500K" }] },
    { tokens: 800000, models: [{ name: "Swift-800K" }] },
    { tokens: 1048576, models: [{ name: "SC117-1M" }, { name: "Swift-1M" }, { name: "DeepSeek-V4.1-Flash" }, { name: "DeepSeek-V4-Pro" }] },
  ],
  failures: [],
};

function renderSection(draft, opts) {
  opts = opts || {};
  stateQueue = [0, SAVED, draft || SAVED,
    { loading: false, error: "", saving: false, saved: false, note: "" },
    { loading: false, error: "", value: INVENTORY },
    0, null,
    { loading: false, error: "", value: opts.windows === undefined ? WINDOWS : opts.windows },
    opts.tab || "default"];
  return api.Section({ connection: {}, sessionId: "s1" });
}

test("settings section follows the redesigned layout and drops old blurbs", () => {
  const tree = renderSection(SAVED);
  const text = textOf(tree);
  assert.match(text, /会话压缩/);
  for (const heading of ["接管", "触发", "摘要", "显示"]) assert.ok(text.includes(heading), heading);
  assert.match(text, /默认（1M）/);
  assert.match(text, /500K2/);
  assert.match(text, /800K1/);
  assert.match(text, /1M4/);
  assert.match(text, /预算 1\.03M · 90% ≈ 925,718 tokens · 余 102,858/);
  assert.match(text, /已用 1019K/);
  assert.match(text, /触发点 926K/);
  assert.match(text, /保留尾 ≈ 165K/);
  assert.match(text, /中途线 30K/);
  assert.match(text, /默认档 · 未单独设置的窗口自动继承/);
  assert.doesNotMatch(text, /压缩失败提示/);
  assert.doesNotMatch(text, /它是怎么压缩的/);
  assert.doesNotMatch(text, /（保存后生效）/);
  const link = findByClass(tree, "dac-fb-btn");
  assert.ok(link, "feedback link");
  assert.equal(link.type, "a");
  assert.equal(link.props.href, "https://github.com/1010231693/dsh-auto-compaction/issues/new");
  assert.equal(link.props.target, "_blank");
  assert.match(link.props.rel, /noopener/);
  assert.match(textOf(link), /意见反馈/);
});

test("window tab: an override shows its own trigger and mid-task values", () => {
  const draft = Object.assign({}, SAVED, { windowTriggers: { "512000": { thresholdRatio: 0.85, midTaskTriggerTokens: 50000 } } });
  const text = textOf(renderSection(draft, { tab: "512000" }));
  assert.match(text, /已单独设置/);
  assert.match(text, /恢复继承默认（1M）/);
  assert.match(text, /预算 492K · 85% ≈ 418,200 tokens · 余 73,800/);
  assert.match(text, /已用 462K/);
  assert.match(text, /触发点 418K/);
  assert.doesNotMatch(text, /默认档 · 未单独设置的窗口自动继承/);
});

test("window tab without an override inherits the default (1M) settings", () => {
  const text = textOf(renderSection(SAVED, { tab: "800000" }));
  assert.match(text, /继承默认（1M）/);
  assert.match(text, /预算 780K · 90% ≈ 702,000 tokens · 余 78,000/);
  assert.doesNotMatch(text, /已单独设置/);
});

test("numbers change with the saved ratio and mid-task trigger", () => {
  const draft = Object.assign({}, SAVED, { thresholdRatio: 0.8, midTaskTriggerTokens: 40000 });
  const text = textOf(renderSection(draft));
  assert.match(text, /预算 1\.03M · 80% ≈ 822,861 tokens · 余 205,715/);
  assert.match(text, /已用 1009K/);
  assert.match(text, /触发点 823K/);
  assert.match(text, /中途线 40K/);
});

test("unsaved fields are counted in the header", () => {
  assert.match(textOf(renderSection(Object.assign({}, SAVED, { thresholdRatio: 0.75 }))), /● 1 项未保存/);
  assert.match(textOf(renderSection(Object.assign({}, SAVED, { windowTriggers: { "800000": { thresholdRatio: 0.8, midTaskTriggerTokens: 30000 } } }))), /● 1 项未保存/);
  assert.match(textOf(renderSection(Object.assign({}, SAVED, { presets: ["local", "ptc"], displayStyle: "strip" }))), /● 2 项未保存/);
  assert.match(textOf(renderSection(SAVED)), /已保存/);
});

test("window tabs follow live models: stale overrides disappear and selection falls back", () => {
  const draft = Object.assign({}, SAVED, {
    windowTriggers: {
      "80000": { thresholdRatio: 0.5, midTaskTriggerTokens: 20000 },
      "512000": { thresholdRatio: 0.85, midTaskTriggerTokens: 50000 },
    },
  });
  const tree = renderSection(draft, { tab: "80000" });
  const text = textOf(tree);
  assert.doesNotMatch(text, /80K/);
  assert.match(text, /默认档 · 未单独设置的窗口自动继承/);
  assert.match(text, /500K/);
  assert.match(text, /已用 1019K/);
});

test("saved overrides stay available as a fallback when the window query fails", () => {
  const draft = Object.assign({}, SAVED, {
    windowTriggers: { "80000": { thresholdRatio: 0.5, midTaskTriggerTokens: 20000 } },
  });
  const text = textOf(renderSection(draft, { tab: "80000", windows: null }));
  assert.match(text, /80K/);
  assert.match(text, /已单独设置/);
});

test("display section keeps both style groups and all five timeline styles", () => {
  const text = textOf(renderSection(SAVED));
  assert.match(text, /压缩中样式/);
  assert.match(text, /压缩时间线/);
  for (const label of ["轨道环", "状态条", "进度环", "顶部条", "右上角", "火种刻度", "胶囊流", "环相", "静默刻度", "比例柱"]) {
    assert.ok(text.includes(label), label);
  }
});

test("the preview follows the timeline position: chat chain vs tab page", () => {
  const chat = renderSection(SAVED);
  const chatBox = findByClass(chat, "dac-tlbox");
  assert.ok(chatBox, "display preview box");
  assert.equal(chatBox.children.length, 1);
  assert.equal(chatBox.children[0].type.name, "TimelineStylePreview");
  assert.equal(findByClass(chat, "dac-tabprev"), null);

  const tab = renderSection(Object.assign({}, SAVED, { timelinePosition: "tab" }));
  const tabBox = findByClass(tab, "dac-tlbox");
  assert.ok(tabBox, "display preview box");
  assert.equal(tabBox.children.length, 1);
  assert.equal(tabBox.children[0].type.name, "CompactionTabPreview");
  // The mock is a plain tree (no hook-bearing children), so render it now.
  const preview = tabBox.children[0].type(tabBox.children[0].props);
  assert.equal(preview.props.className, "dac-tabprev");
  const text = textOf(preview);
  for (const label of ["对话", "轨迹", "压缩", "压缩事件", "09:21:33", "09:29:33", "09:38:33", "1 m 01 s", "2,049 字"]) {
    assert.ok(text.includes(label), label);
  }
  const list = preview.children[0].children[2].children[0];
  assert.equal(list.props.className, "dsh-tlf dsh-tlf--ember dsh-tlf--compact");
  assert.equal(list.children.length, 3, "three sample events");
  assert.match(list.children[2].props.className, / on$/);
  assert.equal(findByClass(preview, "dsh-tl-list"), null, "gutter chain is not part of the tab mock");
});

test("the compaction tab preview follows all five timeline styles", () => {
  for (const style of ["ember", "capsule", "ring", "quiet", "bars"]) {
    const draft = Object.assign({}, SAVED, { timelinePosition: "tab", timelineStyle: style });
    const box = findByClass(renderSection(draft), "dac-tlbox");
    const preview = box.children[0].type(box.children[0].props);
    const list = preview.children[0].children[2].children[0];
    assert.equal(list.props.className, "dsh-tlf dsh-tlf--" + style + " dsh-tlf--compact");
    assert.equal(list.children.length, 3);
    for (const row of list.children) {
      assert.ok(row.props.className.includes("dsh-tlf-ev--" + style), row.props.className);
    }
  }
});

const CHAIN_EVENTS = [
  { startedAt: 1794301000000, durationMs: 13900, cjk: 1204, words: 0, beforeTokens: 230000, contextWindow: 250000, trigger: "auto" },
  { startedAt: 1794301500000, durationMs: 10200, cjk: 987, words: 0, beforeTokens: 225000, contextWindow: 250000, trigger: "auto" },
  { startedAt: 1794302000000, durationMs: 61000, cjk: 2049, words: 0, beforeTokens: 240000, contextWindow: 250000, trigger: "manual" },
];
function renderChain(style, regionH) {
  stateQueue = [0];
  return api.TimelineChain({ events: CHAIN_EVENTS, style, regionH: regionH || 300, onOpen: () => {} });
}
function chainRows(tree) {
  return tree.children.filter((c) => c && c.type === "button");
}

test("chain: ember rows carry time, bead and metrics, latest marked on", () => {
  const rows = chainRows(renderChain("ember"));
  assert.equal(rows.length, 3);
  assert.ok(findByClass(rows[2], "dsh-tl-tm"), "time column");
  assert.ok(findByClass(rows[2], "dsh-tl-dot"), "bead");
  assert.ok(findByClass(rows[2], "dsh-tl-meta"), "metrics");
  assert.match(rows[2].props.className, /\bon\b/);
});

test("chain: capsule rows wrap time and metrics in a cap", () => {
  const rows = chainRows(renderChain("capsule"));
  assert.equal(rows.length, 3);
  assert.ok(findByClass(rows[0], "dsh-tl-cap"), "capsule body");
  assert.ok(findByClass(rows[2], "dsh-tl-metrics"), "metrics");
});

test("chain: ring rows draw an svg progress ring", () => {
  const rows = chainRows(renderChain("ring"));
  const ring = findByClass(rows[1], "dsh-tl-ringmini");
  assert.ok(ring, "mini ring");
  assert.equal(ring.type, "svg");
  assert.equal(ring.children.length, 3);
});

test("chain: quiet rows are ticks with a hover card", () => {
  const rows = chainRows(renderChain("quiet"));
  assert.ok(findByClass(rows[0], "dsh-tl-tick"), "tick");
  assert.ok(findByClass(rows[0], "dsh-tl-tm"), "clock visible without hover");
  assert.ok(findByClass(rows[2], "dsh-tl-hover"), "hover card");
  assert.match(textOf(findByClass(rows[2], "dsh-tl-hover")), /2,049 字/);
});

test("chain: bars rows use the real context share and keep the word count", () => {
  const rows = chainRows(renderChain("bars"));
  const track = findByClass(rows[2], "dsh-tl-track");
  assert.ok(track, "track");
  // 240,000 / 250,000 = 96% — the same number the detail dialog shows.
  assert.equal(track.children[0].props.style.width, "96.0%");
  assert.equal(textOf(findByClass(rows[2], "dsh-tl-num")), "2,049 字");
  assert.equal(findByClass(rows[0], "dsh-tl-track").children[0].props.style.width, "92.0%");
  assert.match(track.props.title, /触发时占窗口 96\.0%/);
});

test("chain: dense packing degrades capsule to beads and bars to tracks", () => {
  const caps = chainRows(renderChain("capsule", 36));
  assert.equal(findByClass(caps[0], "dsh-tl-cap"), null);
  assert.ok(findByClass(caps[0], "dsh-tl-dot"));
  const bars = chainRows(renderChain("bars", 36));
  assert.equal(findByClass(bars[0], "dsh-tl-tm"), null);
  assert.equal(findByClass(bars[0], "dsh-tl-num"), null);
  assert.ok(findByClass(bars[0], "dsh-tl-track"));
});

test("chain: unknown style falls back to ember", () => {
  const rows = chainRows(renderChain("bogus"));
  assert.ok(findByClass(rows[0], "dsh-tl-meta"), "ember metrics");
});

const ENABLE_HINT = {
  kind: "enable-midtask",
  usedTokens: 245000, windowTokens: 250000, remainingTokens: 5000,
  neededTokens: 20000, triggerTokens: 20000, suggestTokens: 20000, at: 1000,
};
const RAISE_HINT = {
  kind: "raise-trigger",
  usedTokens: 230000, windowTokens: 250000, remainingTokens: 20000,
  neededTokens: 28000, triggerTokens: 20000, suggestTokens: 40000, at: 2000,
};

function renderHint(hint, prefs) {
  stateQueue = [0, hint, prefs, 0, false];
  return api.FailureHint({ connection: {}, sessionId: "s1" });
}

test("failure hint explains an idle failure with the live numbers", () => {
  const text = textOf(renderHint(ENABLE_HINT, { midTaskEnabled: false, suppressFailureHint: false }));
  assert.match(text, /摘要生成失败/);
  assert.match(text, /245,000 \/ 250,000/);
  assert.match(text, /5,000/);
  assert.match(text, /启用任务中途压缩/);
  assert.doesNotMatch(text, /不再提示这类失败/);
});

test("failure hint explains a too-small trigger and offers the raise", () => {
  const text = textOf(renderHint(RAISE_HINT, { midTaskEnabled: true, suppressFailureHint: false }));
  assert.match(text, /中途压缩也失败了/);
  assert.match(text, /28,000/);
  assert.match(text, /把触发余量提高到 40,000/);
});

test("failure hint is always on; a cleared hint stays hidden", () => {
  // The old suppress switch no longer removes the dialog.
  assert.ok(renderHint(ENABLE_HINT, { suppressFailureHint: true }));
  assert.equal(renderHint(Object.assign({}, RAISE_HINT, { at: 500 }), { hintClearedAt: 1000 }), null);
});

/* ---- UI language ---- */

/* Runs apply() with a fake ctx.locale, the same seam the host uses. Returns the
 * RPC calls the bundle made, so the mirror to the node half is observable. */
function enableLocale(active) {
  const calls = [];
  const locale = {
    getSnapshot: () => ({ active, revision: 1 }),
    subscribe: () => () => {},
    register: () => () => {},
  };
  const connection = {
    rpc: { call: (channel, endpoint, payload) => { calls.push({ channel, endpoint, payload }); return Promise.resolve({ ok: true, value: {} }); } },
  };
  api.apply({
    connection,
    slots: { inject: () => {}, register: () => () => {} },
    locale,
    effect: (fn) => { const dispose = fn(); return typeof dispose === "function" ? dispose : () => {}; },
  });
  return calls;
}

test("an English UI renders the settings page in English", () => {
  enableLocale("en");
  try {
    const text = textOf(renderSection(SAVED));
    assert.match(text, /Enable plugin/);
    assert.match(text, /Default \(1M\)/);
    assert.match(text, /Mid-task/);
    assert.doesNotMatch(text, /启用插件/);
    assert.doesNotMatch(text, /默认（1M）/);
  } finally {
    enableLocale("zh");
  }
  assert.match(textOf(renderSection(SAVED)), /启用插件/);
});

test("a Japanese UI renders the settings page in Japanese", () => {
  enableLocale("ja");
  try {
    const text = textOf(renderSection(SAVED));
    assert.match(text, /プラグインを有効化/);
    assert.match(text, /デフォルト（1M）/);
    assert.doesNotMatch(text, /启用插件/);
    assert.doesNotMatch(text, /它是怎么压缩的/);
  } finally {
    enableLocale("zh");
  }
  assert.match(textOf(renderSection(SAVED)), /启用插件/);
});

test("a Spanish UI renders the settings page in Spanish", () => {
  enableLocale("es");
  try {
    const text = textOf(renderSection(SAVED));
    assert.match(text, /Habilitar plugin/);
    assert.match(text, /Predeterminado \(1M\)/);
    assert.doesNotMatch(text, /启用插件/);
  } finally {
    enableLocale("zh");
  }
});

test("a BCP47 locale tag selects its primary language", () => {
  enableLocale("pt-BR");
  try {
    const text = textOf(renderSection(SAVED));
    assert.match(text, /Ativar plugin/);
    assert.match(text, /Padrão \(1M\)/);
    assert.doesNotMatch(text, /启用插件/);
  } finally {
    enableLocale("zh");
  }
});

test("an unsupported locale falls back to English, not Chinese", () => {
  enableLocale("ko");
  try {
    const text = textOf(renderSection(SAVED));
    assert.match(text, /Enable plugin/);
    assert.doesNotMatch(text, /启用插件/);
  } finally {
    enableLocale("zh");
  }
});

test("an English timeline counts English words only", () => {
  const event = Object.assign({}, CHAIN_EVENTS[2], { cjk: 100, words: 1204 });
  enableLocale("en");
  try {
    stateQueue = [0];
    const en = textOf(api.TimelineChain({ events: [event], style: "ember", regionH: 300 }));
    assert.match(en, /1,204 words/);
    assert.doesNotMatch(en, /字/);
  } finally {
    enableLocale("zh");
  }
  stateQueue = [0];
  const zh = textOf(api.TimelineChain({ events: [event], style: "ember", regionH: 300 }));
  assert.match(zh, /1,304 字/);
});

test("English rows use 12-hour time, Chinese keeps 24-hour", () => {
  enableLocale("en");
  try {
    stateQueue = [0];
    const en = textOf(api.TimelineChain({ events: [CHAIN_EVENTS[2]], style: "ember", regionH: 300 }));
    assert.match(en, /\d{1,2}:\d{2} (AM|PM)/);
    assert.doesNotMatch(en, /\d{2}:\d{2}:\d{2}/);
  } finally {
    enableLocale("zh");
  }
  stateQueue = [0];
  const zh = textOf(api.TimelineChain({ events: [CHAIN_EVENTS[2]], style: "ember", regionH: 300 }));
  assert.match(zh, /\d{2}:\d{2}:\d{2}/);
});

test("the UI language is mirrored to the node half", () => {
  const previous = globalThis.fetch;
  const requests = [];
  globalThis.fetch = (url, init) => {
    let payload = {};
    try { payload = JSON.parse(String(init && init.body || "{}")); } catch (e) { payload = {}; }
    requests.push({ url: String(url), payload });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, value: {} }) });
  };
  try {
    enableLocale("en");
    const pref = requests.filter((r) => /\/dsh-auto-compaction\/pref$/.test(r.url)).pop();
    assert.ok(pref, "pref request sent");
    assert.equal(pref.payload.uiLocale, "en");
    assert.doesNotMatch(pref.url, /^https?:\/\//, "same-origin relative route");
  } finally {
    enableLocale("zh");
    globalThis.fetch = previous;
  }
});

test("slot labels follow the language", () => {
  function captureLabel(active) {
    let label;
    const locale = {
      getSnapshot: () => ({ active, revision: 1 }),
      subscribe: () => () => {},
      register: () => () => {},
    };
    api.apply({
      connection: undefined,
      slots: {
        inject: (name, cb) => { if (name === "settings.section") cb(); },
        register: (opts) => { if (opts.name === "settings.section") label = opts.label; return () => {}; },
      },
      locale,
      effect: (fn) => { fn(); },
    });
    return label;
  }
  assert.equal(captureLabel("en")(), "Session Compaction");
  assert.equal(captureLabel("zh")(), "会话压缩");
});

/* Static guard: the 0.4.x page hardcoded every string, which is exactly how it
 * ended up with no English at all. These two checks keep that from creeping
 * back: no bare Chinese literal outside the dictionary, and every msgid the
 * page asks for actually has an English entry. */
const EN_BLOCK_START = source.indexOf("var EN = {");
const EN_BLOCK_END = source.indexOf("\n    };", EN_BLOCK_START);
const EN_BLOCK = EN_BLOCK_START >= 0 && EN_BLOCK_END > EN_BLOCK_START
  ? source.slice(EN_BLOCK_START, EN_BLOCK_END)
  : "";
/* Preset names come from the user's own DSH presets and the settings preview
 * shows one verbatim, so it is deliberately untranslated. */
const UNTRANSLATED = new Set(["轻量本地"]);

test("the English dictionary is complete for every msgid the page uses", () => {
  assert.ok(EN_BLOCK.length > 0, "dictionary block found");
  const keys = new Set();
  for (const match of EN_BLOCK.matchAll(/^\s{6}"((?:[^"\\]|\\.)*)":/gm)) keys.add(match[1]);
  assert.ok(keys.size > 150, `dictionary has ${keys.size} keys`);
  const msgids = new Set();
  for (const match of source.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) msgids.add(match[1]);
  for (const match of source.matchAll(/\btn\(\s*[^,]+,\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"/g)) {
    msgids.add(match[1]);
    msgids.add(match[2]);
  }
  const missing = [...msgids].filter((id) => !keys.has(id) && !UNTRANSLATED.has(id));
  assert.deepEqual(missing, [], "msgids without an English translation");
});

test("no bare Chinese literal is left outside the dictionary", () => {
  const lines = source.split(/\r?\n/);
  const tableLine = /^\s+\{ id: "[a-z]+", (label|desc): "/;
  const offenders = [];
  let inDictionary = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!inDictionary && /var (EN|JA|ES|FR|DE|RU|PT) = \{/.test(line)) { inDictionary = true; continue; }
    if (inDictionary) {
      if (/^\s{4}\};$/.test(line)) inDictionary = false;
      continue;
    }
    if (!/[\u4e00-\u9fff]/.test(line)) continue;
    if (tableLine.test(line)) continue;
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    if (/\bt\(|tn\(|tIn\(/.test(line)) continue;
    offenders.push(`${i + 1}: ${line.trim()}`);
  }
  assert.deepEqual(offenders, [], "hardcoded Chinese outside t()/tn()");
});

test("placement watchers re-measure when an in-flow panel shrinks the scrollport", () => {
  const roInstances = [];
  globalThis.ResizeObserver = class FakeRO {
    constructor(cb) { this.cb = cb; this.targets = []; roInstances.push(this); }
    observe(t) { this.targets.push(t); }
    unobserve(t) { this.targets = this.targets.filter((x) => x !== t); }
    disconnect() { this.targets = []; }
  };
  const seat = { tag: "seat" };
  let viewport = { tag: "viewport" };
  const first = viewport;
  const content = {
    querySelector: (sel) =>
      sel === "[data-composer-seat]" ? seat
        : sel === "[data-conversation-scroll]" ? viewport
          : null,
  };
  const doc = {
    querySelector: (sel) => (sel === "[data-conversation-content]" ? content : null),
  };
  let layouts = 0;
  const watchers = api.watchPlacement(doc, () => { layouts += 1; });
  // Attaching watches only; it never re-measures on its own.
  assert.equal(layouts, 0);
  // The seat and the scrollport each get their own observer. dsh-prompt-bar
  // expands an in-flow panel above the scrollport without touching the seat,
  // so seat-only watching leaves the chain at a stale centre until the 2s tick.
  assert.equal(roInstances.length, 2);
  const seatRo = roInstances.find((o) => o.targets.includes(seat));
  const vpRo = roInstances.find((o) => o.targets.includes(first));
  assert.ok(seatRo, "seat observer attached");
  assert.ok(vpRo, "scrollport observer attached");
  // Firing the scrollport observer (panel expands) re-measures on the spot.
  vpRo.cb();
  assert.equal(layouts, 1);
  // A replaced conversation body re-attaches to the fresh scrollport node.
  viewport = { tag: "viewport2" };
  watchers.reobserve();
  assert.ok(vpRo.targets.includes(viewport), "re-attached to the new scrollport");
  assert.ok(!vpRo.targets.includes(first), "old scrollport released");
  assert.ok(seatRo.targets.includes(seat), "seat observation survives the swap");
  watchers.dispose();
  assert.equal(vpRo.targets.length, 0);
  assert.equal(seatRo.targets.length, 0);
});

test("the chain band ignores dsh-prompt-bar's in-flow panel push", () => {
  const mkRect = (r) => () => r;
  const seat = { getBoundingClientRect: mkRect({ height: 120 }) };
  const flow = { getBoundingClientRect: mkRect({ left: 630, top: 214, width: 900, height: 686 }) };
  const bar = { getBoundingClientRect: mkRect({ height: 44 }) };
  const root = { getBoundingClientRect: mkRect({ height: 284 }), firstElementChild: bar };
  let expanded = false;
  const scroll = {
    getBoundingClientRect() {
      return expanded
        ? { left: 340, top: 454, width: 2218, height: 762 }
        : { left: 340, top: 214, width: 2218, height: 1002 };
    },
  };
  const content = {
    getBoundingClientRect: mkRect({ left: 340, top: 170, width: 2220, height: 1046 }),
    querySelector: (sel) => {
      if (sel === "[data-composer-seat]") return seat;
      if (sel === "[data-conversation-scroll]") return scroll;
      if (sel === "[data-prompt-bar-root]") return expanded ? root : null;
      return null;
    },
    querySelectorAll: (sel) => (sel === "[data-chat-flow]" ? [flow] : []),
  };
  const prev = globalThis.document;
  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({ id: "", textContent: "" }),
    head: { appendChild: () => {} },
    body: {},
    querySelector: (sel) => {
      if (sel === "[data-conversation-content]") return content;
      if (sel === "[data-prompt-bar-root]") return expanded ? root : null;
      if (sel === "[data-dsh-sidebar-root]") {
        return { getBoundingClientRect: mkRect({ left: 0, top: 0, width: 340, height: 1380, right: 340, bottom: 1380 }) };
      }
      return null;
    },
  };
  try {
    expanded = false;
    const collapsed = api.timelinePlacement();
    expanded = true;
    const open = api.timelinePlacement();
    assert.ok(collapsed.visible, "collapsed state renders");
    // The panel pushes the scrollport 240px down and shrinks it; the band must
    // hand that back so the chain never slides while the panel opens/closes.
    assert.equal(open.top, collapsed.top);
    assert.equal(open.height, collapsed.height);
    assert.equal(open.regionHeight, collapsed.regionHeight);
  } finally {
    globalThis.document = prev;
  }
});

let failed = 0;
for (const { name, fn } of cases) {
  stateQueue = [0];
  try { await fn(); console.log(`ok   ${name}`); }
  catch (error) { failed += 1; console.log(`FAIL ${name}\n     ${error.message}`); }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exitCode = failed === 0 ? 0 : 1;