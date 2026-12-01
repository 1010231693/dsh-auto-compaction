/**
 * dsh-auto-compaction — node half (bundle).
 *
 * Registers no service (so it can be mounted alongside the engine without any
 * risk of a duplicate `ctx.compaction`). Its only job is to mirror its own
 * configuration into the sidecar file the engine reads on every decision:
 *
 *   %USERPROFILE%\.dsh-handoff-compaction\settings.json
 *
 * Writing on every (re)load is what makes a settings save take effect live:
 * DSH reloads this plugin, this function runs, the engine picks the file up at
 * its next idle check.
 */
import z from "@deepseek-ai/schemastery";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { execFile, spawn } from "node:child_process";
import { mountTakeover, presetInventory, readRowMaxTokens } from "./takeover-mount.js";
import { installRootAutoGuard } from "./root-auto-guard.js";
import { normalizeTimelinePosition, normalizeTimelineStyle } from "./timeline-prefs.js";

export const name = "dsh-auto-compaction";
export const inject = [];

export const Config = z.object({
  enabled: z.boolean().default(true),
  thresholdRatio: z.number().default(90),
  scopePreset: z.boolean().default(false),
  presets: z.string().default(""),
  templateFile: z.string().default(""),
  openTemplate: z.string().default(""),
  displayStyle: z.string().default("orbit"),
  timelineEnabled: z.boolean().default(true),
  timelinePosition: z.string().default("chat"),
  timelineStyle: z.string().default("ember"),
});

const DIR = join(homedir(), ".dsh-handoff-compaction");
const SETTINGS_FILE = join(DIR, "settings.json");
// One template file per UI language; `template.md` stays the Chinese one so an
// existing customised file keeps working, `template.en.md` is its English twin.
const TEMPLATE_FILE = join(DIR, "template.md");
const TEMPLATE_FILE_EN = join(DIR, "template.en.md");
const UI_LOG = join(DIR, "ui.log");
const STATUS_DIR = process.env.DSH_HANDOFF_STATUS_DIR || join(DIR, "status");
const HISTORY_DIR = process.env.DSH_HANDOFF_HISTORY_DIR || join(DIR, "history");
const STATUS_SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Read the engine's per-session status sidecar without importing the engine
 * package: DSH's host module fallback cannot resolve a linked package from the
 * UI package's real path, and a top-level import here blocks startup.
 */
function readStatus(sessionId) {
  if (typeof sessionId !== "string" || !STATUS_SESSION_ID.test(sessionId)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(join(STATUS_DIR, sessionId + ".json"), "utf8"));
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}
const requireFromUi = createRequire(import.meta.url);

/**
 * Read the append-only compaction history. Same shape the engine writes, read
 * here rather than imported: a top-level engine import blocks DSH startup.
 * Torn or unreadable lines are skipped individually.
 */
function readHistory(sessionId, limit) {
  if (typeof sessionId !== "string" || !STATUS_SESSION_ID.test(sessionId)) return [];
  const cap = Number.isFinite(limit) && limit > 0 ? Math.min(Math.floor(limit), 200) : 100;
  try {
    const lines = readFileSync(join(HISTORY_DIR, sessionId + ".jsonl"), "utf8")
      .split(/\r?\n/).filter((line) => line.trim().length > 0);
    const events = [];
    for (const line of lines.slice(-cap)) {
      try {
        const parsed = JSON.parse(line);
        if (parsed !== null && typeof parsed === "object") events.push(parsed);
      } catch { /* skip torn line */ }
    }
    events.sort((a, b) => Number(a.startedAt ?? 0) - Number(b.startedAt ?? 0));
    return events;
  } catch {
    return [];
  }
}

function trace(message) {
  try { mkdirSync(DIR, { recursive: true }); appendFileSync(UI_LOG, new Date().toISOString() + " " + message + String.fromCharCode(10), "utf8"); } catch { /* ignore */ }
}

let lastOpenRequest = "";

const DISPLAY_STYLES = new Set(["orbit", "strip", "ring", "topbar", "corner"]);
const MIN_SUMMARY_TOKENS = 8192;
const MIN_MID_TASK_TRIGGER = 20000;
const FALLBACK_SUMMARY_TOKENS = 20000;
const DOC_FONT_MIN = 10;
const DOC_FONT_MAX = 24;
const DOC_FONT_DEFAULT = 12;

function normalizeDisplayStyle(value) {
  return typeof value === "string" && DISPLAY_STYLES.has(value) ? value : "orbit";
}

/** Handoff document font size (px): UI-only, persisted so the choice survives restarts. */
function normalizeDocFontSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size)) return DOC_FONT_DEFAULT;
  return Math.max(DOC_FONT_MIN, Math.min(DOC_FONT_MAX, Math.round(size)));
}

/**
 * UI language reported by the client half (`ctx.locale`). The engine and this
 * card are both node-side, so the choice travels through settings.json; an
 * unknown or missing value means "Chinese", the only language that existed
 * before the switch, and it is what a headless install keeps using.
 *
 * Only two summary templates ship (Chinese and English), so the eight UI
 * languages collapse to a template choice: Chinese -> Chinese, everything
 * else -> English. This keeps the engine package unchanged while giving every
 * non-Chinese interface an English summary instruction instead of a Chinese one.
 */
function normalizeUiLocale(value) {
  const text = typeof value === "string" ? value.trim().toLowerCase().replace(/_/g, "-") : "";
  if (!text) return "";
  const primary = text.split("-")[0];
  if (primary === "zh") return "zh";
  if (["en", "ja", "es", "fr", "de", "ru", "pt"].includes(primary)) return "en";
  return "";
}

/** The template actually read by the engine: explicit config wins. */
function effectiveTemplateFile(locale, configured) {
  const text = String(configured ?? "").trim();
  if (text.length > 0) return text;
  return locale === "en" ? TEMPLATE_FILE_EN : TEMPLATE_FILE;
}

function normalize(config) {
  const raw = Number(config.thresholdRatio ?? 90);
  const pct = Number.isFinite(raw) ? Math.max(1, Math.min(100, raw)) : 90;
  return {
    enabled: config.enabled !== false,
    thresholdRatio: pct / 100,
    scope: config.scopePreset === true ? "preset" : "global",
    presets: String(config.presets ?? "")
      .split(/[,，\s]+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0),
    templateFile: String(config.templateFile ?? "").trim(),
    displayStyle: normalizeDisplayStyle(config.displayStyle),
    timelineEnabled: config.timelineEnabled !== false,
    timelinePosition: normalizeTimelinePosition(config.timelinePosition),
    timelineStyle: normalizeTimelineStyle(config.timelineStyle),
  };
}

function writeSettings(ctx, settings) {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + "\n", "utf8");
    ctx.logger?.info?.(`[handoff-ui] settings -> ${SETTINGS_FILE} (${JSON.stringify(settings)})`);
  } catch (error) {
    ctx.logger?.warn?.(`[handoff-ui] settings write failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function launch(ctx, label, command, args) {
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore", windowsHide: false });
    child.on("error", (error) => {
      trace("spawn error " + label + " (" + command + "): " + (error instanceof Error ? error.message : String(error)));
      ctx.logger?.warn?.(`[handoff-ui] ${label} failed: ${error instanceof Error ? error.message : String(error)}`);
    });
    child.on("spawn", () => trace("spawned " + label + " (" + command + ")"));
    child.unref();
    return true;
  } catch (error) {
    trace("spawn threw " + label + ": " + (error instanceof Error ? error.message : String(error)));
    return false;
  }
}

async function handleOpen(ctx, request, target) {
  const trimmed = String(request ?? "").trim();
  if (trimmed === "" || trimmed === lastOpenRequest) return { ok: true, value: { skipped: true } };
  lastOpenRequest = trimmed;
  const mode = trimmed.startsWith("folder") ? "folder" : "file";
  const root = process.env.SystemRoot || "C:\\Windows";
  const explorerPath = join(root, "explorer.exe");
  const explorer = existsSync(explorerPath) ? explorerPath : "explorer.exe";

  trace("open requested mode=" + mode + " target=" + target + " explorer=" + explorer);
  if (!existsSync(target)) {
    const message = "file not found: " + target;
    trace("open failed: " + message);
    return { ok: false, error: { code: "auto-compaction/open-missing", message } };
  }

  // Launch through the existing Explorer shell. DSH's host runs plugin
  // children in a job object; cmd/PowerShell descendants are killed with the
  // request, while Explorer hands the file to the shell and exits.
  const args = mode === "folder" ? ["/select," + target] : [target];
  const ok = launch(ctx, mode + "/explorer", explorer, args);
  return ok
    ? { ok: true, value: { mode, target, opener: "explorer" } }
    : { ok: false, error: { code: "auto-compaction/open-failed", message: "explorer failed to start" } };
}

function scopeScriptPath() {
  try {
    const entry = requireFromUi.resolve("dsh-auto-compaction-engine");
    return join(dirname(entry), "..", "scripts", "preset-scope.mjs");
  } catch {
    return join(homedir(), ".dsh-local-pkgs", "dsh-auto-compaction-engine", "scripts", "preset-scope.mjs");
  }
}

function execSwitchOnce(command, env, script, action) {
  return new Promise((resolve, reject) => {
    execFile(command, [script, action], { timeout: 6000, windowsHide: true, env }, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

/**
 * Run one preset-scope action. `node` is the normal path; the Electron binary
 * with ELECTRON_RUN_AS_NODE is the fallback when the host has no node on PATH.
 */
async function runScope(action) {
  const script = scopeScriptPath();
  if (!existsSync(script)) {
    const message = "preset-scope.mjs not found: " + script;
    trace("scope " + action + " failed: " + message);
    return { ok: false, message };
  }
  const explicit = process.env.DSH_NODE;
  const attempts = typeof explicit === "string" && explicit.trim().length > 0
    ? [{ command: explicit.trim(), env: process.env }]
    : [
      { command: "node", env: process.env },
      { command: process.execPath, env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } },
    ];
  let lastError;
  for (const attempt of attempts) {
    try {
      const result = await execSwitchOnce(attempt.command, attempt.env, script, action);
      const output = `${result.stdout ?? ""}`.trim();
      const noise = `${result.stderr ?? ""}`.trim();
      trace("scope " + action + " ok" + (output ? " | " + output : "") + (noise ? " | " + noise : ""));
      return { ok: true, output, noise };
    } catch (error) {
      lastError = error;
      if (error?.code !== "ENOENT") break;
    }
  }
  const output = `${lastError?.stdout ?? ""}${lastError?.stderr ?? ""}`.trim();
  const message = (lastError?.message ?? String(lastError)) + (output ? "\n" + output : "");
  trace("scope " + action + " failed: " + message);
  return { ok: false, message };
}

/**
 * Hand compaction back where the old mechanism left it.
 *
 * Up to 0.2.x the takeover was written into the user's own preset files plus a
 * root-level guard in the profile patch. Those rows now live inside this
 * package, so a leftover switch would mount two providers in the same realm and
 * DSH would refuse to start. Detection goes through the script's own read-only
 * report rather than a second YAML parser; the revert runs once and is recorded
 * so later boots skip the subprocess entirely.
 */
async function revertLegacyTakeover(ctx) {
  const settings = readSettings();
  if (settings?.legacyRevertedAt !== undefined) return { reverted: false, skipped: "already" };
  const state = await runScope("state");
  if (!state.ok) return { reverted: false, reason: state.message };
  const line = String(state.output ?? "").split(/\r?\n/).filter(Boolean).pop() ?? "";
  let value;
  try {
    value = JSON.parse(line);
  } catch {
    return { reverted: false, reason: "unreadable legacy state" };
  }
  const legacy = Number(value?.taken) > 0 || value?.rootGuard === "off";
  if (!legacy) return { reverted: false, legacy: false };

  const disabled = await runScope("disable");
  if (!disabled.ok) return { reverted: false, reason: disabled.message };

  writeSettings(ctx, { ...settings, legacyRevertedAt: new Date().toISOString() });
  trace(`legacy takeover reverted: taken=${value?.taken}/${value?.total} rootGuard=${value?.rootGuard}`);
  ctx.logger?.info?.("[handoff-ui] 旧版接管残留已恢复为原生压缩（预设文件与根级守卫）");
  return { reverted: true, taken: value?.taken, total: value?.total };
}

const CHANNEL = "/dsh-auto-compaction";

function readSettings() {
  try {
    const parsed = JSON.parse(readFileSync(SETTINGS_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function sanitize(payload) {
  const pct = Number(payload?.thresholdRatio);
  const ratio = Number.isFinite(pct) ? Math.max(1, Math.min(100, pct)) : 90;
  const presets = Array.isArray(payload?.presets)
    ? payload.presets.filter((v) => typeof v === "string" && v.trim().length > 0)
    : String(payload?.presets ?? "").split(/[,，s]+/).filter((v) => v.trim().length > 0);
  const cap = Number(payload?.summaryMaxTokens);
  const next = {
    enabled: payload?.enabled !== false,
    thresholdRatio: ratio / 100,
    scope: payload?.scope === "preset" ? "preset" : "global",
    presets,
    templateFile: String(payload?.templateFile ?? "").trim(),
    displayStyle: normalizeDisplayStyle(payload?.displayStyle),
    timelineEnabled: payload?.timelineEnabled !== false,
    timelinePosition: normalizeTimelinePosition(payload?.timelinePosition),
    timelineStyle: normalizeTimelineStyle(payload?.timelineStyle),
    midTaskEnabled: payload?.midTaskEnabled === true,
    suppressFailureHint: payload?.suppressFailureHint === true,
  };
  const locale = normalizeUiLocale(payload?.uiLocale);
  if (locale) next.uiLocale = locale;
  // Absent/blank means "follow the row default", so the key is dropped rather
  // than pinning a number that would outlive a future row change.
  if (Number.isInteger(cap) && cap >= MIN_SUMMARY_TOKENS) next.summaryMaxTokens = cap;
  // The engine clamps this to the live model window; the floor matches the
  // settings page so a hand-edited smaller value cannot make it a no-op.
  const midTokens = Number(payload?.midTaskTriggerTokens);
  if (Number.isInteger(midTokens) && midTokens >= MIN_MID_TASK_TRIGGER) next.midTaskTriggerTokens = midTokens;
  const clearedAt = Number(payload?.hintClearedAt);
  if (Number.isFinite(clearedAt) && clearedAt > 0) next.hintClearedAt = Math.floor(clearedAt);
  if (payload?.docFontSize !== undefined) next.docFontSize = normalizeDocFontSize(payload.docFontSize);
  return next;
}

/** Stored settings in the shape sanitize() expects (ratio as percent). */
function settingsPayload(stored) {
  return {
    enabled: stored?.enabled !== false,
    thresholdRatio: (Number(stored?.thresholdRatio) || 0.9) * 100,
    scope: stored?.scope,
    presets: stored?.presets,
    templateFile: stored?.templateFile,
    displayStyle: stored?.displayStyle,
    timelineEnabled: stored?.timelineEnabled,
    timelinePosition: stored?.timelinePosition,
    timelineStyle: stored?.timelineStyle,
    summaryMaxTokens: stored?.summaryMaxTokens,
    midTaskEnabled: stored?.midTaskEnabled,
    midTaskTriggerTokens: stored?.midTaskTriggerTokens,
    suppressFailureHint: stored?.suppressFailureHint,
    hintClearedAt: stored?.hintClearedAt,
    docFontSize: stored?.docFontSize,
    uiLocale: stored?.uiLocale,
  };
}

/**
 * One shape for every RPC reply that carries settings: normalized fields plus
 * the locale-derived template paths the page shows but never stores back.
 */
async function settingsView(stored) {
  const value = stored ?? {};
  const locale = normalizeUiLocale(value.uiLocale) || "zh";
  return {
    ...value,
    enabled: value.enabled !== false,
    displayStyle: normalizeDisplayStyle(value.displayStyle),
    timelineEnabled: value.timelineEnabled !== false,
    timelinePosition: normalizeTimelinePosition(value.timelinePosition),
    timelineStyle: normalizeTimelineStyle(value.timelineStyle),
    docFontSize: normalizeDocFontSize(value.docFontSize),
    uiLocale: locale,
    // `templateFile` stays whatever the user typed (empty = follow the UI
    // language); these two derived paths are what the engine actually reads.
    activeTemplateFile: effectiveTemplateFile(locale, value.templateFile),
    defaultTemplate: effectiveTemplateFile(locale, ""),
    defaultSummaryMaxTokens: (await readRowMaxTokens()) ?? FALLBACK_SUMMARY_TOKENS,
  };
}

export function apply(ctx, config = {}) {
  const seeded = normalize(config);
  if (readSettings() === undefined) writeSettings(ctx, seeded);
  // Takeover rows are regenerated from the live preset definitions on every
  // load, into this package's own patch file. Nothing here depends on the
  // user's scope selection: an unselected preset is handled by the engine
  // delegating to the stock one, so installing is enough to take over and
  // uninstalling is enough to hand compaction back.
  void (async () => {
    const legacy = await revertLegacyTakeover(ctx);
    if (legacy.reverted) trace("legacy takeover reverted before mounting");
    else if (legacy.reason) trace("legacy takeover check skipped: " + legacy.reason);
    return mountTakeover(ctx);
  })().then((result) => {
    trace(`takeover mount ${result.ok ? "ok" : "failed"} taken=${result.taken?.join(",") ?? "-"} mounted=${result.mounted?.join(",") ?? "-"} skipped=${result.skipped?.join(",") ?? "-"} ${result.reason ?? ""}`);
  }).catch((error) => {
    trace("takeover mount threw: " + (error instanceof Error ? error.message : String(error)));
    ctx.logger?.warn?.(`[handoff-ui] takeover mount failed: ${error instanceof Error ? error.message : String(error)}`);
  });
  const initialTemplate = effectiveTemplateFile(readSettings()?.uiLocale === "en" ? "en" : "zh", seeded.templateFile);
  void handleOpen(ctx, config.openTemplate, initialTemplate).catch((error) => {
    ctx.logger?.warn?.(`[handoff-ui] openTemplate failed: ${error instanceof Error ? error.message : String(error)}`);
  });

  // The profile root may keep its own stock compaction row, whose automatic
  // triggers hear every session and compact mid-turn before our idle gate.
  // Silencing that instance while the plugin is enabled is what makes the
  // takeover hold for sessions of every preset; the settings switch restores
  // it live, and dispose (disable/uninstall) unwraps it.
  ctx.inject(["compaction"], (scope) => {
    try {
      const service = scope.compaction ?? scope.root?.compaction;
      const guard = installRootAutoGuard(service, () => readSettings()?.enabled !== false, (message) => trace(message));
      if (guard.guarded) trace("root auto compaction guard installed");
      scope.effect(() => guard.dispose, "auto-compaction root guard");
    } catch (error) {
      trace("root auto guard failed: " + (error instanceof Error ? error.message : String(error)));
    }
  });

  /* One dispatcher for the settings endpoints, shared by both host transports.
   * Old DSH exposes `connection.rpc.call/handle`; new DSH bridges plugin calls
   * through `connection.fetch.register` + browser `fetch('./api/...')`. Both
   * transports carry the same JSON `{ok, value}` / `{ok:false, error}` shape,
   * so the business logic below stays identical — we only mount two shells. */
  async function dispatch(endpoint, payload) {
    try {
      if (endpoint === "status") {
        // A switched-off plugin leaves no live status behind; hide any
        // sidecar left over from a compaction that ran before the switch.
        if (readSettings()?.enabled === false) return { ok: true, value: null };
        return { ok: true, value: readStatus(String(payload?.sessionId ?? "")) ?? null };
      }
      if (endpoint === "history") {
        const sessionId = String(payload?.sessionId ?? "");
        return {
          ok: true,
          value: { sessionId, events: readHistory(sessionId, Number(payload?.limit)) },
        };
      }
      if (endpoint === "get") {
        return { ok: true, value: await settingsView(readSettings() ?? seeded) };
      }
      if (endpoint === "set") {
        // The settings page owns every field except the document font size
        // and the UI locale, which are adjusted elsewhere; carrying the
        // stored values keeps a save from silently resetting them.
        const next = sanitize({ ...settingsPayload(readSettings() ?? {}), ...payload });
        trace("set " + JSON.stringify(next));
        writeSettings(ctx, next);
        // No rewriting of preset files: the engine applies the switch and
        // the scope per preset at decision time, so a save is live at the
        // next idle check and uninstalling still leaves nothing behind.
        return { ok: true, value: await settingsView(next) };
      }
      if (endpoint === "pref") {
        // Single-field UI preference (the document font size and the UI
        // language), merged into the stored settings so it survives a
        // restart without the caller having to replay fields it does not own.
        const stored = readSettings() ?? seeded;
        const patch = settingsPayload(stored);
        const before = JSON.stringify(patch);
        if (payload?.docFontSize !== undefined) patch.docFontSize = payload.docFontSize;
        if (payload?.uiLocale !== undefined) patch.uiLocale = payload.uiLocale;
        const next = sanitize(patch);
        // The client mirrors the language on every start; rewriting an
        // unchanged file would just churn the engine's mtime cache.
        if (JSON.stringify(patch) !== before) {
          trace("pref " + JSON.stringify({ docFontSize: next.docFontSize, uiLocale: next.uiLocale }));
          writeSettings(ctx, next);
        }
        return {
          ok: true,
          value: {
            docFontSize: normalizeDocFontSize(next.docFontSize),
            uiLocale: normalizeUiLocale(next.uiLocale) || "zh",
            activeTemplateFile: effectiveTemplateFile(normalizeUiLocale(next.uiLocale) || "zh", next.templateFile),
          },
        };
      }
      if (endpoint === "fix" || endpoint === "ackHint") {
        // One-click repair from the failure dialog. Merged into the stored
        // settings so the dialog never overwrites fields it does not own.
        const stored = readSettings() ?? seeded;
        const patch = settingsPayload(stored);
        if (endpoint === "fix") {
          patch.midTaskEnabled = true;
          const tokens = Number(payload?.tokens);
          if (payload?.action === "raise" && Number.isInteger(tokens) && tokens >= MIN_MID_TASK_TRIGGER) {
            patch.midTaskTriggerTokens = tokens;
          }
        } else if (payload?.suppress === true) {
          patch.suppressFailureHint = true;
        }
        patch.hintClearedAt = Date.now();
        const next = sanitize(patch);
        trace(endpoint + " " + JSON.stringify({ action: payload?.action, tokens: payload?.tokens, suppress: payload?.suppress }));
        writeSettings(ctx, next);
        return { ok: true, value: await settingsView(next) };
      }
      if (endpoint === "scope") {
        const stored = readSettings() ?? seeded;
        try {
          const inventory = await presetInventory(ctx, stored);
          return {
            ok: true,
            value: {
              enabled: stored.enabled !== false,
              scope: stored.scope === "preset" ? "preset" : "global",
              source: "bundle-patch",
              ...inventory,
            },
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          trace("scope inventory failed: " + message);
          return { ok: false, error: { code: "auto-compaction/scope-unknown", message } };
        }
      }
      if (endpoint === "open") {
        trace("open " + JSON.stringify(payload));
        const stored = readSettings() ?? seeded;
        const fallback = effectiveTemplateFile(normalizeUiLocale(stored.uiLocale) || "zh", stored.templateFile);
        return await handleOpen(ctx, String(payload?.kind ?? "file") + ":" + Date.now(), String(payload?.path ?? "") || fallback);
      }
      return { ok: false, error: { code: "auto-compaction/bad-request", message: "unknown endpoint: " + String(endpoint) } };
    } catch (error) {
      return { ok: false, error: { code: "auto-compaction/failed", message: error instanceof Error ? error.message : String(error) } };
    }
  }

  /* The browser half posts to `/api/dsh-auto-compaction/<endpoint>` on new DSH,
   * so every endpoint needs a fetch route in addition to the legacy rpc channel. */
  const FETCH_ENDPOINTS = ["status", "history", "get", "set", "pref", "fix", "ackHint", "scope", "open"];

  ctx.inject(["connection"], (scope) => {
    const connection = scope.root?.connection ?? scope.connection;
    if (connection === undefined) {
      ctx.logger?.warn?.("[handoff-ui] no connection service; settings transport unavailable");
      return;
    }

    /* Legacy transport: DSH < new, connection.rpc.handle. */
    try {
      if (connection.rpc && typeof connection.rpc.handle === "function") {
        const dispose = connection.rpc.handle(CHANNEL, (endpoint, payload) => dispatch(endpoint, payload));
        scope.effect(() => dispose, "auto-compaction settings rpc");
        trace("rpc ready on " + CHANNEL);
        ctx.logger?.info?.("[handoff-ui] settings RPC ready on " + CHANNEL);
      }
    } catch (error) {
      ctx.logger?.warn?.("[handoff-ui] RPC registration failed: " + (error instanceof Error ? error.message : String(error)));
    }

    /* New transport: DSH with the /api fetch gateway. */
    try {
      if (connection.fetch && typeof connection.fetch.register === "function") {
        for (const endpoint of FETCH_ENDPOINTS) {
          const path = "/api/dsh-auto-compaction/" + endpoint;
          const handler = async (request) => {
            try {
              const contentType = String(request.headers?.get?.("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
              if (contentType !== "application/json") {
                return new Response("content type must be application/json", { status: 415 });
              }
              let payload;
              try {
                payload = await request.json();
              } catch {
                return new Response("body is not JSON", { status: 400 });
              }
              const result = await dispatch(endpoint, payload && typeof payload === "object" ? payload : {});
              return Response.json(result);
            } catch (error) {
              return Response.json({ ok: false, error: { code: "auto-compaction/failed", message: error instanceof Error ? error.message : String(error), details: {} } });
            }
          };
          const dispose = connection.fetch.register({
            path,
            methods: ["POST"],
            requestBody: "buffered",
            fetch: handler,
          });
          scope.effect(() => dispose, "auto-compaction settings fetch " + endpoint);
        }
        trace("fetch gateway ready on /api/dsh-auto-compaction");
        ctx.logger?.info?.("[handoff-ui] settings fetch routes ready");
      }
    } catch (error) {
      ctx.logger?.warn?.("[handoff-ui] fetch route registration failed: " + (error instanceof Error ? error.message : String(error)));
    }
  });
}
