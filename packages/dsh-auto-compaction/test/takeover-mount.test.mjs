import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mountTakeover, presetInventory, readTakenPresets } from "../lib/takeover-mount.js";

/* The host's registry publishes a preset's plugin list as a YAML string, so the
 * stub has to hand back the same shape or the test proves nothing. */
function loadYaml() {
  const here = createRequire(import.meta.url);
  try { return here("js-yaml"); } catch { /* fall through */ }
  const appData = process.env.APP_DATA
    ?? join(process.env.SystemDrive ?? "C:", "Users", process.env.USERNAME ?? process.env.USER ?? "", "AppData", "Roaming");
  return createRequire(join(appData, "dsh-desktop", "harness", "profiles", "web", "package.json"))("js-yaml");
}
const yaml = loadYaml();

const SANDBOX = mkdtempSync(join(tmpdir(), "dsh-ac-mount-"));
const PATCH = join(SANDBOX, "cordis.patch.yml");
process.env.DSH_HANDOFF_TAKEOVER_FILE = PATCH;

/* The row this package ships by hand; the managed block is appended beside it. */
const SHIPPED = [
  "# dsh-auto-compaction bundle patch.",
  "- insert:",
  "    - id: dsh-auto-compaction",
  "      name: dsh-auto-compaction",
  "",
].join("\n");

const compactionGroup = (providerName) => ({
  id: "compaction",
  name: "cordis:group",
  group: true,
  isolate: { compaction: true, toolResultPruner: true },
  config: [
    { id: providerName === null ? "other-row" : "compaction-basic", name: providerName ?? "@deepseek-ai/dsh-something" },
    { id: "command-compact", name: "@deepseek-ai/dsh-command-compact" },
  ],
});

const PRESETS = [
  { id: "standard", order: 1, label: "标准", plugins: [{ id: "provider", name: "@deepseek-ai/dsh-provider-openai" }, compactionGroup("@deepseek-ai/dsh-compaction-basic")] },
  { id: "minimal", order: 3, label: "极简", plugins: [compactionGroup("@deepseek-ai/dsh-compaction-basic")] },
  // A preset that declares no compaction group cannot be taken over.
  { id: "no-group", order: 9, label: "无压缩组", plugins: [{ id: "provider", name: "@deepseek-ai/dsh-provider-openai" }] },
];

function stubCtx(presets = PRESETS, { failGet = false } = {}) {
  const byId = new Map(presets.map((preset) => [preset.id, preset]));
  return {
    logger: { info() {}, warn() {} },
    get(name) {
      if (failGet || name !== "agentPresets") throw new Error(`unknown service ${name}`);
      return {
        // list(): display metadata only.
        list: async () => presets.map((preset) => ({
          id: preset.id,
          name: preset.label,
          order: preset.order,
          description: `预设 ${preset.id}`,
        })),
        // readDocument(): the plugin list published as YAML, beside metadata.
        readDocument: async (id) => {
          const preset = byId.get(id);
          return {
            agentPreset: preset.id,
            content: yaml.dump(preset.plugins, { noRefs: true, lineWidth: -1 }),
            name: preset.label,
            description: `预设 ${preset.id}`,
          };
        },
      };
    },
  };
}

const cases = [];
const test = (name, fn) => cases.push({ name, fn });

test("mounting writes one takeover row per takeable preset", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  const result = await mountTakeover(stubCtx());
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(result.taken, ["standard", "minimal"]);
  assert.deepEqual(result.skipped, ["no-group"]);
  const text = readFileSync(PATCH, "utf8");
  assert.ok(text.includes("- id: preset-standard"));
  assert.ok(text.includes("- id: preset-minimal"));
  assert.ok(!text.includes("preset-no-group"));
});

test("the hand-written row survives and the engine row carries its preset id", async () => {
  const text = readFileSync(PATCH, "utf8");
  assert.ok(text.startsWith("# dsh-auto-compaction bundle patch."), "the file header moved");
  assert.ok(text.includes("    - id: dsh-auto-compaction"), "the shipped insert row was lost");
  assert.ok(text.includes("presetId: standard"));
  assert.ok(text.includes("presetId: minimal"));
  assert.equal(text.split("# >>> handoff:takeover:begin").length, 2, "the managed block appears twice");
});

test("remounting does not touch the file again", async () => {
  const before = readFileSync(PATCH, "utf8");
  await mountTakeover(stubCtx());
  assert.equal(readFileSync(PATCH, "utf8"), before, "a second mount rewrote identical content");
});

test("a preset that gains a plugin in a later release keeps it", async () => {
  const grown = PRESETS.map((preset) => preset.id !== "standard" ? preset : {
    ...preset,
    plugins: [...preset.plugins, { id: "tool-new-in-release", name: "@deepseek-ai/dsh-tool-new" }],
  });
  await mountTakeover(stubCtx(grown));
  const text = readFileSync(PATCH, "utf8");
  assert.ok(text.includes("tool-new-in-release"), "the generated row dropped a plugin the preset gained");
  assert.ok(text.includes("presetId: standard"));
});

test("uninstalling leaves nothing behind: removing the block restores native rows", async () => {
  const text = readFileSync(PATCH, "utf8");
  const { BEGIN, END } = { BEGIN: "# >>> handoff:takeover:begin", END: "# <<< handoff:takeover:end" };
  const begin = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  assert.ok(begin > 0 && end > begin);
  // Uninstall deletes the whole package, so the only residue that could point
  // at the engine is inside this block.
  const withoutBlock = text.slice(0, begin) + text.slice(end + END.length);
  assert.ok(!withoutBlock.includes("dsh-auto-compaction-engine"), "the engine is referenced outside the managed block");
  assert.ok(withoutBlock.includes("- id: dsh-auto-compaction"), "the package's own mount row should remain for the live session");
});

test("readTakenPresets reports the covered ids", async () => {
  assert.deepEqual(await readTakenPresets(), ["standard", "minimal"]);
});

test("inventory: global scope makes every covered preset effective", async () => {
  const inventory = await presetInventory(stubCtx(), { scope: "global", presets: [], enabled: true });
  assert.equal(inventory.total, 3);
  assert.equal(inventory.covered, 2);
  assert.equal(inventory.effective, 2);
  const noGroup = inventory.presets.find((row) => row.id === "no-group");
  assert.equal(noGroup.covered, false);
  assert.equal(noGroup.effective, false);
});

test("inventory: preset scope with nothing selected leaves everything native", async () => {
  const inventory = await presetInventory(stubCtx(), { scope: "preset", presets: [], enabled: true });
  assert.equal(inventory.effective, 0);
  assert.equal(inventory.covered, 2);
});

test("inventory: preset scope selects only the checked presets", async () => {
  const inventory = await presetInventory(stubCtx(), { scope: "preset", presets: ["minimal"], enabled: true });
  assert.deepEqual(inventory.presets.filter((row) => row.effective).map((row) => row.id), ["minimal"]);
});

test("inventory: the switch off makes the takeover ineffective everywhere", async () => {
  const inventory = await presetInventory(stubCtx(), { scope: "global", presets: [], enabled: false });
  assert.equal(inventory.effective, 0);
  assert.equal(inventory.covered, 2);
});

test("an unreachable presets service leaves the patch file untouched", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  const result = await mountTakeover(stubCtx([], { failGet: true }));
  assert.equal(result.ok, false);
  assert.match(result.reason, /agentPresets/);
  assert.equal(readFileSync(PATCH, "utf8"), SHIPPED, "a failed mount rewrote the patch file");
});

test("a skipped preset is explained instead of silently dropped", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  const result = await mountTakeover(stubCtx());
  assert.match(result.reason, /no-group: 没有可接管的 compaction 组/);
});

test("a failed document read keeps the shipped rows instead of wiping them", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  await mountTakeover(stubCtx());
  const good = readFileSync(PATCH, "utf8");
  assert.ok(good.includes("preset-standard"), "the block was not written in the first place");

  const broken = {
    logger: { info() {}, warn() {} },
    get: () => ({
      list: async () => [{ id: "standard", name: "标准", order: 1 }],
      readDocument: async () => { throw new Error("agent-preset/not-found"); },
    }),
  };
  const result = await mountTakeover(broken);
  assert.equal(result.ok, false);
  assert.match(result.reason, /standard: agent-preset\/not-found/);
  assert.equal(readFileSync(PATCH, "utf8"), good, "a transient host failure rewrote the shipped rows");
});



test("readRowMaxTokens reads the cap from the shipped block only", async () => {
  const { readRowMaxTokens } = await import("../lib/takeover-mount.js");
  const { BLOCK_MARKERS } = await import("../../dsh-auto-compaction-engine/lib/takeover-rows.js");
  writeFileSync(PATCH, SHIPPED + [
    BLOCK_MARKERS.BEGIN,
    "- id: preset-standard",
    "  config:",
    "    plugins:",
    "      - id: compaction-basic",
    "        name: dsh-auto-compaction-engine",
    "        config: { thresholdRatio: 0.9, maxTokens: 12288 }",
    BLOCK_MARKERS.END,
    "",
  ].join("\n"), "utf8");
  assert.equal(await readRowMaxTokens(), 12288);
  writeFileSync(PATCH, SHIPPED, "utf8");
  assert.equal(await readRowMaxTokens(), undefined);
});

/* --- Boot race: the agentPresets roster is only complete after DSH's loader
 * has mounted every preset row. A plugin apply() runs much earlier than that. --- */

function presetService(presets) {
  const byId = new Map(presets.map((preset) => [preset.id, preset]));
  return {
    list: async () => presets.map((preset) => ({
      id: preset.id,
      name: preset.label,
      order: preset.order,
      description: `预设 ${preset.id}`,
    })),
    readDocument: async (id) => {
      const preset = byId.get(id);
      return { agentPreset: preset.id, content: yaml.dump(preset.plugins, { noRefs: true, lineWidth: -1 }) };
    },
  };
}

test("a roster still assembling at apply() waits for the loader and takes over every preset", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  let settled = false;
  let applyReturned = false;
  let awaitedAfterApply = false;
  const ctx = {
    logger: { info() {}, warn() {} },
    get(name) {
      if (name === "loader") {
        return {
          await: async () => {
            awaitedAfterApply = applyReturned;
            await new Promise((resolve) => setTimeout(resolve, 20));
            settled = true;
          },
        };
      }
      if (name === "agentPresets") {
        // Before the loader settles only one preset happens to be registered;
        // reading now would bake an incomplete takeover block forever.
        return presetService(settled ? PRESETS : PRESETS.filter((preset) => preset.id === "minimal"));
      }
      throw new Error(`unknown service ${name}`);
    },
  };
  const pending = mountTakeover(ctx);
  applyReturned = true;
  const result = await pending;
  assert.equal(awaitedAfterApply, true, "loader.await() ran inside apply(), which would deadlock on our own fiber");
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(result.taken, ["standard", "minimal"], "the partial pre-settle roster was written instead of the full one");
  assert.deepEqual(result.skipped, ["no-group"]);
  const text = readFileSync(PATCH, "utf8");
  assert.ok(text.includes("- id: preset-standard"));
  assert.ok(text.includes("- id: preset-minimal"));
});

test("a presets service that only activates after the loader settles is waited for", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  let ready = false;
  const ctx = {
    logger: { info() {}, warn() {} },
    get(name) {
      if (name === "loader") return { await: async () => { ready = true; } };
      if (name === "agentPresets") return ready ? presetService(PRESETS) : undefined;
      throw new Error(`unknown service ${name}`);
    },
  };
  const result = await mountTakeover(ctx);
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(result.taken, ["standard", "minimal"]);
});

test("an empty roster right after settling is re-read instead of wiping the block", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  let calls = 0;
  const ctx = {
    logger: { info() {}, warn() {} },
    get(name) {
      if (name === "loader") return { await: async () => {} };
      if (name === "agentPresets") {
        calls += 1;
        return presetService(calls === 1 ? [] : PRESETS);
      }
      throw new Error(`unknown service ${name}`);
    },
  };
  const result = await mountTakeover(ctx);
  assert.equal(result.ok, true, result.reason);
  assert.ok(calls >= 2, "the empty first read should have been retried");
  assert.deepEqual(result.taken, ["standard", "minimal"]);
});

test("a failing loader.await() still falls back to reading the roster", async () => {
  writeFileSync(PATCH, SHIPPED, "utf8");
  const ctx = {
    logger: { info() {}, warn() {} },
    get(name) {
      if (name === "loader") return { await: async () => { throw new Error("loader busy"); } };
      if (name === "agentPresets") return presetService(PRESETS);
      throw new Error(`unknown service ${name}`);
    },
  };
  const result = await mountTakeover(ctx);
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(result.taken, ["standard", "minimal"]);
});



let failed = 0;
for (const { name, fn } of cases) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (error) { failed += 1; console.log(`FAIL ${name}\n     ${error.message}`); }
}
rmSync(SANDBOX, { recursive: true, force: true });
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exitCode = failed === 0 ? 0 : 1;
