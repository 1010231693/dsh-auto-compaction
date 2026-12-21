# dsh-auto-compaction

<p align="center"><img src="docs/icon.png" width="120" height="120" alt="dsh-auto-compaction icon"></p>

中文 | [English](README.en.md)

**一个对本地模型友好的会话自动压缩插件：可自定义压缩触发点，并按模型上下文窗口分档设置；不会使本地引擎重读全部历史，并让模型基于已缓存的前缀撰写结构化交接摘要。触发比例、中途压缩、摘要模板、显示样式与逐预设生效范围均可配置。安装重启 DSH 后接管；卸载即恢复 DSH 原生压缩。**

## 快速开始

1. **安装**：在 DSH 插件市场搜索并安装 `dsh-auto-compaction`。
2. **启用**：重启 DSH。插件默认开启，安装后无需额外保存配置。
3. **使用与验证**：正常对话，接近上下文阈值时会自动压缩；也可输入 `/compact` 手动触发。压缩完成后，会话中会出现提示，并可在「对话」左侧时间线或「压缩」页签查看摘要与记录。

<p align="center"><img src="docs/settings.png" width="620" alt="设置 → 会话压缩"></p>

<p align="center"><img src="packages/dsh-auto-compaction/assets/screenshot-timeline.png" width="620" alt="压缩时间线：设置开关与「压缩」页签主从视图"></p>

## 兼容性

- **DSH 0.3.x（0.3.0-rc.4 起）**：走当前宿主提供的 `connection.fetch` 通信网关与 bundle 补丁，不再依赖旧版连接桥或手工切换。
- **Node.js**：`^22.19.0 || >=24.0.0`（与包内 `engines.node` 一致）。

## 更新

- **0.7.1**：修复启动时只识别到部分预设（只看到自定义预设、看不到内置预设）的问题；设置页「预设」范围现在会显示查到的全部预设。
- **0.7.0**：设置页重做，支持按模型上下文窗口分档设置压缩触发点与任务中途压缩；每次进入设置页都会刷新当前档位，恢复原窗口后过期档位不再滞留，五种时间线样式同样作用于「压缩」页签。
- **0.6.7**：修复 DSH 升级后内置预设被接管块锁死、预设加载失败的问题；接管块现在按当前 DSH 的预设声明自动重建。

## 触发点公式

```
触发点 = min( round(预算 × 比例), 预算 − headroom )
预算   = 模型窗口 − 输出预留(maxTokens)
```

| 配置 | 预算 | headroom | 90% 触发点 |
|---|---|---|---|
| 250K 窗口 / 20K 输出预留 | 230,000 | 10,000 | **207,000** |
| 500K 窗口 / 20K 输出预留 | 480,000 | 10,000 | **432,000** |

换模型或换窗口不用改配置；比例滑到 100% 也只是到「预算 − headroom」的安全上限。

## 与 DSH 原生压缩的关系

回到原生有两条路，都不需要改任何配置文件：

- **软开关（推荐，无需重启）**：设置页关闭「启用插件」。接管行仍在，但引擎把自己的自动触发、交接模板和状态边车全部交回原生实现；手动 `/compact` 也走原生摘要。
- **卸载插件（彻底）**：接管行随包消失，下一次启动组合里各预设的提供者自然回到 `@deepseek-ai/dsh-compaction-basic`。已在真机上按市场流程验证：卸载后 profile 的 `dependencies` / `pnpm.overrides` / `dsh.profile.bundles` 三处引用清空、启动正常、`/compact` 返回原生措辞。

## 已知限制

- 只在 web/desktop profile 上验证过（`dsh` 0.3.x）。
- 摘要是有损的：没写进摘要的细节无法从上下文里找回（旧消息仍在会话日志，供人查看/rewind）。
- 客户端设置页依赖 DSH 的 `connection.fetch`、`settings.section` 与 `conversation.view` 插槽，均属于宿主内部接口，宿主升级后可能变化。

## License

MIT
