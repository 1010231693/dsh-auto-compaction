/**
 * Mount the takeover, in this package's own patch file.
 *
 * The rows that hand compaction over to this plugin live in the bundle patch
 * shipped inside the package, because that is the only place uninstalling
 * removes them automatically: DSH's uninstall neither clears nor refuses
 * config-replacement rows in a user's own patch, so writing them there would
 * leave a preset pointing at a package that no longer exists — a broken
 * compaction setup the user cannot see. Writing here costs nothing on removal.
 *
 * Rows are generated from the live preset definitions rather than baked in, so
 * a preset that gains a tool in a later DSH release keeps it. The generator
 * lives in the engine package and is loaded lazily: DSH's host module fallback
 * cannot resolve a linked package's subpath from here, and a top-level import
 * blocks startup.
 */
import { createRequire } from "node:module";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const requireFromHere = createRequire(import.meta.url);

/** How long to wait for DSH's loader tree to finish mounting before reading the roster. */
const SETTLE_TIMEOUT_MS = 20000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolve after `promise` settles or after `ms`, whichever comes first. */
function settlesWithin(promise, ms) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
    if (typeof timer?.unref === "function") timer.unref();
  });
  return Promise.race([
    Promise.resolve(promise).then(() => true, () => false),
    timeout,
  ]).finally(() => clearTimeout(timer));
}

/**
 * Read a service without the inject requirement, surviving a guarded proxy.
 * `strict` follows Cordis: true only returns implementations whose providing
 * fiber is active, false also exposes one that is still activating.
 */
function readService(ctx, name, strict = true) {
  try {
    return typeof ctx?.get === "function" ? ctx.get(name, strict) ?? undefined : undefined;
  } catch {
    return undefined;
  }
}

/** The patch file this package is mounted from. */
function patchFile() {
  const override = process.env.DSH_HANDOFF_TAKEOVER_FILE;
  if (typeof override === "string" && override.trim().length > 0) return override.trim();
  return join(dirname(requireFromHere.resolve("../package.json")), "cordis.patch.yml");
}

/**
 * Load the row generator without importing the engine package statically.
 * @returns the module, or undefined when it cannot be resolved.
 */
async function loadGenerator() {
  // Dynamic import rather than createRequire: the generator is ESM. Installed,
  // the engine sits beside this package in the same node_modules and publishes
  // ./lib/*; in development it is the monorepo sibling, since the workspace
  // installs nothing and everything runs through junctions.
  for (const attempt of [
    () => import("dsh-auto-compaction-engine/lib/takeover-rows.js"),
    () => import("../../dsh-auto-compaction-engine/lib/takeover-rows.js"),
  ]) {
    try {
      return await attempt();
    } catch { /* try the next location */ }
  }
  return undefined;
}

/**
 * Ask DSH which agent presets exist and what each one currently declares.
 *
 * `list()` publishes the display metadata ({id, name, description, order,
 * broken?}) and `readDocument()` the plugin list as a YAML string; a preset's
 * config is exactly `{id, name, description, order, plugins}`, so the two
 * together are the whole definition and nothing here is guessed.
 */
/** The built-in preset declaration this DSH installation ships, if any. */
function shippedPresetFile(id) {
  const installDir = process.env.DSH_INSTALL_DIR;
  if (typeof installDir !== "string" || installDir.trim().length === 0) return undefined;
  return join(dirname(installDir), "dsh-web-app", "presets", `${id}.patch.yml`);
}

/**
 * Pristine plugins of a built-in preset in the running DSH.
 *
 * A preset whose live definition already names this plugin's engine is one this
 * plugin wrote earlier, and that definition can only describe the DSH version it
 * was generated on: reading it again would freeze the takeover block forever.
 * The shipped declaration is the source of truth for built-in presets; custom
 * and third-party presets ship no such file and keep the live definition.
 */
function shippedPlugins(generator, id) {
  if (typeof generator.parsePresetDeclaration !== "function") return undefined;
  const file = shippedPresetFile(id);
  if (file === undefined) return undefined;
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
  const parsed = generator.parsePresetDeclaration(text, id);
  return Array.isArray(parsed.plugins) ? parsed.plugins : undefined;
}
async function readPresets(ctx, generator) {
  const service = readService(ctx, "agentPresets");
  if (service === undefined || typeof service.list !== "function") {
    return { presets: [], failures: [], reason: "agentPresets service has no list()" };
  }
  if (generator === undefined) {
    return { presets: [], failures: [], reason: "row generator not resolvable" };
  }
  let listed;
  try {
    listed = await service.list();
  } catch (error) {
    return { presets: [], failures: [], reason: `list() failed: ${error instanceof Error ? error.message : String(error)}` };
  }
  const entries = Array.isArray(listed) ? listed : Array.isArray(listed?.presets) ? listed.presets : [];
  const presets = [];
  const failures = [];
  for (const entry of entries) {
    const id = typeof entry?.id === "string" && entry.id.length > 0 ? entry.id : undefined;
    if (id === undefined) continue;
    let document;
    try {
      document = typeof service.readDocument === "function" ? await service.readDocument(id) : undefined;
    } catch (error) {
      failures.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const parsed = generator.parsePlugins(document?.content);
    if (parsed.plugins === undefined) {
      failures.push(`${id}: ${parsed.reason}`);
      continue;
    }
    const config = { id };
    for (const key of ["name", "description", "order"]) {
      if (entry[key] !== undefined) config[key] = entry[key];
    }
    /* A live definition that already names our engine is the block we wrote
     * earlier; refresh it from the shipped declaration so a DSH upgrade's added
     * or removed tools reach the block instead of being frozen out of it. */
    const engineName = process.env.DSH_HANDOFF_ENGINE_NAME ?? "dsh-auto-compaction-engine";
    const liveProvider = generator.compactionProvider?.({ id, plugins: parsed.plugins })?.name ?? "";
    const pristine = liveProvider === engineName ? shippedPlugins(generator, id) : undefined;
    config.plugins = pristine ?? parsed.plugins;
    presets.push({
      id,
      config,
      label: typeof entry.name === "string" && entry.name.length > 0 ? entry.name : id,
      // What the composition actually registers, and whether it failed to.
      provider: generator.compactionProvider?.(config)?.name ?? "",
      broken: typeof entry.broken === "string" ? entry.broken : "",
    });
  }
  return { presets, failures };
}

/**
 * Read the preset roster only once DSH has finished composing it.
 *
 * A profile bundle plugin's `apply()` runs as soon as its module is imported,
 * while `@deepseek-ai/dsh-agent-preset` rows only register after they get the
 * `agentPresets` service and finish mounting their child plugins. Reading the
 * registry during apply therefore sees a partial roster — sometimes none,
 * sometimes only whichever preset happened to finish first — and writing a
 * takeover block from that snapshot leaves every other preset on native
 * compaction. Waiting for the loader tree to settle (no pending imports or
 * lifecycle tasks) is what makes the roster complete and deterministic.
 *
 * `loader.await()` must not run inside this plugin's own activation, or it
 * would wait for itself; yielding to a macrotask first lets `apply()` return
 * and our fiber settle. Hosts without a loader (tests, older runtimes) fall
 * back to a single direct read.
 */
async function readSettledPresets(ctx, generator, { timeoutMs = SETTLE_TIMEOUT_MS } = {}) {
  const loader = readService(ctx, "loader", false);
  const canWait = loader !== undefined && typeof loader.await === "function";
  if (!canWait) return await readPresets(ctx, generator);
  await sleep(0);
  let settled = false;
  try {
    settled = await settlesWithin(loader.await(), timeoutMs);
  } catch { /* fall through to the bounded re-reads below */ }
  let result = await readPresets(ctx, generator);
  // The settled tree normally exposes the complete roster at once. If it was
  // still assembling (or the wait timed out), give it a moment instead of
  // baking a half-read roster into the block.
  const delays = settled ? [100, 300, 900] : [200, 500, 1000, 2000];
  for (const delay of delays) {
    if (result.presets.length > 0 && result.failures.length === 0) break;
    await sleep(delay);
    result = await readPresets(ctx, generator);
  }
  return result;
}

/** Write the managed block, atomically, only when it actually changed. */
function writeBlock(text, file) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, text, "utf8");
  renameSync(tmp, file);
}

/**
 * Regenerate the takeover rows at activation.
 *
 * @returns {ok, file, taken, skipped, reason} for the log and the settings page.
 */
export async function mountTakeover(ctx) {
  const generator = await loadGenerator();
  if (generator === undefined) {
    return { ok: false, reason: "row generator not resolvable", taken: [], skipped: [] };
  }
  const file = patchFile();
  let current = "";
  try {
    current = readFileSync(file, "utf8");
  } catch {
    current = "";
  }

  const { presets, failures = [], reason = "" } = await readSettledPresets(ctx, generator);
  if (presets.length === 0) {
    // Nothing could be read: leave the file as it is rather than wiping the
    // shipped rows on a transient host failure.
    return { ok: false, file, taken: [], skipped: [], reason: reason || failures[0] || "no presets declared" };
  }

  /* 自愈：已经组合失败的预设不参与接管，否则把当前（已损坏的）定义再烤一遍，
   * 只会永远坏下去。把它从托管块里拿掉、交回官方声明，下一次启动组合正常后
   * 再被接管。见 lib/takeover-mount.js 的 readPresets()/broken 字段。 */
  const brokenPresetIds = presets.filter((preset) => typeof preset.broken === "string" && preset.broken.length > 0).map((preset) => preset.id);
  const healthyPresets = presets.filter((preset) => !brokenPresetIds.includes(preset.id));
  const engineName = process.env.DSH_HANDOFF_ENGINE_NAME ?? "dsh-auto-compaction-engine";
  const rows = generator.takeoverRows(healthyPresets, { engineName });
  const taken = rows.map((row) => String(row.id).replace(/^preset-/, ""));
  const skipped = presets.map((preset) => preset.id).filter((id) => !taken.includes(id));
  /* Written rows and effective rows are different facts: the composition reads
   * the patch at startup, so rows first written by this activation only take
   * effect next boot. Reporting both is what keeps the settings page honest. */
  const mounted = presets.filter((preset) => preset.provider === engineName).map((preset) => preset.id);
  const broken = presets.filter((preset) => preset.broken).map((preset) => `${preset.id}: ${preset.broken}`);
  /* Saying which presets were left out and why is the difference between an
   * honest "not taken over" and a silent one. */
  const skippedReasons = presets
    .filter((preset) => !taken.includes(preset.id))
    .map((preset) => {
      const unsupported = generator.findUnsupported?.(preset.config ?? {});
      return `${preset.id}: ${unsupported ? `含无法原样重写的值（${unsupported}）` : "没有可接管的 compaction 组"}`;
    });
  const notes = [];
  if (failures.length > 0) notes.push(`unreadable: ${failures.join("; ")}`);
  if (skippedReasons.length > 0) notes.push(`skipped: ${skippedReasons.join("; ")}`);
  if (broken.length > 0) notes.push(`broken: ${broken.join("; ")}`);
  const block = generator.renderBlock(rows);

  // Nothing to take over and nothing recorded before: leave the shipped file
  // alone rather than appending an empty block.
  if (rows.length === 0 && !current.includes(generator.BLOCK_MARKERS.BEGIN)) {
    return { ok: true, file, taken: [], skipped, mounted, broken, reason: notes.join(" | ") };
  }
  if (generator.needsRewrite(current, block)) {
    try {
      writeBlock(generator.mergeBlock(current, block), file);
      ctx.logger?.info?.(`[handoff-ui] takeover rows written to ${file} (${taken.length} preset(s))`);
    } catch (error) {
      return {
        ok: false, file, taken, skipped,
        reason: `patch write failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
  return { ok: true, file, taken, skipped, mounted, broken, reason: notes.join(" | ") };
}

/** The summary cap the shipped takeover rows carry; the settings page default. */
export async function readRowMaxTokens() {
  const generator = await loadGenerator();
  if (generator === undefined) return undefined;
  let text = "";
  try {
    text = readFileSync(patchFile(), "utf8");
  } catch {
    return undefined;
  }
  const { BEGIN, END } = generator.BLOCK_MARKERS;
  const begin = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (begin < 0 || end < 0 || end < begin) return undefined;
  // Only the engine row inside our own generated block carries maxTokens.
  const match = text.slice(begin + BEGIN.length, end).match(/maxTokens:\s*(\d+)/);
  return match === null ? undefined : Number(match[1]);
}

/** Which presets the shipped block currently covers. */
export async function readTakenPresets() {
  const generator = await loadGenerator();
  const file = patchFile();
  if (generator === undefined) return [];
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const { BEGIN, END } = generator.BLOCK_MARKERS;
  const begin = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (begin < 0 || end < 0 || end < begin) return [];
  return [...text.slice(begin + BEGIN.length, end).matchAll(/^-\s+id:\s*preset-(\S+)/gm)].map((m) => m[1]);
}

/**
 * Everything the settings page needs to answer "who compacts each preset".
 *
 * `covered` is what the block in this package's patch reaches; `effective` adds
 * the runtime gates the engine applies per preset (the switch and the scope).
 */
export async function presetInventory(ctx, settings = {}) {
  const generator = await loadGenerator();
  const covered = new Set(await readTakenPresets());
  const { presets, failures = [], reason = "" } = await readSettledPresets(ctx, generator);
  const selected = new Set(Array.isArray(settings.presets) ? settings.presets : []);
  const global = settings.scope !== "preset";
  const enabled = settings.enabled !== false;
  const rows = presets.map((preset) => {
    const isCovered = covered.has(preset.id);
    const isSelected = global ? isCovered : isCovered && selected.has(preset.id);
    return {
      id: preset.id,
      label: typeof preset.label === "string" ? preset.label : undefined,
      covered: isCovered,
      selected: isSelected,
      effective: isSelected && enabled,
      // Whether this boot's composition already registers our provider; a row
      // written during this activation only shows up here after a restart.
      mounted: preset.provider === (process.env.DSH_HANDOFF_ENGINE_NAME ?? "dsh-auto-compaction-engine"),
      broken: preset.broken || undefined,
    };
  });
  return {
    presets: rows,
    total: rows.length,
    covered: rows.filter((row) => row.covered).length,
    mounted: rows.filter((row) => row.mounted).length,
    effective: rows.filter((row) => row.effective).length,
    reason: reason || (failures.length > 0 ? `unreadable: ${failures.join("; ")}` : ""),
  };
}
