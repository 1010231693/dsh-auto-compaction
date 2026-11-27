# dsh-auto-compaction

<p align="center"><img src="docs/icon.png" width="120" height="120" alt="dsh-auto-compaction icon"></p>

[中文](README.md) | English

**A session auto-compaction plugin that is friendly to local models: the trigger point is configurable, compaction does not make the local engine re-read the whole history, and the model writes a structured handoff summary from the prefix that is already cached. Trigger ratio, summary template, display style and per-preset scope are all configurable. Install it, restart DSH and it takes over; uninstall it and native DSH compaction comes back.**

## Quick start

1. **Install**: Search for and install `dsh-auto-compaction` in the DSH plugin marketplace.
2. **Enable**: Restart DSH. The plugin is enabled by default; no extra configuration needs to be saved.
3. **Use and verify**: Chat normally and compaction runs automatically as you approach the context limit; enter `/compact` to trigger it manually. After compaction completes, a notice appears in the conversation, and you can view summaries and records in the timeline on the left of the chat or in the "Compaction" tab.

<p align="center"><img src="docs/settings-en.png" width="620" alt="Settings → Session Compaction"></p>

- **No extra full prefill**: the summarization round replays the conversation's own prefix, so the provider's KV cache still hits.
- **Never interrupts a task**: it runs only on `agent/status === idle` / `turn/end` (mid-task compaction can be enabled if you would rather not risk draining the window).
- **Monotonic ratio**: the ratio applies to "usable input budget = window − reserved output", capped by the headroom, so 0–100% all mean something.
- **History stays recoverable**: it goes through DSH's own compaction transaction (`surfaceOp: replace`); old messages stay in the session log and rewind still works.
- **Editable template**: a Markdown template read on every compaction, so edits apply without a restart. One file per language (`template.md` / `template.en.md`), picked by the UI language.
- **Visible while it runs**: a live status indicator (phase, elapsed time, queued-message hint) plus a closing notice on success or failure.
- **Five progress styles**: orbit ring (default), status bar above the composer, central progress ring, top loading bar, corner card. Saved value applies from the next compaction. Every overlay uses an opaque surface, so no text bleeds through.
- **Timeline in two places**: the compaction timeline can be turned off, or shown as a bead chain on the left of the chat, or in an appended "Compaction" tab whose master-detail view lists every compaction and its summary.
- **Five timeline styles**: ember ticks (default), capsule flow, phase rings, quiet ticks, proportional bars — switchable in settings with a live preview, and all five share the same pitch/degradation rules so long histories behave consistently.

<p align="center"><img src="docs/timeline-detail-en.png" width="620" alt="Compaction detail: full summary with local word count and metrics"></p>

## Changelog

- **0.5.0**: the plugin UI now follows an English DSH interface, and the summary template follows the language too.
- **0.4.0**: five looks for the compaction timeline, switchable in settings with a live preview: ember ticks (default, beads before the time like a log rail), capsule flow (newest one solid orange, largest click target), phase rings (arc length = share of the window at trigger), quiet ticks (only the rail, ticks and time; hover for duration and length), proportional bars (bar length = context share at trigger, summary length on the right). The settings section became one top-level heading with two parallel sub-sections. Also fixed preview/real-timeline mismatch, capsule overflow and scattered unsaved-field markers.
- **0.3.1**: "Trigger" in the detail view now distinguishes manual `/compact`, automatic (idle) and automatic (mid-task) instead of mislabelling mid-task as idle; − / + font-size buttons for the summary (10–24px, default 12px, persisted); the bead chain no longer caps at 420px and uses the full available height, so dozens of compactions no longer collapse the spacing early; UI copy unified on "summary".

## Trigger formula

```
trigger = min( round(budget × ratio), budget − headroom )
budget  = model window − reserved output (maxTokens)
```

| Setup | Budget | Headroom | Trigger at 90% |
|---|---|---|---|
| 250K window / 20K reserved | 230,000 | 10,000 | **207,000** |
| 500K window / 20K reserved | 480,000 | 10,000 | **432,000** |

Switching model or window needs no config change; sliding the ratio to 100% simply lands on the "budget − headroom" safety cap.

## Relation to native compaction

There are two ways back to native, and neither touches a config file:

- **Soft switch (recommended, no restart)**: turn off "Enable plugin". The takeover rows stay, but the engine hands its automatic triggering, template and status sidecar back to the native implementation; manual `/compact` uses the native summary too.
- **Uninstall (thorough)**: the takeover rows vanish with the package and the next startup resolves every preset back to `@deepseek-ai/dsh-compaction-basic`. Verified on a real install: `dependencies` / `pnpm.overrides` / `dsh.profile.bundles` are all cleared, DSH starts normally and `/compact` answers in the native wording.

## Known limitations

- Verified on the web/desktop profile only (`dsh` 0.2.x).
- Summaries are lossy: details that never made it into the summary cannot be recovered from the context (the old messages are still in the session log for reading/rewind).
- The settings page depends on DSH's `connection.rpc`, `settings.section` and `agentPresets` services — host internals that may change in a future DSH release.

## License

MIT
