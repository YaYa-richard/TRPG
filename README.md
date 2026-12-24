# 烛光 · 本地多人 TRPG 平台

基于项目架构文档的早期原型。现有一个原创的单机跑团演示：创建角色、与 NPC 交谈、移动、调查、检定、发现线索和自动保存。**正式剧本、多人房间、PDF 导入、自然语言行动和模型接入尚未完成。**

## 运行

需要 Node.js 22.13 或更新的 22.x 版本及 npm（使用实验性的 Node 内置 SQLite）。安装并启动浏览器开发版：

```sh
npm install
npm run dev
```

打开终端提示的 `http://localhost:1420`；主机默认仅监听 `127.0.0.1:3000`，启动时初始化 `data/trpg.sqlite`。可用 `TRPG_DATABASE_PATH` 配置数据库路径。也可分别运行 `npm run dev:host` 和 `npm run dev:desktop`。停止终端进程即可停止服务。`TRPG_HOST` 和 `TRPG_PORT` 可配置开发主机监听地址，但开发界面固定连接本机 3000 端口；开发服务没有玩家认证，不要开放到局域网或公网。跨网络连接尚未实现。

在首页“雨夜旧宅”区域输入角色名与调查技能（1–99），点击“创建角色并开始”；可以与守夜人交谈、前往书房并调查木箱。调查使用简化百分骰规则，成功发现线索；每次已提交行动保存到 SQLite。浏览器或桌面应用会在本地存储当前存档入口，刷新后自动恢复；清理应用/浏览器本地存储可能丢失该入口，当前尚无存档列表或备份界面。

Tauri 壳位于 `apps/desktop/src-tauri`。开发模式在该目录执行 `npx tauri dev`，并另开终端启动 `npm run dev:host`。发布构建执行 `npx tauri build`，会将主机打包为独立程序随桌面应用分发，应用启动时启动主机，并在退出时结束主机；用户不需要单独安装 Node。发布版主机只监听系统分配的本机端口，通过父子进程管道交接每次启动的凭证；桌面显示经过认证的状态。主机错误日志位于应用数据目录的 `host.log`。构建需要 Rust、Node.js 及目标平台的 Tauri 系统依赖；必须在各目标平台分别构建。Windows 构建工作流见 `.github/workflows/windows-build.yml`，尚未在 Windows 上运行验证。当前软件仍是骨架，房间、玩家加入和游戏功能尚未实现。

```sh
npm test
npm run build
npm run eval:language
```

安装 Firefox 和 geckodriver 后，可在 3000、1420、4448 端口空闲时运行 `python3 tests/e2e/demo-browser.py`；脚本使用临时数据库。

## 目录与进度

- `apps/desktop`：Vue 界面与 Tauri 壳。
- `apps/host-server`：独立 Node HTTP / Socket.IO 主机骨架。
- `packages/shared-types`：世界、状态和消息契约；玩家不能直接接收完整世界数据。
- `packages/trpg-core`：权威规则适配器接口。
- `packages/language-engine`：无需模型的中文行动解析器；尚未接入游戏。
- `packages/ai-kp`：本地模型提供者接口及无模型叙事模板；模板尚未接入游戏。
- `packages/world-builder`：PDF 草稿、来源与校验接口。
- `tests`：主机、存档事务和规则测试，以及可选 Firefox 浏览器端到端冒烟测试。
- `docs/architecture.md`：架构、数据库设计、风险和 M0/M1 计划。
- `docs/progress.md`：当前进度、验证结果和下一步。
- `docs/kp-design.md`：无模型优先和可选 CPU 模型方案。
- `docs/language-engine.md`：行动解析器用法、权限约束和限制。
- `training/language`：CPU 意图分类训练试验（仅演示，未接入游戏）。

完整需求见 [原始架构文档](TRPG_多人本地AI跑团平台_技术架构与开发计划.md)。
