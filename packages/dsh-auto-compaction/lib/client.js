/* dsh-auto-compaction client bundle.
 * Hand-written in the ModuleLoader wrapper shape DSH's client runtime uses.
 *
 * Renders the 设置 → 会话压缩 section. All persistence goes through the
 * package's own RPC channel ("/dsh-auto-compaction"), whose node half writes
 * ~/.dsh-handoff-compaction/settings.json — the same file the engine reads on
 * every decision, so a save takes effect without restarting DSH.
 */
window.__ModuleLoader__.load({
  id: "dsh-auto-compaction",
  factory: (require) => {
    "use strict";
    var module = { exports: {} };
    var exports = module.exports;

    var React = require("react");
    var ReactDOM = require("react-dom");
    var h = React.createElement;

    var name = "dsh-auto-compaction";
    var NS = "dsh-auto-compaction";
    var inject = ["slots", "connection", "locale"];
    var CHANNEL = "/dsh-auto-compaction";

    /* ---------- UI language ----------
     * The host owns the switch (Settings → General). ctx.locale hands this bundle
     * the active language and notifies on change; the same value is forwarded to
     * the node half, which picks the summary template with it.
     *
     * English copy is keyed by the Chinese source string (gettext style). The
     * Chinese side then needs no table at all -- a miss renders the source --
     * and every new string shows up in English mode as Chinese instead of as a
     * bare key, which is the loud failure we want. */
    var EN = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Budget {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (capped)",
      "余 {tokens}": "{tokens} left",
      "已接管": "Active",
      "● {n} 项未保存": "● {n} unsaved",
      "已保存": "Saved",
      "接管": "Takeover",
      "默认（1M）": "Default (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Default (1M) tier: every window length without its own setting inherits this (initially computed for 1M)",
      "默认档 · 未单独设置的窗口自动继承": "Default tier · windows without their own setting inherit automatically",
      "已单独设置": "Custom for this window",
      "恢复继承默认（1M）": "Inherit Default (1M) again",
      "继承默认（1M）": "Inherits Default (1M)",
      "触发": "Trigger",
      "任务中途": "Mid-task",
      "触发点 {tokens}": "Trigger {tokens}",
      "保留尾 ≈ {tokens}": "Kept tail ≈ {tokens}",
      "中途线 {tokens}": "Mid-task line {tokens}",
      "显示": "Display",
      "遇到问题或有建议？": "Found a problem or have a suggestion?",
      "意见反馈": "Feedback",
      "意见反馈：在 GitHub 新建 issue": "Feedback: open a new GitHub issue",
      /* 设置页 */
      "会话压缩": "Session Compaction",
      "压缩": "Compaction",
      "启用插件": "Enable plugin",
      "已停用": "Disabled",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "After the trigger point is reached, compaction waits until the agent is idle, then folds the oldest history into a single summary. This plugin takes compaction over.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "When off, compaction returns to DSH's built-in implementation: it folds at the native threshold, and /compact still works.",
      "生效范围": "Applies to",
      "全局": "All presets",
      "预设": "Selected presets",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Only the selected presets are compacted by this plugin; every other preset keeps DSH's built-in behaviour.",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Every preset this plugin can take over is compacted by it, sharing these settings.",
      "未命名预设": "Untitled preset",
      "正在向 DSH 读取预设名单…": "Loading agent presets from DSH…",
      "读取预设名单失败：": "Could not load the preset list: ",
      "。重新打开本页会再读一次。": ". Reopen this page to read it again.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "This plugin has not taken over any preset yet. Restart DSH to retry; if the list stays empty, DSH returned no presets.",
      "压缩显示方式": "Compaction display",
      "压缩中样式": "Progress indicator",
      "轨道环": "Orbit ring",
      "状态条": "Status bar",
      "进度环": "Progress ring",
      "顶部条": "Top bar",
      "右上角": "Corner card",
      "压缩时间线": "Compaction timeline",
      "显示位置": "Shown in",
      "对话区域": "Chat area",
      "压缩页签": "Compaction tab",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Adds a Compaction tab after Trace; it appends last instead of taking a fixed slot.",
      "时间线样式": "Timeline style",
      "火种刻度": "Ember ticks",
      "胶囊流": "Capsule flow",
      "环相": "Phase rings",
      "静默刻度": "Quiet ticks",
      "比例柱": "Proportional bars",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Time right-aligned with beads on the axis, like a log rail; the densest of the five.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "One capsule per compaction, the newest one solid orange; the largest click target.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Each bead is a ring whose arc shows how full the context was when compaction fired.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "Just the rail and the time by default; hover reveals duration, length and trigger.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Draws the summary length as a bar, so you can see at a glance which compaction saved the most.",
      " · 推荐": " · Recommended",
      "任务中途压缩": "Mid-task compaction",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Checks the remaining space before every step; below the trigger margin it folds history first, then continues the task.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "Off by default: compaction only waits for the task to end. When on, every step starts with a headroom check and compacts first if space is short.",
      "任务中途压缩触发余量": "Mid-task trigger margin",
      "压缩失败提示": "Failure alerts",
      "压缩触发点": "Compaction trigger point",
      "压缩触发点百分比": "Compaction trigger point (percent)",
      /*EN1*/
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Once the context reaches this share, compaction waits for the current answer to finish.",
      "（已封顶，再往上不会更晚触发）": " (capped — a higher share cannot trigger later)",
      "摘要上限": "Summary output cap",
      "摘要上限 tokens": "Summary output cap (tokens)",
      "请输入整数 tokens。": "Enter a whole number of tokens.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Minimum 8,192 tokens: below that the summary cannot fit every template section and keeps needing continuations.",
      "恢复默认": "Restore default",
      "摘要模板": "Summary template",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "The model writes the summary in this template's structure. It is re-read at every compaction, so edits apply without a restart. The bundled template is a straight Chinese translation of DSH's built-in one; to undo your own edits, delete the file and restart DSH — it is rebuilt from the built-in template.",
      "模板文件路径": "Template file path",
      "打开文件": "Open file",
      "所在文件夹": "Open folder",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Leave empty to use the per-language default (template.md for Chinese, template.en.md for English); if the file is missing the engine writes one from the built-in template.",
      "它是怎么压缩的": "How it compacts",
      "到点后不立即动手，等 agent 结束当前回合。": "It does not act the moment the point is reached — it waits for the agent to finish the turn.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "The summary reuses the context this conversation already computed (a cache hit) instead of re-reading the whole history.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Only the oldest stretch is replaced, by one summary. The most recent ~16% of the window stays verbatim, and the cut never splits a tool call from its result.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "The next turn is the system prompt + tool definitions + this summary + the verbatim tail; the old messages stay in the session log and can be restored with rewind.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Manual compaction: send /compact in the conversation at any time; it ignores this ratio.",
      "保存": "Save",
      "保存中…": "Saving…",
      "撤销改动": "Discard changes",
      "已保存，下次判定生效": "Saved — applies at the next check",
      "已打开": "Opened",
      "（保存后生效）": " (applies after saving)",
      "读取设置中…": "Loading settings…",
      "无法读取设置：": "Could not load settings: ",
      "连接服务不可用": "Connection service unavailable",
      /* 运行时提示 */
      "正在压缩历史会话": "Compacting conversation history",
      "正在压缩历史会话…": "Compacting conversation history…",
      "正在补全摘要": "Completing the summary",
      "正在从头重写摘要": "Rewriting the summary",
      "压缩完成": "Compaction complete",
      "压缩可能已中断（超时）· 历史未改动": "Compaction may have been interrupted (timeout) · history unchanged",
      "摘要生成失败 · 历史未改动": "Summary generation failed · history unchanged",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Summary incomplete — commit aborted · retries when idle",
      "压缩已取消 · 下次空闲重试": "Compaction cancelled · retries when idle",
      "没有需要压缩的历史": "Nothing to compact",
      "旧消息仍可用回滚功能恢复": "Old messages are still available through rewind",
      "下次空闲重试": "retries when idle",
      "下一次空闲会重新尝试": "Retried at the next idle moment",
      "压缩期间发送的消息会排队": "Messages sent during compaction are queued",
      "期间发送的消息会排队": "Messages you send during compaction are queued",
      "取消压缩（历史保持原样，排队的消息会保留）": "Cancel compaction (history unchanged, queued messages kept)",
      "取消": "Cancel",
      "关闭": "Close",
      "关闭状态提示": "Dismiss",
      "完成后把最旧的这段历史收成一条摘要": "When it finishes, this oldest stretch of history becomes a single summary.",
      /*EN2*/
      /* 时间线与详情 */
      "压缩用时": "Duration",
      "触发方式": "Trigger",
      "摘要": "Summary",
      "摘要输出": "Summary output",
      "替换历史": "History replaced",
      "模型": "Model",
      "压缩详情": "Compaction details",
      "触发时上下文": "Context at trigger",
      "占窗口": "Of window",
      "摘要全文": "Full summary",
      "缩小摘要字号": "Decrease summary font size",
      "放大摘要字号": "Increase summary font size",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Word counts and durations are computed locally; tokens come from DSH usage and the summary call's usage — no extra model work.",
      "（本次未记录摘要）": "(no summary recorded for this run)",
      "读取压缩记录中…": "Loading compaction records…",
      "还没有压缩记录": "No compactions yet",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "After a trigger point or a manual /compact, this lists every compaction with its time, duration and summary.",
      "压缩事件": "Compaction events",
      "对话": "Chat",
      "轨迹": "Trace",
      "自动": "Auto",
      "自动（空闲时）": "Automatic (idle)",
      "自动（任务中途）": "Automatic (mid-task)",
      "自动（中途）": "Auto (mid-task)",
      "手动 /compact": "Manual (/compact)",
      "1 字": "1 word",
      "{n} 字": "{n} words",
      "1 条": "1 message",
      "{n} 条": "{n} messages",
      "1 字符": "1 character",
      "{n} 字符": "{n} characters",
      /* 压缩失败弹窗 */
      "中途压缩失败": "Mid-task compaction failed",
      "摘要生成失败": "Summary generation failed",
      "中途压缩也失败了": "Mid-task compaction failed too",
      "触发余量偏小，压缩请求放不下": "The trigger margin is too small — the compaction request did not fit.",
      "上下文余量不足，历史未改动": "Not enough context headroom · history unchanged",
      "已用上下文": "Context used",
      "当前触发余量": "Current trigger margin",
      "压缩请求可用余量": "Room available to the compaction request",
      "思考 + 摘要 + 输出预留": "thinking + summary + output reserve",
      "不再提示这类失败": "Don't show this failure again",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "You can turn it back on under Settings → Session Compaction → Failure alerts",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "With mid-task compaction on, every step starts with a headroom check: if space is short it compacts first, instead of waiting for the last answer.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "Waiting only for the task to end can leave the last turn with almost no room — the summary request itself then fails. This option moves compaction earlier, between steps.",
      "启用任务中途压缩": "Enable mid-task compaction",
      "暂不调整": "Not now",
      "稍后": "Later",
      "缺：": "Missing: ",
      /* 设置页预览里的示例内容 */
      "读取大文件并提取校验串": "Reading a large file and extracting the check string",
      "发消息或创建任务…": "Send a message or start a task…",
      "请完整读取这个文件并总结…": "Please read this file in full and summarise it…",
      "1/3 读取缓存": "1/3 Reading cache",
      "2/3 写文档": "2/3 Writing summary",
      "3/3 替换历史": "3/3 Replacing history",
      "补全 2/3": "Continuing 2/3",
      "写文档": "Writing summary",
      "压缩中 · 2/3 · 00:42": "Compacting · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Writing summary",
      "00:42 · 消息会排队": "00:42 · messages queued",
      "10,735 / 30,000 · 消息会排队": "10,735 / 30,000 · messages queued",
      "20,000 最低": "20,000 min",
      /* 带占位符的整句（同一句话只做一次翻译，语序由各语言自己决定） */
      "上下文 {used} / {cap}": "Context {used} / {cap}",
      "上下文 {used}": "Context {used}",
      "第 {n} 次请求": "Request {n}",
      "、": ", ",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "Compacted 1 history message (~{tokens} tokens)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "Compacted {n} history messages (~{tokens} tokens)",
      "正在重写摘要 · {time}": "Rewriting the summary · {time}",
      "正在补全摘要 · {time}": "Completing the summary · {time}",
      "{time} · 期间消息会排队": "{time} · messages queued",
      "压缩中 · {step} · {time}": "Compacting · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · messages queued",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "Mid-task compaction is on, but its trigger margin is only {trigger} while this compaction request needed about {needed} — thinking, summary output and tool definitions included — so it still did not fit.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "The turn ended with {used} / {window} tokens used and only {remaining} left. Writing the summary needs room to think and to generate (about {needed}), so the request did not fit and nothing was compacted; your history is unchanged.",
      "已用 {used} / {window}": "Used {used} / {window}",
      "余量 {remaining}": "Headroom {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Raise the trigger margin to {tokens}: the next run compacts while there is still room, then continues the task.",
      "把触发余量提高到 {tokens}": "Raise the trigger margin to {tokens}",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "The suggestion is computed from the current model window ({window}) and capped at half of it; it applies at the next check.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "The default trigger margin is {tokens} tokens and you can change it in settings. It applies immediately, with no restart and no edits to your config files.",
      "1 词": "1 word",
      "{n} 词": "{n} words",
      " · 触发时占窗口 {pct}%": " · {pct}% of window at trigger",
      "触发时占窗口 {pct}%": "{pct}% of window at trigger",
      "查看详情": "View details",
      "1 条 / {tokens} tokens": "1 message / {tokens} tokens",
      "{n} 条 / {tokens} tokens": "{n} messages / {tokens} tokens",
      "第 {n} 次压缩": "Compaction #{n}",
      "触发点阈值 {tokens}": "Trigger threshold {tokens}",
      "压缩后 {tokens}": "After compaction {tokens}",
      "示例窗口 {tokens} tokens": "Example window {tokens} tokens",
      "触发线 · 已用 {tokens}": "Trigger line · used {tokens}",
      "已用 {tokens}": "Used {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Verbatim tail ≈ {tokens}",
      "触发余量 {tokens}": "Trigger margin {tokens}",
      "窗口 {tokens}": "Window {tokens}",
      "{tokens} 窗口一半": "{tokens} · half the window",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Example: 250K window, 20K reserved for the reply, 10K headroom → {budget} usable; {ratio}% ≈ {tokens} tokens",
      "（距输入上限余 {tokens}）": " ({tokens} below the input limit)",
      "留空 = 恢复默认 {tokens} tokens。": "Empty = restore the default {tokens} tokens.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Next compaction will use a {tokens} token cap per summary.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Output cap for a single summary call. Default {tokens} tokens, minimum 8,192; leave empty to restore the default. Hitting the cap triggers a continuation or a rewrite, each with its own budget.",
      /*EN3*/
    };

    /* ja dictionary - same Chinese-source keys as EN. */
    var JA = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "予算 {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": "（上限で頭打ち）",
      "余 {tokens}": "残り {tokens}",
      "已接管": "引継ぎ中",
      "● {n} 项未保存": "● {n} 件が未保存",
      "已保存": "保存済み",
      "接管": "引き継ぎ",
      "默认（1M）": "デフォルト（1M）",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "デフォルト（1M）枠：個別設定のないウィンドウ長はすべてここを継承します（初期値は 1M 基準）",
      "默认档 · 未单独设置的窗口自动继承": "デフォルト枠 · 個別設定のないウィンドウは自動的に継承",
      "已单独设置": "このウィンドウ専用",
      "恢复继承默认（1M）": "デフォルト（1M）の継承に戻す",
      "继承默认（1M）": "デフォルト（1M）を継承",
      "触发": "トリガー",
      "任务中途": "タスク途中",
      "触发点 {tokens}": "トリガー {tokens}",
      "保留尾 ≈ {tokens}": "保持末尾 ≈ {tokens}",
      "中途线 {tokens}": "タスク途中ライン {tokens}",
      "显示": "表示",
      "遇到问题或有建议？": "問題や提案がありますか？",
      "意见反馈": "フィードバック",
      "意见反馈：在 GitHub 新建 issue": "フィードバック：GitHub で新しい issue を作成",
      "会话压缩": "セッション圧縮",
      "压缩": "圧縮",
      "启用插件": "プラグインを有効化",
      "已停用": "無効",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "トリガーに達した後、エージェントが空いた時に履歴を1つの要約に折りたたみます。圧縮はこのプラグインが引き継ぎます。",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "オフにすると圧縮はDSH標準実装に戻ります：標準のしきい値で自動的に折りたたみ、/compact による手動圧縮も続けられます。",
      "生效范围": "適用範囲",
      "全局": "すべてのプリセット",
      "预设": "選択したプリセット",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "チェックしたプリセットのみプラグインが圧縮し、それ以外はDSH標準の動作を維持します",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "このプラグインが接続できるすべてのプリセットをプラグインが圧縮し、同じ設定を共有します",
      "未命名预设": "名称未設定のプリセット",
      "正在向 DSH 读取预设名单…": "DSHからプリセット一覧を読み込み中…",
      "读取预设名单失败：": "プリセット一覧の読み込みに失敗しました：",
      "。重新打开本页会再读一次。": "。このページを開き直すと再読み込みします。",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "このプラグインはまだプリセットに接続していません。DSHを再起動すると再接続します。それでも一覧が出ない場合は、DSHがプリセットを返していません。",
      "压缩显示方式": "圧縮の表示方式",
      "压缩中样式": "圧縮中の表示",
      "轨道环": "オービットリング",
      "状态条": "ステータスバー",
      "进度环": "プログレスリング",
      "顶部条": "トップバー",
      "右上角": "右上カード",
      "压缩时间线": "圧縮タイムライン",
      "显示位置": "表示位置",
      "对话区域": "チャット欄",
      "压缩页签": "圧縮タブ",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "「トレース」の後に「圧縮」タブを追加します。固定位置は占めません。",
      "时间线样式": "タイムライン样式",
      "火种刻度": "火種の目盛り",
      "胶囊流": "カプセル表示",
      "环相": "位相リング",
      "静默刻度": "サイレント目盛り",
      "比例柱": "比率バー",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "時間を右寄せ、ビーズを軸上に配置したログのような表示です。情報密度が最も高いスタイルです。",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "圧縮のたびにカプセルが1つ増え、最新のものはオレンジの塗りつぶしです。クリック領域が最も広いスタイルです。",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "各ビーズはプログレスリングで、弧の長さがトリガー時のウィンドウ占有率を表します。",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "初期状態では線と時間のみ表示し、ホバーで所要時間・文字数・トリガー方式を展開します。",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "要約の文字数を横棒で示し、どの圧縮が最も効果があったか一目で分かります。",
      " · 推荐": " · 推奨",
      "任务中途压缩": "タスク途中の圧縮",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "各ステップの前に空き容量を測定し、トリガー余量を下回ったら履歴を折りたたんでから現在のタスクを続行します。",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "初期設定はオフ：タスク終了後にのみ圧縮します。オンにすると各ステップの前に空き容量を測定し、不足していれば先に圧縮してから続行します。",
      "任务中途压缩触发余量": "タスク途中圧縮のトリガー余量",
      "压缩失败提示": "圧縮失敗の通知",
      "压缩触发点": "圧縮トリガー",
      "压缩触发点百分比": "圧縮トリガー（パーセント）",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "コンテキストの使用率がこの割合に達したら、現在の回答が終わるのを待ってから圧縮します",
      "（已封顶，再往上不会更晚触发）": "（上限です。これ以上上げてもトリガーは遅くなりません）",
      "摘要上限": "要約の上限",
      "摘要上限 tokens": "要約の上限トークン",
      "请输入整数 tokens。": "トークン数は整数で入力してください。",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "最小 8,192 トークン：これより少ないと要約がテンプレートの各項目に収まらず、追記が繰り返されます。",
      "恢复默认": "デフォルトに戻す",
      "摘要模板": "要約テンプレート",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "圧縮時にモデルがこのテンプレートに従って要約を書きます。圧縮のたびに読み込むため、編集後も再起動は不要です。同梱テンプレートはDSH標準の圧縮テンプレートの日本語訳です。自分の変更を取り消すには、ディスク上のテンプレートファイルを削除してDSHを再起動してください。自動的に再生成されます。",
      "模板文件路径": "テンプレートのファイルパス",
      "打开文件": "ファイルを開く",
      "所在文件夹": "フォルダを開く",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "空欄の場合は表示言語に応じた既定パスを使用します（日本語・英語ともに template.en.md）。ファイルが存在しない場合、エンジンが内蔵テンプレートから生成します。",
      "它是怎么压缩的": "圧縮の仕組み",
      "到点后不立即动手，等 agent 结束当前回合。": "トリガーに達してもすぐには動作せず、エージェントが現在のターンを終えるのを待ちます。",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "要約の作成時には、会話で既に計算済みのコンテキスト（キャッシュヒット）を再利用し、履歴を最初から再計算しません。",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "最も古い履歴の一段のみを1つの要約に置き換えます。直近の約16%のウィンドウは原文のまま保持し、切れ目でツール呼び出しとその結果が分かれることもありません。",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "次のターン = システムプロンプト + ツール定義 + この要約 + 原文のまま残した直近のメッセージ。古いメッセージは会話ログに残り、ロールバック機能で復元できます。",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "手動圧縮：会話で /compact を送信すると、この割合に関係なくいつでも1回折りたためます。",
      "保存": "保存",
      "保存中…": "保存中…",
      "撤销改动": "変更を破棄",
      "已保存，下次判定生效": "保存しました。次の判定から適用されます",
      "已打开": "開きました",
      "（保存后生效）": "（保存後に適用）",
      "读取设置中…": "設定を読み込み中…",
      "无法读取设置：": "設定を読み込めません：",
      "连接服务不可用": "接続サービスが利用できません",
      "正在压缩历史会话": "会話履歴を圧縮中",
      "正在压缩历史会话…": "会話履歴を圧縮中…",
      "正在补全摘要": "要約を補完中",
      "正在从头重写摘要": "要約を書き直し中",
      "压缩完成": "圧縮完了",
      "压缩可能已中断（超时）· 历史未改动": "圧縮が中断された可能性があります（タイムアウト）· 履歴は変更されていません",
      "摘要生成失败 · 历史未改动": "要約の生成に失敗しました · 履歴は変更されていません",
      "摘要不完整，已放弃提交 · 下次空闲重试": "要約が不完全なためコミットを中止しました · 次回アイドル時に再試行します",
      "压缩已取消 · 下次空闲重试": "圧縮をキャンセルしました · 次回アイドル時に再試行します",
      "没有需要压缩的历史": "圧縮が必要な履歴はありません",
      "旧消息仍可用回滚功能恢复": "古いメッセージはロールバック機能で復元できます",
      "下次空闲重试": "次回アイドル時に再試行",
      "下一次空闲会重新尝试": "次のアイドル時に再試行します",
      "压缩期间发送的消息会排队": "圧縮中に送信したメッセージはキューに入ります",
      "期间发送的消息会排队": "この間送信したメッセージはキューに入ります",
      "取消压缩（历史保持原样，排队的消息会保留）": "圧縮をキャンセル（履歴はそのまま、キュー内のメッセージは保持）",
      "取消": "キャンセル",
      "关闭": "閉じる",
      "关闭状态提示": "閉じる",
      "完成后把最旧的这段历史收成一条摘要": "完了後、最も古いこの履歴を1つの要約にまとめます",
      "压缩用时": "圧縮時間",
      "触发方式": "トリガー方式",
      "摘要": "要約",
      "摘要输出": "要約の出力",
      "替换历史": "置き換えた履歴",
      "模型": "モデル",
      "压缩详情": "圧縮の詳細",
      "触发时上下文": "トリガー時のコンテキスト",
      "占窗口": "ウィンドウ占有率",
      "摘要全文": "要約の全文",
      "缩小摘要字号": "要約の文字を小さく",
      "放大摘要字号": "要約の文字を大きく",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "文字数と所要時間はプラグイン側で計算します。トークン数はDSHの使用量と要約呼び出しの使用量から取り、追加のモデル計算は行いません。",
      "（本次未记录摘要）": "（今回は要約が記録されていません）",
      "读取压缩记录中…": "圧縮履歴を読み込み中…",
      "还没有压缩记录": "圧縮履歴はまだありません",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "トリガーに達するか /compact を手動実行すると、ここに各圧縮の時刻・所要時間・要約が表示されます。",
      "压缩事件": "圧縮イベント",
      "对话": "チャット",
      "轨迹": "トレース",
      "自动": "自動",
      "自动（空闲时）": "自動（アイドル時）",
      "自动（任务中途）": "自動（タスク途中）",
      "自动（中途）": "自動（途中）",
      "手动 /compact": "手動 /compact",
      "1 字": "1 文字",
      "{n} 字": "{n} 文字",
      "1 条": "1 件",
      "{n} 条": "{n} 件",
      "1 字符": "1 文字",
      "{n} 字符": "{n} 文字",
      "中途压缩失败": "タスク途中の圧縮に失敗しました",
      "摘要生成失败": "要約の生成に失敗しました",
      "中途压缩也失败了": "タスク途中の圧縮も失敗しました",
      "触发余量偏小，压缩请求放不下": "トリガー余量が小さすぎて、圧縮リクエストが収まりません",
      "上下文余量不足，历史未改动": "コンテキストの空きが不足しています · 履歴は変更されていません",
      "已用上下文": "使用済みコンテキスト",
      "当前触发余量": "現在のトリガー余量",
      "压缩请求可用余量": "圧縮リクエストに使える空き",
      "思考 + 摘要 + 输出预留": "思考 + 要約 + 出力の予備",
      "不再提示这类失败": "この種類の失敗を再度通知しない",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "「設定 → セッション圧縮 → 圧縮失敗の通知」から再び有効にできます",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "「タスク途中の圧縮」を有効にすると、各ステップの前に空き容量を確認し、不足していれば先に圧縮してから続行します。最後の回答が終わるまで引き延ばしません。",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "タスク終了後だけだと「最後のターンでウィンドウを使い切り、要約を書く余量がなくなる」場合があります。本項を有効にすると圧縮を2ステップの間に前倒しできます。",
      "启用任务中途压缩": "タスク途中の圧縮を有効化",
      "暂不调整": "今は調整しない",
      "稍后": "後で",
      "缺：": "不足：",
      "读取大文件并提取校验串": "大きなファイルを読み込みチェック文字列を抽出",
      "发消息或创建任务…": "メッセージを送信またはタスクを作成…",
      "请完整读取这个文件并总结…": "このファイルを完全に読んで要約してください…",
      "1/3 读取缓存": "1/3 キャッシュを読み込み",
      "2/3 写文档": "2/3 要約を執筆",
      "3/3 替换历史": "3/3 履歴を置き換え",
      "补全 2/3": "補完 2/3",
      "写文档": "要約を執筆",
      "压缩中 · 2/3 · 00:42": "圧縮中 · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 要約を執筆",
      "00:42 · 消息会排队": "00:42 · メッセージはキューに入ります",
      "10,735 / 30,000 · 消息会排队": "10,735 / 30,000 · メッセージはキューに入ります",
      "20,000 最低": "20,000 最小",
      "上下文 {used} / {cap}": "コンテキスト {used} / {cap}",
      "上下文 {used}": "コンテキスト {used}",
      "第 {n} 次请求": "{n} 回目のリクエスト",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "1件の履歴を圧縮しました（約 {tokens} tokens）",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "{n}件の履歴を圧縮しました（約 {tokens} tokens）",
      "正在重写摘要 · {time}": "要約を書き直し中 · {time}",
      "正在补全摘要 · {time}": "要約を補完中 · {time}",
      "{time} · 期间消息会排队": "{time} · この間メッセージはキューに入ります",
      "压缩中 · {step} · {time}": "圧縮中 · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · メッセージはキューに入ります",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "「タスク途中の圧縮」は有効ですが、トリガー余量が {trigger} しかなく、今回の圧縮リクエストには約 {needed}（思考・要約出力・ツール定義を含む）が必要で、依然として収まりませんでした。",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "このターンの終了時点でコンテキストは {used} / {window} tokens 使用済みで、残りは {remaining} でした。要約の作成には思考と生成（約 {needed} が必要）が伴うためリクエストが収まらず、今回の圧縮は実行されず履歴は変更されていません。",
      "已用 {used} / {window}": "使用済み {used} / {window}",
      "余量 {remaining}": "残り {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "トリガー余量を {tokens} に引き上げると、次回は余量が十分なうちに圧縮してから現在のタスクを続行します。",
      "把触发余量提高到 {tokens}": "トリガー余量を {tokens} に引き上げる",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "推奨値は現在のモデルウィンドウ {window} から算出し、上限はウィンドウの半分です。調整後は次の判定から適用されます。",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "既定のトリガー余量は {tokens} tokens で、設定で調整できます。即時適用され、再起動は不要かつ設定ファイル書き換えも行いません。",
      "1 词": "1 語",
      "{n} 词": "{n} 語",
      " · 触发时占窗口 {pct}%": " · トリガー時のウィンドウ占有率 {pct}%",
      "触发时占窗口 {pct}%": "トリガー時のウィンドウ占有率 {pct}%",
      "查看详情": "詳細を見る",
      "1 条 / {tokens} tokens": "1 件 / {tokens} tokens",
      "{n} 条 / {tokens} tokens": "{n} 件 / {tokens} tokens",
      "第 {n} 次压缩": "{n} 回目の圧縮",
      "触发点阈值 {tokens}": "トリガーしきい値 {tokens}",
      "压缩后 {tokens}": "圧縮後 {tokens}",
      "示例窗口 {tokens} tokens": "例：ウィンドウ {tokens} tokens",
      "触发线 · 已用 {tokens}": "トリガー線 · 使用済み {tokens}",
      "已用 {tokens}": "使用済み {tokens}",
      "逐字保留尾部 ≈ {tokens}": "末尾を原文のまま保持 ≈ {tokens}",
      "触发余量 {tokens}": "トリガー余量 {tokens}",
      "窗口 {tokens}": "ウィンドウ {tokens}",
      "{tokens} 窗口一半": "{tokens} · ウィンドウの半分",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "例：ウィンドウ 250K、主応答の予約 20K、安全余量 10K → 使用可能 {budget}；{ratio}% ≈ {tokens} tokens",
      "（距输入上限余 {tokens}）": "（入力上限まで残り {tokens}）",
      "留空 = 恢复默认 {tokens} tokens。": "空欄 = デフォルト {tokens} tokens に戻します。",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "次の圧縮から適用：1回の要約上限 {tokens} tokens。",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "1回の要約生成の出力上限です。既定値は {tokens} tokens、最小 8,192、空欄ならデフォルトに戻ります。上限に達すると自動的に追記または書き直しを行い、それぞれ独立した予算を持ちます。",
    };

    /* es dictionary - same Chinese-source keys as EN. */
    var ES = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Presupuesto {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (limitado)",
      "余 {tokens}": "Quedan {tokens}",
      "已接管": "Activo",
      "● {n} 项未保存": "● {n} sin guardar",
      "已保存": "Guardado",
      "接管": "Control",
      "默认（1M）": "Predeterminado (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Nivel Predeterminado (1M): toda longitud de ventana sin ajuste propio hereda este (inicialmente calculado para 1M)",
      "默认档 · 未单独设置的窗口自动继承": "Nivel predeterminado · las ventanas sin ajuste propio heredan automáticamente",
      "已单独设置": "Ajuste propio para esta ventana",
      "恢复继承默认（1M）": "Volver a heredar Predeterminado (1M)",
      "继承默认（1M）": "Hereda Predeterminado (1M)",
      "触发": "Disparo",
      "任务中途": "Durante la tarea",
      "触发点 {tokens}": "Disparo {tokens}",
      "保留尾 ≈ {tokens}": "Cola conservada ≈ {tokens}",
      "中途线 {tokens}": "Línea de mitad {tokens}",
      "显示": "Visualización",
      "遇到问题或有建议？": "¿Problema o sugerencia?",
      "意见反馈": "Comentarios",
      "意见反馈：在 GitHub 新建 issue": "Comentarios: abrir una nueva issue en GitHub",
      "会话压缩": "Compresión de sesión",
      "压缩": "Compresión",
      "启用插件": "Habilitar plugin",
      "已停用": "Desactivado",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "Al alcanzar el umbral, se espera a que el agente esté inactivo para convertir el historial en un resumen; la compresión la gestiona este plugin.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "Al desactivarlo, la compresión vuelve a la implementación nativa de DSH: se pliega automáticamente según el umbral nativo y /compact sigue funcionando.",
      "生效范围": "Ámbito de aplicación",
      "全局": "Todas las configuraciones",
      "预设": "Configuraciones seleccionadas",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Solo las configuraciones marcadas se comprimen con el plugin; las demás mantienen el comportamiento nativo de DSH",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Todas las configuraciones que este plugin puede gestionar se comprimen con él, compartiendo esta configuración",
      "未命名预设": "Configuración sin nombre",
      "正在向 DSH 读取预设名单…": "Leyendo la lista de configuraciones de DSH…",
      "读取预设名单失败：": "No se pudo leer la lista de configuraciones: ",
      "。重新打开本页会再读一次。": ". Vuelve a abrir esta página para intentarlo de nuevo.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "Este plugin aún no se ha conectado a ninguna configuración. Reinicia DSH para volver a intentarlo; si la lista sigue vacía, DSH no devolvió configuraciones.",
      "压缩显示方式": "Modo de visualización de compresión",
      "压缩中样式": "Indicador de progreso",
      "轨道环": "Anillo orbital",
      "状态条": "Barra de estado",
      "进度环": "Anillo de progreso",
      "顶部条": "Barra superior",
      "右上角": "Tarjeta esquinera",
      "压缩时间线": "Línea de tiempo de compresión",
      "显示位置": "Mostrar en",
      "对话区域": "Área de chat",
      "压缩页签": "Pestaña de compresión",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Añade una pestaña «Compresión» después de «Trazas»; no ocupa un lugar fijo.",
      "时间线样式": "Estilo de línea de tiempo",
      "火种刻度": "Marcas de ascua",
      "胶囊流": "Flujo de cápsulas",
      "环相": "Anillos de fase",
      "静默刻度": "Marcas silenciosas",
      "比例柱": "Barras proporcionales",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Hora alineada a la derecha y puntos sobre el eje, como un registro cronológico; máxima densidad de información.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "Una cápsula por compresión, la más reciente en naranja sólido; área de clic más grande.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Cada punto es un anillo de progreso; la longitud del arco indica la proporción de la ventana al dispararse.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "Por defecto solo la línea y la hora; al pasar el ratón se muestran duración, longitud y tipo de disparo.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Dibuja la longitud del resumen como una barra horizontal para ver de un vistazo qué compresión ahorró más.",
      " · 推荐": " · Recomendado",
      "任务中途压缩": "Compresión durante la tarea",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Mide el espacio restante antes de cada paso; si está por debajo del margen de disparo, pliega primero el historial y continúa la tarea.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "Desactivado por defecto: solo se comprime al terminar la tarea. Al activarlo, cada paso empieza comprobando el espacio y comprime primero si falta.",
      "任务中途压缩触发余量": "Margen de disparo para compresión durante la tarea",
      "压缩失败提示": "Alertas de fallo de compresión",
      "压缩触发点": "Punto de disparo de compresión",
      "压缩触发点百分比": "Punto de disparo de compresión (porcentaje)",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Cuando el uso del contexto alcanza esta proporción, se espera a que termine la respuesta actual para comprimir",
      "（已封顶，再往上不会更晚触发）": " (tope máximo; subirlo no retrasa más el disparo)",
      "摘要上限": "Límite de salida del resumen",
      "摘要上限 tokens": "Límite de salida del resumen (tokens)",
      "请输入整数 tokens。": "Introduce un número entero de tokens.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Mínimo 8.192 tokens: por debajo, el resumen no cabe en las secciones de la plantilla y pide continuaciones una y otra vez.",
      "恢复默认": "Restaurar predeterminado",
      "摘要模板": "Plantilla de resumen",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "El modelo escribe el resumen siguiendo esta plantilla. Se lee en cada compresión, así que los cambios no requieren reinicio. Esta plantilla es una traducción directa de la plantilla nativa de compresión de DSH; para deshacer tus cambios, borra el archivo de plantilla del disco y reinicia DSH: se recreará automáticamente.",
      "模板文件路径": "Ruta del archivo de plantilla",
      "打开文件": "Abrir archivo",
      "所在文件夹": "Abrir carpeta",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Déjalo vacío para usar la ruta predeterminada según el idioma de la interfaz; si el archivo no existe, el motor lo genera a partir de la plantilla integrada.",
      "它是怎么压缩的": "¿Cómo comprime?",
      "到点后不立即动手，等 agent 结束当前回合。": "No actúa en cuanto se alcanza el punto: espera a que el agente termine el turno actual.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "Al escribir el resumen reutiliza el contexto que esta conversación ya calculó (acierto de caché), en vez de releer todo el historial.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Solo se sustituye el bloque más antiguo del historial por un resumen. El ~16 % más reciente de la ventana se conserva palabra por palabra y el corte nunca separa una llamada a herramienta de su resultado.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "Siguiente turno = mensaje del sistema + definiciones de herramientas + este resumen + los mensajes recientes conservados literalmente; los mensajes antiguos siguen en el registro y se pueden restaurar con rewind.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Compresión manual: envía /compact en la conversación para plegar una vez en cualquier momento, sin importar este porcentaje.",
      "保存": "Guardar",
      "保存中…": "Guardando…",
      "撤销改动": "Descartar cambios",
      "已保存，下次判定生效": "Guardado: se aplica en la próxima comprobación",
      "已打开": "Abierto",
      "（保存后生效）": "(se aplica al guardar)",
      "读取设置中…": "Leyendo ajustes…",
      "无法读取设置：": "No se pudieron leer los ajustes: ",
      "连接服务不可用": "Servicio de conexión no disponible",
      "正在压缩历史会话": "Comprimiendo el historial de la conversación",
      "正在压缩历史会话…": "Comprimiendo el historial de la conversación…",
      "正在补全摘要": "Completando el resumen",
      "正在从头重写摘要": "Reescribiendo el resumen desde cero",
      "压缩完成": "Compresión completada",
      "压缩可能已中断（超时）· 历史未改动": "La compresión pudo interrumpirse (tiempo de espera) · historial sin cambios",
      "摘要生成失败 · 历史未改动": "Falló la generación del resumen · historial sin cambios",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Resumen incompleto: se descartó el envío · se reintenta cuando esté inactivo",
      "压缩已取消 · 下次空闲重试": "Compresión cancelada · se reintenta cuando esté inactivo",
      "没有需要压缩的历史": "No hay historial que comprimir",
      "旧消息仍可用回滚功能恢复": "Los mensajes antiguos se pueden restaurar con rewind",
      "下次空闲重试": "Se reintenta cuando esté inactivo",
      "下一次空闲会重新尝试": "Se volverá a intentar en el próximo momento de inactividad",
      "压缩期间发送的消息会排队": "Los mensajes enviados durante la compresión se ponen en cola",
      "期间发送的消息会排队": "Los mensajes enviados mientras tanto se ponen en cola",
      "取消压缩（历史保持原样，排队的消息会保留）": "Cancelar compresión (el historial queda igual y los mensajes en cola se conservan)",
      "取消": "Cancelar",
      "关闭": "Cerrar",
      "关闭状态提示": "Descartar aviso",
      "完成后把最旧的这段历史收成一条摘要": "Al terminar, este bloque antiguo del historial se convierte en un único resumen.",
      "压缩用时": "Duración",
      "触发方式": "Tipo de disparo",
      "摘要": "Resumen",
      "摘要输出": "Salida del resumen",
      "替换历史": "Historial sustituido",
      "模型": "Modelo",
      "压缩详情": "Detalles de la compresión",
      "触发时上下文": "Contexto al dispararse",
      "占窗口": "De la ventana",
      "摘要全文": "Resumen completo",
      "缩小摘要字号": "Reducir tamaño del resumen",
      "放大摘要字号": "Aumentar tamaño del resumen",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Los recuentos y duraciones se calculan localmente; los tokens proceden del uso de DSH y de la llamada de resumen, sin consumo extra de modelo.",
      "（本次未记录摘要）": "(no se registró resumen en esta ejecución)",
      "读取压缩记录中…": "Leyendo registros de compresión…",
      "还没有压缩记录": "Aún no hay compresiones",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "Tras alcanzar el umbral o usar /compact manualmente, aquí aparecen la hora, duración y resumen de cada compresión.",
      "压缩事件": "Eventos de compresión",
      "对话": "Chat",
      "轨迹": "Trazas",
      "自动": "Automática",
      "自动（空闲时）": "Automática (inactivo)",
      "自动（任务中途）": "Automática (durante la tarea)",
      "自动（中途）": "Automática (durante)",
      "手动 /compact": "Manual (/compact)",
      "1 字": "1 palabra",
      "{n} 字": "{n} palabras",
      "1 条": "1 mensaje",
      "{n} 条": "{n} mensajes",
      "1 字符": "1 carácter",
      "{n} 字符": "{n} caracteres",
      "中途压缩失败": "Falló la compresión durante la tarea",
      "摘要生成失败": "Falló la generación del resumen",
      "中途压缩也失败了": "La compresión durante la tarea también falló",
      "触发余量偏小，压缩请求放不下": "El margen de disparo es demasiado pequeño: la solicitud de compresión no cabe.",
      "上下文余量不足，历史未改动": "Contexto insuficiente · historial sin cambios",
      "已用上下文": "Contexto usado",
      "当前触发余量": "Margen de disparo actual",
      "压缩请求可用余量": "Espacio disponible para la solicitud de compresión",
      "思考 + 摘要 + 输出预留": "pensamiento + resumen + reserva de salida",
      "不再提示这类失败": "No volver a mostrar este tipo de fallo",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "Puedes reactivarlo en Ajustes → Compresión de sesión → Alertas de fallo de compresión",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "Con la compresión durante la tarea activada, cada paso comprueba el margen y comprime primero si falta espacio, en lugar de esperar a la última respuesta.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "Esperar solo al final puede dejar la última respuesta casi sin ventana, sin espacio para escribir el resumen; esta opción adelanta la compresión a entre pasos.",
      "启用任务中途压缩": "Habilitar compresión durante la tarea",
      "暂不调整": "Ahora no",
      "稍后": "Más tarde",
      "缺：": "Faltan: ",
      "读取大文件并提取校验串": "Leyendo un archivo grande y extrayendo la cadena de comprobación",
      "发消息或创建任务…": "Envía un mensaje o crea una tarea…",
      "请完整读取这个文件并总结…": "Lee este archivo por completo y resúmelo…",
      "1/3 读取缓存": "1/3 Leyendo caché",
      "2/3 写文档": "2/3 Escribiendo el resumen",
      "3/3 替换历史": "3/3 Sustituyendo el historial",
      "补全 2/3": "Completando 2/3",
      "写文档": "Escribiendo el resumen",
      "压缩中 · 2/3 · 00:42": "Comprimiendo · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Escribiendo el resumen",
      "00:42 · 消息会排队": "00:42 · mensajes en cola",
      "10,735 / 30,000 · 消息会排队": "10.735 / 30.000 · mensajes en cola",
      "20,000 最低": "20.000 mín.",
      "上下文 {used} / {cap}": "Contexto {used} / {cap}",
      "上下文 {used}": "Contexto {used}",
      "第 {n} 次请求": "Solicitud {n}",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "Se comprimió 1 mensaje del historial (~{tokens} tokens)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "Se comprimieron {n} mensajes del historial (~{tokens} tokens)",
      "正在重写摘要 · {time}": "Reescribiendo el resumen · {time}",
      "正在补全摘要 · {time}": "Completando el resumen · {time}",
      "{time} · 期间消息会排队": "{time} · mensajes en cola durante el proceso",
      "压缩中 · {step} · {time}": "Comprimiendo · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · mensajes en cola",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "La compresión durante la tarea está activada, pero el margen de disparo es solo {trigger} y esta solicitud necesitó unos {needed} (incluidos pensamiento, salida del resumen y definiciones de herramientas), así que sigue sin caber.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "Al terminar este turno se usaban {used} / {window} tokens y quedaban solo {remaining}. Escribir el resumen requiere pensar y generar contenido (unos {needed}), la solicitud no cabe y no se comprimió nada; tu historial sigue intacto.",
      "已用 {used} / {window}": "Usado {used} / {window}",
      "余量 {remaining}": "Margen {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Sube el margen de disparo a {tokens}: la próxima vez se comprimirá mientras aún haya espacio y luego continuará la tarea.",
      "把触发余量提高到 {tokens}": "Subir el margen de disparo a {tokens}",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "El valor sugerido se calcula con la ventana actual del modelo ({window}) y se limita a la mitad de la ventana; se aplica en la próxima comprobación.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "El margen de disparo predeterminado es {tokens} tokens y puedes cambiarlo en los ajustes. Se aplica de inmediato, sin reiniciar y sin modificar tus archivos de configuración.",
      "1 词": "1 palabra",
      "{n} 词": "{n} palabras",
      " · 触发时占窗口 {pct}%": " · {pct} % de la ventana al dispararse",
      "触发时占窗口 {pct}%": "{pct} % de la ventana al dispararse",
      "查看详情": "Ver detalles",
      "1 条 / {tokens} tokens": "1 mensaje / {tokens} tokens",
      "{n} 条 / {tokens} tokens": "{n} mensajes / {tokens} tokens",
      "第 {n} 次压缩": "Compresión n.º {n}",
      "触发点阈值 {tokens}": "Umbral de disparo {tokens}",
      "压缩后 {tokens}": "Tras compresión {tokens}",
      "示例窗口 {tokens} tokens": "Ventana de ejemplo {tokens} tokens",
      "触发线 · 已用 {tokens}": "Línea de disparo · usado {tokens}",
      "已用 {tokens}": "Usado {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Cola literal ≈ {tokens}",
      "触发余量 {tokens}": "Margen de disparo {tokens}",
      "窗口 {tokens}": "Ventana {tokens}",
      "{tokens} 窗口一半": "{tokens} · mitad de la ventana",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Ejemplo: ventana de 250 K, 20 K reservados para la respuesta, 10 K de margen → {budget} utilizables; {ratio} % ≈ {tokens} tokens",
      "（距输入上限余 {tokens}）": "(quedan {tokens} por debajo del límite de entrada)",
      "留空 = 恢复默认 {tokens} tokens。": "Vacío = restaurar el predeterminado de {tokens} tokens.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Próxima compresión: límite de {tokens} tokens por resumen.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Límite de salida de una sola generación de resumen. Predeterminado: {tokens} tokens; mínimo 8.192; vacío restaura el predeterminado. Al llegar al límite, se continúa o reescribe automáticamente, cada uno con su propio presupuesto.",
    };

    /* fr dictionary - same Chinese-source keys as EN. */
    var FR = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Budget {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (plafonné)",
      "余 {tokens}": "Reste {tokens}",
      "已接管": "Actif",
      "● {n} 项未保存": "● {n} non enregistré(s)",
      "已保存": "Enregistré",
      "接管": "Prise en charge",
      "默认（1M）": "Par défaut (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Niveau Par défaut (1M) : toute taille de fenêtre sans réglage propre hérite de celui-ci (calculé initialement pour 1M)",
      "默认档 · 未单独设置的窗口自动继承": "Niveau par défaut · les fenêtres sans réglage propre héritent automatiquement",
      "已单独设置": "Réglage propre à cette fenêtre",
      "恢复继承默认（1M）": "Réhériter de Par défaut (1M)",
      "继承默认（1M）": "Hérite de Par défaut (1M)",
      "触发": "Déclenchement",
      "任务中途": "En cours de tâche",
      "触发点 {tokens}": "Déclencheur {tokens}",
      "保留尾 ≈ {tokens}": "Queue conservée ≈ {tokens}",
      "中途线 {tokens}": "Ligne en cours {tokens}",
      "显示": "Affichage",
      "遇到问题或有建议？": "Un problème ou une suggestion ?",
      "意见反馈": "Retour",
      "意见反馈：在 GitHub 新建 issue": "Retour : ouvrir une nouvelle issue GitHub",
      "会话压缩": "Compression de session",
      "压缩": "Compression",
      "启用插件": "Activer le plugin",
      "已停用": "Désactivé",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "Une fois le seuil atteint, on attend que l'agent soit inactif pour replier l'historique en un résumé ; la compression est prise en charge par ce plugin.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "Une fois désactivée, la compression revient à l'implémentation native de DSH : repli automatique selon le seuil natif, et /compact reste disponible manuellement.",
      "生效范围": "Portée d'application",
      "全局": "Toutes les configurations",
      "预设": "Configurations sélectionnées",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Seules les configurations cochées sont compressées par le plugin ; les autres conservent le comportement natif de DSH",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Toutes les configurations que ce plugin peut prendre en charge sont compressées par lui, avec ces mêmes réglages",
      "未命名预设": "Configuration sans nom",
      "正在向 DSH 读取预设名单…": "Lecture de la liste des configurations de DSH…",
      "读取预设名单失败：": "Impossible de lire la liste des configurations : ",
      "。重新打开本页会再读一次。": ". Rouvrez cette page pour réessayer.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "Ce plugin n'est encore connecté à aucune configuration. Redémarrez DSH pour réessayer ; si la liste reste vide, DSH n'a renvoyé aucune configuration.",
      "压缩显示方式": "Mode d'affichage de la compression",
      "压缩中样式": "Indicateur de progression",
      "轨道环": "Anneau orbital",
      "状态条": "Barre d'état",
      "进度环": "Anneau de progression",
      "顶部条": "Barre supérieure",
      "右上角": "Carte en coin",
      "压缩时间线": "Chronologie des compressions",
      "显示位置": "Afficher dans",
      "对话区域": "Zone de discussion",
      "压缩页签": "Onglet Compression",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Ajoute un onglet « Compression » après « Trace » ; ne prend pas de place fixe.",
      "时间线样式": "Style de chronologie",
      "火种刻度": "Graduations braise",
      "胶囊流": "Flux de gélules",
      "环相": "Anneaux de phase",
      "静默刻度": "Graduations silencieuses",
      "比例柱": "Barres proportionnelles",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Heure alignée à droite et perles sur l'axe, comme une piste de journal ; densité d'information maximale.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "Une gélule par compression, la plus récente en orange plein ; zone de clic la plus grande.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Chaque perle est un anneau de progression ; la longueur de l'arc indique la part de la fenêtre au déclenchement.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "Par défaut, seule la ligne et l'heure ; au survol, durée, longueur et type de déclenchement.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Trace la longueur du résumé sous forme de barre horizontale : on voit d'un coup d'œil quelle compression a le plus économisé.",
      " · 推荐": " · Recommandé",
      "任务中途压缩": "Compression en cours de tâche",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Mesure l'espace restant avant chaque étape ; sous le seuil de déclenchement, replie d'abord l'historique puis poursuit la tâche.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "Désactivé par défaut : compression uniquement à la fin de la tâche. Une fois activé, chaque étape vérifie l'espace et compresse d'abord si nécessaire.",
      "任务中途压缩触发余量": "Marge de déclenchement pour compression en cours de tâche",
      "压缩失败提示": "Alertes d'échec de compression",
      "压缩触发点": "Seuil de compression",
      "压缩触发点百分比": "Seuil de compression (pourcentage)",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Lorsque l'occupation du contexte atteint ce seuil, on attend la fin de la réponse en cours pour compresser",
      "（已封顶，再往上不会更晚触发）": " (plafond atteint ; monter davantage ne retarde pas le déclenchement)",
      "摘要上限": "Limite de sortie du résumé",
      "摘要上限 tokens": "Limite de sortie du résumé (tokens)",
      "请输入整数 tokens。": "Saisissez un nombre entier de tokens.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Minimum 8 192 tokens : en dessous, le résumé ne tient pas dans les sections du modèle et demande sans cesse une suite.",
      "恢复默认": "Rétablir la valeur par défaut",
      "摘要模板": "Modèle de résumé",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "Le modèle écrit le résumé selon ce modèle. Il est relu à chaque compression : les modifications n'imposent pas de redémarrage. Ce modèle est une traduction directe du modèle de compression natif de DSH en chinois ; pour annuler vos modifications, supprimez le fichier du disque puis redémarrez DSH : il sera recréé automatiquement.",
      "模板文件路径": "Chemin du fichier modèle",
      "打开文件": "Ouvrir le fichier",
      "所在文件夹": "Ouvrir le dossier",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Laissez vide pour utiliser le chemin par défaut selon la langue de l'interface ; si le fichier n'existe pas, le moteur le génère depuis le modèle intégré.",
      "它是怎么压缩的": "Comment ça compresse ?",
      "到点后不立即动手，等 agent 结束当前回合。": "N'agit pas dès que le seuil est atteint : attend que l'agent termine son tour.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "Pour écrire le résumé, réutilise le contexte déjà calculé par cette conversation (cache hit), au lieu de relire tout l'historique.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Ne remplace que le bloc le plus ancien de l'historique par un résumé. Les ~16 % les plus récents de la fenêtre restent mot pour mot, et la coupure ne sépare jamais un appel d'outil de son résultat.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "Tour suivant = message système + définitions d'outils + ce résumé + les messages récents conservés mot pour mot ; les anciens messages restent dans le journal et sont restaurables avec rewind.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Compression manuelle : envoyez /compact dans la conversation pour replier une fois à tout moment, sans tenir compte de ce pourcentage.",
      "保存": "Enregistrer",
      "保存中…": "Enregistrement…",
      "撤销改动": "Annuler les modifications",
      "已保存，下次判定生效": "Enregistré : prend effet à la prochaine vérification",
      "已打开": "Ouvert",
      "（保存后生效）": "(prend effet après enregistrement)",
      "读取设置中…": "Lecture des réglages…",
      "无法读取设置：": "Impossible de lire les réglages : ",
      "连接服务不可用": "Service de connexion indisponible",
      "正在压缩历史会话": "Compression de l'historique de la conversation",
      "正在压缩历史会话…": "Compression de l'historique de la conversation…",
      "正在补全摘要": "Complétion du résumé",
      "正在从头重写摘要": "Réécriture du résumé depuis le début",
      "压缩完成": "Compression terminée",
      "压缩可能已中断（超时）· 历史未改动": "La compression a pu être interrompue (délai dépassé) · historique inchangé",
      "摘要生成失败 · 历史未改动": "Échec de la génération du résumé · historique inchangé",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Résumé incomplet, envoi abandonné · nouvelle tentative au prochain instant d'inactivité",
      "压缩已取消 · 下次空闲重试": "Compression annulée · nouvelle tentative au prochain instant d'inactivité",
      "没有需要压缩的历史": "Aucun historique à compresser",
      "旧消息仍可用回滚功能恢复": "Les anciens messages restent restaurables avec rewind",
      "下次空闲重试": "Nouvelle tentative au prochain instant d'inactivité",
      "下一次空闲会重新尝试": "Nouvelle tentative au prochain moment d'inactivité",
      "压缩期间发送的消息会排队": "Les messages envoyés pendant la compression sont mis en file d'attente",
      "期间发送的消息会排队": "Les messages envoyés entre-temps sont mis en file d'attente",
      "取消压缩（历史保持原样，排队的消息会保留）": "Annuler la compression (historique inchangé, messages en attente conservés)",
      "取消": "Annuler",
      "关闭": "Fermer",
      "关闭状态提示": "Masquer cet avis",
      "完成后把最旧的这段历史收成一条摘要": "Une fois terminée, ce bloc ancien de l'historique devient un seul résumé.",
      "压缩用时": "Durée",
      "触发方式": "Type de déclenchement",
      "摘要": "Résumé",
      "摘要输出": "Sortie du résumé",
      "替换历史": "Historique remplacé",
      "模型": "Modèle",
      "压缩详情": "Détails de la compression",
      "触发时上下文": "Contexte au déclenchement",
      "占窗口": "De la fenêtre",
      "摘要全文": "Résumé complet",
      "缩小摘要字号": "Réduire la taille du résumé",
      "放大摘要字号": "Agrandir la taille du résumé",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Les comptages et durées sont calculés localement ; les tokens proviennent de l'usage de DSH et de l'appel de résumé, sans consommation de modèle supplémentaire.",
      "（本次未记录摘要）": "(aucun résumé enregistré pour cette exécution)",
      "读取压缩记录中…": "Lecture des journaux de compression…",
      "还没有压缩记录": "Aucune compression pour l'instant",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "Après un seuil atteint ou un /compact manuel, cette liste affiche l'heure, la durée et le résumé de chaque compression.",
      "压缩事件": "Événements de compression",
      "对话": "Chat",
      "轨迹": "Traces",
      "自动": "Automatique",
      "自动（空闲时）": "Automatique (inactif)",
      "自动（任务中途）": "Automatique (en cours de tâche)",
      "自动（中途）": "Automatique (en cours)",
      "手动 /compact": "Manuel (/compact)",
      "1 字": "1 mot",
      "{n} 字": "{n} mots",
      "1 条": "1 message",
      "{n} 条": "{n} messages",
      "1 字符": "1 caractère",
      "{n} 字符": "{n} caractères",
      "中途压缩失败": "Échec de la compression en cours de tâche",
      "摘要生成失败": "Échec de la génération du résumé",
      "中途压缩也失败了": "La compression en cours de tâche a aussi échoué",
      "触发余量偏小，压缩请求放不下": "La marge de déclenchement est trop faible : la demande de compression n'a pas tenu.",
      "上下文余量不足，历史未改动": "Contexte insuffisant · historique inchangé",
      "已用上下文": "Contexte utilisé",
      "当前触发余量": "Marge de déclenchement actuelle",
      "压缩请求可用余量": "Espace disponible pour la demande de compression",
      "思考 + 摘要 + 输出预留": "réflexion + résumé + réserve de sortie",
      "不再提示这类失败": "Ne plus afficher ce type d'échec",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "Vous pouvez le réactiver dans Réglages → Compression de session → Alertes d'échec de compression",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "Une fois la compression en cours de tâche activée, chaque étape vérifie la marge et compresse d'abord si elle est insuffisante, au lieu d'attendre la dernière réponse.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "N'attendre la fin de la tâche peut laisser le dernier tour presque sans fenêtre, sans place pour écrire le résumé ; cette option avance la compression entre deux étapes.",
      "启用任务中途压缩": "Activer la compression en cours de tâche",
      "暂不调整": "Pas maintenant",
      "稍后": "Plus tard",
      "缺：": "Manquants : ",
      "读取大文件并提取校验串": "Lecture d'un grand fichier et extraction de la chaîne de contrôle",
      "发消息或创建任务…": "Envoyez un message ou créez une tâche…",
      "请完整读取这个文件并总结…": "Lisez ce fichier en entier et résumez-le…",
      "1/3 读取缓存": "1/3 Lecture du cache",
      "2/3 写文档": "2/3 Rédaction du résumé",
      "3/3 替换历史": "3/3 Remplacement de l'historial",
      "补全 2/3": "Complétion 2/3",
      "写文档": "Rédaction du résumé",
      "压缩中 · 2/3 · 00:42": "Compression · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Rédaction du résumé",
      "00:42 · 消息会排队": "00:42 · messages en file d'attente",
      "10,735 / 30,000 · 消息会排队": "10 735 / 30 000 · messages en file d'attente",
      "20,000 最低": "20 000 min.",
      "上下文 {used} / {cap}": "Contexte {used} / {cap}",
      "上下文 {used}": "Contexte {used}",
      "第 {n} 次请求": "Requête {n}",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "1 message d'historique compressé (~{tokens} tokens)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "{n} messages d'historique compressés (~{tokens} tokens)",
      "正在重写摘要 · {time}": "Réécriture du résumé · {time}",
      "正在补全摘要 · {time}": "Complétion du résumé · {time}",
      "{time} · 期间消息会排队": "{time} · messages en file d'attente pendant ce temps",
      "压缩中 · {step} · {time}": "Compression · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · messages en file d'attente",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "La compression en cours de tâche est activée, mais la marge de déclenchement n'est que de {trigger} alors que cette demande nécessitait environ {needed} (réflexion, sortie du résumé et définitions d'outils inclus) : elle ne tient toujours pas.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "À la fin de ce tour, le contexte utilisait {used} / {window} tokens et il ne restait que {remaining}. Écrire le résumé demande de réfléchir et de générer (environ {needed}) : la demande n'a pas tenu, la compression n'a pas eu lieu et votre historique est inchangé.",
      "已用 {used} / {window}": "Utilisé {used} / {window}",
      "余量 {remaining}": "Marge {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Augmentez la marge de déclenchement à {tokens} : la prochaine fois, la compression aura lieu tant qu'il reste de la place, puis la tâche reprendra.",
      "把触发余量提高到 {tokens}": "Augmenter la marge à {tokens}",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "La valeur suggérée est calculée à partir de la fenêtre actuelle du modèle ({window}) et plafonnée à la moitié ; elle prend effet à la prochaine vérification.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "La marge de déclenchement par défaut est de {tokens} tokens, modifiable dans les réglages. Effet immédiat, sans redémarrage et sans modification de vos fichiers de configuration.",
      "1 词": "1 mot",
      "{n} 词": "{n} mots",
      " · 触发时占窗口 {pct}%": " · {pct} % de la fenêtre au déclenchement",
      "触发时占窗口 {pct}%": "{pct} % de la fenêtre au déclenchement",
      "查看详情": "Voir les détails",
      "1 条 / {tokens} tokens": "1 message / {tokens} tokens",
      "{n} 条 / {tokens} tokens": "{n} messages / {tokens} tokens",
      "第 {n} 次压缩": "Compression n° {n}",
      "触发点阈值 {tokens}": "Seuil de déclenchement {tokens}",
      "压缩后 {tokens}": "Après compression {tokens}",
      "示例窗口 {tokens} tokens": "Fenêtre d'exemple {tokens} tokens",
      "触发线 · 已用 {tokens}": "Ligne de déclenchement · utilisé {tokens}",
      "已用 {tokens}": "Utilisé {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Queue littérale ≈ {tokens}",
      "触发余量 {tokens}": "Marge de déclenchement {tokens}",
      "窗口 {tokens}": "Fenêtre {tokens}",
      "{tokens} 窗口一半": "{tokens} · moitié de la fenêtre",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Exemple : fenêtre de 250 K, 20 K réservés à la réponse, 10 K de marge → {budget} utilisables ; {ratio} % ≈ {tokens} tokens",
      "（距输入上限余 {tokens}）": "(il reste {tokens} sous la limite d'entrée)",
      "留空 = 恢复默认 {tokens} tokens。": "Vide = rétablir {tokens} tokens par défaut.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Prochaine compression : limite de {tokens} tokens par résumé.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Limite de sortie d'une génération de résumé. Par défaut {tokens} tokens, minimum 8 192 ; vide rétablit la valeur par défaut. Une fois la limite atteinte, une suite ou une réécriture est lancée automatiquement, chacune avec son propre budget.",
    };

    /* de dictionary - same Chinese-source keys as EN. */
    var DE = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Budget {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (gedeckelt)",
      "余 {tokens}": "Noch {tokens}",
      "已接管": "Aktiv",
      "● {n} 项未保存": "● {n} ungespeichert",
      "已保存": "Gespeichert",
      "接管": "Übernahme",
      "默认（1M）": "Standard (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Standardstufe (1M): Jede Fensterlänge ohne eigene Einstellung erbt diese (anfangs für 1M berechnet)",
      "默认档 · 未单独设置的窗口自动继承": "Standardstufe · Fenster ohne eigene Einstellung erben automatisch",
      "已单独设置": "Eigene Einstellung für dieses Fenster",
      "恢复继承默认（1M）": "Wieder Standard (1M) erben",
      "继承默认（1M）": "Erbt Standard (1M)",
      "触发": "Auslöser",
      "任务中途": "Während der Aufgabe",
      "触发点 {tokens}": "Auslöser {tokens}",
      "保留尾 ≈ {tokens}": "Behaltenes Ende ≈ {tokens}",
      "中途线 {tokens}": "Zwischenlinie {tokens}",
      "显示": "Anzeige",
      "遇到问题或有建议？": "Problem oder Vorschlag?",
      "意见反馈": "Feedback",
      "意见反馈：在 GitHub 新建 issue": "Feedback: neues GitHub-Issue öffnen",
      "会话压缩": "Sitzungs-Komprimierung",
      "压缩": "Komprimierung",
      "启用插件": "Plugin aktivieren",
      "已停用": "Deaktiviert",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "Sobald der Auslöser erreicht ist, wartet das Plugin, bis der Agent untätig ist, und faltet den Verlauf zu einer Zusammenfassung; die Komprimierung übernimmt dieses Plugin.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "Nach dem Abschalten fällt die Komprimierung auf DSHs natives Verhalten zurück: automatisches Falten am nativen Schwellwert, und /compact funktioniert weiterhin manuell.",
      "生效范围": "Geltungsbereich",
      "全局": "Alle Presets",
      "预设": "Ausgewählte Presets",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Nur die aktivierten Presets werden vom Plugin komprimiert, alle anderen behalten das DSH-Standardverhalten",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Alle Presets, die dieses Plugin übernehmen kann, werden von ihm komprimiert und teilen diese Einstellungen",
      "未命名预设": "Unbenanntes Preset",
      "正在向 DSH 读取预设名单…": "Presets werden von DSH geladen…",
      "读取预设名单失败：": "Presets konnten nicht geladen werden: ",
      "。重新打开本页会再读一次。": ". Öffnen Sie diese Seite erneut, um es noch einmal zu versuchen.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "Dieses Plugin ist noch mit keinem Preset verbunden. Starten Sie DSH neu, um es erneut zu versuchen; bleibt die Liste leer, hat DSH keine Presets zurückgegeben.",
      "压缩显示方式": "Anzeigeart der Komprimierung",
      "压缩中样式": "Fortschrittsanzeige",
      "轨道环": "Orbitalring",
      "状态条": "Statusleiste",
      "进度环": "Fortschrittsring",
      "顶部条": "Obere Leiste",
      "右上角": "Eckenkarte",
      "压缩时间线": "Komprimierungs-Zeitleiste",
      "显示位置": "Anzeigen in",
      "对话区域": "Chatbereich",
      "压缩页签": "Registerkarte Komprimierung",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Fügt nach „Ablauf“ ein Register „Komprimierung“ hinzu; nimmt keinen festen Platz ein.",
      "时间线样式": "Zeitleisten-Stil",
      "火种刻度": "Glutmarken",
      "胶囊流": "Kapselfluss",
      "环相": "Phasenringe",
      "静默刻度": "Stille Marken",
      "比例柱": "Proportionalbalken",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Zeit rechtsbündig, Perlen auf der Achse, wie ein Protokollpfad; höchste Informationsdichte.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "Eine Kapsel pro Komprimierung, die neueste mit voller Orangefarbe; größte Klickfläche.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Jede Perle ist ein Fortschrittsring; die Bogenlänge zeigt den Fensteranteil beim Auslösen.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "Standardmäßig nur Linie und Zeit; beim Hover werden Dauer, Länge und Auslöser angezeigt.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Zeichnet die Länge der Zusammenfassung als Balken, damit Sie auf einen Blick sehen, welche Komprimierung am meisten brachte.",
      " · 推荐": " · Empfohlen",
      "任务中途压缩": "Komprimierung während der Aufgabe",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Vor jedem Schritt wird der verbleibende Platz geprüft; liegt er unter der Auslöse-Marge, wird zuerst der Verlauf gefaltet und die Aufgabe fortgesetzt.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "Standardmäßig aus: Komprimierung erst nach Ende der Aufgabe. Wenn aktiv, wird vor jedem Schritt geprüft und bei Bedarf zuerst komprimiert.",
      "任务中途压缩触发余量": "Auslöse-Marge für Komprimierung während der Aufgabe",
      "压缩失败提示": "Fehlermeldungen bei Komprimierung",
      "压缩触发点": "Komprimierungs-Auslöser",
      "压缩触发点百分比": "Komprimierungs-Auslöser (Prozent)",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Sobald die Kontextnutzung diesen Anteil erreicht, wird nach Ende der aktuellen Antwort komprimiert",
      "（已封顶，再往上不会更晚触发）": " (Obergrenze: höher bringt keinen späteren Auslöser)",
      "摘要上限": "Ausgabe-Limit der Zusammenfassung",
      "摘要上限 tokens": "Ausgabe-Limit der Zusammenfassung (Tokens)",
      "请输入整数 tokens。": "Bitte eine ganze Zahl von Tokens eingeben.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Mindestens 8.192 Tokens: darunter passt die Zusammenfassung nicht in die Modell-Abschnitte und fordert wiederholt Fortsetzungen an.",
      "恢复默认": "Standard wiederherstellen",
      "摘要模板": "Zusammenfassungsvorlage",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "Das Modell schreibt die Zusammenfassung nach dieser Vorlage. Sie wird bei jeder Komprimierung neu gelesen, Änderungen brauchen keinen Neustart. Diese Vorlage ist eine direkte Übersetzung von DSHs nativer Komprimierungsvorlage; um eigene Änderungen rückgängig zu machen, löschen Sie die Vorlagendatei von der Festplatte und starten DSH neu – sie wird automatisch neu erstellt.",
      "模板文件路径": "Pfad der Vorlagendatei",
      "打开文件": "Datei öffnen",
      "所在文件夹": "Ordner öffnen",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Leer lassen verwendet den Standardpfad je nach Sprache der Oberfläche; fehlt die Datei, erzeugt die Engine sie aus der integrierten Vorlage.",
      "它是怎么压缩的": "Wie komprimiert es?",
      "到点后不立即动手，等 agent 结束当前回合。": "Handelt nicht sofort beim Erreichen des Punktes, sondern wartet, bis der Agent den aktuellen Schritt beendet.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "Beim Schreiben der Zusammenfassung wird der bereits berechnete Kontext dieses Gesprächs wiederverwendet (Cache-Treffer), statt den Verlauf neu zu berechnen.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Nur der älteste Verlaufsabschnitt wird durch eine Zusammenfassung ersetzt. Die jüngsten ~16 % des Fensters bleiben wörtlich erhalten, und der Schnitt trennt nie einen Tool-Aufruf von seinem Ergebnis.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "Nächster Turn = Systemprompt + Tool-Definitionen + diese Zusammenfassung + die wörtlich erhaltenen letzten Nachrichten; alte Nachrichten bleiben im Sitzungsprotokoll und sind mit Rewind wiederherstellbar.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Manuelle Komprimierung: Senden Sie jederzeit /compact im Gespräch, um einmal zu falten – unabhängig von diesem Anteil.",
      "保存": "Speichern",
      "保存中…": "Speichern…",
      "撤销改动": "Änderungen verwerfen",
      "已保存，下次判定生效": "Gespeichert – gilt ab der nächsten Prüfung",
      "已打开": "Geöffnet",
      "（保存后生效）": "(gilt nach dem Speichern)",
      "读取设置中…": "Einstellungen werden geladen…",
      "无法读取设置：": "Einstellungen konnten nicht geladen werden: ",
      "连接服务不可用": "Verbindungsdienst nicht verfügbar",
      "正在压缩历史会话": "Gesprächsverlauf wird komprimiert",
      "正在压缩历史会话…": "Gesprächsverlauf wird komprimiert…",
      "正在补全摘要": "Zusammenfassung wird vervollständigt",
      "正在从头重写摘要": "Zusammenfassung wird neu geschrieben",
      "压缩完成": "Komprimierung abgeschlossen",
      "压缩可能已中断（超时）· 历史未改动": "Komprimierung wurde möglicherweise unterbrochen (Zeitüberschreitung) · Verlauf unverändert",
      "摘要生成失败 · 历史未改动": "Zusammenfassung fehlgeschlagen · Verlauf unverändert",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Zusammenfassung unvollständig, nicht übernommen · neuer Versuch bei Untätigkeit",
      "压缩已取消 · 下次空闲重试": "Komprimierung abgebrochen · neuer Versuch bei Untätigkeit",
      "没有需要压缩的历史": "Kein Verlauf zum Komprimieren",
      "旧消息仍可用回滚功能恢复": "Alte Nachrichten sind weiterhin mit Rewind wiederherstellbar",
      "下次空闲重试": "Neuer Versuch bei Untätigkeit",
      "下一次空闲会重新尝试": "Neuer Versuch beim nächsten Moment der Untätigkeit",
      "压缩期间发送的消息会排队": "Während der Komprimierung gesendete Nachrichten werden in die Warteschlange gestellt",
      "期间发送的消息会排队": "In der Zwischenzeit gesendete Nachrichten werden in die Warteschlange gestellt",
      "取消压缩（历史保持原样，排队的消息会保留）": "Komprimierung abbrechen (Verlauf bleibt unverändert, wartende Nachrichten bleiben erhalten)",
      "取消": "Abbrechen",
      "关闭": "Schließen",
      "关闭状态提示": "Hinweis schließen",
      "完成后把最旧的这段历史收成一条摘要": "Nach Abschluss wird dieser älteste Verlaufsabschnitt zu einer einzigen Zusammenfassung.",
      "压缩用时": "Dauer",
      "触发方式": "Auslöser",
      "摘要": "Zusammenfassung",
      "摘要输出": "Ausgabe der Zusammenfassung",
      "替换历史": "Ersetzter Verlauf",
      "模型": "Modell",
      "压缩详情": "Komprimierungsdetails",
      "触发时上下文": "Kontext beim Auslösen",
      "占窗口": "Von Fenster",
      "摘要全文": "Vollständige Zusammenfassung",
      "缩小摘要字号": "Schriftgrad der Zusammenfassung verringern",
      "放大摘要字号": "Schriftgrad der Zusammenfassung vergrößern",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Wortzahlen und Dauern werden lokal berechnet; Tokens stammen aus DSHs Nutzung und dem Zusammenfassungs-Aufruf – kein zusätzlicher Modellverbrauch.",
      "（本次未记录摘要）": "(für diesen Lauf wurde keine Zusammenfassung aufgezeichnet)",
      "读取压缩记录中…": "Komprimierungsprotokolle werden geladen…",
      "还没有压缩记录": "Noch keine Komprimierungen",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "Nach Erreichen des Auslösers oder manuellem /compact erscheinen hier Zeit, Dauer und Zusammenfassung jeder Komprimierung.",
      "压缩事件": "Komprimierungsereignisse",
      "对话": "Chat",
      "轨迹": "Spuren",
      "自动": "Automatisch",
      "自动（空闲时）": "Automatisch (untätig)",
      "自动（任务中途）": "Automatisch (während der Aufgabe)",
      "自动（中途）": "Automatisch (unterwegs)",
      "手动 /compact": "Manuell (/compact)",
      "1 字": "1 Wort",
      "{n} 字": "{n} Wörter",
      "1 条": "1 Nachricht",
      "{n} 条": "{n} Nachrichten",
      "1 字符": "1 Zeichen",
      "{n} 字符": "{n} Zeichen",
      "中途压缩失败": "Komprimierung während der Aufgabe fehlgeschlagen",
      "摘要生成失败": "Zusammenfassung fehlgeschlagen",
      "中途压缩也失败了": "Auch die Komprimierung während der Aufgabe ist fehlgeschlagen",
      "触发余量偏小，压缩请求放不下": "Auslöse-Marge zu klein – die Komprimierungsanforderung passte nicht hinein.",
      "上下文余量不足，历史未改动": "Kontext-Marge zu gering · Verlauf unverändert",
      "已用上下文": "Verwendeter Kontext",
      "当前触发余量": "Aktuelle Auslöse-Marge",
      "压缩请求可用余量": "Für die Komprimierungsanforderung verfügbarer Platz",
      "思考 + 摘要 + 输出预留": "Denken + Zusammenfassung + Ausgabereserve",
      "不再提示这类失败": "Diesen Fehler nicht mehr anzeigen",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "Sie können es unter Einstellungen → Sitzungs-Komprimierung → Fehlermeldungen bei Komprimierung wieder aktivieren",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "Mit aktivierter Komprimierung während der Aufgabe wird vor jedem Schritt die Marge geprüft und bei Bedarf zuerst komprimiert, statt bis zur letzten Antwort zu warten.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "Wartet man nur bis zum Ende der Aufgabe, kann die letzte Runde das Fenster fast aufbrauchen und die Zusammenfassung hat keinen Platz; diese Option verlegt die Komprimierung zwischen zwei Schritte.",
      "启用任务中途压缩": "Komprimierung während der Aufgabe aktivieren",
      "暂不调整": "Jetzt nicht",
      "稍后": "Später",
      "缺：": "Fehlt: ",
      "读取大文件并提取校验串": "Große Datei lesen und Prüfzeichen extrahieren",
      "发消息或创建任务…": "Nachricht senden oder Aufgabe erstellen…",
      "请完整读取这个文件并总结…": "Diese Datei vollständig lesen und zusammenfassen…",
      "1/3 读取缓存": "1/3 Cache lesen",
      "2/3 写文档": "2/3 Zusammenfassung schreiben",
      "3/3 替换历史": "3/3 Verlauf ersetzen",
      "补全 2/3": "2/3 vervollständigen",
      "写文档": "Zusammenfassung schreiben",
      "压缩中 · 2/3 · 00:42": "Komprimierung · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Zusammenfassung schreiben",
      "00:42 · 消息会排队": "00:42 · Nachrichten in Warteschlange",
      "10,735 / 30,000 · 消息会排队": "10.735 / 30.000 · Nachrichten in Warteschlange",
      "20,000 最低": "20.000 min.",
      "上下文 {used} / {cap}": "Kontext {used} / {cap}",
      "上下文 {used}": "Kontext {used}",
      "第 {n} 次请求": "Anfrage {n}",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "1 Verlaufsnachricht komprimiert (~{tokens} Tokens)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "{n} Verlaufsnachrichten komprimiert (~{tokens} Tokens)",
      "正在重写摘要 · {time}": "Zusammenfassung wird neu geschrieben · {time}",
      "正在补全摘要 · {time}": "Zusammenfassung wird vervollständigt · {time}",
      "{time} · 期间消息会排队": "{time} · Nachrichten zwischenzeitlich in Warteschlange",
      "压缩中 · {step} · {time}": "Komprimierung · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · Nachrichten in Warteschlange",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "Die Komprimierung während der Aufgabe ist aktiviert, aber die Auslöse-Marge beträgt nur {trigger}, während diese Anforderung etwa {needed} brauchte (Denken, Ausgabe der Zusammenfassung und Tool-Definitionen inbegriffen) – sie passt weiterhin nicht.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "Am Ende dieser Runde waren {used} / {window} Tokens verbraucht und nur {remaining} übrig. Das Schreiben der Zusammenfassung erfordert Denken und Generieren (etwa {needed}), die Anforderung passte nicht – die Komprimierung wurde nicht ausgeführt und Ihr Verlauf blieb unverändert.",
      "已用 {used} / {window}": "Verbraucht {used} / {window}",
      "余量 {remaining}": "Marge {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Erhöhen Sie die Auslöse-Marge auf {tokens}: das nächste Mal wird komprimiert, solange noch Platz ist, und dann die Aufgabe fortgesetzt.",
      "把触发余量提高到 {tokens}": "Auslöse-Marge auf {tokens} erhöhen",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "Der vorgeschlagene Wert wird aus dem aktuellen Modellfenster ({window}) berechnet und auf die Hälfte des Fensters begrenzt; er gilt ab der nächsten Prüfung.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "Die Standard-Auslöse-Marge beträgt {tokens} Tokens und ist in den Einstellungen änderbar. Sie gilt sofort, ohne Neustart und ohne Ihre Konfigurationsdateien zu verändern.",
      "1 词": "1 Wort",
      "{n} 词": "{n} Wörter",
      " · 触发时占窗口 {pct}%": " · {pct} % des Fensters beim Auslösen",
      "触发时占窗口 {pct}%": "{pct} % des Fensters beim Auslösen",
      "查看详情": "Details ansehen",
      "1 条 / {tokens} tokens": "1 Nachricht / {tokens} Tokens",
      "{n} 条 / {tokens} tokens": "{n} Nachrichten / {tokens} Tokens",
      "第 {n} 次压缩": "Komprimierung Nr. {n}",
      "触发点阈值 {tokens}": "Auslöse-Schwellwert {tokens}",
      "压缩后 {tokens}": "Nach Komprimierung {tokens}",
      "示例窗口 {tokens} tokens": "Beispiel-Fenster {tokens} Tokens",
      "触发线 · 已用 {tokens}": "Auslöselinie · verbraucht {tokens}",
      "已用 {tokens}": "Verbraucht {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Wörtlicher Rest ≈ {tokens}",
      "触发余量 {tokens}": "Auslöse-Marge {tokens}",
      "窗口 {tokens}": "Fenster {tokens}",
      "{tokens} 窗口一半": "{tokens} · Hälfte des Fensters",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Beispiel: Fenster 250 K, 20 K für die Antwort reserviert, 10 K Marge → {budget} nutzbar; {ratio} % ≈ {tokens} Tokens",
      "（距输入上限余 {tokens}）": "(noch {tokens} unter dem Eingabelimit)",
      "留空 = 恢复默认 {tokens} tokens。": "Leer = Standard {tokens} Tokens wiederherstellen.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Nächste Komprimierung: Limit {tokens} Tokens pro Zusammenfassung.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Ausgabe-Limit einer einzelnen Zusammenfassung. Standard {tokens} Tokens, Minimum 8.192; leer stellt den Standard wieder her. Beim Erreichen des Limits wird automatisch fortgesetzt oder neu geschrieben, jeweils mit eigenem Budget.",
    };

    /* ru dictionary - same Chinese-source keys as EN. */
    var RU = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Бюджет {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (достигнут потолок)",
      "余 {tokens}": "Осталось {tokens}",
      "已接管": "Активен",
      "● {n} 项未保存": "● {n} не сохранено",
      "已保存": "Сохранено",
      "接管": "Перехват",
      "默认（1M）": "По умолчанию (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Уровень «По умолчанию (1M)»: все размеры окна без собственной настройки наследуют его (изначально рассчитан на 1M)",
      "默认档 · 未单独设置的窗口自动继承": "Уровень по умолчанию · окна без собственной настройки наследуют автоматически",
      "已单独设置": "Своя настройка для этого окна",
      "恢复继承默认（1M）": "Снова наследовать «По умолчанию (1M)»",
      "继承默认（1M）": "Наследует «По умолчанию (1M)»",
      "触发": "Триггер",
      "任务中途": "В ходе задачи",
      "触发点 {tokens}": "Триггер {tokens}",
      "保留尾 ≈ {tokens}": "Сохранённый хвост ≈ {tokens}",
      "中途线 {tokens}": "Линия середины {tokens}",
      "显示": "Отображение",
      "遇到问题或有建议？": "Нашли проблему или есть предложение?",
      "意见反馈": "Отзыв",
      "意见反馈：在 GitHub 新建 issue": "Отзыв: создать новое issue на GitHub",
      "会话压缩": "Сжатие сессии",
      "压缩": "Сжатие",
      "启用插件": "Включить плагин",
      "已停用": "Отключено",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "При достижении порога плагин ждёт, пока агент освободится, и сворачивает историю в одну сводку; сжатие выполняет этот плагин.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "После отключения сжатие возвращается к встроенной реализации DSH: автоматическое сворачивание по встроенному порогу, и /compact по-прежнему работает вручную.",
      "生效范围": "Область применения",
      "全局": "Все пресеты",
      "预设": "Выбранные пресеты",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Только отмеченные пресеты сжимаются плагином, остальные сохравают поведение DSH по умолчанию",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Все пресеты, которые плагин может подключить, сжимаются им и используют эти общие настройки",
      "未命名预设": "Пресет без названия",
      "正在向 DSH 读取预设名单…": "Читаю список пресетов из DSH…",
      "读取预设名单失败：": "Не удалось прочитать список пресетов: ",
      "。重新打开本页会再读一次。": ". Откройте эту страницу заново, чтобы повторить попытку.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "Плагин ещё не подключён ни к одному пресету. Перезапустите DSH, чтобы повторить; если список останется пустым, значит DSH не вернул пресеты.",
      "压缩显示方式": "Способ отображения сжатия",
      "压缩中样式": "Индикатор выполнения",
      "轨道环": "Орбитальное кольцо",
      "状态条": "Строка состояния",
      "进度环": "Кольцо прогресса",
      "顶部条": "Верхняя полоса",
      "右上角": "Карточка в углу",
      "压缩时间线": "Хронология сжатий",
      "显示位置": "Показывать в",
      "对话区域": "Области чата",
      "压缩页签": "Вкладке «Сжатие»",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Добавляет вкладку «Сжатие» после «Трассировки»; не занимает фиксированное место.",
      "时间线样式": "Стиль хронологии",
      "火种刻度": "Метки-искры",
      "胶囊流": "Поток капсул",
      "环相": "Кольца фаз",
      "静默刻度": "Тихие метки",
      "比例柱": "Пропорциональные полосы",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Время выровнено по правому краю, точки на оси — как журнал; максимальная плотность информации.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "Одна капсула на сжатие, самая последняя — сплошная оранжевая; самая большая область клика.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Каждая точка — кольцо прогресса; длина дуги показывает долю окна на момент срабатывания.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "По умолчанию только линия и время; при наведении — длительность, длина и способ срабатывания.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Рисует длину сводки горизонтальной полосой: с первого взгляда видно, какое сжатие дало больше всего.",
      " · 推荐": " · Рекомендуется",
      "任务中途压缩": "Сжатие во время задачи",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Перед каждым шагом проверяет остаток места; ниже порога сначала сворачивает историю, затем продолжает задачу.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "По умолчанию выключено: сжатие только после завершения задачи. При включении перед каждым шагом проверяется место и, если его мало, сначала выполняется сжатие.",
      "任务中途压缩触发余量": "Порог срабатывания для сжатия во время задачи",
      "压缩失败提示": "Уведомления об ошибках сжатия",
      "压缩触发点": "Точка срабатывания сжатия",
      "压缩触发点百分比": "Точка срабатывания сжатия (проценты)",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Когда заполнение контекста достигает этой доли, сжатие выполняется после окончания текущего ответа",
      "（已封顶，再往上不会更晚触发）": " (предел: выше не значит позже)",
      "摘要上限": "Лимит вывода сводки",
      "摘要上限 tokens": "Лимит вывода сводки (токены)",
      "请输入整数 tokens。": "Введите целое число токенов.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Минимум 8 192 токена: меньше сводка не помещается в разделы шаблона и вызывает повторные продолжения.",
      "恢复默认": "Восстановить по умолчанию",
      "摘要模板": "Шаблон сводки",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "Модель пишет сводку по этому шаблону. Он читается при каждом сжатии, поэтому изменения не требуют перезапуска. Этот шаблон — прямой перевод встроенного шаблона сжатия DSH; чтобы отменить свои изменения, удалите файл шаблона с диска и перезапустите DSH — он создастся заново автоматически.",
      "模板文件路径": "Путь к файлу шаблона",
      "打开文件": "Открыть файл",
      "所在文件夹": "Открыть папку",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Оставьте пустым, чтобы использовать путь по умолчанию для языка интерфейса; если файл отсутствует, движок создаст его из встроенного шаблона.",
      "它是怎么压缩的": "Как работает сжатие",
      "到点后不立即动手，等 agent 结束当前回合。": "Не действует сразу при достижении точки — ждёт, пока агент закончит текущий шаг.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "При написании сводки повторно использует уже вычисленный контекст этой беседы (попадание в кэш), а не пересчитывает всю историю.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Заменяется только самый старый участок истории одной сводкой. По­следние ~16% окна остаются дословно, и разрез никогда не разделяет вызов инструмента и его результат.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "Следующий ход = системная подсказка + определения инструментов + эта сводка + дословно сохранённые последние сообщения; старые сообщения остаются в журнале и восстанавливаются через rewind.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Ручное сжатие: отправьте /compact в чате, чтобы свернуть один раз в любой момент, независимо от этого процента.",
      "保存": "Сохранить",
      "保存中…": "Сохранение…",
      "撤销改动": "Отменить изменения",
      "已保存，下次判定生效": "Сохранено — применится при следующей проверке",
      "已打开": "Открыто",
      "（保存后生效）": "(применится после сохранения)",
      "读取设置中…": "Читаю настройки…",
      "无法读取设置：": "Не удалось прочитать настройки: ",
      "连接服务不可用": "Служба подключения недоступна",
      "正在压缩历史会话": "Сжатие истории беседы",
      "正在压缩历史会话…": "Сжатие истории беседы…",
      "正在补全摘要": "Дополнение сводки",
      "正在从头重写摘要": "Переписывание сводки с начала",
      "压缩完成": "Сжатие завершено",
      "压缩可能已中断（超时）· 历史未改动": "Сжатие могло прерваться (тайм-аут) · история не изменена",
      "摘要生成失败 · 历史未改动": "Не удалось создать сводку · история не изменена",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Сводка неполная, запись отменена · повтор при простое",
      "压缩已取消 · 下次空闲重试": "Сжатие отменено · повтор при простое",
      "没有需要压缩的历史": "Нет истории для сжатия",
      "旧消息仍可用回滚功能恢复": "Старые сообщения по-прежнему восстанавливаются через rewind",
      "下次空闲重试": "Повтор при простое",
      "下一次空闲会重新尝试": "Повтор в следующий момент простоя",
      "压缩期间发送的消息会排队": "Сообщения, отправленные во время сжатия, ставятся в очередь",
      "期间发送的消息会排队": "Сообщения, отправленные в это время, ставятся в очередь",
      "取消压缩（历史保持原样，排队的消息会保留）": "Отменить сжатие (история остаётся прежней, сообщения в очереди сохраняются)",
      "取消": "Отмена",
      "关闭": "Закрыть",
      "关闭状态提示": "Скрыть уведомление",
      "完成后把最旧的这段历史收成一条摘要": "После завершения этот старый участок истории превращается в одну сводку.",
      "压缩用时": "Длительность",
      "触发方式": "Способ срабатывания",
      "摘要": "Сводка",
      "摘要输出": "Вывод сводки",
      "替换历史": "Заменённая история",
      "模型": "Модель",
      "压缩详情": "Подробности сжатия",
      "触发时上下文": "Контекст на момент срабатывания",
      "占窗口": "Доля окна",
      "摘要全文": "Полная сводка",
      "缩小摘要字号": "Уменьшить размер сводки",
      "放大摘要字号": "Увеличить размер сводки",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Подсчёт слов и длительность вычисляются локально; токены берутся изusage DSH и вызова сводки — без дополнительной работы модели.",
      "（本次未记录摘要）": "(в этом запуске сводка не записана)",
      "读取压缩记录中…": "Читаю журналы сжатия…",
      "还没有压缩记录": "Сжатий пока нет",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "После достижения точки срабатывания или ручного /compact здесь появятся время, длительность и сводка каждого сжатия.",
      "压缩事件": "События сжатия",
      "对话": "Чат",
      "轨迹": "Трассы",
      "自动": "Автоматически",
      "自动（空闲时）": "Автоматически (простой)",
      "自动（任务中途）": "Автоматически (во время задачи)",
      "自动（中途）": "Автоматически (по пути)",
      "手动 /compact": "Вручную (/compact)",
      "1 字": "1 слово",
      "{n} 字": "{n} слов",
      "1 条": "1 сообщение",
      "{n} 条": "{n} сообщений",
      "1 字符": "1 символ",
      "{n} 字符": "{n} символов",
      "中途压缩失败": "Сжатие во время задачи не удалось",
      "摘要生成失败": "Не удалось создать сводку",
      "中途压缩也失败了": "Сжатие во время задачи тоже не удалось",
      "触发余量偏小，压缩请求放不下": "Порог срабатывания слишком мал — запрос на сжатие не поместился.",
      "上下文余量不足，历史未改动": "Недостаточно места в контексте · история не изменена",
      "已用上下文": "Использовано контекста",
      "当前触发余量": "Текущий порог срабатывания",
      "压缩请求可用余量": "Место, доступное запросу сжатия",
      "思考 + 摘要 + 输出预留": "размышление + сводка + резерв вывода",
      "不再提示这类失败": "Больше не показывать такие ошибки",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "Можно включить снова в Настройки → Сжатие сессии → Уведомления об ошибках сжатия",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "При включённом сжатии во время задачи перед каждым шагом проверяется запас и, если его мало, сначала выполняется сжатие, а не ожидание последнего ответа.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "Если ждать только конца задачи, последний ход может почти исчерпать окно, и на сводку не останется места; этот параметр переносит сжатие между шагами.",
      "启用任务中途压缩": "Включить сжатие во время задачи",
      "暂不调整": "Не сейчас",
      "稍后": "Позже",
      "缺：": "Не хватает: ",
      "读取大文件并提取校验串": "Читаю большой файл и извлекаю контрольную строку",
      "发消息或创建任务…": "Отправьте сообщение или создайте задачу…",
      "请完整读取这个文件并总结…": "Прочитайте этот файл целиком и обобщите его…",
      "1/3 读取缓存": "1/3 Чтение кэша",
      "2/3 写文档": "2/3 Написание сводки",
      "3/3 替换历史": "3/3 Замена истории",
      "补全 2/3": "Дополнение 2/3",
      "写文档": "Написание сводки",
      "压缩中 · 2/3 · 00:42": "Сжатие · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Написание сводки",
      "00:42 · 消息会排队": "00:42 · сообщения в очереди",
      "10,735 / 30,000 · 消息会排队": "10 735 / 30 000 · сообщения в очереди",
      "20,000 最低": "20 000 мин.",
      "上下文 {used} / {cap}": "Контекст {used} / {cap}",
      "上下文 {used}": "Контекст {used}",
      "第 {n} 次请求": "Запрос {n}",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "Сжато 1 сообщение истории (~{tokens} токенов)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "Сжато {n} сообщений истории (~{tokens} токенов)",
      "正在重写摘要 · {time}": "Переписывание сводки · {time}",
      "正在补全摘要 · {time}": "Дополнение сводки · {time}",
      "{time} · 期间消息会排队": "{time} · сообщения в очереди в это время",
      "压缩中 · {step} · {time}": "Сжатие · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · сообщения в очереди",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "Сжатие во время задачи включено, но порог срабатывания всего {trigger}, а этому запросу нужно около {needed} (включая размышление, вывод сводки и определения инструментов) — он всё равно не поместился.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "К концу этого хода контекст был использован на {used} / {window} токенов, осталось лишь {remaining}. Написание сводки требует размышления и генерации (около {needed}), запрос не поместился — сжатие не выполнялось, история не изменена.",
      "已用 {used} / {window}": "Использовано {used} / {window}",
      "余量 {remaining}": "Остаток {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Повысьте порог срабатывания до {tokens}: в следующий раз сжатие выполнится, пока есть место, и задача продолжится.",
      "把触发余量提高到 {tokens}": "Повысить порог до {tokens}",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "Рекомендуемое значение рассчитано из текущего окна модели ({window}) и ограничено половиной окна; применяется со следующей проверки.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "Порог срабатывания по умолчанию — {tokens} токенов, его можно изменить в настройках. Применяется сразу, без перезапуска и без изменения ваших конфигурационных файлов.",
      "1 词": "1 слово",
      "{n} 词": "{n} слов",
      " · 触发时占窗口 {pct}%": " · {pct}% окна на момент срабатывания",
      "触发时占窗口 {pct}%": "{pct}% окна на момент срабатывания",
      "查看详情": "Подробнее",
      "1 条 / {tokens} tokens": "1 сообщение / {tokens} токенов",
      "{n} 条 / {tokens} tokens": "{n} сообщений / {tokens} токенов",
      "第 {n} 次压缩": "Сжатие № {n}",
      "触发点阈值 {tokens}": "Порог срабатывания {tokens}",
      "压缩后 {tokens}": "После сжатия {tokens}",
      "示例窗口 {tokens} tokens": "Пример окна {tokens} токенов",
      "触发线 · 已用 {tokens}": "Линия срабатывания · использовано {tokens}",
      "已用 {tokens}": "Использовано {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Дословный хвост ≈ {tokens}",
      "触发余量 {tokens}": "Порог срабатывания {tokens}",
      "窗口 {tokens}": "Окно {tokens}",
      "{tokens} 窗口一半": "{tokens} · половина окна",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Пример: окно 250 K, 20 K под ответ, 10 K запас → {budget} доступно; {ratio}% ≈ {tokens} токенов",
      "（距输入上限余 {tokens}）": "(осталось {tokens} до лимита ввода)",
      "留空 = 恢复默认 {tokens} tokens。": "Пусто = восстановить {tokens} токенов по умолчанию.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Следующее сжатие: лимит {tokens} токенов на сводку.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Лимит вывода одной генерации сводки. По умолчанию {tokens} токенов, минимум 8 192; пусто восстанавливает значение по умолчанию. При достижении лимита автоматически дополняется или переписывается, с независимыми бюджетами.",
    };

    /* pt dictionary - same Chinese-source keys as EN. */
    var PT = {
      "预算 {budget} · {ratio}% ≈ {tokens} tokens": "Orçamento {budget} · {ratio}% ≈ {tokens} tokens",
      "（已封顶）": " (limitado)",
      "余 {tokens}": "Restam {tokens}",
      "已接管": "Ativo",
      "● {n} 项未保存": "● {n} não salvo(s)",
      "已保存": "Salvo",
      "接管": "Controle",
      "默认（1M）": "Padrão (1M)",
      "默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）": "Nível Padrão (1M): todo tamanho de janela sem ajuste próprio herda este (calculado inicialmente para 1M)",
      "默认档 · 未单独设置的窗口自动继承": "Nível padrão · janelas sem ajuste próprio herdam automaticamente",
      "已单独设置": "Ajuste próprio para esta janela",
      "恢复继承默认（1M）": "Voltar a herdar Padrão (1M)",
      "继承默认（1M）": "Herda Padrão (1M)",
      "触发": "Disparo",
      "任务中途": "Durante a tarefa",
      "触发点 {tokens}": "Disparo {tokens}",
      "保留尾 ≈ {tokens}": "Cauda mantida ≈ {tokens}",
      "中途线 {tokens}": "Linha intermediária {tokens}",
      "显示": "Exibição",
      "遇到问题或有建议？": "Problema ou sugestão?",
      "意见反馈": "Feedback",
      "意见反馈：在 GitHub 新建 issue": "Feedback: abrir uma nova issue no GitHub",
      "会话压缩": "Compactação de sessão",
      "压缩": "Compactação",
      "启用插件": "Ativar plugin",
      "已停用": "Desativado",
      "达到触发点后，等 agent 空闲时把历史折叠成一份摘要；压缩由本插件接管。": "Ao atingir o limite, o plugin espera o agente ficar ocioso para recolher o histórico em um resumo; a compactação é assumida por este plugin.",
      "关闭后压缩交回 DSH 原生实现：按原生阈值自动折叠，也可继续用 /compact 手动压缩。": "Ao desativar, a compactação volta à implementação nativa do DSH: recolhimento automático pelo limite nativo, e /compact continua funcionando manualmente.",
      "生效范围": "Escopo de aplicação",
      "全局": "Todos os presets",
      "预设": "Presets selecionados",
      "只有勾选的预设由插件压缩，其余预设保持 DSH 自带行为": "Apenas os presets marcados são compactados pelo plugin; os demais mantêm o comportamento nativo do DSH",
      "所有能被本插件接入的预设都由插件压缩，共用这份设置": "Todos os presets que este plugin pode assumir são compactados por ele, compartilhando estas configurações",
      "未命名预设": "Preset sem nome",
      "正在向 DSH 读取预设名单…": "Lendo a lista de presets do DSH…",
      "读取预设名单失败：": "Não foi possível ler a lista de presets: ",
      "。重新打开本页会再读一次。": ". Reabra esta página para tentar novamente.",
      "本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。": "Este plugin ainda não se conectou a nenhum preset. Reinicie o DSH para tentar de novo; se a lista continuar vazia, o DSH não retornou presets.",
      "压缩显示方式": "Forma de exibição da compactação",
      "压缩中样式": "Indicador de progresso",
      "轨道环": "Anel orbital",
      "状态条": "Barra de status",
      "进度环": "Anel de progresso",
      "顶部条": "Barra superior",
      "右上角": "Cartão no canto",
      "压缩时间线": "Linha do tempo da compactação",
      "显示位置": "Mostrar em",
      "对话区域": "Área do chat",
      "压缩页签": "Aba Compactação",
      "在「轨迹」之后追加「压缩」页签，不占固定位置": "Adiciona uma aba «Compactação» depois de «Rastro»; não ocupa posição fixa.",
      "时间线样式": "Estilo da linha do tempo",
      "火种刻度": "Marcas de brasa",
      "胶囊流": "Fluxo de cápsulas",
      "环相": "Anéis de fase",
      "静默刻度": "Marcas silenciosas",
      "比例柱": "Barras proporcionais",
      "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。": "Hora alinhada à direita e pontos sobre o eixo, como um registro cronológico; maior densidade de informação.",
      "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。": "Uma cápsula por compactação, a mais recente em laranja sólido; maior área de clique.",
      "每颗珠是一个进度环，弧长表示触发时占窗口的比例。": "Cada ponto é um anel de progresso; o comprimento do arco indica a proportion da janela no disparo.",
      "默认只有火线与时间，悬停展开用时、字数与触发方式。": "Por padrão, só a linha e a hora; ao passar o mouse, mostra duração, tamanho e tipo de disparo.",
      "把摘要字数画成横向条，一眼看出哪次压得狠。": "Desenha o tamanho do resumo como uma barra horizontal: vê-se de relance qual compactação economizou mais.",
      " · 推荐": " · Recomendado",
      "任务中途压缩": "Compactação durante a tarefa",
      "每一步开始前测一次余量；低于触发余量就先折叠历史，再继续当前任务。": "Mede o espaço restante antes de cada etapa; abaixo da margem de disparo, recolhe o histórico primeiro e continua a tarefa.",
      "默认关闭：只在任务结束后压缩。开启后每一步开始前测一次余量，不足就先压缩再继续。": "Desativado por padrão: compacta só ao fim da tarefa. Quando ativado, cada etapa verifica o espaço e compacta primeiro se faltar.",
      "任务中途压缩触发余量": "Margem de disparo para compactação durante a tarefa",
      "压缩失败提示": "Alertas de falha na compactação",
      "压缩触发点": "Ponto de disparo da compactação",
      "压缩触发点百分比": "Ponto de disparo da compactação (porcentagem)",
      "上下文占用达到这个比例后，等当前这轮回答结束再压缩": "Quando o uso do contexto atinge esta proporção, compacta após o término da resposta atual",
      "（已封顶，再往上不会更晚触发）": " (limite máximo: aumentar não atrasa mais o disparo)",
      "摘要上限": "Limite de saída do resumo",
      "摘要上限 tokens": "Limite de saída do resumo (tokens)",
      "请输入整数 tokens。": "Digite um número inteiro de tokens.",
      "最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。": "Mínimo de 8.192 tokens: abaixo disso o resumo não cabe nas seções do modelo e pede continuações repetidamente.",
      "恢复默认": "Restaurar padrão",
      "摘要模板": "Modelo de resumo",
      "压缩时让模型按这份模板写摘要；每次压缩时读取，改完不用重启。此插件模板完全基于 DSH 原生压缩模板的中文翻译版，若需要撤销自己的修改，只需要从磁盘删除该模板文件，然后重启 DSH，模板会自动重建。": "O modelo escreve o resumo seguindo este modelo. Ele é relido a cada compactação, então edições não exigem reinício. Este modelo é uma tradução direta do modelo de compactação nativo do DSH; para desfazer suas alterações, delete o arquivo do disco e reinicie o DSH — ele será recriado automaticamente.",
      "模板文件路径": "Caminho do arquivo do modelo",
      "打开文件": "Abrir arquivo",
      "所在文件夹": "Abrir pasta",
      "留空按界面语言使用默认路径（中文 template.md、英文 template.en.md）；文件不存在时引擎会按内置模板生成一份。": "Deixe vazio para usar o caminho padrão conforme o idioma da interface; se o arquivo não existir, o motor o gera a partir do modelo embutido.",
      "它是怎么压缩的": "Como compacta",
      "到点后不立即动手，等 agent 结束当前回合。": "Não age assim que o ponto é atingido: espera o agente terminar o turno atual.",
      "写摘要时会复用会话已算过的上下文（命中缓存），不重新全量计算历史。": "Ao escrever o resumo, reutiliza o contexto que esta conversa já calculou (cache hit), em vez de reler todo o histórico.",
      "只替换最旧的这一段历史，换成一条摘要；最近约 16% 窗口的原文逐字留着，切点也不会把工具调用和它的结果拆开。": "Substitui apenas o trecho mais antigo do histórico por um resumo. Os ~16% mais recentes da janela ficam palavra por palavra, e o corte nunca separa uma chamada de ferramenta de seu resultado.",
      "下一轮 = 系统提示词 + 工具定义 + 这条摘要 + 那段逐字保留的最近消息；旧消息仍在会话日志里，可用回滚功能恢复。": "Próximo turno = prompt do sistema + definições de ferramentas + este resumo + as mensagens recentes preservadas literalmente; mensagens antigas permanecem no registro e podem ser restauradas com rewind.",
      "手动压缩：会话里发送 /compact 可随时折叠一次，不受这个比例限制。": "Compactação manual: envie /compact na conversa para recolher uma vez a qualquer momento, sem respeitar esta porcentagem.",
      "保存": "Salvar",
      "保存中…": "Salvando…",
      "撤销改动": "Descartar alterações",
      "已保存，下次判定生效": "Salvo — aplica-se na próxima verificação",
      "已打开": "Aberto",
      "（保存后生效）": "(aplica-se após salvar)",
      "读取设置中…": "Lendo configurações…",
      "无法读取设置：": "Não foi possível ler as configurações: ",
      "连接服务不可用": "Serviço de conexão indisponível",
      "正在压缩历史会话": "Compactando o histórico da conversa",
      "正在压缩历史会话…": "Compactando o histórico da conversa…",
      "正在补全摘要": "Completando o resumo",
      "正在从头重写摘要": "Reescrevendo o resumo do início",
      "压缩完成": "Compactação concluída",
      "压缩可能已中断（超时）· 历史未改动": "A compactação pode ter sido interrompida (tempo limite) · histórico inalterado",
      "摘要生成失败 · 历史未改动": "Falha ao gerar o resumo · histórico inalterado",
      "摘要不完整，已放弃提交 · 下次空闲重试": "Resumo incompleto, envio descartado · nova tentativa quando ocioso",
      "压缩已取消 · 下次空闲重试": "Compactação cancelada · nova tentativa quando ocioso",
      "没有需要压缩的历史": "Nenhum histórico para compactar",
      "旧消息仍可用回滚功能恢复": "Mensagens antigas ainda podem ser restauradas com rewind",
      "下次空闲重试": "Nova tentativa quando ocioso",
      "下一次空闲会重新尝试": "Nova tentativa no próximo momento ocioso",
      "压缩期间发送的消息会排队": "Mensagens enviadas durante a compactação ficam na fila",
      "期间发送的消息会排队": "Mensagens enviadas nesse meio tempo ficam na fila",
      "取消压缩（历史保持原样，排队的消息会保留）": "Cancelar compactação (histórico permanece intacto, mensagens na fila são preservadas)",
      "取消": "Cancelar",
      "关闭": "Fechar",
      "关闭状态提示": "Fechar aviso",
      "完成后把最旧的这段历史收成一条摘要": "Ao concluir, este trecho antigo do histórico se torna um único resumo.",
      "压缩用时": "Duração",
      "触发方式": "Tipo de disparo",
      "摘要": "Resumo",
      "摘要输出": "Saída do resumo",
      "替换历史": "Histórico substituído",
      "模型": "Modelo",
      "压缩详情": "Detalhes da compactação",
      "触发时上下文": "Contexto no disparo",
      "占窗口": "Da janela",
      "摘要全文": "Resumo completo",
      "缩小摘要字号": "Reduzir tamanho do resumo",
      "放大摘要字号": "Aumentar tamanho do resumo",
      "字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。": "Contagens e durações são calculadas localmente; tokens vêm do uso do DSH e da chamada de resumo, sem consumo extra de modelo.",
      "（本次未记录摘要）": "(nenhum resumo registrado nesta execução)",
      "读取压缩记录中…": "Lendo registros de compactação…",
      "还没有压缩记录": "Ainda não há compactações",
      "达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。": "Após atingir o ponto de disparo ou /compact manual, aqui aparecem hora, duração e resumo de cada compactação.",
      "压缩事件": "Eventos de compactação",
      "对话": "Chat",
      "轨迹": "Rastros",
      "自动": "Automática",
      "自动（空闲时）": "Automática (ocioso)",
      "自动（任务中途）": "Automática (durante a tarefa)",
      "自动（中途）": "Automática (em andamento)",
      "手动 /compact": "Manual (/compact)",
      "1 字": "1 palavra",
      "{n} 字": "{n} palavras",
      "1 条": "1 mensagem",
      "{n} 条": "{n} mensagens",
      "1 字符": "1 caractere",
      "{n} 字符": "{n} caracteres",
      "中途压缩失败": "Falha na compactação durante a tarefa",
      "摘要生成失败": "Falha ao gerar o resumo",
      "中途压缩也失败了": "A compactação durante a tarefa também falhou",
      "触发余量偏小，压缩请求放不下": "A margem de disparo é muito pequena — a solicitação de compactação não coube.",
      "上下文余量不足，历史未改动": "Espaço de contexto insuficiente · histórico inalterado",
      "已用上下文": "Contexto usado",
      "当前触发余量": "Margem de disparo atual",
      "压缩请求可用余量": "Espaço disponível para a solicitação de compactação",
      "思考 + 摘要 + 输出预留": "pensamento + resumo + reserva de saída",
      "不再提示这类失败": "Não mostrar este tipo de falha novamente",
      "可在「设置 → 会话压缩 → 压缩失败提示」重新开启": "Você pode reativar em Configurações → Compactação de sessão → Alertas de falha na compactação",
      "开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。": "Com a compactação durante a tarefa ativada, cada etapa verifica a margem e compacta primeiro se faltar espaço, em vez de esperar a última resposta.",
      "只等任务结束再压缩，就可能出现「最后一轮几乎用尽窗口、写摘要反而没有余量」的情况；开启本项可把压缩提前到两步之间。": "Esperar só o fim da tarefa pode deixar a última rodada quase sem janela, sem espaço para escrever o resumo; esta opção antecipa a compactação para entre duas etapas.",
      "启用任务中途压缩": "Ativar compactação durante a tarefa",
      "暂不调整": "Agora não",
      "稍后": "Depois",
      "缺：": "Faltam: ",
      "读取大文件并提取校验串": "Lendo um arquivo grande e extraindo a string de verificação",
      "发消息或创建任务…": "Envie uma mensagem ou crie uma tarefa…",
      "请完整读取这个文件并总结…": "Leia este arquivo por completo e resuma-o…",
      "1/3 读取缓存": "1/3 Lendo cache",
      "2/3 写文档": "2/3 Escrevendo resumo",
      "3/3 替换历史": "3/3 Substituindo histórico",
      "补全 2/3": "Completando 2/3",
      "写文档": "Escrevendo resumo",
      "压缩中 · 2/3 · 00:42": "Compactando · 2/3 · 00:42",
      "00:42 · 2/3 写文档": "00:42 · 2/3 Escrevendo resumo",
      "00:42 · 消息会排队": "00:42 · mensagens na fila",
      "10,735 / 30,000 · 消息会排队": "10.735 / 30.000 · mensagens na fila",
      "20,000 最低": "20.000 mín.",
      "上下文 {used} / {cap}": "Contexto {used} / {cap}",
      "上下文 {used}": "Contexto {used}",
      "第 {n} 次请求": "Requisição {n}",
      "、": "、",
      "已压缩 1 条历史记录（约 {tokens} tokens）": "1 mensagem do histórico compactada (~{tokens} tokens)",
      "已压缩 {n} 条历史记录（约 {tokens} tokens）": "{n} mensagens do histórico compactadas (~{tokens} tokens)",
      "正在重写摘要 · {time}": "Reescrevendo o resumo · {time}",
      "正在补全摘要 · {time}": "Completando o resumo · {time}",
      "{time} · 期间消息会排队": "{time} · mensagens na fila durante este tempo",
      "压缩中 · {step} · {time}": "Compactando · {step} · {time}",
      "{time} · {step}": "{time} · {step}",
      " · 消息会排队": " · mensagens na fila",
      "「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。": "A compactação durante a tarefa está ativada, mas a margem de disparo é de apenas {trigger}, enquanto esta solicitação precisou de cerca de {needed} (incluindo pensamento, saída do resumo e definições de ferramentas) — ainda assim não coube.",
      "这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。": "Ao fim deste turno, o contexto usava {used} / {window} tokens e restavam apenas {remaining}. Escrever o resumo exige pensar e gerar conteúdo (cerca de {needed}); a solicitação não coube, então a compactação não foi executada e seu histórico permanece intacto.",
      "已用 {used} / {window}": "Usado {used} / {window}",
      "余量 {remaining}": "Margem {remaining}",
      "把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。": "Aumente a margem de disparo para {tokens}: na próxima vez, a compactação ocorrerá enquanto ainda houver espaço, e a tarefa continuará.",
      "把触发余量提高到 {tokens}": "Aumentar margem para {tokens}",
      "建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。": "O valor sugerido é calculado a partir da janela atual do modelo ({window}) e limitado à metade da janela; aplica-se na próxima verificação.",
      "默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。": "A margem de disparo padrão é de {tokens} tokens e pode ser alterada nas configurações. Aplica-se imediatamente, sem reinício e sem modificar seus arquivos de configuração.",
      "1 词": "1 palavra",
      "{n} 词": "{n} palavras",
      " · 触发时占窗口 {pct}%": " · {pct}% da janela no disparo",
      "触发时占窗口 {pct}%": "{pct}% da janela no disparo",
      "查看详情": "Ver detalhes",
      "1 条 / {tokens} tokens": "1 mensagem / {tokens} tokens",
      "{n} 条 / {tokens} tokens": "{n} mensagens / {tokens} tokens",
      "第 {n} 次压缩": "Compactação nº {n}",
      "触发点阈值 {tokens}": "Limiar de disparo {tokens}",
      "压缩后 {tokens}": "Após compactação {tokens}",
      "示例窗口 {tokens} tokens": "Janela de exemplo {tokens} tokens",
      "触发线 · 已用 {tokens}": "Linha de disparo · usado {tokens}",
      "已用 {tokens}": "Usado {tokens}",
      "逐字保留尾部 ≈ {tokens}": "Cauda literal ≈ {tokens}",
      "触发余量 {tokens}": "Margem de disparo {tokens}",
      "窗口 {tokens}": "Janela {tokens}",
      "{tokens} 窗口一半": "{tokens} · metade da janela",
      "示例：窗口 250K、主回复预留 20K、安全余量 10K → 可用预算 {budget}；{ratio}% ≈ {tokens} tokens": "Exemplo: janela de 250 K, 20 K reservados para a resposta, 10 K de margem → {budget} utilizáveis; {ratio}% ≈ {tokens} tokens",
      "（距输入上限余 {tokens}）": "(faltam {tokens} para o limite de entrada)",
      "留空 = 恢复默认 {tokens} tokens。": "Vazio = restaurar o padrão de {tokens} tokens.",
      "下一次压缩生效：单次摘要上限 {tokens} tokens。": "Próxima compactação: limite de {tokens} tokens por resumo.",
      "单次摘要生成的输出上限，默认 {tokens} tokens；最低 8,192，留空恢复默认。写到上限后会自动续写或重写，各自独立预算。": "Limite de saída de uma geração de resumo. Padrão de {tokens} tokens, mínimo 8.192; vazio restaura o padrão. Ao atingir o limite, continua ou reescreve automaticamente, cada um com seu próprio orçamento.",
    };

    var UI_LOCALE = { value: "zh", listeners: [] };
    /* The eight languages DSH's language picker actually offers, matching the
     * host's own plugin locale set. English is the canonical key set and the
     * neutral fallback (the harness FALLBACK_LOCALE); Chinese is the identity
     * mapping because the source strings are Chinese. */
    var LOCALE_DOC_LANG = { zh: "zh-CN", en: "en", ja: "ja", es: "es", fr: "fr", de: "de", ru: "ru", pt: "pt-BR" };
    var SUPPORTED_LOCALES = ["zh", "en", "ja", "es", "fr", "de", "ru", "pt"];
    function normalizeUiLocale(value) {
      var text = typeof value === "string" ? value.trim().toLowerCase().replace(/_/g, "-") : "";
      if (!text) return "en";
      var primary = text.split("-")[0];
      for (var i = 0; i < SUPPORTED_LOCALES.length; i += 1) {
        if (primary === SUPPORTED_LOCALES[i]) return SUPPORTED_LOCALES[i];
      }
      return "en";
    }
    function uiLocale() { return UI_LOCALE.value; }
    function isEnglish() { return UI_LOCALE.value === "en"; }
    function publishLocale(value) {
      var next = normalizeUiLocale(value);
      if (next === UI_LOCALE.value) return next;
      UI_LOCALE.value = next;
      try { if (typeof document !== "undefined") document.documentElement.lang = LOCALE_DOC_LANG[next] || "en"; } catch (error) { /* tests have no documentElement */ }
      for (var i = 0; i < UI_LOCALE.listeners.length; i += 1) {
        try { UI_LOCALE.listeners[i](next); } catch (error) { /* a bad subscriber must not break the page */ }
      }
      return next;
    }
    function subscribeLocale(listener) {
      UI_LOCALE.listeners.push(listener);
      return function unsubscribe() {
        var index = UI_LOCALE.listeners.indexOf(listener);
        if (index >= 0) UI_LOCALE.listeners.splice(index, 1);
      };
    }
    /* Re-render hook: the host rebuilds slots tagged with `locale: NS`, but a
     * component already on screen must repaint on its own language change too. */
    function useLocaleRevision() {
      var state = React.useState(0);
      var setRevision = state[1];
      React.useEffect(function () {
        return subscribeLocale(function () { setRevision(function (n) { return n + 1; }); });
      }, []);
      return state[0];
    }
    /* Pick the dictionary for the active language. Keys are the Chinese source
     * strings, so zh needs no table (a miss is the source itself). Every other
     * language ships a complete table; a missing key falls back to the source
     * rather than blank, keeping a translation gap loud instead of silent. */
    function dictionaryFor(locale) {
      if (locale === "en") return EN;
      if (locale === "ja") return JA;
      if (locale === "es") return ES;
      if (locale === "fr") return FR;
      if (locale === "de") return DE;
      if (locale === "ru") return RU;
      if (locale === "pt") return PT;
      return null;
    }
    function tIn(localeId, key, params) {
      var dict = dictionaryFor(localeId);
      var text = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key;
      if (params === undefined) return text;
      return String(text).replace(/\{(\w+)\}/g, function (match, token) {
        return Object.prototype.hasOwnProperty.call(params, token) ? String(params[token]) : match;
      });
    }
    function t(key, params) {
      return tIn(UI_LOCALE.value, key, params);
    }
    /* English needs "1 word" and "1 message"; the two keys carry that. */
    function tn(count, oneKey, manyKey, params) {
      var values = params || {};
      return t(count === 1 ? oneKey : manyKey, values);
    }
    /* The host wants both built-in locales complete; the Chinese side is the
     * identity mapping of the same key set (source string == translation). */
    function mirrorDictionary() {
      var out = {};
      for (var key in EN) {
        if (Object.prototype.hasOwnProperty.call(EN, key)) out[key] = key;
      }
      return out;
    }

    /* 全部取自宿主在 body 上投射的 --dsw-alias-* 令牌，深浅色由宿主切换
     * body[data-ds-dark-theme]，插件不判断主题；兜底值只在宿主未提供时生效。
     * 强调色是插件自己的标识色，只有它需要在 CSS 里按主题给两个值。 */
    var C = {
      text: "var(--dsw-alias-label-primary, #e8e9ea)",
      muted: "var(--dsw-alias-label-secondary, #9aa0a6)",
      faint: "var(--dsw-alias-label-tertiary, #7f858c)",
      line: "var(--dsw-alias-border-l2, #2c2e33)",
      panel: "var(--dsw-alias-bg-layer-2, #191a1d)",
      field: "var(--dsw-alias-bg-layer-1, #151619)",
      canvas: "var(--dsw-alias-bg-base, #151619)",
      accent: "var(--dac-accent, #4c8dff)",
      accentSoft: "var(--dac-accent-soft, rgba(76,141,255,.14))",
      accentLine: "var(--dac-accent-line, rgba(76,141,255,.55))",
      ok: "var(--dsw-alias-state-success-primary, #3fb950)",
      error: "var(--dsw-alias-state-error-primary, #e5534b)",
      card: "var(--dsw-alias-bg-layer-3, #2c2e33)",
      track: "rgba(127,133,140,.55)",
    };

    var DEFAULT_TEMPLATE = "~/.dsh-handoff-compaction/template.md";
    /* Preset names come from DSH's own registry through the `scope` RPC, never
     * from a list baked in here: a release that renames or adds a preset must
     * not leave this page showing names that no longer exist. */
    var presetLabels = {};
    function rememberPresetLabels(list) {
      for (var i = 0; i < list.length; i += 1) {
        var entry = list[i];
        if (entry && typeof entry.id === "string") {
          presetLabels[entry.id] = typeof entry.label === "string" && entry.label.length > 0 ? entry.label : entry.id;
        }
      }
    }
    function presetLabel(id) {
      return presetLabels[String(id)] || String(id || t("未命名预设"));
    }
    /* These tables are module-level constants, so they hold the msgid (the
     * Chinese source string) and every render site calls t(). Calling t() here
     * would freeze the label to whatever language was active at load time. */
    var DISPLAY_OPTIONS = [
      { id: "orbit", label: "轨道环" },
      { id: "strip", label: "状态条" },
      { id: "ring", label: "进度环" },
      { id: "topbar", label: "顶部条" },
      { id: "corner", label: "右上角" },
    ];
    var EXAMPLE_WINDOW = 250000, EXAMPLE_RESERVED = 20000, EXAMPLE_HEADROOM = 10000;
    // The engine clamps this to half of the live model window; the settings
    // page can only show the example, never a hard-coded per-model ceiling.
    var MID_TASK_MIN_TRIGGER = 20000;
    var MID_TASK_EXAMPLE_MAX = EXAMPLE_WINDOW / 2;

    var DISPLAY_STYLES = ["orbit", "strip", "ring", "topbar", "corner"];
    var displayStyle = "orbit";
    var displayStyleListeners = [];

    function normalizeDisplayStyle(value) {
      return DISPLAY_STYLES.indexOf(value) >= 0 ? value : "orbit";
    }
    function publishDisplayStyle(value) {
      var next = normalizeDisplayStyle(value);
      if (next === displayStyle) return;
      displayStyle = next;
      for (var i = 0; i < displayStyleListeners.length; i += 1) {
        try { displayStyleListeners[i](displayStyle); } catch (error) { /* a bad subscriber must not break the dock */ }
      }
    }
    function subscribeDisplayStyle(listener) {
      displayStyleListeners.push(listener);
      return function unsubscribe() {
        var index = displayStyleListeners.indexOf(listener);
        if (index >= 0) displayStyleListeners.splice(index, 1);
      };
    }
    function loadDisplayStyle(connection) {
      call(connection, "get").then(function (value) {
        if (value && typeof value === "object") publishDisplayStyle(value.displayStyle);
      }).catch(function () { /* keep the default orbit */ });
    }

    /* Timeline display prefs mirror lib/timeline-prefs.js; the bundle cannot
     * import local modules, so the normalization is inlined (same split as
     * displayStyle). UI-only: the engine records history regardless. */
    var TIMELINE_STYLES = ["ember", "capsule", "ring", "quiet", "bars"];
    var TIMELINE_STYLE_OPTIONS = [
      { id: "ember", label: "火种刻度", desc: "时间右对齐、珠在轴上，像一条日志轴；信息密度最高。" },
      { id: "capsule", label: "胶囊流", desc: "每次压缩一枚胶囊，最新一枚实心橙；点击面积最大。" },
      { id: "ring", label: "环相", desc: "每颗珠是一个进度环，弧长表示触发时占窗口的比例。" },
      { id: "quiet", label: "静默刻度", desc: "默认只有火线与时间，悬停展开用时、字数与触发方式。" },
      { id: "bars", label: "比例柱", desc: "把摘要字数画成横向条，一眼看出哪次压得狠。" },
    ];
    var timelinePrefs = { enabled: true, position: "chat", style: "ember" };
    var timelineListeners = [];
    function normalizeTimelinePosition(value) {
      return value === "tab" ? "tab" : "chat";
    }
    function normalizeTimelineStyle(value) {
      return TIMELINE_STYLES.indexOf(value) >= 0 ? value : "ember";
    }
    function publishTimelinePrefs(settings) {
      var next = {
        enabled: !settings || settings.timelineEnabled !== false,
        position: normalizeTimelinePosition(settings && settings.timelinePosition),
        style: normalizeTimelineStyle(settings && settings.timelineStyle),
      };
      if (next.enabled === timelinePrefs.enabled && next.position === timelinePrefs.position && next.style === timelinePrefs.style) return;
      timelinePrefs = next;
      for (var i = 0; i < timelineListeners.length; i += 1) {
        try { timelineListeners[i](timelinePrefs); } catch (error) { /* a bad subscriber must not break the dock */ }
      }
    }
    function subscribeTimelinePrefs(listener) {
      timelineListeners.push(listener);
      return function unsubscribe() {
        var index = timelineListeners.indexOf(listener);
        if (index >= 0) timelineListeners.splice(index, 1);
      };
    }
    function loadTimelinePrefs(connection) {
      call(connection, "get").then(function (value) {
        if (value && typeof value === "object") publishTimelinePrefs(value);
      }).catch(function () { /* keep the current prefs */ });
    }

    /* Handoff document font size: a UI-only display pref persisted in
     * settings.json. The rule lives in its own <style> element so the chat
     * modal and the 「压缩」 tab both resize on the next paint, without
     * re-rendering either surface. */
    var DOC_FONT_STYLE_ID = "dsh-auto-compaction-doc-font";
    var DOC_FONT_MIN = 10, DOC_FONT_MAX = 24, DOC_FONT_DEFAULT = 12;
    var docFontSize = DOC_FONT_DEFAULT;
    function normalizeDocFontSize(value) {
      var n = Number(value);
      if (!Number.isFinite(n)) return DOC_FONT_DEFAULT;
      return Math.max(DOC_FONT_MIN, Math.min(DOC_FONT_MAX, Math.round(n)));
    }
    function applyDocFontSize(value) {
      docFontSize = normalizeDocFontSize(value);
      try {
        if (typeof document === "undefined") return docFontSize;
        var el = document.getElementById(DOC_FONT_STYLE_ID);
        if (el === null) {
          el = document.createElement("style");
          el.id = DOC_FONT_STYLE_ID;
          document.head.appendChild(el);
        }
        // Both containers outrank the shared `.dsh-tl-doc` base rule no matter
        // which stylesheet the host appended first.
        el.textContent = ".dsh-tl-modal .dsh-tl-doc,.dsh-ct-detail .dsh-tl-doc{font-size:" + docFontSize + "px}";
      } catch (error) { /* styling must never break the timeline */ }
      return docFontSize;
    }
    function persistDocFontSize(connection) {
      call(connection, "pref", { docFontSize: docFontSize }).catch(function () { /* keep the local size */ });
    }
    function adjustDocFontSize(connection, delta) {
      applyDocFontSize(docFontSize + delta);
      persistDocFontSize(connection);
      return docFontSize;
    }
    function loadDocFontSize(connection) {
      call(connection, "get").then(function (value) {
        if (value && typeof value === "object" && value.docFontSize !== undefined) applyDocFontSize(value.docFontSize);
      }).catch(function () { /* keep the default */ });
    }
    function docZoomControls(connection) {
      return h("span", { className: "dsh-tl-zoom" },
        h("button", {
          type: "button", className: "dsh-tl-zbtn", title: t("缩小摘要字号"), "aria-label": t("缩小摘要字号"),
          onClick: function () { adjustDocFontSize(connection, -1); },
        }, "−"),
        h("button", {
          type: "button", className: "dsh-tl-zbtn", title: t("放大摘要字号"), "aria-label": t("放大摘要字号"),
          onClick: function () { adjustDocFontSize(connection, 1); },
        }, "+")
      );
    }
    function docTitle(connection, active) {
      return h("div", { className: "dsh-tl-doctitle" },
        h("b", null, t("摘要全文")),
        h("span", { className: "dsh-tl-docmeta" }, h("span", null, wordText(active)), docZoomControls(connection))
      );
    }

    function clampPercent(raw) {
      var n = Number(raw);
      if (!Number.isFinite(n)) return 0;
      return Math.max(0, Math.min(100, Math.round(n)));
    }
    function snapPercent(raw) {
      return Math.max(0, Math.min(100, Math.round(Number(raw) / 5) * 5));
    }
    function fmt(n) { return Math.round(n).toLocaleString("en-US"); }

    /* Settings routes live in DSH's shared connection Fetch registry and are
     * reached at POST api/dsh-auto-compaction/<endpoint>. The page normally
     * sits on the same origin, so a relative URL works; the other candidates
     * cover a base href or a host that only answers the absolute path. */
    var fetchRank = -1;
    var lastTransportError = null;

    function unwrap(res) {
      if (res && res.ok === false) throw new Error((res.error && res.error.message) || "RPC failed");
      return res && typeof res === "object" && "value" in res ? res.value : res;
    }

    function fetchCandidate(index, endpoint) {
      if (index === 0) return "./api" + CHANNEL + "/" + endpoint;
      if (index === 1) return "/api" + CHANNEL + "/" + endpoint;
      try {
        var base = typeof document !== "undefined" && document.baseURI ? document.baseURI : undefined;
        if (!base) return null;
        return new URL("api" + CHANNEL + "/" + endpoint, base).href;
      } catch (e) {
        return null;
      }
    }
    var FETCH_CANDIDATES = 3;

    function sendFetch(url, body, signal) {
      return fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body || {}),
        signal: signal,
        credentials: "same-origin",
      }).then(function (response) {
        if (!response.ok) {
          var error = new Error("transport failure for " + url + ": HTTP " + response.status);
          error.transportStatus = response.status;
          throw error;
        }
        return response.json();
      }).then(unwrap);
    }

    function tryFetchRank(rank, attempts, endpoint, body, signal) {
      if (attempts >= FETCH_CANDIDATES) {
        return Promise.reject(lastTransportError || new Error("no settings transport available"));
      }
      var index = ((rank % FETCH_CANDIDATES) + FETCH_CANDIDATES) % FETCH_CANDIDATES;
      var url;
      try { url = fetchCandidate(index, endpoint); } catch (e) { url = null; }
      if (url === null || url === undefined) return tryFetchRank(index + 1, attempts + 1, endpoint, body, signal);
      return sendFetch(url, body, signal).then(function (value) {
        fetchRank = index;
        return value;
      }, function (error) {
        lastTransportError = error;
        return tryFetchRank(index + 1, attempts + 1, endpoint, body, signal);
      });
    }

    function callOverFetch(endpoint, body, signal) {
      return tryFetchRank(fetchRank < 0 ? 0 : fetchRank, 0, endpoint, body, signal);
    }

    function call(connection, endpoint, payload, timeoutMs) {
      var signal;
      try {
        if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
          signal = AbortSignal.timeout(typeof timeoutMs === "number" ? timeoutMs : 8000);
        }
      } catch (e) { signal = undefined; }
      return callOverFetch(endpoint, payload || {}, signal);
    }

    /* ---------- compaction status dock ---------- */

    var STATUS_STYLE_ID = "dsh-auto-compaction-status-style";
    var STATUS_TEXT = "var(--dsh-text-primary, var(--dsw-alias-label-primary, #e8e9ea))";
    var STATUS_MUTED = "var(--dsh-text-secondary, var(--dsw-alias-label-secondary, #9aa0a6))";
    var STATUS_FAINT = "var(--dsh-text-tertiary, var(--dsw-alias-label-tertiary, #7f858c))";
    var STATUS_BORDER = "var(--dsh-border, var(--dsw-alias-border-l2, #2c2e33))";
    // Opaque elevated surface. The menu token is intentionally translucent
    // (menu layers add their own backdrop blur); the status surfaces must stay
    // readable over live conversation text without a blur.
    var STATUS_SURFACE = "var(--dsw-alias-bg-layer-3, #353638)";
    var STATUS_PANEL = STATUS_SURFACE;
    var STATUS_ACCENT = "var(--dsw-alias-state-business-primary, #4c8dff)";
    var STATUS_SUCCESS = "var(--dsw-alias-state-success-primary, #3fb950)";
    var STATUS_WARN = "var(--dsw-alias-state-warn-primary, #d29922)";
    var STATUS_ERROR = "var(--dsw-alias-state-error-primary, #e5534b)";

    function ensureStatusStyles() {
      try {
        if (typeof document === "undefined" || document.getElementById(STATUS_STYLE_ID) !== null) return;
        var style = document.createElement("style");
        style.id = STATUS_STYLE_ID;
        style.textContent = [
          "@keyframes dshHandoffPulse{0%,100%{opacity:.35;transform:scale(.82)}50%{opacity:1;transform:scale(1)}}",
          "@keyframes dshHandoffShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}",
          "@keyframes dshHandoffSpin{to{transform:rotate(360deg)}}",
          ".dsh-handoff-pulse{animation:dshHandoffPulse 1.25s ease-in-out infinite}",
          ".dsh-handoff-fill::after{content:\"\";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:dshHandoffShimmer 1.5s linear infinite}",
          ".dsh-handoff-orbit{position:relative;width:56px;height:56px;border-radius:50%;border:2px solid var(--dsh-border,#303338)}",
          ".dsh-handoff-orbit::before{content:\"\";position:absolute;inset:-2px;border-radius:50%;border:2px solid transparent;border-top-color:var(--dsw-alias-state-business-primary,#4c8dff);border-right-color:rgba(76,141,255,.45);animation:dshHandoffSpin 1.15s linear infinite}",
          ".dsh-handoff-orbit::after{content:\"\";position:absolute;inset:13px;border-radius:50%;border:2px solid transparent;border-bottom-color:var(--dsw-alias-state-business-primary,#4c8dff);animation:dshHandoffSpin 1.8s linear infinite reverse}",
          ".dsh-handoff-orbit-core{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--dsw-alias-state-business-primary,#4c8dff);box-shadow:0 0 12px rgba(76,141,255,.7);animation:dshHandoffPulse 1.25s ease-in-out infinite}",
          ".dsh-handoff-mini-orbit{position:relative;width:26px;height:26px;border-radius:50%;border:1.5px solid var(--dsh-border,#303338)}",
          ".dsh-handoff-mini-orbit::before{content:\"\";position:absolute;inset:-1.5px;border-radius:50%;border:1.5px solid transparent;border-top-color:var(--dsw-alias-state-business-primary,#4c8dff);animation:dshHandoffSpin 1.15s linear infinite}",
          ".dsh-handoff-mini-orbit::after{content:\"\";position:absolute;inset:7px;border-radius:50%;border:1.5px solid transparent;border-bottom-color:var(--dsw-alias-state-business-primary,#4c8dff);animation:dshHandoffSpin 1.8s linear infinite reverse}",
          "@media (prefers-reduced-motion:reduce){.dsh-handoff-pulse,.dsh-handoff-orbit::before,.dsh-handoff-orbit::after,.dsh-handoff-orbit-core,.dsh-handoff-mini-orbit::before,.dsh-handoff-mini-orbit::after{animation:none}.dsh-handoff-fill::after{animation:none}}",
          ".dac-section{--dac-accent:#2f6fed;--dac-accent-soft:rgba(47,111,237,.10);--dac-accent-line:rgba(47,111,237,.45)}",
          "body[data-ds-dark-theme] .dac-section{--dac-accent:#4c8dff;--dac-accent-soft:rgba(76,141,255,.14);--dac-accent-line:rgba(76,141,255,.55)}",
        ].join("");
        document.head.appendChild(style);
      } catch (error) { /* styling must never break the dock */ }
    }

    function clockText(startedAt) {
      var start = Number(startedAt);
      var seconds = Number.isFinite(start) && start > 0 ? Math.max(0, Math.floor((Date.now() - start) / 1000)) : 0;
      return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
    }

    function statusProgress(status) {
      if (status && status.step === "commit") return 92;
      if (status && status.retrying) return 70;
      if (status && status.step === "summary") return 55;
      return 12;
    }

    function statusStep(status) {
      if (status && status.retrying) return t("补全 2/3");
      if (status && status.step === "prepare") return t("1/3 读取缓存");
      if (status && status.step === "commit") return t("3/3 替换历史");
      return t("2/3 写文档");
    }

    function fetchStatus(connection, sessionId) {
      return call(connection, "status", { sessionId: sessionId }, 3500);
    }

    /**
     * Anchor the corner card to the conversation area instead of the window:
     * its top lines up with the first message row (below the 对话/轨迹 tabs) and
     * its right edge keeps the header's inset, so it never covers the tab row.
     * The width shrinks to the gutter between the message column and the window
     * edge when the window is narrow.
     */
    function cornerPlacement(desiredWidth) {
      var right = (typeof window === "undefined" ? 0 : window.innerWidth) - 20;
      var top = 96;
      var width = desiredWidth;
      try {
        var body = document.querySelector("[data-conversation-content]");
        var br = body && body.getBoundingClientRect();
        if (br && br.height > 80) {
          top = Math.round(br.top) + 8;
          right = Math.round(br.right) - 20;
        }
        var card = document.querySelector("[data-composer-card]");
        var cr = card && card.getBoundingClientRect();
        if (cr && cr.width > 120) {
          var clearance = parseFloat(getComputedStyle(card).getPropertyValue("--dsh-composer-side-clearance")) || 16;
          var columnRight = Math.round(cr.right) - clearance;
          width = Math.max(184, Math.min(desiredWidth, right - columnRight - 10));
        }
      } catch (error) { /* keep the window-corner fallback */ }
      width = Math.max(160, Math.min(width, right - 12));
      return { left: Math.max(8, Math.round(right - width)), top: Math.round(top), width: Math.round(width) };
    }

    function StatusDock(props) {
      useLocaleRevision();
      ensureStatusStyles();
      var connection = props.connection;
      var sessionId = props.sessionId;
      var cancel = props.cancel;

      var loaded = React.useState(null);
      var status = loaded[0], setStatus = loaded[1];
      var dismissed = React.useState(0);
      var dismissedAt = dismissed[0], setDismissedAt = dismissed[1];
      var clock = React.useState(0);
      var tick = clock[0], setTick = clock[1];
      void tick;
      var styleState = React.useState(displayStyle);
      var themeStyle = styleState[0], setThemeStyle = styleState[1];

      React.useEffect(function () {
        return subscribeDisplayStyle(setThemeStyle);
      }, []);

      React.useEffect(function () {
        loadDisplayStyle(connection);
      }, [connection]);

      React.useEffect(function () {
        if (!sessionId) return undefined;
        var alive = true;
        var timer;
        function poll() {
          fetchStatus(connection, sessionId).then(function (value) {
            if (!alive) return;
            var next = value && typeof value === "object" ? value : null;
            setStatus(function (previous) {
              if (previous === null || next === null) return next;
              if (previous.updatedAt === next.updatedAt && previous.phase === next.phase) return previous;
              return next;
            });
            timer = setTimeout(poll, next !== null && next.phase === "running" ? 1000 : 4000);
          }).catch(function () {
            if (!alive) return;
            timer = setTimeout(poll, 5000);
          });
        }
        poll();
        return function () { alive = false; if (timer !== undefined) clearTimeout(timer); };
      }, [connection, sessionId]);

      React.useEffect(function () {
        if (!status) return undefined;
        var timer = setInterval(function () { setTick(function (value) { return value + 1; }); }, 1000);
        return function () { clearInterval(timer); };
      }, [status === null ? "" : status.phase]);

      if (!status || !status.phase) return null;

      var now = Date.now();
      var startedAt = Number(status.startedAt || 0);
      var timeoutMs = Number(status.timeoutMs) > 0 ? Number(status.timeoutMs) : 600000;
      var staleRunning = status.phase === "running" && startedAt > 0 && now - startedAt > timeoutMs + 60000;
      var view = staleRunning ? "failed" : status.phase;
      if (view !== "running" && view !== "done" && view !== "failed") return null;
      if (dismissedAt !== 0 && Number(status.updatedAt || 0) === dismissedAt) return null;

      if (view === "done") {
        var doneAt = Number(status.completedAt || status.updatedAt || 0);
        if (doneAt > 0 && now - doneAt > 8000) return null;
      }
      if (view === "failed" && !staleRunning) {
        var failedAt = Number(status.failedAt || status.updatedAt || 0);
        if (failedAt > 0 && now - failedAt > 120000) return null;
      }

      var color = view === "running" ? STATUS_ACCENT : view === "done" ? STATUS_SUCCESS : STATUS_ERROR;
      if (staleRunning) color = STATUS_WARN;

      var title;
      var sub;
      var progress = statusProgress(status);
      if (view === "running") {
        title = status.retrying
          ? (status.writing ? t("正在从头重写摘要") : t("正在补全摘要"))
          : t("正在压缩历史会话");
        var pieces = [];
        if (Number(status.totalTokens) > 0) {
          var used = fmt(Number(status.totalTokens));
          pieces.push(Number(status.thresholdTokens) > 0
            ? t("上下文 {used} / {cap}", { used: used, cap: fmt(Number(status.thresholdTokens)) })
            : t("上下文 {used}", { used: used }));
        }
        pieces.push(status.retrying
          ? t("第 {n} 次请求", { n: String(status.summaryAttempt || 2) })
          : t("期间发送的消息会排队"));
        if (Array.isArray(status.missingSections) && status.missingSections.length > 0) {
          pieces.push(t("缺：") + status.missingSections.join(t("、")));
        }
        sub = pieces.join(" · ");
      } else if (view === "done") {
        var nodes = Number(status.shadowedNodes) || 0;
        var tokens = Number(status.shadowedTokens) || 0;
        title = nodes > 0
          ? tn(nodes, "已压缩 1 条历史记录（约 {tokens} tokens）", "已压缩 {n} 条历史记录（约 {tokens} tokens）", { n: fmt(nodes), tokens: fmt(tokens) })
          : (status.note === "no compactable range" ? t("没有需要压缩的历史") : t("压缩完成"));
        sub = t("旧消息仍可用回滚功能恢复");
      } else {
        title = staleRunning ? t("压缩可能已中断（超时）· 历史未改动") : t("摘要生成失败 · 历史未改动");
        if (staleRunning) {
          sub = t("下一次空闲会重新尝试");
        } else if (String(status.errorCode || "") === "INCOMPLETE_SUMMARY") {
          sub = t("摘要不完整，已放弃提交 · 下次空闲重试");
        } else if (String(status.error || "").toLowerCase().indexOf("cancel") >= 0) {
          sub = t("压缩已取消 · 下次空闲重试");
        } else {
          sub = status.error ? String(status.error).slice(0, 140) : t("下次空闲重试");
        }
      }

      function handleCancel() {
        if (typeof cancel !== "function") return;
        try {
          var pending = cancel();
          if (pending && typeof pending.catch === "function") pending.catch(function () { /* status updates via polling */ });
        } catch (error) { /* the stop button remains available */ }
      }

      function handleDismiss() {
        setDismissedAt(Number(status.updatedAt || 0));
      }

      var ghost = {
        border: "1px solid " + STATUS_BORDER,
        background: "transparent",
        color: STATUS_MUTED,
        borderRadius: 6,
        padding: "2px 8px",
        fontSize: 11,
        lineHeight: "16px",
        fontFamily: "inherit",
        cursor: "pointer",
        flex: "0 0 auto",
      };
      var close = {
        border: 0,
        background: "transparent",
        color: STATUS_FAINT,
        fontSize: 14,
        lineHeight: "20px",
        width: 22,
        height: 22,
        padding: 0,
        cursor: "pointer",
        flex: "0 0 auto",
      };

      if (view === "running" && themeStyle !== "strip") {
        var stepNumber = status.step === "prepare" ? 1 : status.step === "commit" ? 3 : 2;
        var ringPct = stepNumber === 1 ? 33 : stepNumber === 3 ? 92 : 66;
        var elapsed = clockText(startedAt);
        var cardSub = status.retrying
          ? (status.writing
            ? t("正在重写摘要 · {time}", { time: elapsed })
            : t("正在补全摘要 · {time}", { time: elapsed }))
          : t("{time} · 期间消息会排队", { time: elapsed });
        if (themeStyle === "topbar") {
          var topLine = h("div", { style: {
            position: "fixed",
            left: 0,
            top: 84,
            width: "100vw",
            height: 2,
            zIndex: 70,
            pointerEvents: "none",
            background: "rgba(127,133,140,.28)",
          } },
            h("div", { className: "dsh-handoff-fill", style: { height: "100%", width: "62%", background: STATUS_ACCENT, position: "relative", overflow: "hidden" } })
          );
          var pill = h("div", { style: {
            position: "fixed",
            left: "50%",
            top: 92,
            transform: "translateX(-50%)",
            zIndex: 70,
            pointerEvents: "none",
          } },
            h("span", { style: {
              display: "inline-flex", alignItems: "center", gap: 7, height: 26, padding: "0 11px",
              borderRadius: 999, border: "1px solid " + STATUS_ACCENT,
              background: STATUS_SURFACE, color: STATUS_TEXT, fontSize: 11, whiteSpace: "nowrap",
            } },
              h("span", { className: "dsh-handoff-pulse", style: { width: 7, height: 7, borderRadius: "50%", background: STATUS_ACCENT } }),
              t("压缩中 · {step} · {time}", { step: statusStep(status), time: clockText(startedAt) })
            )
          );
          return ReactDOM.createPortal(h(React.Fragment, null, topLine, pill), document.body);
        }
        if (themeStyle === "corner") {
          var place = cornerPlacement(268);
          return ReactDOM.createPortal(
            h("div", {
              role: "status",
              "aria-live": "polite",
              "data-dsh-handoff-status": "running",
              title: t("压缩期间发送的消息会排队"),
              style: {
                position: "fixed",
                left: place.left,
                top: place.top,
                zIndex: 70,
                pointerEvents: "none",
                boxSizing: "border-box",
                width: place.width,
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "9px 11px",
                borderRadius: 10,
                background: STATUS_SURFACE,
                border: "1px solid " + STATUS_BORDER,
                borderLeft: "2px solid " + STATUS_ACCENT,
                boxShadow: "0 14px 34px rgba(0,0,0,.38)",
              },
            },
              h("span", { className: "dsh-handoff-pulse", style: { width: 8, height: 8, borderRadius: "50%", background: STATUS_ACCENT, flex: "0 0 auto", marginTop: 5 } }),
              h("div", { style: { minWidth: 0, flex: 1 } },
                h("div", { style: { fontSize: 12, fontWeight: 600, color: STATUS_TEXT, lineHeight: "17px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, title),
                h("div", { style: { marginTop: 2, fontSize: 10.5, color: STATUS_MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } },
                  t("{time} · {step}", { time: clockText(startedAt), step: statusStep(status) }) + (place.width >= 216 ? t(" · 消息会排队") : ""))
              )
            ),
            document.body
          );
        }
        var indicator = themeStyle === "ring"
          ? h("div", { style: { position: "relative", width: 64, height: 64 } },
            h("div", { style: {
              position: "absolute", inset: 0, borderRadius: "50%",
              background: "conic-gradient(" + STATUS_ACCENT + " 0 " + ringPct + "%, rgba(127,133,140,.28) " + ringPct + "% 100%)",
              WebkitMask: "radial-gradient(circle, transparent 55%, #000 58%)",
              mask: "radial-gradient(circle, transparent 55%, #000 58%)",
            } }),
            h("div", { style: {
              position: "absolute", inset: 0, display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              fontFamily: "ui-monospace,Consolas,monospace", fontSize: 13, fontWeight: 500,
              color: STATUS_TEXT, fontVariantNumeric: "tabular-nums",
            } },
              stepNumber + "/3",
              h("span", { style: { fontSize: 9, color: STATUS_MUTED, fontFamily: "inherit", fontWeight: 400 } }, t("写文档"))
            )
          )
          : h("div", { className: "dsh-handoff-orbit" }, h("div", { className: "dsh-handoff-orbit-core" }));
        var overlayStyle = {
          position: "fixed",
          left: 0,
          top: 0,
          width: "100vw",
          height: "100vh",
          zIndex: 70,
          pointerEvents: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
          paddingLeft: "min(200px, 15vw)",
          // The overlay never blocks input, so no blur or dim: a modal-looking
          // scrim here would falsely suggest the conversation is frozen.
        };
        var cardStyle = {
          width: 264,
          maxWidth: "82%",
          background: STATUS_SURFACE,
          border: "1px solid " + STATUS_BORDER,
          borderRadius: 14,
          padding: "16px 16px 14px",
          boxShadow: "0 20px 46px rgba(0,0,0,.45), 0 2px 8px rgba(0,0,0,.3)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 7,
          textAlign: "center",
          pointerEvents: "none",
        };
        return ReactDOM.createPortal(
          h("div", { role: "status", "aria-live": "polite", "data-dsh-handoff-status": "running", style: overlayStyle },
            h("div", { style: cardStyle },
              indicator,
              h("div", { style: { fontSize: 12.5, fontWeight: 600, color: STATUS_TEXT } }, title),
              h("div", { style: { fontSize: 11, color: STATUS_MUTED } }, cardSub),
              h("div", { style: { fontSize: 10.5, color: STATUS_MUTED, opacity: 0.85 } }, t("完成后把最旧的这段历史收成一条摘要"))
            )
          ),
          document.body
        );
      }

      return h("div", {
        role: "status",
        "aria-live": "polite",
        "data-dsh-handoff-status": view,
        style: {
          boxSizing: "border-box",
          width: "100%",
          maxWidth: "var(--dsh-composer-card-max-width, 860px)",
          margin: "0 auto 6px",
          padding: "7px 10px 8px",
          border: "1px solid " + STATUS_BORDER,
          borderLeft: "3px solid " + color,
          borderRadius: 8,
          background: STATUS_PANEL,
          boxShadow: "0 8px 22px rgba(0,0,0,.28)",
          color: STATUS_TEXT,
          fontSize: 12,
          lineHeight: "18px",
          display: "flex",
          flexDirection: "column",
          gap: 5,
        },
      },
        h("div", { style: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 } },
          h("span", {
            className: view === "running" ? "dsh-handoff-pulse" : "",
            "aria-hidden": true,
            style: { width: 8, height: 8, borderRadius: "50%", background: color, flex: "0 0 auto" },
          }),
          h("div", { style: { flex: 1, minWidth: 0 } },
            h("div", { style: { display: "flex", alignItems: "center", gap: 6, minWidth: 0 } },
              h("span", { style: { fontSize: 12, fontWeight: 500, color: STATUS_TEXT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: 1 } }, title),
              view === "running"
                ? h("span", { style: { fontSize: 11, color: color, border: "1px solid " + color, borderRadius: 999, padding: "0 6px", lineHeight: "16px", flex: "0 0 auto", opacity: 0.9 } }, statusStep(status))
                : null
            ),
            sub
              ? h("div", { style: { fontSize: 11, color: STATUS_MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, sub)
              : null
          ),
          view === "running"
            ? h("span", { "aria-live": "off", style: { fontSize: 11, color: STATUS_MUTED, fontVariantNumeric: "tabular-nums", flex: "0 0 auto" } }, clockText(startedAt))
            : null,
          view === "running" && typeof cancel === "function"
            ? h("button", { type: "button", onClick: handleCancel, style: ghost, title: t("取消压缩（历史保持原样，排队的消息会保留）") }, t("取消"))
            : null,
          view !== "running"
            ? h("button", { type: "button", onClick: handleDismiss, style: close, "aria-label": t("关闭状态提示"), title: t("关闭") }, "×")
            : null
        ),
        view === "running"
          ? h("div", { style: { height: 3, borderRadius: 99, background: "rgba(127,133,140,.28)", overflow: "hidden" } },
            h("div", {
              className: "dsh-handoff-fill",
              style: {
                height: "100%",
                width: progress + "%",
                borderRadius: 99,
                background: color,
                position: "relative",
                overflow: "hidden",
                transition: "width .25s ease",
              },
            })
          )
          : null
      );
    }

    /**
     * Failure dialog centered in the conversation area.
     *
     * The engine writes `failureHint` into the status sidecar with the live
     * numbers (used / window / remaining / needed / suggestion). Two cases:
     * mid-task compaction is off and the idle pass ran too late, or it is on
     * but the trigger was still too small. This dialog is always on; it offers
     * the one-click repair (per window when the hint carries a window).
     */
    function FailureHint(props) {
      useLocaleRevision();
      ensureStatusStyles();
      var connection = props.connection;
      var sessionId = props.sessionId;
      var hintState = React.useState(null);
      var hint = hintState[0], setHint = hintState[1];
      var prefsState = React.useState(null);
      var prefs = prefsState[0], setPrefs = prefsState[1];
      var closedState = React.useState(0);
      var closedAt = closedState[0], setClosedAt = closedState[1];
      var busyState = React.useState(false);
      var busy = busyState[0], setBusy = busyState[1];

      React.useEffect(function () {
        if (!sessionId) return undefined;
        var alive = true;
        var timer;
        function poll() {
          fetchStatus(connection, sessionId).then(function (value) {
            if (!alive) return;
            setHint(value && value.failureHint ? value.failureHint : null);
          }).catch(function () { /* keep the previous hint */ });
          timer = setTimeout(poll, 4000);
        }
        poll();
        return function () { alive = false; if (timer !== undefined) clearTimeout(timer); };
      }, [connection, sessionId]);

      React.useEffect(function () {
        var alive = true;
        call(connection, "get").then(function (value) {
          if (alive) setPrefs(value && typeof value === "object" ? value : {});
        }).catch(function () { if (alive) setPrefs({}); });
        return function () { alive = false; };
      }, [connection, hint === null ? 0 : Number(hint.at || 0)]);

      if (hint === null || hint === undefined || prefs === null) return null;
      if (Number(hint.at || 0) <= Number(prefs.hintClearedAt || 0)) return null;
      if (closedAt !== 0 && closedAt === hint.at) return null;

      var used = Math.max(0, Number(hint.usedTokens) || 0);
      var windowTokens = Math.max(1, Number(hint.windowTokens) || 1);
      var remaining = Math.max(0, Number(hint.remainingTokens) || 0);
      var needed = Math.max(0, Number(hint.neededTokens) || 0);
      var trigger = Number(hint.triggerTokens) > 0 ? Number(hint.triggerTokens) : MID_TASK_MIN_TRIGGER;
      var suggest = Number(hint.suggestTokens) > 0 ? Number(hint.suggestTokens) : trigger;
      var raising = hint.kind === "raise-trigger";
      var usedPct = Math.min(100, used / windowTokens * 100);

      // Centered on the whole DSH window, not the conversation column: the
      // scrim covers the sidebar too, so the dialog reads as an app-level
      // notice rather than a message inside the chat.
      function finish(value) {
        setPrefs(value && typeof value === "object" ? value : prefs);
        setClosedAt(hint.at);
        setBusy(false);
      }
      function repair() {
        if (busy) return;
        setBusy(true);
        call(connection, "fix", raising
          ? { action: "raise", tokens: suggest, windowTokens: windowTokens }
          : { action: "enable", tokens: MID_TASK_MIN_TRIGGER }, 6000)
          .then(finish)
          .catch(function () { setBusy(false); });
      }
      function close() {
        setClosedAt(hint.at);
        call(connection, "ackHint", {}, 5000)
          .then(function (value) { if (value && typeof value === "object") setPrefs(value); })
          .catch(function () { /* closed locally regardless */ });
      }

      var card = {
        width: "min(492px, 100%)",
        boxSizing: "border-box",
        background: STATUS_SURFACE,
        border: "1px solid " + STATUS_BORDER,
        borderRadius: 16,
        boxShadow: "0 18px 52px rgba(0,0,0,.45)",
        color: STATUS_TEXT,
        padding: "18px 20px 16px",
        maxHeight: "calc(100% - 24px)",
        overflowY: "auto",
      };
      var titleStyle = { margin: 0, fontSize: 14.5, fontWeight: 600, lineHeight: "20px" };
      var subStyleDialog = { marginTop: 2, fontSize: 12, color: STATUS_MUTED };
      var para = { margin: "0 0 9px", fontSize: 12.5, lineHeight: 1.75, color: STATUS_MUTED };
      var strong = { color: STATUS_TEXT, fontWeight: 600, fontVariantNumeric: "tabular-nums" };
      var cause = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 11px", fontSize: 12, background: "rgba(127,133,140,.10)" };
      var causeValue = { color: STATUS_TEXT, fontWeight: 600, fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace,Consolas,monospace", fontSize: 11.5 };

      return ReactDOM.createPortal(
        h("div", {
          role: "dialog",
          "aria-modal": "true",
          "aria-label": raising ? t("中途压缩失败") : t("摘要生成失败"),
          "data-dsh-handoff-hint": hint.kind || "enable-midtask",
          style: {
            position: "fixed", inset: 0,
            zIndex: 90, display: "flex", alignItems: "center", justifyContent: "center",
            padding: 24, boxSizing: "border-box", background: "rgba(8,10,14,.42)",
          },
        },
          h("div", { style: card },
            h("div", { style: { display: "flex", alignItems: "flex-start", gap: 12 } },
              h("span", {
                "aria-hidden": true,
                style: {
                  flex: "0 0 auto", width: 30, height: 30, borderRadius: 9, display: "flex",
                  alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700,
                  background: raising ? "rgba(210,153,34,.16)" : "rgba(229,83,75,.14)",
                  color: raising ? STATUS_WARN : STATUS_ERROR,
                  boxShadow: "inset 0 0 0 1px " + (raising ? "rgba(210,153,34,.38)" : "rgba(229,83,75,.32)"),
                },
              }, "!"),
              h("div", { style: { flex: "1 1 auto", minWidth: 0 } },
                h("h3", { style: titleStyle }, raising ? t("中途压缩也失败了") : t("摘要生成失败")),
                h("div", { style: subStyleDialog }, raising ? t("触发余量偏小，压缩请求放不下") : t("上下文余量不足，历史未改动"))
              ),
              h("button", {
                type: "button", onClick: close, "aria-label": t("关闭"),
                style: { border: 0, background: "transparent", color: STATUS_FAINT, fontSize: 17, lineHeight: "20px", width: 22, height: 22, padding: 0, cursor: "pointer" },
              }, "×")
            ),

            h("div", { style: { marginTop: 13 } },
              raising
                ? h("p", { style: para }, t("「任务中途压缩」已经开启，但触发余量只有 {trigger}，而这次压缩请求实际需要约 {needed}（含思考、摘要输出与工具定义），仍然没放下。", { trigger: fmt(trigger), needed: fmt(needed) }))
                : h("p", { style: para }, t("这一轮结束时上下文已用到 {used} / {window} tokens，只剩 {remaining}。写摘要本身还要思考并生成内容（约需 {needed}），请求放不下，所以这次压缩没有执行，历史保持原样。", { used: fmt(used), window: fmt(windowTokens), remaining: fmt(remaining), needed: fmt(needed) })),

              h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", fontSize: 11, color: STATUS_MUTED, margin: "10px 0 6px" } },
                h("span", null, t("已用 {used} / {window}", { used: fmt(used), window: fmt(windowTokens) })),
                h("span", { style: { color: raising ? STATUS_WARN : STATUS_ERROR, fontWeight: 600 } }, t("余量 {remaining}", { remaining: fmt(remaining) }))
              ),
              h("div", { style: { position: "relative", display: "flex", height: 22, border: "1px solid " + STATUS_BORDER, borderRadius: 6, overflow: "hidden", background: "rgba(127,133,140,.12)" } },
                h("div", { style: { width: usedPct.toFixed(2) + "%", background: "linear-gradient(90deg, rgba(76,141,255,.18), rgba(76,141,255,.40))" } }),
                h("div", { style: { flex: "1 1 auto", background: raising ? "repeating-linear-gradient(135deg, rgba(229,83,75,.20) 0 5px, transparent 5px 10px)" : "transparent", borderLeft: "1px solid " + (raising ? STATUS_ERROR : STATUS_BORDER) } })
              ),

              h("div", { style: { marginTop: 12, border: "1px solid " + STATUS_BORDER, borderRadius: 10, overflow: "hidden" } },
                h("div", { style: cause },
                  h("span", null, t("已用上下文")),
                  h("span", { style: causeValue }, fmt(used) + " / " + fmt(windowTokens))
                ),
                h("div", { style: Object.assign({}, cause, { borderTop: "1px solid " + STATUS_BORDER }) },
                  h("span", null, raising ? t("当前触发余量") : t("压缩请求可用余量")),
                  h("span", { style: Object.assign({}, causeValue, { color: STATUS_ERROR }) }, fmt(raising ? trigger : remaining))
                ),
                h("div", { style: Object.assign({}, cause, { borderTop: "1px solid " + STATUS_BORDER }) },
                  h("span", null, t("思考 + 摘要 + 输出预留")),
                  h("span", { style: causeValue }, "≈ " + fmt(needed))
                )
              ),

              h("p", { style: Object.assign({}, para, { marginTop: 11 }) },
                raising
                  ? h("span", null, t("把触发余量提高到 {tokens}，下次会在余量还够的时候先压缩，再继续当前任务。", { tokens: fmt(suggest) }))
                  : h("span", null, t("开启「任务中途压缩」后，会在每一步开始前检查余量，余量不足就先压缩再继续，不会拖到最后一轮回答结束。"))
              )
            ),

            h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginTop: 14, flexWrap: "wrap" } },
              h("button", {
                type: "button", onClick: repair, disabled: busy,
                style: {
                  border: "1px solid transparent", background: STATUS_ACCENT, color: "#fff",
                  fontSize: 12, fontWeight: 600, padding: "7px 12px", borderRadius: 8,
                  cursor: busy ? "default" : "pointer", opacity: busy ? 0.7 : 1, whiteSpace: "nowrap",
                },
              }, raising ? t("把触发余量提高到 {tokens}", { tokens: fmt(suggest) }) : t("启用任务中途压缩")),
              h("span", { style: { flex: "1 1 auto" } }),
              h("button", {
                type: "button", onClick: close, disabled: busy,
                style: { border: "1px solid transparent", background: "transparent", color: STATUS_FAINT, fontSize: 12, padding: "7px 10px", borderRadius: 8, cursor: "pointer", whiteSpace: "nowrap" },
              }, raising ? t("暂不调整") : t("稍后"))
            ),

            h("div", { style: { marginTop: 10, fontSize: 10.5, color: STATUS_FAINT, lineHeight: 1.65 } },
              raising
                ? t("建议值按当前模型窗口 {window} 计算，上限为窗口一半；调整后下一次判断即生效。", { window: fmt(windowTokens) })
                : t("默认触发余量 {tokens} tokens，可在设置里调整；立即生效，无需重启，也不会改写你的配置文件。", { tokens: fmt(MID_TASK_MIN_TRIGGER) })
            )
          )
        ),
        document.body
      );
    }

    function ThemePreview(props) {
      var style = normalizeDisplayStyle(props.theme);
      var chatChildren = [
        h("div", { key: "user", style: { marginLeft: "auto", maxWidth: "62%", border: "1px solid " + C.accentLine, background: C.accentSoft, borderRadius: "7px 7px 2px 7px", padding: "4px 6px", fontSize: 9, color: C.text } }, t("请完整读取这个文件并总结…")),
        h("div", { key: "lines", style: { display: "flex", flexDirection: "column", gap: 4, marginTop: 6 } },
          h("i", { key: "l1", style: { height: 4, borderRadius: 99, background: C.line } }),
          h("i", { key: "l2", style: { height: 4, borderRadius: 99, background: C.line, width: "88%" } }),
          h("i", { key: "l3", style: { height: 4, borderRadius: 99, background: C.line, width: "62%" } })
        )
      ];
      var overlay = null;
      if (style === "ring") {
        overlay = h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("div", { style: { width: 104, border: "1px solid " + C.line, borderRadius: 8, background: C.card, padding: "7px 6px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, textAlign: "center" } },
            h("div", { style: { position: "relative", width: 28, height: 28 } },
              h("div", { style: { width: 28, height: 28, borderRadius: "50%", background: "conic-gradient(" + C.accent + " 0 66%, " + C.line + " 66% 100%)", WebkitMask: "radial-gradient(circle, transparent 52%, #000 55%)", mask: "radial-gradient(circle, transparent 52%, #000 55%)" } }),
              h("div", { style: { position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 7.5, fontFamily: "ui-monospace,Consolas,monospace" } }, "2/3")
            ),
            h("div", { style: { fontSize: 8.5, fontWeight: 500 } }, t("正在压缩历史会话")),
            h("div", { style: { fontSize: 7.5, color: C.muted } }, t("00:42 · 消息会排队"))
          )
        );
      } else if (style === "orbit") {
        overlay = h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("div", { style: { width: 104, border: "1px solid " + C.line, borderRadius: 8, background: C.card, padding: "7px 6px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, textAlign: "center" } },
            h("div", { className: "dsh-handoff-mini-orbit" },
              h("span", { style: { position: "absolute", left: "50%", top: "50%", width: 4, height: 4, margin: "-2px 0 0 -2px", borderRadius: "50%", background: C.accent } })
            ),
            h("div", { style: { fontSize: 8.5, fontWeight: 500 } }, t("正在压缩历史会话…")),
            h("div", { style: { fontSize: 7.5, color: C.muted } }, t("00:42 · 消息会排队"))
          )
        );
      } else if (style === "topbar") {
        overlay = h(React.Fragment, null,
          h("div", { key: "line", style: { position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "linear-gradient(90deg, " + C.accent + " 0 62%, " + C.line + " 62% 100%)" } }),
          h("div", { key: "pillrow", style: { display: "flex", justifyContent: "center", paddingTop: 5 } },
            h("span", { style: { display: "inline-flex", alignItems: "center", gap: 4, height: 16, padding: "0 6px", borderRadius: 999, border: "1px solid " + C.accentLine, background: C.card, fontSize: 8 } },
              h("span", { className: "dsh-handoff-pulse", style: { width: 4, height: 4, borderRadius: "50%", background: C.accent } }),
              t("压缩中 · 2/3 · 00:42")
            )
          )
        );
      } else if (style === "corner") {
        overlay = h("div", { style: { position: "absolute", right: 8, top: 9, boxSizing: "border-box", width: 104, display: "flex", alignItems: "flex-start", gap: 4, padding: "4px 5px", borderRadius: 5, background: C.card, border: "1px solid " + C.line, borderLeft: "2px solid " + C.accent } },
          h("span", { className: "dsh-handoff-pulse", style: { width: 4, height: 4, borderRadius: "50%", background: C.accent, marginTop: 4, flex: "0 0 auto" } }),
          h("div", { style: { minWidth: 0 } },
            h("div", { style: { fontSize: 7, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, t("正在压缩历史会话")),
            h("div", { style: { fontSize: 6.5, color: C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, t("00:42 · 2/3 写文档"))
          )
        );
      }
      var strip = style === "strip"
        ? h("div", { style: { margin: "0 8px 4px", border: "1px solid " + C.line, borderLeft: "2px solid " + C.accent, borderRadius: 5, background: C.card, padding: "4px 6px" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 5 } },
            h("span", { className: "dsh-handoff-pulse", style: { width: 5, height: 5, borderRadius: "50%", background: C.accent } }),
            h("span", { style: { fontSize: 9, fontWeight: 500 } }, t("正在压缩历史会话")),
            h("span", { style: { marginLeft: "auto", fontSize: 8, color: C.accent } }, "2/3")
          ),
          h("div", { style: { fontSize: 8, color: C.muted, marginTop: 1 } }, t("10,735 / 30,000 · 消息会排队")),
          h("div", { style: { height: 2, borderRadius: 99, background: C.line, marginTop: 3, overflow: "hidden" } },
            h("div", { style: { width: "64%", height: "100%", background: C.accent, borderRadius: 99 } })
          )
        )
        : null;
      return h("div", { style: { marginTop: 9, border: "1px solid " + C.line, borderRadius: 8, background: C.canvas, overflow: "hidden" } },
        h("div", { style: { height: 128, display: "flex", flexDirection: "column" } },
          h("div", { style: { height: 24, flex: "0 0 24px", display: "flex", alignItems: "center", gap: 6, padding: "0 8px", borderBottom: "1px solid " + C.line, background: C.panel } },
            h("span", { style: { width: 5, height: 5, borderRadius: "50%", background: C.ok } }),
            h("span", { style: { fontSize: 9.5, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, t("读取大文件并提取校验串")),
            h("span", { style: { marginLeft: "auto", fontSize: 8.5, color: C.muted, border: "1px solid " + C.line, borderRadius: 999, padding: "0 6px" } }, t("轻量本地"))
          ),
          h("div", { style: { flex: 1, minHeight: 0, padding: (style === "topbar" ? 22 : 7) + "px 8px 7px", position: "relative", overflow: "hidden" } },
            (style === "topbar" || style === "corner") ? overlay : null,
            chatChildren,
            (style === "ring" || style === "orbit") ? overlay : null
          ),
          strip,
          h("div", { style: { flex: "0 0 26px", display: "flex", alignItems: "center", gap: 6, padding: "4px 8px", borderTop: "1px solid " + C.line, background: C.panel } },
            h("div", { style: { flex: 1, height: 18, border: "1px solid " + C.line, borderRadius: 5, background: C.canvas, color: C.faint, fontSize: 8, display: "flex", alignItems: "center", padding: "0 6px", whiteSpace: "nowrap", overflow: "hidden" } }, t("发消息或创建任务…")),
            h("span", { style: { width: 16, height: 16, borderRadius: "50%", background: C.accent, flex: "0 0 auto" } })
          )
        )
      );
    }

    /* Static sample events for the settings preview: the last three
     * compactions of an example session, so every style shows real rows. */
    function timelinePreviewEvents() {
      var base = new Date();
      base.setHours(9, 21, 33, 0);
      var rows = [[0, 13900, 1204, 68], [8, 10200, 987, 84], [17, 61000, 2049, 96]];
      return rows.map(function (row) {
        return {
          startedAt: base.getTime() + row[0] * 60000,
          durationMs: row[1],
          cjk: row[2],
          words: 0,
          beforeTokens: Math.round(row[3] * 2500),
          contextWindow: 250000,
          trigger: "auto",
        };
      });
    }

    /* 248px-wide gutter preview next to a one-line description of the style. */
    function TimelineStylePreview(props) {
      var palette = accentColor();
      var option = TIMELINE_STYLE_OPTIONS.filter(function (o) { return o.id === props.style; })[0] || TIMELINE_STYLE_OPTIONS[0];
      // Stacked (chain above, copy below): the host's style pipeline only
      // honours a subset of flex spacing, so side-by-side always ended up
      // glued together. Vertical spacing via padding survives that.
      var compact = props.compact === true;
      return h("div", {
        style: {
          marginTop: compact ? 2 : 8, border: "1px solid " + C.line, borderRadius: 10,
          background: C.canvas, padding: compact ? 10 : 12,
          "--dsh-tl-accent": palette.accent, "--dsh-tl-bead": palette.bead, "--dsh-tl-time": palette.time,
        },
      },
        h("div", { style: { width: 224, height: 100, position: "relative" } },
          h(TimelineChain, {
            events: timelinePreviewEvents(), style: props.style, regionH: 100,
            chainWidth: 224, demoHover: true,
          })
        ),
        compact ? null : h("div", { style: { paddingTop: 10, paddingLeft: 2 } },
          h("div", { style: { fontSize: 12.5, fontWeight: 600, color: C.text } }, t(option.label) + (option.id === "ember" ? t(" · 推荐") : "")),
          h("div", { style: { fontSize: 11.5, color: C.muted, marginTop: 3, lineHeight: 1.7 } }, t(option.desc))
        )
      );
    }

    var TIMELINE_FLOW_STYLE_ID = "dsh-auto-compaction-timeline-flow-style";
    function ensureTimelineFlowStyles() {
      try {
        if (typeof document === "undefined" || document.getElementById(TIMELINE_FLOW_STYLE_ID) !== null) return;
        var style = document.createElement("style");
        style.id = TIMELINE_FLOW_STYLE_ID;
        style.textContent = [
          ".dsh-tlf{position:relative;display:flex;flex-direction:column;gap:2px;box-sizing:border-box;",
          "font-family:var(--dsh-font-sans,system-ui,'Segoe UI','Microsoft YaHei',sans-serif)}",
          ".dsh-tlf *,.dsh-tlf *::before,.dsh-tlf *::after{box-sizing:border-box}",
          ".dsh-tlf-ev{position:relative;display:flex;align-items:center;width:100%;min-height:28px;margin:0;",
          "padding:4px 6px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left;",
          "cursor:pointer;-webkit-appearance:none;appearance:none;transition:background .12s}",
          ".dsh-tlf-ev:hover{background:rgba(241,75,11,.07)}",
          ".dsh-tlf-ev.on{background:rgba(241,75,11,.12)}",
          ".dsh-tlf-tm{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;font-variant-numeric:tabular-nums;",
          "white-space:nowrap;color:var(--dsw-alias-label-primary,#d3d9df)}",
          ".dsh-tlf-meta{font-family:ui-monospace,Consolas,monospace;font-size:10px;font-variant-numeric:tabular-nums;",
          "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tlf-meta b{font-weight:500;color:var(--dsw-alias-label-primary,#c9d0d8)}",
          ".dsh-tlf-dot{display:block;flex:0 0 auto;border-radius:50%;background:var(--tlf-bead,#a84515);",
          "transition:background .12s,box-shadow .12s}",
          ".dsh-tlf--compact{gap:1px}",
          ".dsh-tlf--compact .dsh-tlf-ev{min-height:20px;height:20px;padding:1px 5px;border-radius:6px}",
          ".dsh-tlf--compact .dsh-tlf-tm,.dsh-tlf--compact .dsh-tlf-meta,.dsh-tlf--compact .dsh-tlf-metrics{font-size:9px}",
          /* ember: bead axis + right-aligned time + metrics */
          ".dsh-tlf--ember::before{content:\"\";position:absolute;left:14.5px;top:7px;bottom:7px;width:1px;opacity:.45;",
          "background:linear-gradient(180deg,transparent,var(--tlf-accent,#f14b0b) 10%,var(--tlf-accent,#f14b0b) 90%,transparent)}",
          ".dsh-tlf--ember .dsh-tlf-ev{display:grid;grid-template-columns:18px 62px minmax(0,1fr);gap:6px}",
          ".dsh-tlf--ember .dsh-tlf-tm{text-align:right}",
          ".dsh-tlf--ember .dsh-tlf-axis{display:grid;place-items:center;width:18px}",
          ".dsh-tlf--ember .dsh-tlf-ev.on .dsh-tlf-dot{background:var(--tlf-accent,#f14b0b);",
          "box-shadow:0 0 0 3px rgba(241,75,11,.2),0 0 12px rgba(241,75,11,.55)}",
          ".dsh-tlf--ember .dsh-tlf-ev.on .dsh-tlf-meta b{color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tlf--compact.dsh-tlf--ember::before{left:11.5px;top:5px;bottom:5px}",
          ".dsh-tlf--compact.dsh-tlf--ember .dsh-tlf-ev{grid-template-columns:14px 48px minmax(0,1fr);gap:5px}",
          ".dsh-tlf--compact.dsh-tlf--ember .dsh-tlf-axis{width:14px}",
          /* capsule: one rounded capsule per row, selected one solid orange */
          ".dsh-tlf--capsule::before{content:\"\";position:absolute;left:10px;top:10px;bottom:10px;width:1px;",
          "background:color-mix(in srgb,var(--tlf-accent,#f14b0b) 38%,transparent)}",
          ".dsh-tlf--capsule .dsh-tlf-ev{display:block;height:24px;min-height:24px;padding:0;border-radius:8px;background:none}",
          ".dsh-tlf--capsule .dsh-tlf-ev:hover,.dsh-tlf--capsule .dsh-tlf-ev.on{background:none}",
          ".dsh-tlf--capsule .dsh-tlf-dot{position:absolute;left:7px;top:50%;width:6px;height:6px;",
          "transform:translateY(-50%);z-index:2}",
          ".dsh-tlf--capsule .dsh-tlf-cap{display:flex;align-items:center;gap:7px;margin-left:20px;",
          "width:calc(100% - 20px);height:100%;padding:0 9px;border-radius:8px;",
          "border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06));",
          "background:color-mix(in srgb,var(--dsw-alias-label-secondary,#cfd3d6) 9%,transparent);",
          "transition:background .12s,border-color .12s}",
          ".dsh-tlf--capsule .dsh-tlf-metrics{margin-left:auto;font-family:ui-monospace,Consolas,monospace;font-size:9.5px;",
          "font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;",
          "color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tlf--capsule .dsh-tlf-ev:not(.on):hover .dsh-tlf-cap{border-color:rgba(241,75,11,.45)}",
          ".dsh-tlf--capsule .dsh-tlf-ev.on .dsh-tlf-cap{background:linear-gradient(135deg,#f14b0b,#b83705);",
          "border-color:transparent;box-shadow:0 2px 12px rgba(241,75,11,.38)}",
          ".dsh-tlf--capsule .dsh-tlf-ev.on .dsh-tlf-tm{color:#fff;font-weight:600}",
          ".dsh-tlf--capsule .dsh-tlf-ev.on .dsh-tlf-metrics{color:#ffe2d6}",
          ".dsh-tlf--capsule .dsh-tlf-ev.on .dsh-tlf-dot{background:var(--tlf-accent,#f14b0b);",
          "box-shadow:0 0 0 2px rgba(241,75,11,.32),0 0 10px rgba(241,75,11,.7)}",
          ".dsh-tlf--compact.dsh-tlf--capsule .dsh-tlf-ev{height:20px;min-height:20px}",
          /* ring: context occupancy ring + time + metrics */
          ".dsh-tlf--ring .dsh-tlf-ev{display:grid;grid-template-columns:20px 58px minmax(0,1fr);gap:6px}",
          ".dsh-tlf--ring .dsh-tlf-ringwrap{display:grid;place-items:center;width:20px}",
          ".dsh-tlf--ring .dsh-tlf-ev.on .dsh-tlf-tm{color:var(--tlf-time,#f2c8b8);font-weight:600}",
          ".dsh-tlf--ring .dsh-tlf-ev.on .dsh-tl-ringmini{filter:drop-shadow(0 0 5px rgba(241,75,11,.55))}",
          ".dsh-tlf--compact.dsh-tlf--ring .dsh-tlf-ev{grid-template-columns:14px 48px minmax(0,1fr);gap:5px}",
          ".dsh-tlf--compact.dsh-tlf--ring .dsh-tlf-ringwrap{width:14px}",
          /* quiet: a tick and the time; details surface on hover */
          ".dsh-tlf--quiet .dsh-tlf-ev{display:flex;align-items:center;gap:8px;min-height:26px}",
          ".dsh-tlf--quiet .dsh-tlf-ev.on{background:none}",
          ".dsh-tlf--quiet .dsh-tlf-tick{display:block;flex:0 0 auto;width:9px;height:2px;border-radius:1px;",
          "background:color-mix(in srgb,var(--tlf-accent,#f14b0b) 62%,var(--dsw-alias-label-tertiary,#7f858c) 38%);",
          "transition:width .12s,height .12s,background .12s}",
          ".dsh-tlf--quiet .dsh-tlf-ev:hover .dsh-tlf-tick{width:13px;background:var(--tlf-accent,#f14b0b)}",
          ".dsh-tlf--quiet .dsh-tlf-ev.on .dsh-tlf-tick{width:17px;height:3px;background:var(--tlf-accent,#f14b0b);",
          "box-shadow:0 0 10px rgba(241,75,11,.7)}",
          ".dsh-tlf--quiet .dsh-tlf-ev.on .dsh-tlf-tm{color:var(--tlf-time,#f2c8b8);font-weight:600}",
          ".dsh-tlf--quiet .dsh-tlf-pop{position:absolute;right:6px;top:50%;transform:translateY(-50%);",
          "display:flex;flex-direction:column;gap:1px;padding:5px 8px;border-radius:8px;",
          "background:var(--dsw-alias-bg-layer-3,#353638);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));",
          "box-shadow:0 8px 22px rgba(0,0,0,.35);white-space:nowrap;opacity:0;pointer-events:none;",
          "transition:opacity .12s;z-index:3;line-height:1.35}",
          ".dsh-tlf--quiet .dsh-tlf-ev:hover .dsh-tlf-pop,.dsh-tlf--quiet .dsh-tlf-ev:focus-visible .dsh-tlf-pop{opacity:1}",
          ".dsh-tlf--quiet .dsh-tlf-pop b{font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:500;",
          "color:var(--tlf-time,#f2c8b8)}",
          ".dsh-tlf--quiet .dsh-tlf-pop span{font-size:9.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tlf--compact.dsh-tlf--quiet .dsh-tlf-ev{min-height:20px;height:20px;gap:6px}",
          /* bars: context occupancy bar + word count */
          ".dsh-tlf--bars .dsh-tlf-ev{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:7px}",
          ".dsh-tlf--bars .dsh-tlf-track{position:relative;display:block;height:9px;border-radius:5px;overflow:hidden;",
          "box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 45%,transparent);",
          "background:repeating-linear-gradient(90deg,transparent 0 calc(25% - 1px),color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 48%,transparent) calc(25% - 1px) 25%),color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 30%,transparent)}",
          ".dsh-tlf--bars .dsh-tlf-track i{display:block;height:100%;border-radius:4px;",
          "background:color-mix(in srgb,var(--tlf-accent,#f14b0b) 46%,transparent)}",
          ".dsh-tlf--bars .dsh-tlf-ev:hover .dsh-tlf-track i{background:color-mix(in srgb,var(--tlf-accent,#f14b0b) 66%,transparent)}",
          ".dsh-tlf--bars .dsh-tlf-ev.on .dsh-tlf-track{background:color-mix(in srgb,var(--tlf-accent,#f14b0b) 13%,transparent)}",
          ".dsh-tlf--bars .dsh-tlf-ev.on .dsh-tlf-track i{background:var(--tlf-accent,#f14b0b);",
          "box-shadow:0 0 8px color-mix(in srgb,var(--tlf-accent,#f14b0b) 45%,transparent)}",
          ".dsh-tlf--bars .dsh-tlf-ev.on .dsh-tlf-tm{color:var(--tlf-time,#f2c8b8);font-weight:600}",
          ".dsh-tlf--bars .dsh-tlf-num{font-family:ui-monospace,Consolas,monospace;font-size:9.5px;text-align:right;",
          "color:var(--dsw-alias-label-secondary,#88939c);white-space:nowrap}",
          ".dsh-tlf--compact.dsh-tlf--bars .dsh-tlf-ev{grid-template-columns:44px minmax(0,1fr) auto;gap:5px}",
          ".dsh-tlf--compact.dsh-tlf--bars .dsh-tlf-track{height:8px}",
        ].join("");
        document.head.appendChild(style);
      } catch (error) { /* styling must never break the list */ }
    }

    /* The five timeline styles rendered as a vertical, clickable list. Shared
     * by the compaction tab rail and the settings preview so picking a style
     * styles both surfaces the same way. */
    function timelineFlowList(props) {
      ensureTimelineStyles();
      ensureTimelineFlowStyles();
      var events = Array.isArray(props.events) ? props.events : [];
      var style = normalizeTimelineStyle(props.style);
      var selected = typeof props.selected === "number" ? props.selected : -1;
      var compact = props.compact === true;
      var palette = accentColor();
      var rows = events.map(function (event, i) {
        var on = i === selected;
        var time = clockOf(event.startedAt);
        var chars = wordCount(event);
        var dur = durationText(event.durationMs);
        var before = Number(event.beforeTokens);
        var win = Number(event.contextWindow);
        var pct = before > 0 && win > 0 ? Math.max(0, Math.min(100, before / win * 100)) : 0;
        var bead = Math.max(6, Math.min(compact ? 10 : 12, 6 + Math.round(chars / 220)));
        var label = time + " · " + dur + " · " + unitText(chars);
        var kids;
        if (style === "capsule") {
          kids = [
            h("i", { key: "d", className: "dsh-tlf-dot", "aria-hidden": "true" }),
            h("span", { key: "c", className: "dsh-tlf-cap" },
              h("span", { className: "dsh-tlf-tm" }, time),
              h("span", { className: "dsh-tlf-metrics" }, durationShort(event.durationMs) + " · " + unitText(chars))
            ),
          ];
        } else if (style === "ring") {
          kids = [
            h("span", { key: "r", className: "dsh-tlf-ringwrap" }, timelineRing(compact ? 11 : 15, pct)),
            h("span", { key: "t", className: "dsh-tlf-tm" }, time),
            h("span", { key: "m", className: "dsh-tlf-meta" }, h("b", null, dur), " · " + unitText(chars)),
          ];
        } else if (style === "quiet") {
          kids = [
            h("i", { key: "k", className: "dsh-tlf-tick", "aria-hidden": "true" }),
            h("span", { key: "t", className: "dsh-tlf-tm" }, time),
            compact ? null : h("span", { key: "p", className: "dsh-tlf-pop" },
              h("b", null, time + " · " + dur),
              h("span", null, unitText(chars) + " · " + triggerShort(event.trigger))
            ),
          ];
        } else if (style === "bars") {
          kids = [
            h("span", { key: "t", className: "dsh-tlf-tm" }, time),
            h("span", {
              key: "b", className: "dsh-tlf-track",
              title: unitText(chars) + (pct > 0 ? " · " + t("触发时占窗口 {pct}%", { pct: pct.toFixed(1) }) : ""),
            }, pct > 0 ? h("i", { style: { width: Math.max(2, pct).toFixed(1) + "%" } }) : null),
            h("span", { key: "v", className: "dsh-tlf-num" }, unitText(chars)),
          ];
        } else {
          kids = [
            h("span", { key: "a", className: "dsh-tlf-axis" },
              h("i", { className: "dsh-tlf-dot", "aria-hidden": "true", style: { width: bead + "px", height: bead + "px" } })
            ),
            h("span", { key: "t", className: "dsh-tlf-tm" }, time),
            h("span", { key: "m", className: "dsh-tlf-meta" }, h("b", null, dur), " · " + unitText(chars)),
          ];
        }
        return h("button", {
          key: String(event.startedAt || i),
          type: "button",
          className: "dsh-tlf-ev dsh-tlf-ev--" + style + (on ? " on" : ""),
          title: style === "quiet" && !compact ? undefined : label,
          "aria-pressed": on ? "true" : "false",
          onClick: typeof props.onSelect === "function" ? function () { props.onSelect(i); } : undefined,
        }, kids);
      });
      return h("div", {
        className: "dsh-tlf dsh-tlf--" + style + (compact ? " dsh-tlf--compact" : ""),
        style: {
          "--tlf-accent": palette.accent, "--tlf-bead": palette.bead, "--tlf-time": palette.time,
          "--dsh-tl-accent": palette.accent, "--dsh-tl-bead": palette.bead, "--dsh-tl-time": palette.time,
        },
      }, rows);
    }

    /* Compact stand-in for the 「压缩」 conversation tab: shown in the display
     * preview whenever the timeline is placed on the tab instead of the chat
     * gutter, so the page reflects what the user will actually see. The event
     * rows use the same five styles as the live tab rail. */
    function CompactionTabPreview(props) {
      var mono = "ui-monospace,Consolas,monospace";
      var events = timelinePreviewEvents();
      return h("div", {
        className: "dac-tabprev",
        style: {
          marginTop: 2, border: "1px solid " + C.line, borderRadius: 10,
          background: C.canvas, padding: 10,
        },
      },
        h("div", { style: { width: "100%", height: 100, display: "flex", flexDirection: "column", overflow: "hidden" } },
          h("div", {
            style: {
              flex: "0 0 18px", boxSizing: "border-box", display: "flex", alignItems: "stretch", gap: 11, padding: "0 2px",
              borderBottom: "1px solid " + C.line, fontSize: 9.5, color: C.muted, whiteSpace: "nowrap",
            },
          },
            h("span", { style: { display: "inline-flex", alignItems: "center" } }, t("对话")),
            h("span", { style: { display: "inline-flex", alignItems: "center" } }, t("轨迹")),
            h("span", { style: { position: "relative", display: "inline-flex", alignItems: "center", color: C.accent, fontWeight: 600 } },
              t("压缩"),
              h("i", { "aria-hidden": "true", style: { position: "absolute", left: 0, right: 0, bottom: -1, height: 2, borderRadius: "2px 2px 0 0", background: C.accent } })
            ),
            h("span", { style: { marginLeft: "auto", display: "inline-flex", alignItems: "center", color: C.faint, letterSpacing: 1 } }, "···")
          ),
          h("div", {
            style: {
              flex: "0 0 20px", boxSizing: "border-box", display: "flex", alignItems: "center",
              justifyContent: "space-between", padding: "0 4px",
            },
          },
            h("b", { style: { fontSize: 10.5, fontWeight: 600, color: C.text } }, t("压缩事件")),
            h("span", { style: { fontFamily: mono, fontSize: 9, color: C.muted, fontVariantNumeric: "tabular-nums" } }, String(events.length))
          ),
          h("div", { style: { flex: "1 1 auto", minHeight: 0, overflow: "hidden" } },
            timelineFlowList({ events: events, style: props.style, selected: events.length - 1, compact: true })
          )
        )
      );
    }

    function ToggleSwitch(props) {
      var on = props.checked === true;
      return h("button", {
        type: "button",
        role: "switch",
        "aria-checked": on ? "true" : "false",
        "aria-label": props.label,
        onClick: function () { props.onChange(!on); },
        style: {
          position: "relative",
          width: 36,
          height: 20,
          flex: "0 0 auto",
          padding: 0,
          borderRadius: 999,
          border: "1px solid " + (on ? C.accentLine : C.line),
          background: on ? C.accent : C.track,
          cursor: "pointer",
          transition: "background .16s ease, border-color .16s ease",
        },
      },
        h("span", {
          "aria-hidden": "true",
          style: {
            position: "absolute",
            top: 1,
            left: on ? 18 : 2,
            width: 16,
            height: 16,
            borderRadius: "50%",
            background: "#fff",
            boxShadow: "0 1px 3px rgba(0,0,0,.4)",
            transition: "left .16s ease",
          },
        })
      );
    }

    /* ---------- compaction timeline ---------- */

    var TIMELINE_STYLE_ID = "dsh-auto-compaction-timeline-style";
    var TL_PALETTE_DARK = { accent: "#f14b0b", bead: "#a84515", time: "#f2c8b8" };
    var TL_PALETTE_LIGHT = { accent: "#c33f08", bead: "#b0501f", time: "#7a2d0c" };

    /** Burnt orange on dark themes, a deeper ember when the app is light. */
    function accentColor() {
      try {
        var matches = (getComputedStyle(document.body).backgroundColor || "").match(/\d+/g);
        if (matches !== null && matches.length >= 3) {
          var lum = 0.299 * Number(matches[0]) + 0.587 * Number(matches[1]) + 0.114 * Number(matches[2]);
          if (lum > 150) return TL_PALETTE_LIGHT;
        }
      } catch (error) { /* keep the dark palette */ }
      return TL_PALETTE_DARK;
    }

    function ensureTimelineStyles() {
      try {
        if (typeof document === "undefined" || document.getElementById(TIMELINE_STYLE_ID) !== null) return;
        var style = document.createElement("style");
        style.id = TIMELINE_STYLE_ID;
        style.textContent = [
          ".dsh-tl{position:fixed;z-index:6;pointer-events:auto;",
          "transform:translateY(-50%);box-sizing:border-box;",
          "font-family:var(--dsh-font-sans,system-ui,'Segoe UI','Microsoft YaHei',sans-serif)}",
          ".dsh-tl *,.dsh-tl-list,.dsh-tl-list *{box-sizing:border-box}",
          ".dsh-tl-list{position:relative;width:100%}",
          ".dsh-tl-line{position:absolute;left:8px;width:1px;opacity:.45;",
          "background:linear-gradient(180deg,transparent,var(--dsh-tl-accent,#f14b0b) 12%,var(--dsh-tl-accent,#f14b0b) 88%,transparent)}",
          ".dsh-tl-ev{position:absolute;left:0;max-width:100%;display:flex;align-items:center;",
          "background:none;border:0;padding:0;margin:0;color:inherit;cursor:pointer;text-align:left;border-radius:4px}",
          ".dsh-tl-ev:hover{background:rgba(241,75,11,.07)}",
          ".dsh-tl-dot{flex:none;border-radius:50%;background:var(--dsh-tl-bead,#a84515);",
          "transition:background .12s,box-shadow .12s}",
          ".dsh-tl-ev:hover .dsh-tl-dot{background:var(--dsh-tl-accent,#f14b0b)}",
          ".dsh-tl-ev.on .dsh-tl-dot{background:var(--dsh-tl-accent,#f14b0b);",
          "box-shadow:0 0 0 3px rgba(241,75,11,.2),0 0 12px rgba(241,75,11,.5)}",
          ".dsh-tl-meta{margin-left:14px;min-width:0;font-family:ui-monospace,Consolas,monospace;font-size:10.5px;",
          "color:var(--dsw-alias-label-secondary,#88939c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;",
          "font-variant-numeric:tabular-nums}",
          ".dsh-tl-meta b{font-weight:500;color:var(--dsh-tl-time,#f2c8b8)}",
          ".dsh-tl-ev:hover .dsh-tl-meta{color:var(--dsw-alias-label-primary,#c9d6e0)}",
          // Narrow gutter: keep the bead chain and the clock, drop the metrics.
          ".dsh-tl--compact .dsh-tl-metrics{display:none}",
          ".dsh-tl-backdrop{position:fixed;inset:0;z-index:200;background:rgba(6,9,11,.66);backdrop-filter:blur(5px);",
          "display:flex;align-items:center;justify-content:center;padding:24px}",
          ".dsh-tl-modal{width:min(1000px,92vw);height:min(660px,84vh);display:flex;flex-direction:column;overflow:hidden;",
          "background:var(--dsw-alias-bg-layer-3,#161d24);border:1px solid rgba(241,75,11,.25);border-radius:14px;",
          "box-shadow:0 40px 100px rgba(0,0,0,.6)}",
          ".dsh-tl-mh{display:flex;align-items:center;gap:12px;padding:14px 20px;",
          "border-bottom:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.09))}",
          ".dsh-tl-mh h3{margin:0;font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tl-mh small{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-x{margin-left:auto;width:26px;height:26px;border-radius:6px;font-size:12px;line-height:1;",
          "border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:none;cursor:pointer;",
          "color:var(--dsw-alias-label-secondary,#93a2ae)}",
          ".dsh-tl-x:hover{color:var(--dsw-alias-label-primary,#fff)}",
          ".dsh-tl-mb{flex:1;display:grid;grid-template-columns:352px minmax(0,1fr);min-height:0}",
          ".dsh-tl-stats{padding:18px 20px 16px;overflow:auto;",
          "border-right:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08))}",
          ".dsh-tl-hero{display:flex;align-items:center;gap:14px;margin-bottom:14px}",
          ".dsh-tl-ring{position:relative;width:84px;height:84px;flex:none}",
          ".dsh-tl-ring figcaption{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;",
          "justify-content:center;font-family:ui-monospace,Consolas,monospace;font-size:13px;",
          "color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tl-ring figcaption small{font-size:8.5px;margin-top:2px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-hero p{margin:0;font-size:11px;line-height:1.75;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-hero p b{display:block;margin-bottom:2px;white-space:nowrap;font-weight:500;",
          "font-family:ui-monospace,Consolas,monospace;font-size:15.5px;color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tl-rows{border-top:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08))}",
          ".dsh-tl-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;font-size:11px;",
          "border-bottom:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));",
          "color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-row b{font-weight:500;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;",
          "color:var(--dsw-alias-label-primary,#dbe6ee)}",
          ".dsh-tl-note{font-size:10px;line-height:1.7;margin:12px 0 0;color:var(--dsw-alias-label-tertiary,#6c7c88)}",
          ".dsh-tl-docwrap{display:flex;flex-direction:column;min-height:0;padding:14px 18px 18px}",
          ".dsh-tl-doctitle{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;",
          "font-size:10.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-doctitle b{font-weight:500;color:var(--dsw-alias-label-primary,#c9d5de)}",
          ".dsh-tl-docmeta{display:inline-flex;align-items:center;gap:10px;white-space:nowrap}",
          ".dsh-tl-zoom{display:inline-flex;align-items:center;gap:3px}",
          ".dsh-tl-zbtn{width:20px;height:20px;padding:0;display:inline-flex;align-items:center;justify-content:center;",
          "border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:5px;background:none;",
          "color:var(--dsw-alias-label-secondary,#88939c);cursor:pointer;font:inherit;font-size:13px;line-height:1}",
          ".dsh-tl-zbtn:hover{color:var(--dsw-alias-label-primary,#eaf1f6);border-color:rgba(241,75,11,.45)}",
          ".dsh-tl-doc{margin:0;flex:1;overflow:auto;white-space:pre-wrap;font-size:12px;line-height:1.85;",
          "color:var(--dsw-alias-label-primary,#c8d5df);background:var(--dsw-alias-bg-layer-1,#10161b);",
          "border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));border-radius:10px;padding:14px 16px}",
          "/* ---- five timeline styles, all sharing the pitch/degradation rules ---- */",
          ".dsh-tl-tm{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-meta{font-family:ui-monospace,Consolas,monospace;font-size:10px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl-meta b{font-weight:500;color:var(--dsh-tl-time,#f2c8b8)}",
          ".dsh-tl--compact .dsh-tl-meta{display:none}",
          ".dsh-tl--compact .dsh-tl-tm{font-size:9px}",
          ".dsh-tl--ember .dsh-tl-ev{display:flex;align-items:center;justify-content:center;width:100%}",
          ".dsh-tl--ember .dsh-tl-ev:hover{background:none}",
          ".dsh-tl--ember .dsh-tl-in{display:grid;grid-template-columns:20px 62px var(--tl-meta-w,150px);align-items:center;padding:3px 7px;border-radius:7px;background:none;transition:background .12s}",
          ".dsh-tl--ember .dsh-tl-ev:hover .dsh-tl-in{background:rgba(241,75,11,.07)}",
          ".dsh-tl--ember .dsh-tl-tm{text-align:center}",
          ".dsh-tl--ember .dsh-tl-node{display:flex;justify-content:center}",
          ".dsh-tl--ember .dsh-tl-meta{margin-left:0;padding-left:0;text-align:center;font-size:10px}",
          ".dsh-tl--ember .dsh-tl-ev.on .dsh-tl-tm{color:var(--dsh-tl-time,#f2c8b8);font-weight:600}",
          ".dsh-tl--ember .dsh-tl-ev.on .dsh-tl-meta b{color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tl--capsule .dsh-tl-ev{display:block;width:100%;border-radius:8px}",
          ".dsh-tl--capsule .dsh-tl-dot{position:absolute;left:7px;top:50%;transform:translateY(-50%);z-index:2;margin-left:0}",
          ".dsh-tl--capsule .dsh-tl-cap{box-sizing:border-box;display:flex;align-items:center;gap:7px;margin-left:20px;width:calc(100% - 20px);height:100%;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06));background:color-mix(in srgb,var(--dsw-alias-label-secondary,#cfd3d6) 9%,transparent)}",
          ".dsh-tl--capsule .dsh-tl-tm{color:var(--dsw-alias-label-primary,#cfd3d6)}",
          ".dsh-tl--capsule .dsh-tl-metrics{margin-left:auto;font-family:ui-monospace,Consolas,monospace;font-size:9.5px;color:var(--dsw-alias-label-secondary,#88939c);white-space:nowrap;font-variant-numeric:tabular-nums}",
          ".dsh-tl--capsule .dsh-tl-ev:not(.on) .dsh-tl-cap:hover{border-color:rgba(241,75,11,.45)}",
          ".dsh-tl--capsule .dsh-tl-ev.on .dsh-tl-cap{background:linear-gradient(135deg,#f14b0b,#b83705);border-color:transparent;box-shadow:0 2px 14px rgba(241,75,11,.4)}",
          ".dsh-tl--capsule .dsh-tl-ev.on .dsh-tl-tm{color:#fff;font-weight:600}",
          ".dsh-tl--capsule .dsh-tl-ev.on .dsh-tl-metrics{color:#ffe2d6}",
          ".dsh-tl--capsule .dsh-tl-ev.on .dsh-tl-dot{background:var(--dsh-tl-accent,#f14b0b);box-shadow:0 0 0 2px rgba(241,75,11,.32),0 0 10px rgba(241,75,11,.7)}",
          ".dsh-tl--capsule .dsh-tl-thread{position:absolute;left:10px;width:1px;background:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 38%,transparent)}",
          ".dsh-tl--ring .dsh-tl-ev{display:flex;align-items:center;justify-content:center;width:100%}",
          ".dsh-tl--ring .dsh-tl-ev:hover{background:none}",
          ".dsh-tl--ring .dsh-tl-in{display:grid;grid-template-columns:20px 62px var(--tl-meta-w,150px);align-items:center;padding:3px 7px;border-radius:7px;background:none;transition:background .12s}",
          ".dsh-tl--ring .dsh-tl-ev:hover .dsh-tl-in{background:rgba(241,75,11,.07)}",
          ".dsh-tl--ring .dsh-tl-ringmini{justify-self:center;display:block}",
          ".dsh-tl--ring .dsh-tl-tm{text-align:center}",
          ".dsh-tl--ring .dsh-tl-meta{margin-left:0;padding-left:0;text-align:center;font-size:9.5px}",
          ".dsh-tl--ring .dsh-tl-ev.on .dsh-tl-tm{color:var(--dsh-tl-time,#f2c8b8);font-weight:600}",
          ".dsh-tl--ring .dsh-tl-ev.on .dsh-tl-meta b{color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-tl--ring .dsh-tl-ev.on .dsh-tl-ringmini{filter:drop-shadow(0 0 6px rgba(241,75,11,.65))}",
          ".dsh-tl-ringmini .trk{stroke:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 18%,transparent)}",
          ".dsh-tl-ringmini .arc{stroke:var(--dsh-tl-accent,#f14b0b)}",
          ".dsh-tl-ringmini .core{fill:var(--dsh-tl-accent,#f14b0b)}",
          ".dsh-tl--quiet .dsh-tl-ev{display:flex;align-items:center;width:auto;max-width:100%;left:0}",
          ".dsh-tl--quiet .dsh-tl-tm{margin-left:8px;font-size:9.5px}",
          ".dsh-tl--quiet .dsh-tl-ev.on .dsh-tl-tm{color:var(--dsh-tl-time,#f2c8b8);font-weight:600}",
          ".dsh-tl--quiet .dsh-tl-tick{display:block;width:9px;height:2px;border-radius:1px;background:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 62%,var(--dsw-alias-label-tertiary,#7f858c) 38%);margin-left:10px}",
          ".dsh-tl--quiet .dsh-tl-ev:hover .dsh-tl-tick{width:13px;background:var(--dsh-tl-accent,#f14b0b)}",
          ".dsh-tl--quiet .dsh-tl-ev.on .dsh-tl-tick{width:17px;height:3px;background:var(--dsh-tl-accent,#f14b0b);box-shadow:0 0 10px rgba(241,75,11,.7)}",
          ".dsh-tl--quiet .dsh-tl-hover{position:absolute;left:calc(100% + 6px);top:50%;transform:translateY(-50%);padding:6px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-3,#353638);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));box-shadow:0 8px 24px rgba(0,0,0,.35);white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s;z-index:3}",
          ".dsh-tl--quiet .dsh-tl-ev:hover .dsh-tl-hover{opacity:1}",
          ".dsh-tl--quiet .dsh-tl-ev.demo .dsh-tl-hover{opacity:1}",
          ".dsh-tl--quiet .dsh-tl-hover b{display:block;font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:500;color:var(--dsh-tl-time,#f2c8b8)}",
          ".dsh-tl--quiet .dsh-tl-hover span{display:block;margin-top:2px;font-size:9.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-tl--bars .dsh-tl-ev{display:grid;grid-template-columns:48px minmax(0,1fr) 46px;align-items:center;gap:6px;width:100%}",
          ".dsh-tl--bars .dsh-tl-tm{font-size:9.5px}",
          ".dsh-tl--bars .dsh-tl-track{position:relative;height:9px;border-radius:5px;overflow:hidden;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 45%,transparent);background:" +
            "repeating-linear-gradient(90deg,transparent 0 calc(25% - 1px),color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 48%,transparent) calc(25% - 1px) 25%)," +
            "color-mix(in srgb,var(--dsw-alias-label-tertiary,#7f858c) 30%,transparent)}",
          ".dsh-tl--bars .dsh-tl-track i{display:block;height:100%;border-radius:4px;background:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 46%,transparent)}",
          ".dsh-tl--bars .dsh-tl-ev:hover .dsh-tl-track i{background:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 66%,transparent)}",
          ".dsh-tl--bars .dsh-tl-ev.on .dsh-tl-track{background:color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 13%,transparent)}",
          ".dsh-tl--bars .dsh-tl-ev.on .dsh-tl-track i{background:var(--dsh-tl-accent,#f14b0b);box-shadow:0 0 8px color-mix(in srgb,var(--dsh-tl-accent,#f14b0b) 45%,transparent)}",
          ".dsh-tl--bars .dsh-tl-ev.on .dsh-tl-tm{color:var(--dsh-tl-time,#f2c8b8);font-weight:600}",
          ".dsh-tl--bars .dsh-tl-num{font-family:ui-monospace,Consolas,monospace;font-size:9px;text-align:right;color:var(--dsw-alias-label-secondary,#88939c);white-space:nowrap}",
          ".dsh-tl--bars .dsh-tl-ev.on .dsh-tl-num{color:var(--dsw-alias-label-secondary,#88939c)}",
          "@media (max-width:900px){.dsh-tl-modal{width:96vw;height:88vh}",
          ".dsh-tl-mb{grid-template-columns:1fr}.dsh-tl-stats{border-right:0;",
          "border-bottom:1px solid rgba(255,255,255,.08)}}",
        ].join("");
        document.head.appendChild(style);
      } catch (error) { /* styling must never break the timeline */ }
    }

    function fetchHistory(connection, sessionId) {
      return call(connection, "history", { sessionId: sessionId, limit: 60 }, 3500);
    }

    function two(n) { return String(n).padStart(2, "0"); }
    /** Chinese keeps 24-hour time; English follows the 12-hour habit. */
    function clockOf(ts) {
      var d = new Date(Number(ts) || 0);
      if (!isEnglish()) return two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());
      var hours = d.getHours();
      var suffix = hours < 12 ? "AM" : "PM";
      return (hours % 12 === 0 ? 12 : hours % 12) + ":" + two(d.getMinutes()) + " " + suffix;
    }
    function dateOf(ts) {
      var d = new Date(Number(ts) || 0);
      return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
    }
    function durationText(ms) {
      var n = Number(ms);
      if (!Number.isFinite(n) || n < 0) return "—";
      if (n < 60000) return (n / 1000).toFixed(1) + " s";
      var total = Math.round(n / 1000);
      return isEnglish()
        ? Math.floor(total / 60) + " min " + two(total % 60) + " s"
        : Math.floor(total / 60) + " m " + two(total % 60) + " s";
    }
    /** Compact duration for the denser capsule/ring/bars rows ("1m01s"). */
    function durationShort(ms) {
      var n = Number(ms);
      if (!Number.isFinite(n) || n < 0) return "—";
      if (n < 60000) return (n / 1000).toFixed(0) + "s";
      var total = Math.round(n / 1000);
      return Math.floor(total / 60) + "m" + String(total % 60).padStart(2, "0") + "s";
    }
    /**
     * The number the timeline scales and prints. Chinese counts ideographs plus
     * Latin words (what a Chinese reader calls 字数); an English UI counts
     * English words only, which is what "word count" means there.
     */
    function wordCount(event) {
      var cjk = Number(event.cjk);
      var words = Number(event.words);
      if (isEnglish()) return Number.isFinite(words) ? words : 0;
      if (Number.isFinite(cjk) || Number.isFinite(words)) {
        return (Number.isFinite(cjk) ? cjk : 0) + (Number.isFinite(words) ? words : 0);
      }
      return Number(event.summaryChars) || 0;
    }
    /** "{n} 字" / "{n} words", singular for exactly one. */
    function unitText(count) {
      var value = fmt(count);
      return tn(count, "1 字", "{n} 字", { n: value });
    }
    function wordText(event) {
      var cjk = Number(event.cjk);
      var words = Number(event.words);
      if (!isEnglish() && (Number.isFinite(cjk) || Number.isFinite(words))) {
        return unitText(wordCount(event))
          + (Number.isFinite(words) && words > 0 ? " · " + tn(words, "1 词", "{n} 词", { n: fmt(words) }) : "");
      }
      if (isEnglish()) return unitText(wordCount(event));
      return tn(Number(event.summaryChars) || 0, "1 字符", "{n} 字符", { n: fmt(Number(event.summaryChars) || 0) });
    }
    /** History carries manual / midtask / auto; files written before 0.3.1 have no midtask. */
    function triggerLabel(trigger) {
      if (trigger === "manual") return t("手动 /compact");
      return trigger === "midtask" ? t("自动（任务中途）") : t("自动（空闲时）");
    }
    function triggerShort(trigger) {
      if (trigger === "manual") return t("手动 /compact");
      return trigger === "midtask" ? t("自动（中途）") : t("自动");
    }

    /**
     * DSH keeps the conversation body resident across the 对话/轨迹 tabs and
     * swaps only the active view; the timeline is portalled to <body>, so it
     * would otherwise float over the trajectory. The chat view's column is the
     * only one carrying data-chat-flow, so its absence means another tab.
     *
     * Returns the message column's rect (the widest flow, since collapsed
     * process groups carry the same attribute) or null while the column is
     * unmounted or still unsized mid-switch.
     */
    function chatColumn(content) {
      try {
        var nodes = content.querySelectorAll("[data-chat-flow]");
        var widest = null;
        var widestWidth = 0;
        for (var i = 0; i < nodes.length; i += 1) {
          var rect = nodes[i].getBoundingClientRect();
          if (rect.height > 0 && rect.width > widestWidth) {
            widest = rect;
            widestWidth = rect.width;
          }
        }
        return widestWidth >= 200 ? widest : null;
      } catch (error) {
        return null;
      }
    }

    /**
     * Sit in the empty gutter left of the message column. Measured instead of
     * hard-coded so the timeline follows window resizes and the sidebar; when
     * the gutter is too narrow it hides rather than covering the conversation.
     */
    function timelinePlacement() {
      var out = { left: 12, top: 96, width: 248, height: 0, regionHeight: 0, visible: false, compact: false };
      try {
        var content = document.querySelector("[data-conversation-content]");
        var cr = content && content.getBoundingClientRect();
        if (!cr || cr.height <= 140) return out;
        // Anchor to the message column itself. Deriving it from the composer
        // card overestimates the left edge when the input is narrower than the
        // chat column, which pushed the chain into the text after a switch.
        var column = chatColumn(content);
        if (column === null) return out;
        var columnLeft = Math.round(column.left);
        // Content and scroll hooks can both report left = 0 (they wrap the
        // whole window), so the sidebar's right edge is the real gutter bound.
        var sidebar = document.querySelector("[data-dsh-sidebar-root]");
        var br = sidebar && sidebar.getBoundingClientRect();
        var scrollBody = content.querySelector("[data-conversation-scroll]");
        var sr2 = scrollBody && scrollBody.getBoundingClientRect();
        var contentLeft = Math.round(Math.max(
          br && br.width > 100 ? br.right : 0,
          cr.left,
          sr2 && sr2.height > 100 ? sr2.left : 0
        ));
        // Follow the native turn rail's centre line (scroll viewport minus the
        // composer), but not its 420px frame: a long local session can compact
        // dozens of times, and the cap collapsed the pitch and then the labels
        // while half the gutter stayed empty. The chain now uses the whole
        // usable height instead. Centring on the whole content area would sit
        // it lower than the rail, because the composer occupies its bottom.
        var viewportTop = sr2 && sr2.height > 200 ? sr2.top : cr.top;
        var viewportHeight = sr2 && sr2.height > 200 ? sr2.height : cr.height;
        // In-flow top inserters push the scrollport down and compress it:
        // dsh-prompt-bar portals its expanded panel into the first child of
        // the conversation body, so opening it moves the viewport top and
        // shrinks its height while the conversation stays bottom-anchored.
        // The chain is a fixed gutter reference the reader parks once, so the
        // band gives that push back: measure the panel's height (the prompt
        // root minus its persistent bar) and restore the pre-push viewport.
        // Without this the chain slides half a panel per expand/collapse.
        var pushHeight = 0;
        var pushRoot = document.querySelector("[data-prompt-bar-root]");
        if (pushRoot && pushRoot.getBoundingClientRect) {
          var pushRect = pushRoot.getBoundingClientRect();
          var pushBar = pushRoot.firstElementChild;
          var pushBarRect = pushBar && pushBar.getBoundingClientRect
            ? pushBar.getBoundingClientRect() : null;
          pushHeight = Math.max(0, pushRect.height - (pushBarRect ? pushBarRect.height : pushRect.height));
        }
        viewportTop -= pushHeight;
        viewportHeight += pushHeight;
        var seatEl = content.querySelector("[data-composer-seat]");
        var seatRect = seatEl && seatEl.getBoundingClientRect();
        var composerHeight = seatRect && seatRect.height >= 48 ? seatRect.height : 152;
        var band = viewportHeight - composerHeight;
        if (band < 200) return out;
        out.top = Math.round(viewportTop + band / 2);
        out.height = Math.round(band);
        // The chain lives in a fixed centred band; spacing adapts inside it so
        // a long history never pushes entries past the conversation edges.
        // 24px leaves a small breathing margin at the top and bottom.
        out.regionHeight = Math.round(Math.max(200, band - 24));
        // Centre the chain in the gutter rather than hugging the message
        // column: on wide windows the right-aligned box left a dead band
        // between the sidebar and the chain, and its hover pill sat off to
        // one side of the empty space instead of in the middle of it.
        var gutter = columnLeft - contentLeft;
        var width = Math.min(248, gutter - 24);
        var left = contentLeft + Math.round((gutter - width) / 2);
        out.left = Math.round(left);
        out.width = Math.round(width);
        out.compact = out.width < 190;
        // Below ~130px even the stacked layout stops being readable: hide
        // rather than cover the sidebar or the messages.
        out.visible = out.height > 220 && out.width >= 130;
      } catch (error) { /* hidden when the layout cannot be measured */ }
      return out;
    }

    /** Miniature ring used by the ring style: arc = share of the window. */
    function timelineRing(size, pct) {
      var stroke = size <= 10 ? 1.5 : 2;
      var radius = (size - stroke) / 2;
      var circumference = 2 * Math.PI * radius;
      var center = size / 2;
      var filled = Math.max(0, Math.min(100, Number(pct) || 0));
      return h("svg", {
        className: "dsh-tl-ringmini", width: size, height: size,
        viewBox: "0 0 " + size + " " + size, "aria-hidden": "true",
      },
        h("circle", { className: "trk", cx: center, cy: center, r: radius, fill: "none", strokeWidth: stroke }),
        h("circle", {
          className: "arc", cx: center, cy: center, r: radius, fill: "none", strokeWidth: stroke, strokeLinecap: "round",
          strokeDasharray: (circumference * filled / 100).toFixed(2) + " " + circumference.toFixed(2),
          transform: "rotate(-90 " + center + " " + center + ")",
        }),
        h("circle", { className: "core", cx: center, cy: center, r: size <= 10 ? 1 : 1.4 })
      );
    }

    /**
     * Widest meta label in px. Every row of an ember/ring chain gets the same
     * meta column, so the centred hover pill is the same width on all rows
     * and the bead column stays on one vertical axis. Returns 0 when the
     * layout cannot be measured; callers fall back to the CSS default.
     */
    function measureMetaWidth(texts, fontSize) {
      var max = 0;
      try {
        var canvas = document.createElement("canvas");
        var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
        if (!ctx) return 0;
        ctx.font = fontSize + "px ui-monospace,Consolas,monospace";
        for (var i = 0; i < texts.length; i += 1) {
          max = Math.max(max, ctx.measureText(texts[i]).width);
        }
      } catch (error) {
        return 0;
      }
      // The <b> part renders at weight 500; a few px of slack keeps the pill
      // from clipping the widest row.
      return max > 0 ? Math.ceil(max) + 6 : 0;
    }

    /**
     * The gutter chain, drawn in one of five styles. The pitch and the label
     * degradation are shared, so a long session shrinks the same way whichever
     * style is picked; only the row markup differs. Used by the live dock
     * (with onOpen) and by the settings preview (static sample events).
     */
    function TimelineChain(props) {
      useLocaleRevision();
      // The gutter dock injects this too, but the settings preview can be the
      // first surface to render a chain (e.g. before any session with history
      // is opened), so load it here as well.
      ensureTimelineStyles();
      var events = Array.isArray(props.events) ? props.events : [];
      var style = normalizeTimelineStyle(props.style);
      var regionH = Math.max(40, Number(props.regionH) || 40);
      var n = events.length;
      var eh = 16;
      var pitch = n > 1 ? Math.min(34, (regionH - eh) / (n - 1)) : 0;
      if (n > 1 && pitch < 22) { eh = 14; pitch = Math.min(34, (regionH - eh) / (n - 1)); }
      var labels = n === 1 || pitch >= 18;
      if (!labels) { eh = 12; pitch = n > 1 ? Math.min(34, (regionH - eh) / (n - 1)) : 0; }
      var dense = n > 1 && pitch < 13;
      var total = n > 1 ? (n - 1) * pitch + eh : eh;
      var off = Math.max(0, (regionH - total) / 2);
      var maxChars = 1;
      for (var q = 0; q < n; q += 1) maxChars = Math.max(maxChars, wordCount(events[q]));

      // Ember/ring rows carry a centred inner pill (bead + clock + metrics);
      // its meta column is sized to the widest row so the pill hugs the text
      // on every row and the bead axis stays straight under the rail.
      var railCentered = style === "ember" || style === "ring";
      var metaTexts = [];
      if (railCentered && labels && props.compact !== true) {
        for (var w = 0; w < n; w += 1) {
          var metaDur = style === "ember" ? durationText(events[w].durationMs) : durationShort(events[w].durationMs);
          metaTexts.push(metaDur + " · " + unitText(wordCount(events[w])));
        }
      }
      var metaW = metaTexts.length > 0 ? measureMetaWidth(metaTexts, style === "ember" ? 10 : 9.5) : 0;
      var chainW = Number(props.chainWidth) > 0 ? Number(props.chainWidth) : 248;
      var pillW = 20 + 62 + metaW + 14;

      var children = [];
      // Each style keeps the axis under its own bead column; bars has none.
      if (style !== "bars") {
        // Centred pill: the bead sits 7px of pill padding plus the centre of
        // the 20px bead column away from the pill's left edge.
        var railLeft = railCentered
          ? Math.max(2, Math.round((chainW - pillW) / 2 + 16))
          : style === "capsule" ? 10 : 9;
        children.push(h("i", {
          key: "rail", className: "dsh-tl-line", "aria-hidden": true,
          style: { left: railLeft + "px", top: (off + eh / 2) + "px", height: Math.max(0, (n - 1) * pitch) + "px" },
        }));
      }
      if (style === "capsule") {
        children.push(h("i", {
          key: "thread", className: "dsh-tl-thread", "aria-hidden": true,
          style: { top: (off + eh / 2) + "px", height: Math.max(0, (n - 1) * pitch) + "px" },
        }));
      }

      events.forEach(function (event, i) {
        var chars = wordCount(event);
        var on = i === n - 1;
        var time = clockOf(event.startedAt);
        var dur = durationText(event.durationMs);
        var top = off + i * pitch;
        var beforeTokens = Number(event.beforeTokens);
        var windowTokens = Number(event.contextWindow);
        var contextPct = beforeTokens > 0 && windowTokens > 0 ? beforeTokens / windowTokens * 100 : null;
        var bead = Math.max(4, Math.min(6 + Math.round(chars / 220), labels ? 12 : Math.max(4, Math.floor(pitch) - 2)));
        var rowStyle = { top: top + "px", height: eh + "px" };
        var kids = null;

        if (style === "ember") {
          kids = [
            h("span", { key: "n", className: "dsh-tl-node" }, h("i", { className: "dsh-tl-dot", style: { width: bead + "px", height: bead + "px" } })),
            dense ? null : h("span", { key: "t", className: "dsh-tl-tm" }, time),
            labels ? h("span", { key: "m", className: "dsh-tl-meta" }, h("b", null, dur), " · " + unitText(chars)) : null,
          ];
        } else if (style === "capsule") {
          var capH = Math.min(24, eh + 6);
          rowStyle = { top: (top + (eh - capH) / 2) + "px", height: capH + "px" };
          var beadOnly = n > 1 && pitch < 22;
          if (beadOnly) rowStyle.left = "7px";
          kids = [
            h("i", { key: "d", className: "dsh-tl-dot", style: { width: 6, height: 6 } }),
            beadOnly ? null : h("span", { key: "c", className: "dsh-tl-cap" },
              h("span", { className: "dsh-tl-tm" }, time),
              labels ? h("span", { className: "dsh-tl-metrics" }, durationShort(event.durationMs) + " · " + unitText(chars)) : null
            ),
          ];
        } else if (style === "ring") {
          var size = labels ? 15 : 9;
          var before = Number(event.beforeTokens);
          var win = Number(event.contextWindow);
          var pct = before > 0 && win > 0 ? (before / win) * 100 : 0;
          kids = [
            h("span", { key: "r", className: "dsh-tl-node" }, timelineRing(size, pct)),
            dense ? null : h("span", { key: "t", className: "dsh-tl-tm" }, time),
            labels ? h("span", { key: "m", className: "dsh-tl-meta" }, h("b", null, durationShort(event.durationMs)), " · " + unitText(chars)) : null,
          ];
        } else if (style === "quiet") {
          kids = [
            h("i", { key: "k", className: "dsh-tl-tick" }),
            dense ? null : h("span", { key: "t", className: "dsh-tl-tm" }, time),
            h("span", { key: "h", className: "dsh-tl-hover" },
              h("b", null, time + " · " + dur),
              h("span", null, unitText(chars) + " · " + triggerShort(event.trigger))
            ),
          ];
        } else {
          if (!labels) rowStyle.gridTemplateColumns = "minmax(0,1fr)";
          kids = [
            labels ? h("span", { key: "t", className: "dsh-tl-tm" }, time) : null,
            h("span", {
              key: "b", className: "dsh-tl-track",
              title: unitText(chars) + (contextPct !== null ? t(" · 触发时占窗口 {pct}%", { pct: contextPct.toFixed(1) }) : ""),
            },
              contextPct === null ? null : h("i", { style: { width: Math.max(2, Math.min(100, contextPct)).toFixed(1) + "%" } })
            ),
            labels ? h("span", { key: "v", className: "dsh-tl-num" }, unitText(chars)) : null,
          ];
        }

        if (railCentered && kids !== null) {
          kids = [h("span", {
            key: "in", className: "dsh-tl-in",
            style: { "--tl-meta-w": metaW + "px" },
          }, kids)];
        }

        children.push(h("button", {
          key: String(event.startedAt || i),
          type: "button",
          className: "dsh-tl-ev" + (on ? " on" : "") + (style === "quiet" && props.demoHover === true && on ? " demo" : ""),
          title: [time, dur, unitText(chars)]
            .concat(style === "bars" && contextPct !== null ? [t("触发时占窗口 {pct}%", { pct: contextPct.toFixed(1) })] : [], [t("查看详情")])
            .join(" · "),
          onClick: typeof props.onOpen === "function" ? function () { props.onOpen(i); } : undefined,
          style: rowStyle,
        }, kids));
      });

      // Carry the style class on the chain itself: the gutter dock also sets it
      // on its panel, but the settings preview mounts the chain standalone.
      return h("div", { className: "dsh-tl-list dsh-tl--" + style, style: { height: regionH + "px" } }, children);
    }

    /**
     * Placement watchers. The scrollport can shrink from the top without
     * touching the seat or the tabs: dsh-prompt-bar portals an in-flow panel
     * into the first child of the conversation body, so expanding it pushes
     * [data-conversation-scroll] down and compresses it while the chain's
     * centre formula (viewport top + band/2) expects the new geometry. Watching
     * the seat alone leaves the chain at a stale centre until the 2s tick, so
     * the scrollport gets its own ResizeObserver; both observers re-attach
     * whenever the conversation body is replaced with a fresh node.
     */
    function watchPlacement(doc, onLayout) {
      var seatObserver = null;
      var observedSeat = null;
      var viewportObserver = null;
      var observedViewport = null;
      function observeSeat() {
        if (!seatObserver) return;
        var content = doc.querySelector("[data-conversation-content]");
        var seat = content === null ? null : content.querySelector("[data-composer-seat]");
        if (seat === observedSeat) return;
        if (observedSeat !== null) seatObserver.unobserve(observedSeat);
        observedSeat = seat;
        if (seat !== null) seatObserver.observe(seat);
      }
      function observeViewport() {
        if (!viewportObserver) return;
        var content = doc.querySelector("[data-conversation-content]");
        var viewport = content === null ? null : content.querySelector("[data-conversation-scroll]");
        if (viewport === observedViewport) return;
        if (observedViewport !== null) viewportObserver.unobserve(observedViewport);
        observedViewport = viewport;
        if (viewport !== null) viewportObserver.observe(viewport);
      }
      function reobserve() {
        observeSeat();
        observeViewport();
      }
      try {
        seatObserver = new ResizeObserver(function () { onLayout(); reobserve(); });
        viewportObserver = new ResizeObserver(function () { onLayout(); reobserve(); });
        reobserve();
      } catch (error) {
        seatObserver = null;
        viewportObserver = null;
      }
      return {
        reobserve: reobserve,
        dispose: function () {
          if (seatObserver !== null) seatObserver.disconnect();
          if (viewportObserver !== null) viewportObserver.disconnect();
        },
      };
    }

    function TimelineDock(props) {
      useLocaleRevision();
      ensureTimelineStyles();
      var connection = props.connection;
      var sessionId = props.sessionId;

      var eventsState = React.useState([]);
      var events = eventsState[0], setEvents = eventsState[1];
      var placeState = React.useState(function () { return timelinePlacement(); });
      var place = placeState[0], setPlace = placeState[1];
      var openState = React.useState(-1);
      var openIndex = openState[0], setOpenIndex = openState[1];
      var prefsState = React.useState(timelinePrefs);
      var prefs = prefsState[0], setPrefs = prefsState[1];

      React.useEffect(function () {
        return subscribeTimelinePrefs(setPrefs);
      }, []);

      React.useEffect(function () {
        loadTimelinePrefs(connection);
      }, [connection]);

      React.useEffect(function () {
        var pending = [];
        function clearPending() {
          for (var i = 0; i < pending.length; i += 1) clearTimeout(pending[i]);
          pending = [];
        }
        var watchers = null;
        function update() {
          clearPending();
          if (watchers !== null) watchers.reobserve();
          setPlace(timelinePlacement());
        }
        // Tab and session switches re-mount the view; the column reports an
        // unsized/mid-transition width for a few frames, so re-measure shortly
        // after the switch instead of leaving the chain at a stale offset.
        function settle() {
          update();
          var delays = [80, 300, 900];
          for (var i = 0; i < delays.length; i += 1) {
            pending.push(setTimeout(function () { setPlace(timelinePlacement()); }, delays[i]));
          }
        }
        update();
        window.addEventListener("resize", update);
        var timer = setInterval(update, 2000);
        // Tab buttons only signal the swap through aria-selected (session tree
        // items too); watching that one attribute reacts on the next frame.
        var observer = null;
        try {
          observer = new MutationObserver(settle);
          observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
        } catch (error) { observer = null; }
        // The native rail tracks the composer height; so does ours now. A growing
        // input (multi-line draft) would otherwise leave the chain misaligned for
        // up to the 2s tick. An in-flow panel above the scrollport (dsh-prompt-bar
        // expanded) needs the same instant reaction, hence the scrollport watcher.
        watchers = watchPlacement(document, update);
        return function () {
          window.removeEventListener("resize", update);
          clearInterval(timer);
          clearPending();
          if (observer !== null) observer.disconnect();
          if (watchers !== null) watchers.dispose();
        };
      }, []);

      React.useEffect(function () {
        if (!sessionId || !prefs.enabled || prefs.position !== "chat") return undefined;
        var alive = true;
        var timer;
        function poll() {
          fetchHistory(connection, sessionId).then(function (value) {
            if (!alive) return;
            var list = value && Array.isArray(value.events) ? value.events : [];
            setEvents(list);
            setOpenIndex(function (current) { return current >= list.length ? -1 : current; });
            timer = setTimeout(poll, 5000);
          }).catch(function () {
            if (!alive) return;
            timer = setTimeout(poll, 8000);
          });
        }
        poll();
        return function () { alive = false; if (timer !== undefined) clearTimeout(timer); };
      }, [connection, sessionId, prefs.enabled, prefs.position]);

      React.useEffect(function () {
        if (openIndex < 0) return undefined;
        function onKey(ev) { if (ev.key === "Escape") setOpenIndex(-1); }
        document.addEventListener("keydown", onKey);
        return function () { document.removeEventListener("keydown", onKey); };
      }, [openIndex]);

      if (!prefs.enabled || prefs.position !== "chat" || events.length === 0 || !place.visible) return null;

      var palette = accentColor();
      var accent = palette.accent;
      var active = openIndex >= 0 && openIndex < events.length ? events[openIndex] : null;
      // Same direction as the conversation: oldest at the top, newest at the
      // bottom, so a new compaction lands where the eye already is.
      var ordered = events;
      // Bead chain inside a fixed centred band; the chain owns the pitch
      // degradation so every style shrinks the same way.
      var regionH = Math.max(40, place.regionHeight);
      var chainStyle = normalizeTimelineStyle(prefs.style);

      var panel = h("div", {
        className: "dsh-tl dsh-tl--" + chainStyle + (place.compact ? " dsh-tl--compact" : ""),
        "data-dsh-handoff-timeline": "1",
        style: {
          left: place.left + "px",
          top: place.top + "px",
          width: place.width + "px",
          "--dsh-tl-accent": palette.accent,
          "--dsh-tl-bead": palette.bead,
          "--dsh-tl-time": palette.time,
        },
      },
        h(TimelineChain, {
          events: ordered, style: chainStyle, regionH: regionH,
          chainWidth: place.width, compact: place.compact, onOpen: setOpenIndex,
        })
      );

      var modal = null;
      if (active !== null) {
        var before = Number(active.beforeTokens);
        var windowTokens = Number(active.contextWindow);
        var after = Number(active.afterTokens);
        var threshold = Number(active.thresholdTokens);
        var summaryTokens = Number(active.summaryTokens);
        var pctValue = before > 0 && windowTokens > 0 ? (before / windowTokens) * 100 : null;
        var ringSize = 84, ringR = ringSize / 2 - 7;
        var ringC = 2 * Math.PI * ringR, ringCenter = ringSize / 2;
        var filled = pctValue === null ? 0 : Math.max(0, Math.min(100, pctValue));
        var ring = h("figure", { className: "dsh-tl-ring" },
          h("svg", { viewBox: "0 0 " + ringSize + " " + ringSize, width: ringSize, height: ringSize, "aria-hidden": "true" },
            h("circle", { cx: ringCenter, cy: ringCenter, r: ringR, fill: "none", stroke: "rgba(241,75,11,.18)", strokeWidth: 7 }),
            h("circle", {
              cx: ringCenter, cy: ringCenter, r: ringR, fill: "none", stroke: accent, strokeWidth: 7, strokeLinecap: "round",
              strokeDasharray: (ringC * filled / 100).toFixed(1) + " " + ringC.toFixed(1),
              transform: "rotate(-90 " + ringCenter + " " + ringCenter + ")",
            })
          ),
          h("figcaption", null, pctValue === null ? "—" : pctValue.toFixed(1) + "%", h("small", null, t("占窗口")))
        );

        var rows = [
          [t("压缩用时"), durationText(active.durationMs)],
          [t("触发方式"), triggerLabel(active.trigger)],
          [t("摘要"), wordText(active)],
          [t("摘要输出"), Number.isFinite(summaryTokens) ? fmt(summaryTokens) + " tokens" : "—"],
          [t("替换历史"), tn(Number(active.shadowedNodes) || 0, "1 条 / {tokens} tokens", "{n} 条 / {tokens} tokens", { n: fmt(Number(active.shadowedNodes) || 0), tokens: fmt(Number(active.shadowedTokens) || 0) })],
            [t("模型"), [active.provider, active.model].filter(Boolean).join(" · ") || "—"],
        ];

        modal = h("div", {
          className: "dsh-tl-backdrop",
          "data-dsh-handoff-timeline-modal": "1",
          onMouseDown: function (ev) { if (ev.target === ev.currentTarget) setOpenIndex(-1); },
        },
          h("div", { className: "dsh-tl-modal", role: "dialog", "aria-modal": "true", "aria-label": t("压缩详情") },
            h("div", { className: "dsh-tl-mh" },
              h("h3", null, t("第 {n} 次压缩", { n: String(openIndex + 1) })),
              h("small", null, dateOf(active.startedAt) + " · " + clockOf(active.startedAt)),
              h("button", { type: "button", className: "dsh-tl-x", "aria-label": t("关闭"), onClick: function () { setOpenIndex(-1); } }, "×")
            ),
            h("div", { className: "dsh-tl-mb" },
              h("aside", { className: "dsh-tl-stats" },
                h("div", { className: "dsh-tl-hero" },
                  ring,
                  h("p", null,
                    h("b", null, (Number.isFinite(before) ? fmt(before) : "—") + " tokens"),
                    t("触发时上下文"),
                    h("br"),
                    t("触发点阈值 {tokens}", { tokens: (Number.isFinite(threshold) && threshold > 0 ? fmt(threshold) : "—") }),
                    h("br"),
                    t("压缩后 {tokens}", { tokens: (Number.isFinite(after) ? fmt(after) : "—") })
                  )
                ),
                h("div", { className: "dsh-tl-rows" },
                  rows.map(function (row) {
                    return h("div", { className: "dsh-tl-row", key: row[0] }, h("span", null, row[0]), h("b", null, row[1]));
                  })
                ),
                h("p", { className: "dsh-tl-note" }, t("字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。"))
              ),
              h("div", { className: "dsh-tl-docwrap" },
                docTitle(connection, active),
                h("pre", { className: "dsh-tl-doc" }, String(active.summary || t("（本次未记录摘要）")))
              )
            )
          )
        );
      }

      return h(React.Fragment, null,
        ReactDOM.createPortal(panel, document.body),
        modal === null ? null : ReactDOM.createPortal(modal, document.body)
      );
    }

    var COMPACTION_TAB_STYLE_ID = "dsh-auto-compaction-tab-style";
    function ensureCompactionTabStyles() {
      try {
        if (typeof document === "undefined" || document.getElementById(COMPACTION_TAB_STYLE_ID) !== null) return;
        var style = document.createElement("style");
        style.id = COMPACTION_TAB_STYLE_ID;
        style.textContent = [
          ".dsh-ct{flex:1;min-height:0;height:100%;overflow:hidden;display:grid;grid-template-columns:282px minmax(0,1fr);",
          "font-family:var(--dsh-font-sans,system-ui,'Segoe UI','Microsoft YaHei',sans-serif)}",
          ".dsh-ct-rail{border-right:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));padding:16px 14px;overflow:auto;min-height:0}",
          ".dsh-ct-railhead{display:flex;align-items:baseline;justify-content:space-between;margin:0 4px 14px}",
          ".dsh-ct-railtitle{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-ct-count{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          ".dsh-ct-events{min-height:0;padding-bottom:2px}",
          ".dsh-ct-detail{display:flex;flex-direction:column;min-height:0;overflow:hidden;padding:18px 22px 22px}",
          ".dsh-ct-detailhead{display:flex;align-items:baseline;gap:10px;margin-bottom:14px}",
          ".dsh-ct-detailtitle{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-ct-stamp{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary,#88939c)}",
          // Ring + metric rows sit side by side; the summary takes the rest.
          ".dsh-ct-top{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:start}",
          ".dsh-ct-top .dsh-tl-hero{margin-bottom:0}",
          ".dsh-ct-top .dsh-tl-row{padding:5px 0}",
          ".dsh-ct-detail .dsh-tl-doctitle{margin-top:14px}",
          ".dsh-ct-detail .dsh-tl-doc{flex:1 1 0;min-height:0;overflow:auto}",
          ".dsh-ct-empty{flex:1;min-height:0;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;",
          "gap:6px;text-align:center;padding:24px;font-size:12.5px;color:var(--dsw-alias-label-secondary,#88939c);",
          "font-family:var(--dsh-font-sans,system-ui,'Segoe UI','Microsoft YaHei',sans-serif)}",
          ".dsh-ct-empty b{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary,#eaf1f6)}",
          ".dsh-ct-empty span{max-width:420px;line-height:1.7}",
          "@media (max-width:1000px){.dsh-ct-top{grid-template-columns:1fr;gap:12px}}",
          "@media (max-width:760px){.dsh-ct{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}",
          ".dsh-ct-rail{border-right:0;border-bottom:1px solid rgba(255,255,255,.08);max-height:160px}}",
        ].join("");
        document.head.appendChild(style);
      } catch (error) { /* styling must never break the tab */ }
    }

    /* The 「压缩」 conversation tab: a master-detail timeline. Registered as a
     * conversation.view entry (order 1000 → appended after existing tabs) only
     * while the timeline is enabled and positioned to "tab". Reads the same
     * history sidecar as the gutter chain; the detail reuses the dsh-tl detail
     * classes so both surfaces stay visually identical. */
    function CompactionTabView(props) {
      useLocaleRevision();
      ensureTimelineStyles();
      ensureCompactionTabStyles();
      var connection = props.connection;
      var sessionId = props.sessionId;

      var eventsState = React.useState([]);
      var events = eventsState[0], setEvents = eventsState[1];
      var selState = React.useState(-1);
      var selected = selState[0], setSelected = selState[1];
      var loadedState = React.useState(false);
      var loaded = loadedState[0], setLoaded = loadedState[1];
      var prefsState = React.useState(timelinePrefs);
      var prefs = prefsState[0], setPrefs = prefsState[1];

      React.useEffect(function () {
        return subscribeTimelinePrefs(setPrefs);
      }, []);

      React.useEffect(function () {
        if (!sessionId) return undefined;
        var alive = true;
        var timer;
        function poll() {
          fetchHistory(connection, sessionId).then(function (value) {
            if (!alive) return;
            var list = value && Array.isArray(value.events) ? value.events : [];
            setEvents(list);
            setLoaded(true);
            setSelected(function (current) {
              if (list.length === 0) return -1;
              return current < 0 || current >= list.length ? list.length - 1 : current;
            });
            timer = setTimeout(poll, 5000);
          }).catch(function () {
            if (!alive) return;
            setLoaded(true);
            timer = setTimeout(poll, 8000);
          });
        }
        poll();
        return function () { alive = false; if (timer !== undefined) clearTimeout(timer); };
      }, [connection, sessionId]);

      var palette = accentColor();
      var accent = palette.accent;
      var tlStyle = normalizeTimelineStyle(prefs && prefs.style);

      // The host gives the view an auto-height wrapper, so `height:100%` would
      // grow with the document and scroll the rail/header out of view. Pin the
      // root to the measured space between the tab bar and the composer; then
      // only the document pane scrolls.
      React.useEffect(function () {
        function fit() {
          if (typeof document === "undefined") return;
          var root = document.querySelector("[data-dsh-handoff-compaction-tab]");
          if (!root) return;
          var top = root.getBoundingClientRect().top;
          var bottom = typeof window === "undefined" ? top + 500 : window.innerHeight;
          var content = document.querySelector("[data-conversation-content]");
          var box = content && content.getBoundingClientRect();
          if (box && box.height > 120) bottom = Math.min(bottom, box.bottom);
          var seat = document.querySelector("[data-composer-seat]");
          var seatBox = seat && seat.getBoundingClientRect();
          if (seatBox && seatBox.height > 0) bottom = Math.min(bottom, seatBox.top);
          var height = Math.max(200, Math.floor(bottom - top));
          root.style.height = height + "px";
        }
        fit();
        var timer = setTimeout(fit, 120);
        if (typeof window !== "undefined") window.addEventListener("resize", fit);
        return function () {
          clearTimeout(timer);
          if (typeof window !== "undefined") window.removeEventListener("resize", fit);
        };
      }, [events.length, index]);

      if (!loaded) {
        return h("div", { className: "dsh-ct-empty" }, h("span", null, t("读取压缩记录中…")));
      }
      if (events.length === 0) {
        return h("div", { className: "dsh-ct-empty" },
          h("b", null, t("还没有压缩记录")),
          h("span", null, t("达到触发点或手动 /compact 后，这里会列出每次压缩的时间、用时与摘要。"))
        );
      }

      var index = selected >= 0 && selected < events.length ? selected : events.length - 1;
      var active = events[index];
      var before = Number(active.beforeTokens);
      var windowTokens = Number(active.contextWindow);
      var after = Number(active.afterTokens);
      var threshold = Number(active.thresholdTokens);
      var summaryTokens = Number(active.summaryTokens);
      var pctValue = before > 0 && windowTokens > 0 ? (before / windowTokens) * 100 : null;
      var ringSize = 84, ringR = ringSize / 2 - 7;
      var ringC = 2 * Math.PI * ringR, ringCenter = ringSize / 2;
      var filled = pctValue === null ? 0 : Math.max(0, Math.min(100, pctValue));
      var ring = h("figure", { className: "dsh-tl-ring" },
        h("svg", { viewBox: "0 0 " + ringSize + " " + ringSize, width: ringSize, height: ringSize, "aria-hidden": "true" },
          h("circle", { cx: ringCenter, cy: ringCenter, r: ringR, fill: "none", stroke: "rgba(241,75,11,.18)", strokeWidth: 7 }),
          h("circle", {
            cx: ringCenter, cy: ringCenter, r: ringR, fill: "none", stroke: accent, strokeWidth: 7, strokeLinecap: "round",
            strokeDasharray: (ringC * filled / 100).toFixed(1) + " " + ringC.toFixed(1),
            transform: "rotate(-90 " + ringCenter + " " + ringCenter + ")",
          })
        ),
        h("figcaption", null, pctValue === null ? "—" : pctValue.toFixed(1) + "%", h("small", null, t("占窗口")))
      );
      var rows = [
        [t("压缩用时"), durationText(active.durationMs)],
        [t("触发方式"), triggerLabel(active.trigger)],
        [t("摘要"), wordText(active)],
        [t("摘要输出"), Number.isFinite(summaryTokens) ? fmt(summaryTokens) + " tokens" : "—"],
        [t("替换历史"), tn(Number(active.shadowedNodes) || 0, "1 条 / {tokens} tokens", "{n} 条 / {tokens} tokens", { n: fmt(Number(active.shadowedNodes) || 0), tokens: fmt(Number(active.shadowedTokens) || 0) })],
        [t("模型"), [active.provider, active.model].filter(Boolean).join(" · ") || "—"],
      ];

      var rail = h("aside", { className: "dsh-ct-rail" },
        h("div", { className: "dsh-ct-railhead" },
          h("span", { className: "dsh-ct-railtitle" }, t("压缩事件")),
          h("span", { className: "dsh-ct-count" }, String(events.length))
        ),
        h("div", { className: "dsh-ct-events" },
          timelineFlowList({
            events: events, style: tlStyle, selected: index,
            onSelect: function (i) { setSelected(i); },
          })
        )
      );

      var detail = h("div", { className: "dsh-ct-detail" },
        h("div", { className: "dsh-ct-detailhead" },
          h("span", { className: "dsh-ct-detailtitle" }, t("第 {n} 次压缩", { n: String(index + 1) })),
          h("span", { className: "dsh-ct-stamp" }, dateOf(active.startedAt) + " · " + clockOf(active.startedAt) + " · " + triggerShort(active.trigger))
        ),
        h("div", { className: "dsh-ct-top" },
          h("div", { className: "dsh-tl-hero" },
            ring,
            h("p", null,
              h("b", null, (Number.isFinite(before) ? fmt(before) : "—") + " tokens"),
              t("触发时上下文"),
              h("br"),
              t("触发点阈值 {tokens}", { tokens: (Number.isFinite(threshold) && threshold > 0 ? fmt(threshold) : "—") }),
              h("br"),
              t("压缩后 {tokens}", { tokens: (Number.isFinite(after) ? fmt(after) : "—") })
            )
          ),
          h("div", { className: "dsh-tl-rows" },
            rows.map(function (row) {
              return h("div", { className: "dsh-tl-row", key: row[0] }, h("span", null, row[0]), h("b", null, row[1]));
            })
          )
        ),
        docTitle(connection, active),
        h("pre", { className: "dsh-tl-doc" }, String(active.summary || t("（本次未记录摘要）"))),
        h("p", { className: "dsh-tl-note" }, t("字数与时长为插件本地计算；tokens 取 DSH usage 与摘要调用 usage，不额外消耗模型算力。"))
      );

      return h("div", {
        className: "dsh-ct",
        "data-dsh-handoff-compaction-tab": "1",
      }, rail, detail);
    }

    /* ---------- settings section (redesigned) ---------- */

    var SETTINGS_STYLE_ID = "dsh-auto-compaction-settings-style";
    var DEFAULT_WINDOW_TOKENS = 1048576;
    var WINDOW_MID_MAX = 120000;

    function shortTokens(n) {
      var v = Number(n) || 0;
      return v >= 1000000
        ? (v / 1000000).toFixed(2).replace(/\.?0+$/, "") + "M"
        : Math.round(v / 1000) + "K";
    }
    function compactTokens(n) {
      var v = Number(n) || 0;
      if (v >= 1000) {
        return (v / 1000 >= 100 ? Math.round(v / 1000) : (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)) + "K";
      }
      return String(v);
    }
    function windowLabel(tokens) {
      var v = Number(tokens) || 0;
      var m = v / 1048576;
      if (m >= 0.9 && Math.abs(m - Math.round(m)) <= 0.05) return String(Math.round(m)) + "M";
      if (v >= 100000) return String(Math.max(1, Math.round(v / 100000)) * 100) + "K";
      return Math.max(1, Math.round(v / 1000)) + "K";
    }
    function normalizeOverrideMap(raw) {
      var out = {};
      if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
        Object.keys(raw).sort().forEach(function (key) {
          if (!/^\d+$/.test(key)) return;
          var entry = raw[key];
          if (entry === null || typeof entry !== "object") return;
          var item = {};
          var ratio = Number(entry.thresholdRatio);
          if (Number.isFinite(ratio) && ratio > 0) item.thresholdRatio = Math.round(Math.max(0.01, Math.min(1, ratio)) * 10000) / 10000;
          var mid = Number(entry.midTaskTriggerTokens);
          if (Number.isFinite(mid) && mid > 0) item.midTaskTriggerTokens = Math.round(mid);
          if (item.thresholdRatio !== undefined || item.midTaskTriggerTokens !== undefined) out[String(Number(key))] = item;
        });
      }
      return JSON.stringify(out);
    }
    function ensureSettingsStyles() {
      try {
        if (typeof document === "undefined" || document.getElementById(SETTINGS_STYLE_ID) !== null) return;
        var style = document.createElement("style");
        style.id = SETTINGS_STYLE_ID;
        style.textContent = [
          ".dac{display:flex;flex-direction:column;gap:10px;box-sizing:border-box}",
          "@media (min-width:768px){.dac{min-height:min(722px,calc(100vh - 126px))}}",
          ".dac-top{display:flex;align-items:center;gap:10px;padding-bottom:11px;border-bottom:1px solid " + C.line + "}",
          ".dac-title{margin:0;font-size:15px;font-weight:650;color:" + C.text + "}",
          ".dac-pill{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 7px;border-radius:999px;font-size:10px;border:1px solid " + C.line + ";color:" + C.muted + ";white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}",
          ".dac-pill.ok{color:" + C.ok + ";border-color:rgba(79,191,122,.42);background:rgba(79,191,122,.10)}",
          ".dac-pill.off{color:" + C.error + ";border-color:rgba(229,83,75,.42);background:rgba(229,83,75,.10)}",
          ".dac-actions{margin-left:auto;display:flex;align-items:center;gap:7px;min-width:0}",
          ".dac-dirty{font-size:10.5px;color:" + C.faint + ";white-space:nowrap}",
          ".dac-dirty.warn{color:" + C.error + ";font-weight:500}",
          ".dac-dirty.ok{color:" + C.ok + "}",
          ".dac-btn{height:28px;padding:0 11px;border-radius:7px;border:1px solid " + C.line + ";background:transparent;color:" + C.text + ";font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap}",
          ".dac-btn:hover:not(:disabled){background:rgba(127,133,140,.10)}",
          ".dac-btn:disabled{opacity:.45;cursor:default}",
          ".dac-btn.primary{background:var(--dac-accent);border-color:transparent;color:#fff;font-weight:600}",
          ".dac-btn.primary:disabled{background:rgba(127,133,140,.22);color:" + C.muted + ";opacity:1}",
          ".dac-msg{font-size:11px;line-height:1.5}",
          ".dac-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 20px}",
          ".dac-col{min-width:0;display:flex;flex-direction:column}",
          ".dac-col + .dac-col{border-left:1px solid " + C.line + ";padding-left:20px}",
          ".dac-blk{padding:16px 0 17px;border-bottom:1px solid " + C.line + "}",
          ".dac-blk:first-child{padding-top:4px}",
          ".dac-blk:last-child{border-bottom:0}",
          ".dac-blk h3{margin:0 0 10px;font-size:11px;font-weight:650;letter-spacing:.3px;color:" + C.muted + "}",
          ".dac-blk h3 .dac-sub{font-weight:400;color:" + C.faint + "}",
          ".dac-line{display:flex;align-items:center;gap:7px;min-height:28px;flex-wrap:nowrap}",
          ".dac-line + .dac-line{margin-top:6px}",
          ".dac-lb{font-size:12px;color:" + C.text + ";white-space:nowrap}",
          ".dac-grow{flex:1 1 auto;min-width:0}",
          ".dac-hint{font-size:10px;color:" + C.faint + ";line-height:1.5}",
          ".dac-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border:1px solid " + C.line + ";border-radius:8px;background:rgba(127,133,140,.06);flex:0 0 auto}",
          ".dac-seg button{height:24px;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:0;border-radius:6px;background:transparent;color:" + C.muted + ";font:inherit;font-size:11px;padding:0 9px;cursor:pointer;white-space:nowrap}",
          ".dac-seg button:disabled{opacity:.45;cursor:default}",
          ".dac-seg button.on{background:var(--dac-accent-soft);color:" + C.text + ";font-weight:600;box-shadow:inset 0 0 0 1px var(--dac-accent-line)}",
          ".dac-seg.full{display:flex;width:100%}",
          ".dac-seg.full button{flex:1 1 0;min-width:0;padding:0 2px;font-size:9.5px;gap:3px}",
          ".dac-seg.full.tlopt button{font-size:9px;letter-spacing:-.1px}",
          ".dac-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}",
          ".dac-chip{font:inherit;font-size:10px;line-height:16px;padding:1px 8px;border-radius:999px;border:1px solid " + C.line + ";background:transparent;color:" + C.muted + ";cursor:pointer;white-space:nowrap}",
          ".dac-chip.on{border-color:var(--dac-accent-line);background:var(--dac-accent-soft);color:" + C.text + "}",
          ".dac-wtabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:0 0 5px}",
          ".dac-wtab{display:inline-flex;align-items:center;gap:3px;height:24px;padding:0 9px;border-radius:8px;border:1px solid " + C.line + ";background:rgba(127,133,140,.05);color:" + C.muted + ";font:inherit;font-size:11px;cursor:pointer;white-space:nowrap}",
          ".dac-wtab:hover{color:" + C.text + "}",
          ".dac-wtab.on{border-color:var(--dac-accent-line);background:var(--dac-accent-soft);color:" + C.text + ";font-weight:600}",
          ".dac-wtab i{font-style:normal;font-size:9px;color:" + C.faint + ";font-variant-numeric:tabular-nums}",
          ".dac-wtab.on i{color:var(--dac-accent)}",
          ".dac-wtab.has-ov::after{content:'';width:4px;height:4px;border-radius:50%;background:var(--dac-accent);margin-left:1px}",
          ".dac-trigstate{display:flex;align-items:center;gap:8px;min-height:16px;margin-bottom:5px;flex-wrap:wrap}",
          ".dac-tstate{font-size:10px;color:" + C.faint + ";white-space:nowrap}",
          ".dac-tstate.ov{color:var(--dac-accent)}",
          ".dac-rg{-webkit-appearance:none;appearance:none;height:4px;border-radius:2px;background:rgba(127,133,140,.45);flex:1 1 auto;min-width:36px;accent-color:var(--dac-accent);cursor:pointer;margin:0}",
          ".dac-rg::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:var(--dac-accent);border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35)}",
          ".dac-numwrap{display:inline-flex;align-items:center;height:28px;border:1px solid " + C.line + ";border-radius:7px;background:" + C.field + ";overflow:hidden;flex:0 0 auto}",
          ".dac-numwrap input{width:40px;height:26px;border:0;background:transparent;text-align:right;padding:0 2px 0 6px;font:inherit;font-size:12px;color:" + C.text + ";font-variant-numeric:tabular-nums;outline:none}",
          ".dac-numwrap i{font-style:normal;font-size:10.5px;color:" + C.faint + ";padding:0 6px 0 2px}",
          ".dac-numwrap.wide input{width:56px}",
          ".dac-numwrap.bad{border-color:" + C.error + "}",
          ".dac-val{font-size:11px;color:" + C.text + ";font-variant-numeric:tabular-nums;white-space:nowrap;font-family:ui-monospace,Consolas,monospace}",
          ".dac-readout{font-size:10px;color:" + C.faint + ";font-variant-numeric:tabular-nums;line-height:1.5}",
          ".dac-readout b{font-weight:500;color:" + C.muted + "}",
          ".dac-link{border:0;background:transparent;color:var(--dac-accent);font:inherit;font-size:10.5px;padding:2px 0;cursor:pointer;white-space:nowrap}",
          ".dac-link:hover{text-decoration:underline}",
          ".dac-link:disabled{opacity:.45;cursor:default;text-decoration:none}",
          ".dac-mini{height:26px;padding:0 8px;border-radius:6px;border:1px solid " + C.line + ";background:transparent;color:" + C.muted + ";font:inherit;font-size:10.5px;cursor:pointer;white-space:nowrap}",
          ".dac-mini:hover:not(:disabled){color:" + C.text + ";background:rgba(127,133,140,.08)}",
          ".dac-field{height:28px;border:1px solid " + C.line + ";border-radius:7px;background:" + C.field + ";display:flex;align-items:center;padding:0 8px;min-width:0}",
          ".dac-field input{flex:1;min-width:0;border:0;background:transparent;height:26px;font-size:11px;font-family:ui-monospace,Consolas,monospace;outline:none;color:" + C.text + "}",
          ".dac-err{color:" + C.error + ";font-size:10.5px;line-height:1.45}",
          ".dac-ruler{position:relative;height:10px;border-radius:5px;background:rgba(127,133,140,.18);border:1px solid " + C.line + ";margin:8px 0 5px}",
          ".dac-ruler i{position:absolute;pointer-events:none}",
          ".dac-ruler .used{top:0;bottom:0;left:0;border-radius:4px 0 0 4px;background:linear-gradient(90deg,rgba(76,141,255,.30),rgba(76,141,255,.58))}",
          ".dac-ruler .tail{top:0;bottom:0;right:0;border-radius:0 4px 4px 0;background:repeating-linear-gradient(135deg,rgba(127,133,140,.45) 0 2px,transparent 2px 5px)}",
          ".dac-ruler .eff{top:-3px;bottom:-3px;width:2px;border-radius:1px;background:#f14b0b}",
          ".dac-ruler .mid{top:-3px;bottom:-3px;width:2px;border-radius:1px;background:" + C.text + ";opacity:.85}",
          ".dac-legend{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:9.5px;color:" + C.faint + ";font-variant-numeric:tabular-nums}",
          ".dac-legend i{display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:3px;vertical-align:-1px}",
          ".dac-legend .lg-used{background:rgba(76,141,255,.65)}",
          ".dac-legend .lg-eff{background:#f14b0b}",
          ".dac-legend .lg-mid{background:" + C.text + "}",
          ".dac-legend .lg-tail{border:1px solid " + C.line + ";background:repeating-linear-gradient(135deg,rgba(127,133,140,.7) 0 2px,transparent 2px 4px)}",
          ".dac-legend b{font-weight:500;color:" + C.muted + "}",
          ".dac-mock{margin-top:1px}",
          ".dac-tlbox{margin-top:2px}",
          ".dac-foot{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:auto;padding-top:14px}",
          ".dac-fb-hint{font-size:11px;color:" + C.faint + ";white-space:nowrap}",
          ".dac-fb-btn{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 11px 0 10px;border-radius:10px;border:1px solid " + C.line + ";background:rgba(127,133,140,.05);color:" + C.text + ";font:inherit;font-size:12px;line-height:1;text-decoration:none;white-space:nowrap}",
          ".dac-fb-btn:hover{background:rgba(127,133,140,.12)}",
          ".dac-fb-btn svg.gh{width:15px;height:15px;fill:" + C.muted + ";flex:0 0 auto}",
          ".dac-fb-btn:hover svg.gh{fill:" + C.text + "}",
          ".dac-fb-btn svg.arr{width:11px;height:11px;stroke:" + C.muted + ";fill:none;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}",
          /* ---- 语义色点缀（方案一）：绿=正向状态，琥珀=需注意/覆盖，蓝=操作/信息，红=未保存/停用，紫=中途线 ---- */
          ".dac-title{color:#f1f3f5}",
          ".dac-pill.ok{color:#93e3b0;border-color:rgba(79,191,122,.55);background:rgba(79,191,122,.13)}",
          ".dac-pill.off{color:#ff9f97;border-color:rgba(242,109,109,.52);background:rgba(242,109,109,.13)}",
          ".dac-dirty.warn{color:#ff9f97;background:rgba(242,109,109,.13);border:1px solid rgba(242,109,109,.52);border-radius:999px;padding:1px 8px}",
          ".dac-actions .dac-btn:not(.primary){color:#f4cf7a;border-color:rgba(232,179,65,.55);background:rgba(232,179,65,.14)}",
          ".dac-actions .dac-btn:not(.primary):hover:not(:disabled){background:rgba(232,179,65,.22)}",
          ".dac-actions .dac-btn:disabled{opacity:.38}",
          ".dac-btn.primary{box-shadow:0 2px 10px rgba(76,141,255,.28)}",
          ".dac .dac-chip.on{border-color:rgba(79,191,122,.55);background:rgba(79,191,122,.13);color:#d9f5e4}",
          ".dac .dac-wtab i{background:rgba(127,133,140,.16);border-radius:999px;padding:0 4px;line-height:12px}",
          ".dac .dac-wtab.on{border-color:rgba(91,155,255,.55);background:rgba(91,155,255,.15);color:#e6f0ff}",
          ".dac .dac-wtab.on i{color:#aacaff}",
          ".dac .dac-wtab.has-ov::after{background:#e8b341;box-shadow:0 0 5px #e8b341}",
          ".dac .dac-wtab.has-ov:not(.on){border-color:rgba(232,179,65,.55);background:rgba(232,179,65,.14);color:#ffe4a8}",
          ".dac .dac-tstate.ov{color:#f4cf7a}",
          ".dac .dac-trigstate .dac-link{color:#9ec2ff}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-rg{accent-color:#e8b341}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-rg::-webkit-slider-thumb{background:#e8b341}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-line button[role=switch] ~ .dac-rg{accent-color:#5b9bff}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-line button[role=switch] ~ .dac-rg::-webkit-slider-thumb{background:#5b9bff}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-numwrap{border-color:rgba(232,179,65,.55);background:rgba(232,179,65,.08)}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-numwrap input{color:#ffe0a0}",
          ".dac .dac-col:first-child .dac-blk:nth-child(2) .dac-numwrap i{color:#e8b341}",
          ".dac .dac-readout b{color:#f4cf7a}",
          ".dac .dac-val{color:#aacaff}",
          ".dac .dac-col:first-child .dac-blk:nth-child(3) .dac-numwrap i{color:#e8b341}",
          ".dac .dac-field{border-color:rgba(91,155,255,.30)}",
          ".dac .dac-ruler .eff{background:#e8b341}",
          ".dac .dac-ruler .mid{background:#ac8cff}",
          ".dac .dac-ruler .tail{background:repeating-linear-gradient(135deg,rgba(79,191,122,.58) 0 2px,transparent 2px 5px)}",
          ".dac .dac-legend .lg-used{background:rgba(91,155,255,.75)}",
          ".dac .dac-legend .lg-eff{background:#e8b341}",
          ".dac .dac-legend .lg-tail{border-color:rgba(79,191,122,.5);background:repeating-linear-gradient(135deg,rgba(79,191,122,.85) 0 2px,transparent 2px 4px)}",
          ".dac .dac-legend .lg-mid{background:#ac8cff}",
          ".dac .dac-legend b{color:#d6dbe1}",
          ".dac .tlopt button.on{background:rgba(241,75,11,.15);color:#ffe2d3;box-shadow:inset 0 0 0 1px rgba(241,75,11,.58)}",
          ".dac-fb-btn{border-color:rgba(91,155,255,.34);background:rgba(91,155,255,.07);color:#dbe6f5}",
          ".dac-fb-btn:hover{background:rgba(91,155,255,.14)}",
          ".dac-fb-btn svg.gh{fill:#5b9bff}",
          ".dac-fb-btn:hover svg.gh{fill:#9ec2ff}",
          ".dac-fb-btn svg.arr{stroke:#9ec2ff}",
          "@media (max-width: 767px){.dac-cols{grid-template-columns:minmax(0,1fr)}.dac-col + .dac-col{border-left:0;padding-left:0;border-top:1px solid " + C.line + ";margin-top:4px}}",
        ].join("\n");
        document.head.appendChild(style);
      } catch (error) { /* styling must never break the settings page */ }
    }

    function Section(props) {
      useLocaleRevision();
      ensureStatusStyles();
      ensureSettingsStyles();
      var connection = props.connection;
      var loaded = React.useState(null);
      var settings = loaded[0], setSettings = loaded[1];
      var draftState = React.useState(null);
      var draft = draftState[0], setDraft = draftState[1];
      var statusState = React.useState({ loading: true, error: "", saving: false, saved: false, note: "" });
      var status = statusState[0], setStatus = statusState[1];
      var scopeState = React.useState({ loading: true, error: "", value: null });
      var scope = scopeState[0], setScope = scopeState[1];
      var tokenState = React.useState(0);
      var token = tokenState[0], setToken = tokenState[1];
      var capState = React.useState(null);
      var capDraft = capState[0], setCapDraft = capState[1];
      var windowsState = React.useState({ loading: true, error: "", value: null });
      var windowsData = windowsState[0], setWindowsData = windowsState[1];
      var tabState = React.useState("default");
      var winTab = tabState[0], setWinTab = tabState[1];

      // Which presets exist and which of them this plugin's patch reaches is
      // DSH's answer, not ours, so it is read fresh each time the section opens.
      React.useEffect(function () {
        var alive = true;
        setScope(function (previous) { return { loading: true, error: "", value: previous.value }; });
        call(connection, "scope").then(function (value) {
          if (!alive) return;
          rememberPresetLabels(value && Array.isArray(value.presets) ? value.presets : []);
          setScope({ loading: false, error: "", value: value });
        }).catch(function (error) {
          if (alive) setScope({ loading: false, error: String(error && error.message || error), value: null });
        });
        return function () { alive = false; };
      }, [connection, token]);

      React.useEffect(function () {
        var alive = true;
        call(connection, "get").then(function (value) {
          if (!alive) return;
          setSettings(value); setDraft(value);
          publishDisplayStyle(value && value.displayStyle);
          publishTimelinePrefs(value);
          setStatus({ loading: false, error: "", saving: false, saved: false, note: "" });
        }).catch(function (error) {
          if (alive) setStatus({ loading: false, error: String(error && error.message || error), saving: false, saved: false, note: "" });
        });
        return function () { alive = false; };
      }, [connection]);

      // Live model windows (providers -> models -> resolveModelInfo). Refreshed
      // every time the settings section becomes visible again: model context
      // windows can be edited in DSH while this page is still mounted, and a
      // tab for a window no current model exposes must disappear. A failure
      // here is non-fatal: saved overrides remain editable while the query is
      // unavailable.
      React.useEffect(function () {
        var alive = true;
        var seq = 0;
        var lastFetch = 0;
        var wasVisible = false;
        var root = null;
        var timer = null;
        var observer = null;
        function queryRoot() {
          try {
            return typeof document !== "undefined" && typeof document.querySelector === "function"
              ? document.querySelector(".dac-section.dac") : null;
          } catch (error) { return null; }
        }
        function isVisible(el) {
          try {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
            if (!el || el.isConnected === false) return false;
            return typeof el.getClientRects !== "function" || el.getClientRects().length > 0;
          } catch (error) { return true; }
        }
        function load(force) {
          if (!alive) return;
          var now = Date.now();
          if (!force && now - lastFetch < 800) return;
          lastFetch = now;
          var mine = ++seq;
          setWindowsData(function (previous) { return { loading: true, error: "", value: previous.value }; });
          call(connection, "windows", {}, 12000).then(function (value) {
            if (!alive || mine !== seq) return;
            setWindowsData({ loading: false, error: "", value: value && typeof value === "object" ? value : { windows: [] } });
          }).catch(function (error) {
            if (!alive || mine !== seq) return;
            setWindowsData({ loading: false, error: String(error && error.message || error), value: null });
          });
        }
        function attachObserver() {
          if (observer === null) return;
          if (root && root.isConnected !== false && typeof observer.observe === "function" && root !== attachObserver.observed) {
            try { observer.observe(root); attachObserver.observed = root; } catch (error) { /* ignore */ }
          }
        }
        function checkVisible() {
          root = root && root.isConnected !== false ? root : queryRoot();
          attachObserver();
          var visible = isVisible(root);
          if (visible && !wasVisible) load(false);
          wasVisible = visible;
          return visible;
        }
        function wake() {
          if (!alive) return;
          root = root && root.isConnected !== false ? root : queryRoot();
          attachObserver();
          var visible = isVisible(root);
          wasVisible = visible;
          if (visible) load(true);
        }
        function onVisibilityChange() { wake(); }
        function onFocus() { wake(); }
        load(true);
        try {
          if (typeof setInterval === "function") timer = setInterval(function () { checkVisible(); }, 500);
          if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
            document.addEventListener("visibilitychange", onVisibilityChange);
          }
          if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
            window.addEventListener("focus", onFocus);
          }
          if (typeof IntersectionObserver !== "undefined") {
            observer = new IntersectionObserver(function (entries) {
              for (var i = 0; i < entries.length; i += 1) {
                if (entries[i].isIntersecting && alive) load(false);
              }
            }, { threshold: 0.01 });
            attachObserver();
          }
        } catch (error) { /* visibility watchers are best-effort */ }
        return function () {
          alive = false;
          if (timer !== null) clearInterval(timer);
          if (observer !== null && typeof observer.disconnect === "function") observer.disconnect();
          try {
            if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
              document.removeEventListener("visibilitychange", onVisibilityChange);
            }
            if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
              window.removeEventListener("focus", onFocus);
            }
          } catch (error) { /* ignore */ }
        };
      }, [connection, token]);

      if (status.loading) return h("div", { style: { color: C.muted, padding: 18, fontSize: 13 } }, t("读取设置中…"));
      if (status.error && !draft) return h("div", { style: { color: C.warn || "#e0b341", padding: 18, fontSize: 13, lineHeight: 1.8 } }, t("无法读取设置：") + status.error);

      var base = draft || {
        enabled: true, thresholdRatio: 0.9, scope: "global", presets: [], templateFile: "",
        displayStyle: "orbit", timelineStyle: "ember", timelineEnabled: true, timelinePosition: "chat",
        midTaskEnabled: false, midTaskTriggerTokens: MID_TASK_MIN_TRIGGER, windowTriggers: {},
      };
      var enabled = base.enabled !== false;
      var scopePreset = base.scope === "preset";
      var presets = Array.isArray(base.presets) ? base.presets : [];
      var template = base.templateFile || "";
      var defaultTemplate = base.defaultTemplate || DEFAULT_TEMPLATE;
      var themeStyle = normalizeDisplayStyle(base.displayStyle);
      var tlEnabled = base.timelineEnabled !== false;
      var tlPosition = normalizeTimelinePosition(base.timelinePosition);
      var tlStyle = normalizeTimelineStyle(base.timelineStyle);
      var midEnabled = base.midTaskEnabled === true;
      var defaultRatioRaw = Number(base.thresholdRatio);
      var defaultRatioFrac = Number.isFinite(defaultRatioRaw) && defaultRatioRaw > 0 && defaultRatioRaw <= 1 ? defaultRatioRaw : 0.9;
      var defaultMid = Number(base.midTaskTriggerTokens);
      defaultMid = Number.isFinite(defaultMid) && defaultMid > 0
        ? Math.max(MID_TASK_MIN_TRIGGER, Math.min(WINDOW_MID_MAX, Math.floor(defaultMid)))
        : MID_TASK_MIN_TRIGGER;
      var overrides = base.windowTriggers && typeof base.windowTriggers === "object" && !Array.isArray(base.windowTriggers) ? base.windowTriggers : {};

      var capDefaultRaw = Number(base.defaultSummaryMaxTokens);
      var capDefault = Number.isFinite(capDefaultRaw) && capDefaultRaw >= 1 ? Math.floor(capDefaultRaw) : 20000;
      var capText = capDraft === null ? (base.summaryMaxTokens !== undefined ? String(base.summaryMaxTokens) : String(capDefault)) : capDraft;
      var capTrim = capText.trim();
      var capParsed = capTrim === "" ? undefined : (/^\d+$/.test(capTrim) ? Number(capTrim) : NaN);
      var capError = capTrim === "" ? ""
        : !Number.isInteger(capParsed) ? t("请输入整数 tokens。")
          : capParsed < 8192 ? t("最低 8,192 tokens：再小摘要装不下模板小节，会反复触发续写。") : "";
      var capValue = capError !== "" || capParsed === undefined || capParsed === capDefault ? undefined : capParsed;

      /* Only presets the takeover rows reach can be selected; the rest stay
       * native and would be misleading to offer. */
      var takeable = scope.value && Array.isArray(scope.value.presets)
        ? scope.value.presets.filter(function (p) { return p && p.covered === true; })
        : [];

      /* Window tabs: only windows some connected model currently exposes. Saved
       * overrides for windows that no model has anymore are stale and must not
       * linger as tabs; keep them only while the live query itself failed and
       * returned no window list at all. A partial provider failure still shows
       * just the live windows; dormant overrides stay in settings untouched. */
      var liveWindows = windowsData.value && Array.isArray(windowsData.value.windows) ? windowsData.value.windows : null;
      var windowsFailed = windowsData.error !== "" || (liveWindows === null && windowsData.loading !== true);
      var windowsPartial = liveWindows !== null && Array.isArray(windowsData.value.failures) && windowsData.value.failures.length > 0;
      var winList = [];
      var seenWin = {};
      (liveWindows || []).forEach(function (w) {
        var tokens = Number(w && w.tokens);
        if (!Number.isInteger(tokens) || tokens <= 0) return;
        var key = String(tokens);
        if (seenWin[key]) return;
        seenWin[key] = true;
        winList.push({ tokens: tokens, models: Array.isArray(w.models) ? w.models : [], live: true });
      });
      if (liveWindows === null && windowsFailed) {
        Object.keys(overrides).forEach(function (key) {
          if (seenWin[key] || !/^\d+$/.test(key)) return;
          var tokens = Number(key);
          if (!Number.isInteger(tokens) || tokens <= 0) return;
          seenWin[key] = true;
          winList.push({ tokens: tokens, models: [], live: false });
        });
      }
      winList.sort(function (a, b) { return a.tokens - b.tokens; });
      var activeKey = winTab === "default" || !seenWin[winTab] ? "default" : winTab;
      var override = activeKey === "default" ? undefined : overrides[activeKey];
      var overriding = activeKey !== "default" && override !== undefined && override !== null;
      var activeWindow = activeKey === "default" ? DEFAULT_WINDOW_TOKENS : Number(activeKey);
      var activeRatioFrac = overriding && typeof override.thresholdRatio === "number" && override.thresholdRatio > 0 && override.thresholdRatio <= 1
        ? override.thresholdRatio : defaultRatioFrac;
      var activeRatio = Math.round(activeRatioFrac * 100);
      var activeMid = overriding && Number.isFinite(Number(override.midTaskTriggerTokens)) && Number(override.midTaskTriggerTokens) > 0
        ? Math.max(MID_TASK_MIN_TRIGGER, Math.min(WINDOW_MID_MAX, Math.floor(Number(override.midTaskTriggerTokens))))
        : defaultMid;

      // Real numbers for the selected window and its effective trigger settings.
      var budget = activeWindow - EXAMPLE_RESERVED;
      var ceiling = budget - EXAMPLE_HEADROOM;
      var rawEff = Math.round(budget * activeRatio / 100);
      var eff = Math.min(rawEff, ceiling);
      var capped = rawEff > ceiling;
      var tail = Math.round(budget * 0.16);
      var midUsed = activeWindow - activeMid;
      var usedPct = midUsed / activeWindow * 100;
      var tailPct = tail / activeWindow * 100;
      var effPct = eff / activeWindow * 100;
      var budgetLine = t("预算 {budget} · {ratio}% ≈ {tokens} tokens", { budget: shortTokens(budget), ratio: String(activeRatio), tokens: fmt(eff) }) +
        (capped ? t("（已封顶）") : " · " + t("余 {tokens}", { tokens: fmt(budget - eff) }));

      var saved = settings;
      var dirtyFields = [];
      if (saved !== null) {
        if ((saved.enabled !== false) !== enabled) dirtyFields.push("enabled");
        if (saved.scope !== base.scope || JSON.stringify(saved.presets || []) !== JSON.stringify(presets)) dirtyFields.push("scope");
        var savedRatio = Number(saved.thresholdRatio);
        var savedRatioFrac = Number.isFinite(savedRatio) && savedRatio > 0 && savedRatio <= 1 ? savedRatio : 0.9;
        var savedMidRaw = Number(saved.midTaskTriggerTokens);
        var savedMid = Number.isFinite(savedMidRaw) && savedMidRaw > 0
          ? Math.max(MID_TASK_MIN_TRIGGER, Math.min(WINDOW_MID_MAX, Math.floor(savedMidRaw)))
          : MID_TASK_MIN_TRIGGER;
        if (Math.round(savedRatioFrac * 10000) !== Math.round(defaultRatioFrac * 10000)
          || savedMid !== defaultMid
          || normalizeOverrideMap(saved.windowTriggers) !== normalizeOverrideMap(overrides)) dirtyFields.push("trigger");
        if (normalizeDisplayStyle(saved.displayStyle) !== themeStyle) dirtyFields.push("display");
        if ((saved.timelineEnabled !== false) !== tlEnabled
          || normalizeTimelinePosition(saved.timelinePosition) !== tlPosition
          || normalizeTimelineStyle(saved.timelineStyle) !== tlStyle) dirtyFields.push("timeline");
        if ((saved.midTaskEnabled === true) !== midEnabled) dirtyFields.push("mid");
        var savedCap = saved.summaryMaxTokens !== undefined && saved.summaryMaxTokens !== capDefault ? saved.summaryMaxTokens : undefined;
        if (savedCap !== capValue) dirtyFields.push("cap");
        if ((saved.templateFile || "") !== template) dirtyFields.push("template");
      }
      var pendingCount = dirtyFields.length;
      var canSave = pendingCount > 0 && capError === "" && !status.saving;

      function patch(next) {
        setDraft(Object.assign({}, base, next));
        setStatus({ loading: false, error: "", saving: false, saved: false, note: "" });
      }
      function setPreset(id) {
        var next = presets.indexOf(id) >= 0 ? presets.filter(function (v) { return v !== id; }) : presets.concat([id]);
        patch({ presets: next });
      }
      function updateTrigger(field, value) {
        if (activeKey === "default") {
          var single = {};
          single[field] = value;
          patch(single);
          return;
        }
        var map = Object.assign({}, overrides);
        var current = Object.assign({ thresholdRatio: defaultRatioFrac, midTaskTriggerTokens: defaultMid }, map[activeKey] || {});
        current[field] = value;
        map[activeKey] = current;
        patch({ windowTriggers: map });
      }
      function setRatioPercent(value) {
        var n = Number(value);
        if (!Number.isFinite(n)) return;
        n = Math.max(1, Math.min(100, Math.round(n)));
        updateTrigger("thresholdRatio", n / 100);
      }
      function setMidTokens(value) {
        var n = Number(value);
        if (!Number.isFinite(n)) return;
        n = Math.max(MID_TASK_MIN_TRIGGER, Math.min(WINDOW_MID_MAX, Math.round(n)));
        updateTrigger("midTaskTriggerTokens", n);
      }
      function inheritActiveWindow() {
        if (activeKey === "default") return;
        var map = Object.assign({}, overrides);
        delete map[activeKey];
        patch({ windowTriggers: map });
      }
      function save() {
        if (!canSave) return;
        setStatus({ loading: false, error: "", saving: true, saved: false, note: "" });
        var windowPayload = {};
        var windowsComplete = windowsData.value !== null && windowsData.error === "" && Array.isArray(windowsData.value.windows)
          && !(Array.isArray(windowsData.value.failures) && windowsData.value.failures.length > 0);
        Object.keys(overrides).forEach(function (key) {
          if (windowsComplete && !seenWin[key]) return;
          var entry = overrides[key];
          if (!entry || typeof entry !== "object") return;
          var item = {};
          var r = Number(entry.thresholdRatio);
          if (Number.isFinite(r) && r > 0) item.thresholdRatio = Math.round(Math.max(0.01, Math.min(1, r)) * 10000) / 10000;
          var m = Number(entry.midTaskTriggerTokens);
          if (Number.isFinite(m) && m > 0) item.midTaskTriggerTokens = Math.round(m);
          if (Object.keys(item).length > 0) windowPayload[key] = item;
        });
        call(connection, "set", {
          enabled: enabled,
          thresholdRatio: defaultRatioFrac * 100,
          scope: scopePreset ? "preset" : "global",
          presets: presets,
          templateFile: template,
          displayStyle: themeStyle,
          timelineEnabled: tlEnabled,
          timelinePosition: tlPosition,
          timelineStyle: tlStyle,
          midTaskEnabled: midEnabled,
          midTaskTriggerTokens: defaultMid,
          windowTriggers: windowPayload,
          summaryMaxTokens: capValue,
        }).then(function (value) {
          setSettings(value); setDraft(value);
          setCapDraft(null);
          publishDisplayStyle(value && value.displayStyle);
          publishTimelinePrefs(value);
          setStatus({ loading: false, error: "", saving: false, saved: true, note: "" });
        }).catch(function (error) {
          setStatus({ loading: false, error: String(error && error.message || error), saving: false, saved: false, note: "" });
        });
      }
      function discard() {
        setDraft(settings); setCapDraft(null);
        setStatus({ loading: false, error: "", saving: false, saved: false, note: "" });
      }
      function open(kind) {
        call(connection, "open", { kind: kind, path: template }).then(function () {
          setStatus({ loading: false, error: "", saving: false, saved: false, note: t("已打开") });
        }).catch(function (error) {
          setStatus({ loading: false, error: String(error && error.message || error), saving: false, saved: false, note: "" });
        });
      }

      var selectedPresetLabels = presets.map(function (id) { return presetLabel(id); }).filter(Boolean);
      var pillText = enabled
        ? t("已接管") + (scopePreset && selectedPresetLabels.length > 0 ? " · " + selectedPresetLabels.join(" / ") : "")
        : t("已停用");
      var dirtyText = status.saved ? t("已保存，下次判定生效")
        : pendingCount > 0 ? t("● {n} 项未保存", { n: String(pendingCount) }) : t("已保存");
      var dirtyClass = status.saved ? " ok" : pendingCount > 0 ? " warn" : "";

      /* ---------- 接管 ---------- */
      var scopeSeg = h("span", { className: "dac-seg", role: "group", "aria-label": t("生效范围") },
        h("button", { type: "button", className: !scopePreset ? "on" : "", "aria-pressed": !scopePreset, onClick: function () { patch({ scope: "global" }); } }, t("全局")),
        h("button", { type: "button", className: scopePreset ? "on" : "", "aria-pressed": scopePreset, onClick: function () { patch({ scope: "preset" }); } }, t("预设"))
      );
      var chipsBlock = null;
      if (scopePreset) {
        if (takeable.length === 0) {
          chipsBlock = h("div", { className: "dac-hint", style: { marginTop: 6 } },
            scope.loading
              ? t("正在向 DSH 读取预设名单…")
              : scope.error || (scope.value && scope.value.reason)
                ? t("读取预设名单失败：") + (scope.error || scope.value.reason) + t("。重新打开本页会再读一次。")
                : t("本插件还没接入任何预设。重启一次 DSH 会重新接入；仍未出现预设名单说明 DSH 没有返回预设。"));
        } else {
          chipsBlock = h("div", { className: "dac-chips" },
            takeable.map(function (p) {
              var on = presets.indexOf(p.id) >= 0;
              return h("button", {
                key: p.id, type: "button", className: "dac-chip" + (on ? " on" : ""), "aria-pressed": on,
                onClick: function () { setPreset(p.id); },
              }, presetLabel(p.id));
            })
          );
        }
      }
      var takeoverBlock = h("section", { className: "dac-blk" },
        h("h3", null, t("接管")),
        h("div", { className: "dac-line" },
          h("span", { className: "dac-lb" }, t("启用插件")), h("span", { className: "dac-grow" }),
          h(ToggleSwitch, { checked: enabled, label: t("启用插件"), onChange: function (value) { patch({ enabled: value }); } })
        ),
        h("div", { className: "dac-line" },
          h("span", { className: "dac-lb" }, t("生效范围")), h("span", { className: "dac-grow" }), scopeSeg
        ),
        chipsBlock
      );

      /* ---------- 触发 ---------- */
      var tabButtons = [h("button", {
        key: "default", type: "button", role: "tab", "aria-selected": activeKey === "default",
        className: "dac-wtab" + (activeKey === "default" ? " on" : ""),
        title: t("默认（1M）档：未单独设置的窗口长度都继承这里（初始按 1M 起算）"),
        onClick: function () { setWinTab("default"); },
      }, t("默认（1M）"))];
      winList.forEach(function (w) {
        var key = String(w.tokens);
        var names = w.models.map(function (m) { return m && m.name ? m.name : ""; }).filter(Boolean);
        var title = windowLabel(w.tokens) + " · " + fmt(w.tokens) + " tokens" + (names.length > 0 ? " · " + names.join(", ") : "");
        tabButtons.push(h("button", {
          key: key, type: "button", role: "tab", "aria-selected": activeKey === key,
          className: "dac-wtab" + (activeKey === key ? " on" : "") + (overrides[key] !== undefined ? " has-ov" : ""),
          title: title,
          onClick: function () { setWinTab(key); },
        }, windowLabel(w.tokens), w.models.length > 0 ? h("i", null, String(w.models.length)) : null));
      });
      var stateLine = activeKey === "default"
        ? [h("span", { key: "s", className: "dac-tstate" }, t("默认档 · 未单独设置的窗口自动继承"))]
        : overriding
          ? [
            h("span", { key: "s", className: "dac-tstate ov" }, t("已单独设置")),
            h("button", { key: "r", type: "button", className: "dac-link", onClick: inheritActiveWindow }, t("恢复继承默认（1M）")),
          ]
          : [h("span", { key: "s", className: "dac-tstate" }, t("继承默认（1M）"))];

      var triggerBlock = h("section", { className: "dac-blk" },
        h("h3", null, t("触发")),
        h("div", { className: "dac-wtabs", role: "tablist", "aria-label": t("触发") }, tabButtons),
        h("div", { className: "dac-trigstate" }, stateLine),
        h("div", { className: "dac-line" },
          h("span", { className: "dac-lb" }, t("压缩触发点")),
          h("input", {
            type: "range", min: 1, max: 100, step: 1, value: activeRatio, className: "dac-rg", "aria-label": t("压缩触发点"),
            onChange: function (e) { setRatioPercent(e.target.value); },
          }),
          h("span", { className: "dac-numwrap" },
            h("input", {
              type: "text", inputMode: "numeric", value: String(activeRatio), "aria-label": t("压缩触发点百分比"),
              onChange: function (e) { if (e.target.value !== "") setRatioPercent(e.target.value); },
            }),
            h("i", null, "%")
          )
        ),
        h("div", { className: "dac-readout" }, budgetLine),
        h("div", { className: "dac-line", style: { marginTop: 7 } },
          h(ToggleSwitch, { checked: midEnabled, label: t("任务中途压缩"), onChange: function (value) { patch({ midTaskEnabled: value }); } }),
          h("span", { className: "dac-lb" }, t("任务中途")),
          h("span", { className: "dac-grow" }),
          h("input", {
            type: "range", min: MID_TASK_MIN_TRIGGER, max: WINDOW_MID_MAX, step: 1000, value: activeMid, className: "dac-rg",
            "aria-label": t("任务中途压缩触发余量"),
            onChange: function (e) { setMidTokens(e.target.value); },
          }),
          h("span", { className: "dac-val" }, fmt(activeMid))
        ),
        h("div", { className: "dac-ruler", "aria-hidden": "true" },
          h("i", { className: "used", style: { width: usedPct.toFixed(2) + "%" } }),
          h("i", { className: "tail", style: { width: tailPct.toFixed(2) + "%" } }),
          h("i", { className: "eff", style: { left: effPct.toFixed(2) + "%" } }),
          h("i", { className: "mid", style: { left: usedPct.toFixed(2) + "%" } })
        ),
        h("div", { className: "dac-legend" },
          h("span", null, h("i", { className: "lg-used" }), t("已用 {tokens}", { tokens: compactTokens(midUsed) })),
          h("span", null, h("i", { className: "lg-eff" }), t("触发点 {tokens}", { tokens: compactTokens(eff) })),
          h("span", null, h("i", { className: "lg-tail" }), t("保留尾 ≈ {tokens}", { tokens: compactTokens(tail) })),
          h("span", null, h("i", { className: "lg-mid" }), t("中途线 {tokens}", { tokens: compactTokens(activeWindow - midUsed) }))
        )
      );

      /* ---------- 摘要 ---------- */
      var summaryBlock = h("section", { className: "dac-blk" },
        h("h3", null, t("摘要")),
        h("div", { className: "dac-line" },
          h("span", { className: "dac-lb" }, t("摘要上限")), h("span", { className: "dac-grow" }),
          h("span", { className: "dac-numwrap wide" + (capError !== "" ? " bad" : "") },
            h("input", {
              type: "text", inputMode: "numeric", value: capText, "aria-label": t("摘要上限 tokens"),
              onChange: function (e) { setCapDraft(e.target.value); },
            }),
            h("i", null, "tokens")
          ),
          h("button", { type: "button", className: "dac-link", onClick: function () { setCapDraft(String(capDefault)); } }, t("恢复默认"))
        ),
        capError !== "" ? h("div", { className: "dac-err" }, capError) : null,
        h("div", { className: "dac-line", style: { marginTop: 7 } },
          h("span", { className: "dac-lb" }, t("摘要模板")), h("span", { className: "dac-grow" }),
          h("button", { type: "button", className: "dac-mini", onClick: function () { open("file"); } }, t("打开文件")),
          h("button", { type: "button", className: "dac-mini", onClick: function () { open("folder"); } }, t("所在文件夹"))
        ),
        h("div", { className: "dac-line", style: { marginTop: 5 } },
          h("span", { className: "dac-field", style: { flex: "1 1 auto" } },
            h("input", {
              type: "text", value: template, placeholder: defaultTemplate, "aria-label": t("模板文件路径"),
              onChange: function (e) { patch({ templateFile: e.target.value }); },
            })
          )
        )
      );

      var leftCol = h("div", { className: "dac-col" }, takeoverBlock, triggerBlock, summaryBlock);

      /* ---------- 显示（压缩中样式 + 压缩时间线） ---------- */
      var displayBlock = h("section", { className: "dac-blk" },
        h("h3", null, t("显示"), h("span", { className: "dac-sub" }, " · " + t("压缩中样式") + " + " + t("压缩时间线"))),
        h("div", { className: "dac-seg full dac-opt", role: "group", "aria-label": t("压缩中样式") },
          DISPLAY_OPTIONS.map(function (option) {
            var on = themeStyle === option.id;
            return h("button", {
              key: option.id, type: "button", "aria-pressed": on ? "true" : "false",
              className: on ? "on" : "",
              onClick: function () { patch({ displayStyle: option.id }); },
            }, t(option.label));
          })
        ),
        h("div", { className: "dac-mock" }, h(ThemePreview, { theme: themeStyle })),
        h("div", { className: "dac-line", style: { marginTop: 12 } },
          h("span", { className: "dac-lb" }, t("压缩时间线")), h("span", { className: "dac-grow" }),
          h(ToggleSwitch, { checked: tlEnabled, label: t("压缩时间线"), onChange: function (value) { patch({ timelineEnabled: value }); } })
        ),
        h("div", { style: { opacity: tlEnabled ? 1 : 0.42, marginTop: 6 } },
          h("div", { style: { display: "flex", flexDirection: "column", gap: 5 } },
            h("span", { className: "dac-seg", role: "group", "aria-label": t("显示位置"), style: { alignSelf: "flex-start" } },
              [["chat", t("对话区域")], ["tab", t("压缩页签")]].map(function (opt) {
                var on = tlPosition === opt[0];
                return h("button", {
                  key: opt[0], type: "button", disabled: !tlEnabled, "aria-pressed": on ? "true" : "false",
                  className: on ? "on" : "",
                  onClick: function () { if (tlEnabled) patch({ timelinePosition: opt[0] }); },
                }, opt[1]);
              })
            ),
            h("span", { className: "dac-seg full tlopt", role: "group", "aria-label": t("时间线样式") },
              TIMELINE_STYLE_OPTIONS.map(function (option) {
                var on = tlStyle === option.id;
                return h("button", {
                  key: option.id, type: "button", disabled: !tlEnabled, "aria-pressed": on ? "true" : "false",
                  className: on ? "on" : "",
                  onClick: function () { if (tlEnabled) patch({ timelineStyle: option.id }); },
                }, t(option.label));
              })
            )
          ),
          h("div", { className: "dac-tlbox" },
            tlPosition === "tab"
              ? h(CompactionTabPreview, { style: tlStyle })
              : h(TimelineStylePreview, { style: tlStyle, compact: true })
          )
        )
      );
      var rightCol = h("div", { className: "dac-col" }, displayBlock);

      var footer = h("footer", { className: "dac-foot" },
        h("span", { className: "dac-fb-hint" }, t("遇到问题或有建议？")),
        h("a", {
          className: "dac-fb-btn",
          href: "https://github.com/1010231693/dsh-auto-compaction/issues/new",
          target: "_blank", rel: "noopener noreferrer",
          "aria-label": t("意见反馈：在 GitHub 新建 issue"),
        },
          h("svg", { className: "gh", viewBox: "0 0 16 16", "aria-hidden": "true" },
            h("path", { d: "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.09-.23.2-.47.4-.63-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.64 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" })
          ),
          h("span", null, t("意见反馈")),
          h("svg", { className: "arr", viewBox: "0 0 12 12", "aria-hidden": "true" }, h("path", { d: "M3.2 8.8L8.8 3.2M4.4 3.2h4.4v4.4" }))
        )
      );

      var statusLine = status.error
        ? h("div", { className: "dac-msg", style: { color: C.error } }, status.error)
        : status.note
          ? h("div", { className: "dac-msg", style: { color: C.ok } }, status.note)
          : null;

      return h("div", { className: "dac-section dac" },
        h("div", { className: "dac-top" },
          h("h2", { className: "dac-title" }, t("会话压缩")),
          h("span", { className: "dac-pill " + (enabled ? "ok" : "off") }, pillText),
          h("span", { className: "dac-actions" },
            h("span", { className: "dac-dirty" + dirtyClass }, dirtyText),
            h("button", { type: "button", className: "dac-btn", disabled: pendingCount === 0 || status.saving, onClick: discard }, t("撤销改动")),
            h("button", { type: "button", className: "dac-btn primary", disabled: !canSave, onClick: save }, status.saving ? t("保存中…") : t("保存"))
          )
        ),
        statusLine,
        h("div", { className: "dac-cols" }, leftCol, rightCol),
        footer
      );
    }

    function apply(ctx) {
      var slots = ctx.slots;
      var connection = ctx.connection;
      var locale = ctx.locale;

      /* Slot labels are resolved by the host while it re-renders the settings
       * navigation, and that render can land before our own locale subscriber
       * has run. Reading the mirrored copy there leaves the label one switch
       * behind, so read the host snapshot at call time instead: a label then
       * always belongs to the language currently on screen. */
      function slotLocale() {
        try {
          var snapshot = locale && typeof locale.getSnapshot === "function" ? locale.getSnapshot() : undefined;
          if (snapshot !== null && typeof snapshot === "object" && typeof snapshot.active === "string") {
            return normalizeUiLocale(snapshot.active);
          }
        } catch (error) { /* keep the mirrored copy */ }
        return UI_LOCALE.value;
      }

      /* The host owns the language switch. Registering the dictionary keeps the
       * namespace complete for both built-in locales, `locale: NS` on each slot
       * makes the host rebuild the surface on a switch, and the publish below
       * repaints anything already mounted. The node half gets the same value so
       * it reads the matching summary template. */
      if (locale !== undefined && locale !== null) {
        try {
          // A host without ctx.effect still gets the registration; only the
          // automatic cleanup on unload is lost.
          var effect = typeof ctx.effect === "function"
            ? function (fn) { return ctx.effect(fn); }
            : function (fn) { return fn(); };
          var mirrored = "";
          var syncLocale = function () {
            var snapshot = typeof locale.getSnapshot === "function" ? locale.getSnapshot() : undefined;
            var active = publishLocale(snapshot && snapshot.active);
            if (active !== mirrored) {
              mirrored = active;
              call(connection, "pref", { uiLocale: active }).catch(function () { /* engine keeps the last language */ });
            }
            return active;
          };
          if (typeof locale.register === "function") {
            effect(function () {
              return locale.register(NS, {
                zh: mirrorDictionary(), en: EN, ja: JA, es: ES, fr: FR, de: DE, ru: RU, pt: PT
              });
            });
          }
          if (typeof locale.subscribe === "function") {
            effect(function () { return locale.subscribe(function () { syncLocale(); }); });
          }
          syncLocale();
        } catch (error) {
          console.warn("[handoff-ui] locale wiring failed", error);
        }
      }

      try { loadDocFontSize(connection); } catch (error) { /* keep the default size */ }

      try {
        slots.inject("settings.section", function () {
          return slots.register({
            name: "settings.section",
            id: "auto-compaction",
            order: 14,
            label: function () { return tIn(slotLocale(), "会话压缩"); },
            locale: NS,
            inject: function () { return {}; },
          }, function SectionView() { return h(Section, { connection: connection }); });
        });
      } catch (error) {
        console.warn("[handoff-ui] settings section registration failed", error);
      }

      try {
        var sessions;
        try { sessions = ctx.sessions; } catch (error) { sessions = undefined; }
        if (!sessions && typeof ctx.get === "function") {
          try { sessions = ctx.get("sessions"); } catch (error) { sessions = undefined; }
        }
        function cancelFor(sessionId) {
          if (!sessions || typeof sessions.scope !== "function") return undefined;
          try {
            var scope = sessions.scope(sessionId);
            if (!scope || typeof scope.get !== "function") return undefined;
            var conversation = scope.get("conversation");
            if (!conversation || typeof conversation.cancel !== "function") return undefined;
            return function () { return conversation.cancel(); };
          } catch (error) {
            return undefined;
          }
        }
        slots.inject("conversation.input.dock", function () {
          return slots.register({
            name: "conversation.input.dock",
            id: "auto-compaction-status",
            order: 10,
            locale: NS,
            inject: function (sessionId) {
              return { sessionId: sessionId, cancel: cancelFor(sessionId) };
            },
          }, function StatusDockView(slotProps) {
            return h(React.Fragment, null,
              h(StatusDock, {
                connection: connection,
                sessionId: slotProps.sessionId,
                cancel: slotProps.cancel,
              }),
              h(TimelineDock, {
                connection: connection,
                sessionId: slotProps.sessionId,
              }),
              h(FailureHint, {
                connection: connection,
                sessionId: slotProps.sessionId,
              })
            );
          });
        });
      } catch (error) {
        console.warn("[handoff-ui] status dock registration failed", error);
      }

      try {
        slots.inject("conversation.view", function () {
          var registration = null;
          function sync() {
            var want = timelinePrefs.enabled && timelinePrefs.position === "tab";
            if (want && registration === null) {
              registration = slots.register({
                name: "conversation.view",
                id: "auto-compaction-timeline",
                // Appended after the existing tabs (chat 0, trajectory 10, …),
                // never a fixed slot index, so other plugins' tabs keep their place.
                order: 1000,
                label: function () { return tIn(slotLocale(), "压缩"); },
                locale: NS,
                inject: function (sessionId) { return { sessionId: sessionId }; },
              }, function CompactionView(slotProps) {
                return h(CompactionTabView, { connection: connection, sessionId: slotProps.sessionId });
              });
            } else if (!want && registration !== null) {
              registration();
              registration = null;
            }
          }
          var unsubscribe = subscribeTimelinePrefs(sync);
          loadTimelinePrefs(connection);
          sync();
          return function () {
            unsubscribe();
            if (registration !== null) { registration(); registration = null; }
          };
        });
      } catch (error) {
        console.warn("[handoff-ui] compaction tab registration failed", error);
      }
    }

    exports.name = name;
    exports.inject = inject;
    exports.apply = apply;
    // Exposed for the structure test: renders the tab view with a fake React.
    exports.CompactionTabView = CompactionTabView;
    exports.TimelineChain = TimelineChain;
    // Exposed for the wiring test: the placement watchers run against a fake doc.
    exports.watchPlacement = watchPlacement;
    // Exposed for the wiring test: the band formula runs against a fake doc.
    exports.timelinePlacement = timelinePlacement;
    exports.Section = Section;
    exports.FailureHint = FailureHint;
    return module.exports;
  },
});
