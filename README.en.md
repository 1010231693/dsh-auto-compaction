# dsh-auto-compaction

<p align="center"><img src="docs/icon.png" width="120" height="120" alt="dsh-auto-compaction icon"></p>

[中文](README.md) | English

**A session auto-compaction plugin that is friendly to local models: the trigger point is configurable, including per context-window tiers; compaction does not make the local engine re-read the whole history, and the model writes a structured handoff summary from the prefix that is already cached. Trigger ratio, mid-task compaction, summary template, display styles and per-preset scope are all configurable. Install it, restart DSH and it takes over; uninstall it and native DSH compaction comes back.**

## Quick start

1. **Install**: Search for and install `dsh-auto-compaction` in the DSH plugin marketplace.
2. **Enable**: Restart DSH. The plugin is enabled by default; no extra configuration needs to be saved.
3. **Use and verify**: Chat normally and compaction runs automatically as you approach the context limit; enter `/compact` to trigger it manually. After compaction completes, a notice appears in the conversation, and you can view summaries and records in the timeline on the left of the chat or in the "Compaction" tab.

<p align="center"><img src="docs/settings-en.png" width="620" alt="Settings → Session Compaction"></p>

<p align="center"><img src="docs/timeline-detail-en.png" width="620" alt="Compaction detail: full summary with local word count and metrics"></p>

## Compatibility

- **DSH 0.3.0+ (0.3.0-rc.4 and later, including 0.4+)**: uses the host `connection.fetch` gateway and bundle patch; no legacy transport bridge or manual switch.
- **Node.js**: `^22.19.0 || >=24.0.0` (matches `engines.node`).

## Changelog

- **0.7.2**: widens the DSH compatibility declaration to 0.3.0 and later (rc channels included), so upgrading DSH no longer disables the plugin as incompatible.
- **0.7.1**: fixes startup only detecting some agent presets (for example seeing a custom preset but none of the built-in ones); the preset scope list now shows every preset DSH reports.
- **0.7.0**: redesigned settings page with per-context-window compaction tiers; entering the page always refreshes the tiers against connected models so retired windows (such as a temporary 80K tier after restoring 800K) no longer linger, and all five timeline styles now apply to the Compaction tab.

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

- Verified on the web/desktop profile only (`dsh` 0.3.x).
- Summaries are lossy: details that never made it into the summary cannot be recovered from the context (the old messages are still in the session log for reading/rewind).
- The settings page depends on DSH's `connection.fetch`, `settings.section` and `conversation.view` slots — host internals that may change in a future DSH release.

## License

MIT
