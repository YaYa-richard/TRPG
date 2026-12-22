# 烛光 · 本地多人 TRPG 平台

基于项目架构文档的首轮骨架。当前提供 Vue 界面、Node 主机健康检查与 Socket.IO 连接，以及世界、状态、协议、规则、AI 和 PDF 导入的 TypeScript 契约。**尚不能创建房间、跑团、导入 PDF、存档或运行模型。**

## 运行

需要 Node.js 22 和 npm。安装并启动浏览器开发版：

```sh
npm install
npm run dev
```

打开终端提示的 `http://localhost:1420`；主机默认仅监听 `127.0.0.1:3000`。也可分别运行 `npm run dev:host` 和 `npm run dev:desktop`。停止终端进程即可停止服务。`TRPG_HOST` 和 `TRPG_PORT` 可配置主机监听地址，但当前界面固定连接本机 3000 端口；跨网络连接尚未实现。

Tauri 壳位于 `apps/desktop/src-tauri`。安装 Tauri 2 所需的 Rust、系统依赖后，可在 `apps/desktop` 目录执行 `npx tauri dev`；**需要另开终端启动 `npm run dev:host`**。桌面壳尚不管理 Node 服务生命周期，原生构建及 Windows 启动尚未验证。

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

完整需求见 [原始架构文档](TRPG_多人本地AI跑团平台_技术架构与开发计划.md)。
