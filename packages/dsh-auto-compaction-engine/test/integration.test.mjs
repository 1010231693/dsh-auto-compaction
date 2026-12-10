/**
 * Integration harness: loads lib/index.js with stub DSH services so the
 * trigger / idle-gate / retry-gate / summarize wiring runs end to end without
 * a live harness. Copies lib/ into a sandbox whose node_modules provides the
 * @deepseek-ai/* bare specifiers.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = path.resolve(HERE, "..");
const SANDBOX = path.join(HERE, ".sandbox");
const TEMPLATE = path.join(SANDBOX, "template.md");
const TWO_SECTION_TEMPLATE = path.join(SANDBOX, "template-two.md");

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function stub(name, file, body) {
  write(path.join(SANDBOX, "node_modules", ...name.split("/"), "package.json"),
    JSON.stringify({ name, version: "0.0.0", type: "module", main: "index.js", exports: { ".": "./index.js", "./package.json": "./package.json" } }));
  write(path.join(SANDBOX, "node_modules", ...name.split("/"), file), body);
}

fs.rmSync(SANDBOX, { recursive: true, force: true });
write(path.join(SANDBOX, "package.json"), JSON.stringify({ type: "module" }));
// fs.cpSync crashes Node 22 on some Windows builds (0xC0000409); copy the
// flat lib directory file-by-file instead — same result, portable.
fs.mkdirSync(path.join(SANDBOX, "lib"), { recursive: true });
for (const entry of fs.readdirSync(path.join(PKG, "lib"), { withFileTypes: true })) {
  if (entry.isFile()) fs.copyFileSync(path.join(PKG, "lib", entry.name), path.join(SANDBOX, "lib", entry.name));
}

stub("@deepseek-ai/schemastery", "index.js", `
const field = () => ({ optional: () => field(), default: () => field(), description: () => field(), min: () => field(), max: () => field(), step: () => field() });
export default { number: field, string: field, boolean: field, object: (fields) => ({ fields, parse: (v) => v }) };
`);
stub("@deepseek-ai/dsh-llm", "index.js", `
export class LlmError extends Error { constructor(m, c, o) { super(m, o); this.code = c; } }
export function contentHasImage(blocks) { return blocks.some((b) => b.type === "image"); }
export class BlockAssembler {
  constructor() { this._blocks = []; this.finish = { kind: "stop" }; this.usage = { inputTokens: 10, outputTokens: 20, cacheReadTokens: 5 }; }
  push(chunk) { if (chunk?.text) this._blocks.push({ type: "text", text: chunk.text }); }
  blocks() { return this._blocks; }
}
`);
stub("@deepseek-ai/dsh-compaction", "index.js", `
export function toolPairingBalancedBefore() { return true; }
export function toolPairingBalancedAfter() { return true; }
`);
stub("@deepseek-ai/dsh-compaction-basic", "index.js", `
export default class BasicCompactionEngine {
  constructor(ctx, config) { this.ctx = ctx; this.config = { thresholdRatio: 0.9, headroomTokens: 0, maxTokens: 8192, ...config }; this.calls = []; this.native = []; }
  async compactNow(agent, signal) {
    this.calls.push({ agent, hasSignal: !!(signal && typeof signal.aborted === "boolean") });
    if (this.failCompact) throw new Error("manual compaction could not produce a smaller summary");
    // History cases need the real order: summarize runs inside the transaction
    // after the engine has cleared the previous payload.
    if (this.summarizeOnCompact) await this.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent, signal);
    return { shadowedSeqs: ["s1", "s2"], shadowedTokenCount: 36_500 };
  }
  async compactRegion(start, end, agent, signal) {
    this.regions = this.regions || [];
    this.regions.push({ start, end });
    await this.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent, signal);
    return { shadowedSeqs: ["r1", "r2"], shadowedTokenCount: 30_000 };
  }
  async compactIfNeeded(agent, trigger) { this.native.push(trigger); return { shadowedSeqs: ["n1"], shadowedTokenCount: 1_000 }; }
  async summarize() { this.native.push("summarize"); return { summary: [{ type: "text", text: "NATIVE SUMMARY" }], provider: "qwen", model: "native" }; }
}
`);

write(TEMPLATE, "## ok\n\n写一份交接文档，供下一轮继续。\n");
write(TWO_SECTION_TEMPLATE, "## 用户目标与原始要求\n\n## 当前任务状态\n\nWrite both sections.\n");
const FLAT_TEMPLATE = path.join(SANDBOX, "template-flat.md");
write(FLAT_TEMPLATE, "写一份交接文档，供下一轮继续。只输出正文，不要调用工具，也不要执行任何其他动作。\n");
process.env.DSH_HANDOFF_SETTINGS_FILE = path.join(SANDBOX, "settings-missing.json");
// One template directory per run: the engine writes template.md / template.en.md
// into it, and a test must never touch the developer's real templates.
process.env.DSH_HANDOFF_TEMPLATE_DIR = path.join(SANDBOX, "templates");
process.env.DSH_HANDOFF_TEMPLATE = TEMPLATE;
process.env.DSH_HANDOFF_STATUS_DIR = path.join(SANDBOX, "status");
process.env.DSH_HANDOFF_HISTORY_DIR = path.join(SANDBOX, "history");
process.env.DSH_HANDOFF_TRACE_FILE = path.join(SANDBOX, "trace.log");
const { default: HandoffCompaction } = await import(pathToFileURL(path.join(SANDBOX, "lib", "index.js")).href);

function makeCtx({ totalTokens, contextWindow = 250_000, defaultMaxTokens = 20_000, nodes }) {
  const handlers = {};
  const logs = [];
  const ctx = {
    logger: {
      info: (m) => logs.push(["info", m]),
      warn: (m) => logs.push(["warn", m]),
    },
    tokenMeter: { measure: () => ({ totalTokens, nodes: nodes ?? [] }) },
    llm: {
      resolveModelInfo: async () => ({ context: { contextWindow }, defaultMaxTokens }),
      stream: async function* () { yield { text: "## 用户目标与原始要求\n- x" }; },
    },
    on(event, fn) { (handlers[event] ??= []).push(fn); },
    handlers,
    logs,
  };
  return ctx;
}

function makeAgent({ model = "qwen3.8-flash-next", maxTokens = 20_000, reasoningEffort } = {}) {
  const config = { provider: "qwen", model, maxTokens, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) };
  return {
    options: { provider: "qwen", model },
    session: {
      id: "session-test",
      requestHeader: () => ({ config }),
      toolHistory: () => [],
    },
  };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const test = (name, fn) => cases.push({ name, fn });

test("dry-run fires at exactly 32,400 on an assumed 40K window", async () => {
  const ctx = makeCtx({ totalTokens: 32_400 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: true });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(30);
  const hit = ctx.logs.find(([, m]) => m.includes("DRY-RUN"));
  if (!hit) throw new Error("no DRY-RUN log; got: " + JSON.stringify(ctx.logs));
  if (!hit[1].includes("32400")) throw new Error("threshold not 32400: " + hit[1]);
  if (plugin.calls.length !== 0) throw new Error("dry-run must not mutate");
});

test("below threshold stays quiet", async () => {
  const ctx = makeCtx({ totalTokens: 32_399 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: true });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(30);
  if (ctx.logs.some(([, m]) => m.includes("DRY-RUN"))) throw new Error("fired below threshold");
  if (plugin.calls.length !== 0) throw new Error("mutated below threshold");
});

test("non-idle status never arms a check", async () => {
  const ctx = makeCtx({ totalTokens: 50_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: false });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "running" });
  await delay(30);
  if (plugin.calls.length !== 0) throw new Error("acted while running");
});

test("real run calls compactNow once and then holds at the retry gate", async () => {
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: false, minIntervalMs: 60_000 });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(40);
  if (plugin.calls.length !== 1) throw new Error("expected one compactNow, got " + plugin.calls.length);
  if (!plugin.calls[0].hasSignal) throw new Error("no abort signal passed");
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(40);
  if (plugin.calls.length !== 1) throw new Error("retry gate let a second attempt through");
  if (!ctx.logs.some(([, m]) => m.includes("holding: retry gate"))) throw new Error("no retry-gate log");
});

test("summarize replays the prefix and appends the handoff instruction", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true, maxTokens: 4096 });
  let seen;
  ctx.llm.stream = async function* (options) { seen = options; yield { text: "## ok\n- done" }; };
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "system", content: "SYS" }, { role: "user", content: "OLD" }], tools: [{ name: "t" }] }, agent);
  if (seen.messages.length !== 3) throw new Error("instruction not appended: " + seen.messages.length);
  const last = seen.messages.at(-1);
  if (last.role !== "user" || !last.content[0].text.includes("交接文档")) throw new Error("wrong instruction tail");
  if (seen.provider !== "qwen" || seen.model !== "qwen3.8-flash-next") throw new Error("wrong route");
  if (seen.maxTokens !== 4096) throw new Error("maxTokens not forwarded");
  if (seen.purpose !== "compaction") throw new Error("purpose not set");
  if (!Array.isArray(result.summary) || result.provider !== "qwen") throw new Error("bad summarize result");
});

test("summarize forwards the routed reasoning effort", async () => {  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true });
  let seen;
  ctx.llm.stream = async function* (options) { seen = options; yield { text: "## ok\n- done" }; };
  const agent = makeAgent({ reasoningEffort: "xhigh" });
  await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (seen.reasoningEffort !== "xhigh") throw new Error("reasoningEffort not forwarded: " + JSON.stringify(seen.reasoningEffort));
});

test("summarize omits a foreign summary target's reasoning effort", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    summarizationProvider: "other",
    summarizationModel: "summary-model",
  });
  let seen;
  ctx.llm.stream = async function* (options) { seen = options; yield { text: "## ok\n- done" }; };
  const agent = makeAgent({ reasoningEffort: "xhigh" });
  await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if ("reasoningEffort" in seen) throw new Error("foreign summary target should not inherit the routed effort");
  if (seen.provider !== "other" || seen.model !== "summary-model") throw new Error("wrong summary route");
});

test("a successful handoff writes a done status", async () => {
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: false });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(40);
  const file = path.join(SANDBOX, "status", "session-test.json");
  const status = JSON.parse(fs.readFileSync(file, "utf8"));
  if (status.phase !== "done") throw new Error("status not done: " + JSON.stringify(status));
  if (status.shadowedNodes !== 2 || status.shadowedTokens !== 36_500) throw new Error("wrong shadow counts: " + JSON.stringify(status));
});

test("incomplete summary continues from the partial document", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  const calls = [];
  ctx.llm.stream = async function* (options) {
    calls.push(options);
    if (calls.length === 1) {
      yield { text: "## 用户目标与原始要求\n- a" };
      return;
    }
    yield { text: "## 当前任务状态\n- b" };
  };
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (calls.length !== 2) throw new Error("expected one continuation, got " + calls.length);
  const second = calls[1].messages;
  const last = second.at(-1);
  const partial = second.at(-2);
  if (last.role !== "user" || !last.content[0].text.includes("继续")) throw new Error("continuation instruction missing");
  if (partial.role !== "assistant" || !partial.content[0].text.includes("用户目标")) throw new Error("partial assistant document missing");
  // issue #1: the hand-assembled assistant message must carry a provider-neutral
  // source, or DSH's forAdapter() throws on source.replayState before the request
  // ever reaches the provider. replayState must NOT be present.
  if (partial.source?.kind !== "model") throw new Error("attempt 2 assistant missing model source");
  if (typeof partial.source.provider !== "string" || typeof partial.source.model !== "string")
    throw new Error("attempt 2 assistant source missing provider/model");
  if ("replayState" in partial.source) throw new Error("partial summary must not claim replay state");
  const text = result.summary.map((block) => block.text).join("");
  if (!text.includes("用户目标与原始要求") || !text.includes("当前任务状态")) throw new Error("merged summary incomplete: " + text);
});

test("issue #1: kernel-style forAdapter accepts the continuation message", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  let kernelErrors = 0;
  ctx.llm.stream = async function* (options) {
    // Mirror the running kernel's LlmRuntime.forAdapter() projection.
    for (const message of options.messages) {
      if (message.role !== "assistant") continue;
      try {
        const source = message.source;
        void source.replayState;
      } catch {
        kernelErrors += 1;
      }
    }
    yield { text: "## 用户目标与原始要求\n- a" };
  };
  const agent = makeAgent();
  try { await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent); }
  catch (error) { if (error.code !== "INCOMPLETE_SUMMARY") throw error; }
  if (kernelErrors !== 0) throw new Error("forAdapter threw " + kernelErrors + " time(s)");
});

test("issue #1: a long untitled checkpoint does not enter the retry chain", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  let calls = 0;
  ctx.llm.stream = async function* () {
    calls += 1;
    yield { text: "用户要求修复压缩失败，已完成根因定位与补丁实现。".repeat(60) };
  };
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (calls !== 1) throw new Error("expected one request, got " + calls);
  const text = result.summary.map((block) => block.text).join("");
  if (!text.includes("修复压缩失败")) throw new Error("summary text lost");
});

test("issue #1: allowUntitledSummary=false restores strict matching", async () => {
  write(SETTINGS, JSON.stringify({ allowUntitledSummary: false }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  let calls = 0;
  ctx.llm.stream = async function* () {
    calls += 1;
    yield { text: "用户要求修复压缩失败，已完成根因定位与补丁实现。".repeat(60) };
  };
  const agent = makeAgent();
  try { await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent); }
  catch (error) { if (error.code !== "INCOMPLETE_SUMMARY") throw error; }
  if (calls !== 3) throw new Error("strict mode should exhaust 3 attempts, got " + calls);
  fs.rmSync(SETTINGS, { force: true });
});

test("an incomplete continuation rewrites from scratch", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  const calls = [];
  ctx.llm.stream = async function* (options) {
    calls.push(options);
    if (calls.length === 1) yield { text: "## 用户目标与原始要求\n- a" };
    else if (calls.length === 2) yield { text: "- a2" };
    else yield { text: "## 用户目标与原始要求\n- a\n\n## 当前任务状态\n- b" };
  };
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (calls.length !== 3) throw new Error("expected a rewrite, got " + calls.length + " calls");
  const rewriteTurn = calls[2].messages.at(-1);
  if (rewriteTurn.role !== "user" || !rewriteTurn.content[0].text.includes("重新")) throw new Error("rewrite instruction missing");
  const text = result.summary.map((block) => block.text).join("");
  if (!text.includes("当前任务状态") || text.includes("- a2")) throw new Error("rewrite did not replace the partial: " + text);
});

test("a persistently incomplete summary fails closed", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  let calls = 0;
  ctx.llm.stream = async function* () {
    calls += 1;
    yield { text: "## 用户目标与原始要求\n- a" };
  };
  const agent = makeAgent();
  let code = "";
  try {
    await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  } catch (error) {
    code = error.code;
  }
  if (code !== "INCOMPLETE_SUMMARY") throw new Error("expected INCOMPLETE_SUMMARY, got " + JSON.stringify(code));
  if (calls !== 3) throw new Error("expected three attempts, got " + calls);
});

test("a truncation marker forces a continuation and is stripped", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 40_000,
    dryRun: true,
    maxTokens: 12_288,
    templateFile: TWO_SECTION_TEMPLATE,
  });
  const calls = [];
  ctx.llm.stream = async function* (options) {
    calls.push(options);
    if (calls.length === 1) {
      yield { text: "## 用户目标与原始要求\n- a\n…（截断）" };
      return;
    }
    yield { text: "## 当前任务状态\n- b" };
  };
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (calls.length !== 2) throw new Error("expected a continuation, got " + calls.length);
  const text = result.summary.map((block) => block.text).join("");
  if (text.includes("（截断）")) throw new Error("marker leaked into the summary: " + text);
  if (!text.includes("当前任务状态")) throw new Error("missing continuation section: " + text);
});

/* The switch tests run last: they materialise the settings sidecar the other
 * cases expect to be absent. */
const SETTINGS = process.env.DSH_HANDOFF_SETTINGS_FILE;

test("plugin off: the idle gate never starts a handoff", async () => {
  const statusFile = path.join(SANDBOX, "status", "session-test.json");
  fs.rmSync(statusFile, { force: true });
  fs.writeFileSync(SETTINGS, JSON.stringify({ enabled: false }));
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: false });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(40);
  if (plugin.calls.length !== 0) throw new Error("handoff ran while the plugin was switched off");
  if (fs.existsSync(statusFile)) throw new Error("a status sidecar was written while switched off");
});

test("plugin off: pressure compaction delegates to the stock engine", async () => {
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000 });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (!plugin.native.includes("pressure")) throw new Error("native engine did not receive the trigger");
  if (!result || result.shadowedTokenCount !== 1_000) throw new Error("native result not returned");
});

test("plugin off: summarize uses the stock prompt", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true, maxTokens: 12_288 });
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (!plugin.native.includes("summarize")) throw new Error("stock summarize not called");
  if (result.summary[0].text !== "NATIVE SUMMARY") throw new Error("handoff prompt still used while switched off");
});

test("plugin on: the stock automatic trigger stays inert", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000 });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (result !== null) throw new Error("native trigger ran while the plugin was on");
  if (plugin.native.length !== 0) throw new Error("native engine consulted while the plugin was on");
});

/* Per-preset scope: the takeover row is mounted in every preset, so a preset
 * the user left unchecked must behave exactly like the stock engine. */
test("scope preset: an unchecked preset delegates pressure compaction to native", async () => {
  fs.writeFileSync(SETTINGS, JSON.stringify({ scope: "preset", presets: ["lightweight-local"] }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, presetId: "standard" });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (!plugin.native.includes("pressure")) throw new Error("unchecked preset did not delegate to native");
  if (!result || result.shadowedTokenCount !== 1_000) throw new Error("native result not returned");
});

test("scope preset: a checked preset keeps the stock automatic trigger inert", async () => {
  fs.writeFileSync(SETTINGS, JSON.stringify({ scope: "preset", presets: ["standard"] }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, presetId: "standard" });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (result !== null) throw new Error("checked preset delegated instead of taking over");
  if (plugin.native.length !== 0) throw new Error("native engine consulted for a checked preset");
});

test("scope preset: an unchecked preset never starts a handoff from the idle gate", async () => {
  const statusFile = path.join(SANDBOX, "status", "session-test.json");
  fs.rmSync(statusFile, { force: true });
  fs.writeFileSync(SETTINGS, JSON.stringify({ scope: "preset", presets: ["lightweight-local"] }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, reservedCompletionTokensOverride: 4_000, idleDelayMs: 5, dryRun: false, presetId: "standard" });
  const agent = makeAgent();
  ctx.handlers["agent/status"][0]({ agent, status: "idle" });
  await delay(40);
  if (plugin.calls.length !== 0) throw new Error("idle gate ran for an unchecked preset");
  if (fs.existsSync(statusFile)) throw new Error("a status sidecar was written for an unchecked preset");
});

test("scope preset: an unchecked preset summarizes with the stock prompt", async () => {
  const ctx = makeCtx({ totalTokens: 0 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true, maxTokens: 12_288, presetId: "minimal" });
  const agent = makeAgent();
  const result = await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, agent);
  if (!plugin.native.includes("summarize")) throw new Error("stock summarize not called for an unchecked preset");
  if (result.summary[0].text !== "NATIVE SUMMARY") throw new Error("handoff prompt used for an unchecked preset");
});

test("scope preset: a row without presetId keeps the takeover instead of going native", async () => {
  fs.writeFileSync(SETTINGS, JSON.stringify({ scope: "preset", presets: [] }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000 });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (result !== null) throw new Error("a presetId-less row fell back to native");
});

test("scope global: presetId plays no part and the takeover stays on", async () => {
  fs.writeFileSync(SETTINGS, JSON.stringify({ scope: "global", presets: [] }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 40_000 });
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, presetId: "standard" });
  const agent = makeAgent();
  const result = await plugin.compactIfNeeded(agent, "pressure", undefined);
  if (result !== null) throw new Error("global scope delegated despite the takeover being on");
});

test("a committed compaction appends one timeline record", async () => {
  fs.rmSync(SETTINGS, { force: true });
  fs.rmSync(process.env.DSH_HANDOFF_HISTORY_DIR, { recursive: true, force: true });
  const ctx = makeCtx({ totalTokens: 208_412 });
  ctx.llm.stream = async function* () { yield { text: "## ok\n- done" }; };
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000 });
  plugin.summarizeOnCompact = true;
  const agent = makeAgent();
  const result = await plugin.compactNow(agent, undefined, undefined);
  if (!result) throw new Error("no compaction result");
  const file = path.join(process.env.DSH_HANDOFF_HISTORY_DIR, "session-test.jsonl");
  const lines = fs.readFileSync(file, "utf8").trim().split("\n");
  if (lines.length !== 1) throw new Error("expected one record, got " + lines.length);
  const record = JSON.parse(lines[0]);
  if (record.trigger !== "auto") throw new Error("trigger: " + record.trigger);
  if (record.beforeTokens !== 208_412) throw new Error("beforeTokens: " + record.beforeTokens);
  if (record.shadowedNodes !== 2 || record.shadowedTokens !== 36_500) throw new Error("shadowed wrong");
  if (record.afterTokens !== 208_412 - 36_500 + 20) throw new Error("after estimate: " + record.afterTokens);
  if (record.summaryTokens !== 20) throw new Error("summaryTokens: " + record.summaryTokens);
  if (!String(record.summary || "").includes("## ok")) throw new Error("summary text missing");
  if (record.cjk !== 0 || record.words !== 2) throw new Error("word counts: " + record.cjk + "/" + record.words);
  if (!(record.durationMs >= 0)) throw new Error("duration: " + record.durationMs);
  if (!(record.completedAt >= record.startedAt)) throw new Error("clock order");
});

test("manual /compact is recorded as a manual trigger", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = makeCtx({ totalTokens: 50_000 });
  ctx.llm.stream = async function* () { yield { text: "## ok\n- done" }; };
  const plugin = new HandoffCompaction(ctx);
  plugin.summarizeOnCompact = true;
  const agent = makeAgent();
  await plugin.compactNow(agent, undefined, "cmd-1");
  const records = fs.readFileSync(path.join(process.env.DSH_HANDOFF_HISTORY_DIR, "session-test.jsonl"), "utf8")
    .trim().split("\n").map((line) => JSON.parse(line));
  const last = records.at(-1);
  if (last.trigger !== "manual") throw new Error("trigger: " + last.trigger);
});

test("summary cap: settings override wins, row maxTokens next, 20000 last", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const plugin = new HandoffCompaction(makeCtx({ totalTokens: 0 }), { maxTokens: 12288 });
  if (plugin.summaryMaxTokens() !== 12288) throw new Error("row default: " + plugin.summaryMaxTokens());
  const bare = new HandoffCompaction(makeCtx({ totalTokens: 0 }), { maxTokens: undefined });
  if (bare.summaryMaxTokens() !== 20000) throw new Error("fallback: " + bare.summaryMaxTokens());
  write(SETTINGS, JSON.stringify({ summaryMaxTokens: 16000 }));
  await delay(5);
  if (plugin.summaryMaxTokens() !== 16000) throw new Error("override: " + plugin.summaryMaxTokens());
  write(SETTINGS, JSON.stringify({ summaryMaxTokens: 4000 }));
  await delay(5);
  if (plugin.summaryMaxTokens() !== 8192) throw new Error("floor clamp: " + plugin.summaryMaxTokens());
  write(SETTINGS, JSON.stringify({ summaryMaxTokens: "abc" }));
  await delay(5);
  if (plugin.summaryMaxTokens() !== 12288) throw new Error("invalid override ignored: " + plugin.summaryMaxTokens());
  write(SETTINGS, JSON.stringify({ summaryMaxTokens: 16000 }));
  await delay(5);
  const ctx = makeCtx({ totalTokens: 0 });
  let seen;
  ctx.llm.stream = async function* (options) { seen = options; yield { text: "## ok\n- done" }; };
  const live = new HandoffCompaction(ctx, { maxTokens: 12288 });
  await live.summarize({ messages: [{ role: "user", content: "OLD" }] }, makeAgent());
  if (seen.maxTokens !== 16000) throw new Error("stream cap: " + seen.maxTokens);
  fs.rmSync(SETTINGS, { force: true });
});

/* ---- forced mid-turn compaction ---- */

const SURFACE = ["s0", "s1", "s2", "s3", "s4"];
let settingsTick = Date.now() - 600_000;

/** Write live settings with a strictly increasing mtime so the engine's cache reloads. */
function writeLiveSettings(value) {
  settingsTick += 5_000;
  fs.writeFileSync(SETTINGS, JSON.stringify(value));
  fs.utimesSync(SETTINGS, new Date(settingsTick), new Date(settingsTick));
}

function midCtx(totalTokens, perNode = 50_000, surface = SURFACE) {
  return makeCtx({ totalTokens, nodes: surface.map((seq) => ({ seq, tokens: perNode })) });
}

function midAgent(surface = SURFACE) {
  const agent = makeAgent();
  agent.session.surface = { nodes: surface.slice() };
  agent.session.eventAt = () => ({ type: "assistant/message" });
  return agent;
}

function runPreStep(ctx, agent) {
  return ctx.handlers["agent/pre-step"][0]({ agent, signal: undefined }, async () => undefined);
}

const readLiveStatus = () => JSON.parse(fs.readFileSync(path.join(SANDBOX, "status", "session-test.json"), "utf8"));

test("midtask: fires when remaining tokens reach the trigger", async () => {
  fs.rmSync(SETTINGS, { force: true });
  writeLiveSettings({ midTaskEnabled: true, midTaskTriggerTokens: 20_000 });
  const ctx = midCtx(230_000);
  const plugin = new HandoffCompaction(ctx, {
    contextWindowOverride: 250_000,
    reservedCompletionTokensOverride: 20_000,
    templateFile: FLAT_TEMPLATE,
    minIntervalMs: 1,
  });
  plugin.historyTriggers = [];
  plugin.recordHistory = function (agent, startedAt, trigger) { this.historyTriggers.push(trigger); };
  await runPreStep(ctx, midAgent());
  if (!plugin.regions || plugin.regions.length !== 1) throw new Error("compactRegion not called");
  if (plugin.regions[0].start !== "s0") throw new Error("range start: " + plugin.regions[0].start);
  if (plugin.historyTriggers.length !== 1 || plugin.historyTriggers[0] !== "midtask") {
    throw new Error("history trigger: " + plugin.historyTriggers.join(","));
  }
  const status = readLiveStatus();
  if (status.midTask !== true || status.phase !== "done") throw new Error("status: " + JSON.stringify(status));
  if (status.failureHint) throw new Error("unexpected failure hint");
  if (!status.shadowedNodes) throw new Error("shadow counts missing");
});

test("midtask: stays inert while the switch is off", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = midCtx(249_000);
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000, templateFile: FLAT_TEMPLATE });
  await runPreStep(ctx, midAgent());
  if (plugin.regions && plugin.regions.length > 0) throw new Error("compacted while disabled");
});

test("midtask: waits while remaining headroom is above the trigger", async () => {
  fs.rmSync(SETTINGS, { force: true });
  writeLiveSettings({ midTaskEnabled: true, midTaskTriggerTokens: 20_000 });
  const ctx = midCtx(200_000);
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000, templateFile: FLAT_TEMPLATE });
  await runPreStep(ctx, midAgent());
  if (plugin.regions && plugin.regions.length > 0) throw new Error("fired too early");
});

test("midtask: a headroom failure writes the raise-trigger hint", async () => {
  fs.rmSync(SETTINGS, { force: true });
  writeLiveSettings({ midTaskEnabled: true, midTaskTriggerTokens: 20_000 });
  const ctx = midCtx(230_000);
  ctx.llm.stream = async function* () {
    const error = new Error("model context window exceeded");
    error.code = "CONTEXT_WINDOW_EXCEEDED";
    throw error;
  };
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000, templateFile: FLAT_TEMPLATE, minIntervalMs: 1 });
  await runPreStep(ctx, midAgent());
  const status = readLiveStatus();
  if (status.phase !== "failed") throw new Error("status not failed: " + JSON.stringify(status));
  const hint = status.failureHint;
  if (!hint || hint.kind !== "raise-trigger") throw new Error("hint: " + JSON.stringify(hint));
  if (hint.windowTokens !== 250_000 || hint.usedTokens !== 230_000 || hint.remainingTokens !== 20_000) {
    throw new Error("hint numbers: " + JSON.stringify(hint));
  }
  if (hint.suggestTokens !== 40_000) throw new Error("suggestion: " + hint.suggestTokens);
});

test("idle failure with the switch off writes the enable-midtask hint", async () => {
  fs.rmSync(SETTINGS, { force: true });
  const ctx = midCtx(245_000);
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000, templateFile: FLAT_TEMPLATE });
  plugin.failCompact = true;
  let threw = false;
  try { await plugin.compactNow(midAgent(), AbortSignal.timeout(5_000)); } catch { threw = true; }
  if (!threw) throw new Error("expected the transaction to fail");
  const hint = readLiveStatus().failureHint;
  if (!hint || hint.kind !== "enable-midtask") throw new Error("hint: " + JSON.stringify(hint));
  if (hint.remainingTokens !== 5_000 || hint.windowTokens !== 250_000) throw new Error("hint numbers: " + JSON.stringify(hint));
});

test("midtask: a later compaction clears the stale hint", async () => {
  writeLiveSettings({ midTaskEnabled: true, midTaskTriggerTokens: 20_000 });
  const ctx = midCtx(245_000);
  const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 250_000, templateFile: FLAT_TEMPLATE, minIntervalMs: 1 });
  await runPreStep(ctx, midAgent());
  const status = readLiveStatus();
  if (status.phase !== "done") throw new Error("status: " + JSON.stringify(status));
  if (status.failureHint) throw new Error("hint not cleared: " + JSON.stringify(status.failureHint));
});

/* ---- UI language picks the template ---- */

/* The gate requires every section the template names, so the fake answers carry
 * the full structure of whichever language is in play. */
const ENGLISH_SUMMARY = [
  "## Primary Request and Intent", "- ok",
  "## Key Technical Concepts", "- ok",
  "## Files and Code", "- ok",
  "## Errors and Fixes", "- ok",
  "## Pending Jobs", "- ok",
  "## Current Work", "- ok",
  "## Next Step", "- ok",
  "## Critical Context", "- ok",
].join("\n");
const CHINESE_SUMMARY = [
  "## 用户主要请求与意图", "- ok",
  "## 关键技术概念", "- ok",
  "## 文件与代码", "- ok",
  "## 报错与修复", "- ok",
  "## 未完成的任务", "- ok",
  "## 当前工作", "- ok",
  "## 下一步", "- ok",
  "## 关键上下文", "- ok",
].join("\n");

test("an English UI reads template.en.md and the Chinese twin is materialised too", async () => {
  const templates = path.join(SANDBOX, "templates");
  fs.rmSync(templates, { recursive: true, force: true });
  writeLiveSettings({ uiLocale: "en" });
  // The harness pins DSH_HANDOFF_TEMPLATE for every other case; this one is
  // about the language default, so the explicit path has to step aside.
  const pinned = process.env.DSH_HANDOFF_TEMPLATE;
  delete process.env.DSH_HANDOFF_TEMPLATE;
  try {
    const ctx = makeCtx({ totalTokens: 0 });
    const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true, maxTokens: 4096 });
    let seen;
    ctx.llm.stream = async function* (options) {
      seen = options;
      yield { text: ENGLISH_SUMMARY };
    };
    await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, makeAgent());
    const tail = seen.messages.at(-1).content[0].text;
    if (!tail.includes("## Primary Request and Intent")) throw new Error("English template not used");
    if (tail.includes("用户主要请求与意图")) throw new Error("Chinese template leaked into an English install");
    // The rule the user asked to flip: English prose, not Chinese prose.
    if (!tail.includes("Write concise English engineering prose")) throw new Error("English prose rule missing");
    // Both twins come from the same construction, each with its own sections:
    // switching the UI language later must find a file, not an error dialog.
    const english = fs.readFileSync(path.join(templates, "template.en.md"), "utf8");
    const chinese = fs.readFileSync(path.join(templates, "template.md"), "utf8");
    if (!english.includes("## Primary Request and Intent")) throw new Error("English twin missing its sections");
    if (!chinese.includes("## 用户主要请求与意图")) throw new Error("Chinese twin missing its sections");
  } finally {
    process.env.DSH_HANDOFF_TEMPLATE = pinned;
    fs.rmSync(SETTINGS, { force: true });
  }
});

test("switching language mid-session swaps the template without a restart", async () => {
  fs.rmSync(path.join(SANDBOX, "templates"), { recursive: true, force: true });
  writeLiveSettings({ uiLocale: "zh" });
  const pinned = process.env.DSH_HANDOFF_TEMPLATE;
  delete process.env.DSH_HANDOFF_TEMPLATE;
  try {
    const ctx = makeCtx({ totalTokens: 0 });
    const plugin = new HandoffCompaction(ctx, { contextWindowOverride: 40_000, dryRun: true, maxTokens: 4096 });
    // A Chinese install materialises the English twin at the same time: the
    // switch below only rewrites settings.json, it never rebuilds this engine,
    // so a missing twin would leave the settings card pointing at nothing.
    const templates = path.join(SANDBOX, "templates");
    if (!fs.existsSync(path.join(templates, "template.md"))) throw new Error("template.md not materialised at construction");
    if (!fs.existsSync(path.join(templates, "template.en.md"))) throw new Error("template.en.md not materialised at construction");
    const tails = [];
    const answer = (text) => async function* (options) {
      tails.push(options.messages.at(-1).content[0].text);
      yield { text };
    };
    ctx.llm.stream = answer(CHINESE_SUMMARY);
    await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, makeAgent());
    writeLiveSettings({ uiLocale: "en" });
    ctx.llm.stream = answer(ENGLISH_SUMMARY);
    await plugin.summarize({ messages: [{ role: "user", content: "OLD" }] }, makeAgent());
    if (!tails[0].includes("用户主要请求与意图")) throw new Error("first call was not Chinese");
    if (!tails[1].includes("Primary Request and Intent")) throw new Error("second call did not switch to English");
  } finally {
    process.env.DSH_HANDOFF_TEMPLATE = pinned;
    fs.rmSync(SETTINGS, { force: true });
  }
});

fs.rmSync(SETTINGS, { force: true });

let failed = 0;
for (const { name, fn } of cases) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (error) { failed += 1; console.log(`FAIL ${name}\n     ${error.message}`); }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exitCode = failed === 0 ? 0 : 1;
