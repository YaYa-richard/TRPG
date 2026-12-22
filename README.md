# 烛光 · 本地多人 TRPG 平台

基于项目架构文档的首轮骨架。当前提供 Vue 界面、Node 主机健康检查与 Socket.IO 连接，SQLite 基础迁移，以及世界、状态、协议、规则、AI 和 PDF 导入的 TypeScript 契约。**尚不能创建房间、跑团、导入 PDF、存档或运行模型。**

## 运行

需要 Node.js 22.13 或更新的 22.x 版本及 npm（使用实验性的 Node 内置 SQLite）。安装并启动浏览器开发版：

```sh
npm install
npm run dev
```

打开终端提示的 `http://localhost:1420`；主机默认仅监听 `127.0.0.1:3000`，启动时初始化 `data/trpg.sqlite`。可用 `TRPG_DATABASE_PATH` 配置数据库路径。也可分别运行 `npm run dev:host` 和 `npm run dev:desktop`。停止终端进程即可停止服务。`TRPG_HOST` 和 `TRPG_PORT` 可配置主机监听地址，但当前界面固定连接本机 3000 端口；跨网络连接尚未实现。

Tauri 壳位于 `apps/desktop/src-tauri`。开发模式在该目录执行 `npx tauri dev`，并另开终端启动 `npm run dev:host`。发布构建执行 `npx tauri build`，会将主机打包为独立程序随桌面应用分发，应用启动时启动主机，并在退出时结束主机；用户不需要单独安装 Node。构建需要 Rust、Node.js 及目标平台的 Tauri 系统依赖；必须在各目标平台分别构建。Windows 构建工作流见 `.github/workflows/windows-build.yml`，尚未在 Windows 上运行验证。当前软件仍是骨架，房间、玩家加入和游戏功能尚未实现。

```sh
npm test
npm run build
```

## 目录与进度

- `apps/desktop`：Vue 界面与 Tauri 壳。
- `apps/host-server`：独立 Node HTTP / Socket.IO 主机骨架。
- `packages/shared-types`：世界、状态和消息契约；玩家不能直接接收完整世界数据。
- `packages/trpg-core`：权威规则适配器接口。
- `packages/language-engine`：行动理解接口。
- `packages/ai-kp`：本地模型提供者接口；输出只用于叙事。
- `packages/world-builder`：PDF 草稿、来源与校验接口。
- `tests`：主机健康检查、未知路由和 Socket.IO 连接测试。
- `docs/architecture.md`：架构、数据库设计、风险和 M0/M1 计划。
- `docs/progress.md`：当前进度、验证结果和下一步。

完整需求见 [原始架构文档](TRPG_多人本地AI跑团平台_技术架构与开发计划.md)。
