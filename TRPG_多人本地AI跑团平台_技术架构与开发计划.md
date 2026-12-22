# 本地 AI 驱动的多人 TRPG 跑团平台
## 技术架构设计与理想开发计划

**文档版本：** V1.1  
**项目类型：** 桌面端多人联机 TRPG 平台  
**核心定位：** 主机权威仲裁、本地 AI 推理、PDF 剧本自动解析、跨网络多人跑团。

---

## 1. 项目愿景与目标

### 1.1 项目愿景

开发一款支持多人联机的桌面 TRPG 跑团软件。房主使用自己的电脑作为游戏主机，运行游戏服务端和本地 AI KP；其他玩家通过网络加入同一个房间。

玩家使用自然语言描述行动。游戏引擎负责规则、骰子、状态和剧情触发；轻量语言模型负责理解复杂表达；可选的小型生成模型负责 NPC 对话和叙事。

玩家可以导入 PDF 剧本，系统提取其中的场景、NPC、线索、事件和剧情分支，生成可供游戏引擎加载的结构化世界。房主确认后即可开始跑团。

### 1.2 核心目标

| 编号 | 目标 | 说明 |
|---|---|---|
| G01 | 本地运行 | 主机电脑运行游戏服务和 AI 推理 |
| G02 | 多人联机 | 支持不同局域网、不同城市的玩家加入 |
| G03 | 主机权威 | 世界状态由唯一主机维护 |
| G04 | 轻量 AI | 优先保证普通 CPU 可运行 |
| G05 | GPU 加速 | NVIDIA CUDA 作为可选加速 |
| G06 | PDF 导入 | 将剧本转换为结构化世界数据 |
| G07 | 低配置可用 | 无独显电脑也能运行基础玩法 |
| G08 | 模块化 | 游戏、语言、AI、网络、导入模块解耦 |
| G09 | 可扩展 | 后续支持更多规则系统和剧本格式 |
| G10 | 无 API 依赖 | 核心功能不依赖付费大模型 API |

### 1.3 第一版范围

第一版优先实现：

- Windows 桌面应用。
- 主机创建房间、玩家加入房间。
- 跨网络联机。
- PDF 文本型剧本导入。
- 场景、NPC、线索、事件的初步抽取。
- 导入预览与人工确认。
- 基础角色卡、骰子和技能检定。
- 自然语言行动解析。
- 本地 AI KP 接口。
- NPC 对话和场景叙事。
- 世界状态保存、断线重连。

第一版暂不要求：

- 公共剧本市场。
- 云端账号系统。
- 公共匹配大厅。
- 复杂 3D 场景。
- 完全开放世界生成。
- 多主机分布式状态同步。
- 完整可视化剧本编辑器。

---

## 2. 总体架构

### 2.1 架构模式

采用 **Host Authoritative（主机权威）架构**。一名玩家担任主机，运行游戏服务端、世界状态管理器和 AI KP。其他玩家只运行客户端，不需要下载或运行模型。

所有玩家行动由主机接收、校验和仲裁。只有主机可以提交世界状态变更。

### 2.2 总体架构图

```text
                    TRPG Desktop
                          |
              +-----------+-----------+
              |                       |
           主机模式                 玩家模式
              |                       |
              v                       v
        Host Application         Player Client
              |
       +------+---------------------+
       |                            |
   Game Server                  AI Runtime
       |                            |
   +---+----------------+       Hardware Detector
   |   |       |        |            |
 Room TRPG  World    Persistence  Model Manager
 Mgr  Core  Builder                  |
   |   |       |                 Language Engine
   +---+-------+                     |
              |                  Local Inference
              |                 (CPU / NVIDIA CUDA)
              |
       Socket.IO / WebSocket
              |
         Tailscale Network
              |
       Remote Player Clients
```

### 2.3 服务内部模块

```text
Game Server
├── Room Manager
│   ├── Room Creation
│   ├── Player Management
│   └── Room Lifecycle
├── TRPG Core
│   ├── Rule Engine
│   ├── Dice Engine
│   ├── Character Engine
│   ├── Scene Engine
│   ├── Event Engine
│   └── World State Manager
├── World Builder
│   ├── PDF Parser
│   ├── Text Extractor
│   ├── OCR Adapter
│   ├── Entity Extractor
│   └── World Initializer
├── Language Engine
│   ├── Rule-based Parser
│   ├── Intent Classifier
│   ├── Entity Recognition
│   └── Action Structurer
├── AI KP Engine
│   ├── Context Manager
│   ├── NPC Personality
│   ├── Narrative Generator
│   ├── Model Scheduler
│   └── Output Validator
└── Persistence
    ├── World Database
    ├── Event Log
    └── Save Manager
```

---

## 3. 技术选型

| 模块 | 建议技术 | 说明 |
|---|---|---|
| 桌面端 | Tauri 2 | 轻量桌面应用 |
| 前端 | Vue 3 + TypeScript | UI 与交互 |
| UI 组件 | Element Plus 或轻量自定义组件 | 按实际桌面风格取舍 |
| 游戏服务端 | Node.js + TypeScript | 主机内运行 |
| 实时通信 | Socket.IO | 房间和事件消息 |
| 跨网连接 | Tailscale | 优先使用直连，必要时中继 |
| 数据库 | SQLite | 本地存档与世界数据 |
| PDF 解析 | PyMuPDF | 文本、页面和元数据提取 |
| 表格解析 | pdfplumber | 表格提取，可选 |
| OCR | PaddleOCR | 扫描版 PDF 的可选能力 |
| 特化模型训练 | PyTorch | 后续训练/微调 |
| 特化模型推理 | ONNX Runtime | CPU 优先，支持可用执行后端 |
| 本地生成模型 | llama.cpp | 可选的生成式模型运行时 |
| NVIDIA 加速 | llama.cpp CUDA / ONNX CUDA EP | 仅在检测可用时启用 |

### 3.1 架构约束

1. 不依赖外部大模型 API。
2. 不依赖云端数据库。
3. 主机必须能够独立运行完整游戏服务。
4. 玩家客户端不需要加载 AI 模型。
5. AI 模型失败不能导致游戏核心功能不可用。
6. 模块之间通过明确接口通信。
7. 模型推理与世界状态管理分离。
8. 所有游戏状态变更由主机校验并提交。
9. Tailscale 是第一版推荐网络方案，但网络层应抽象，避免与游戏逻辑绑定。
10. 低配置模式必须有规则解析和模板叙事兜底。

---

## 4. TRPG Core：游戏核心引擎

游戏核心必须在没有 AI 的情况下独立运行。

### 4.1 规则引擎

负责：

- 角色属性和技能数值。
- 技能检定。
- 骰子计算。
- HP、SAN 等规则属性。
- 物品和状态效果。
- 行动合法性检查。
- 检定结果和效果应用。

第一版建议选择一个规则集作为 MVP，例如 COC 7E 的基础规则。规则系统应采用适配器设计，避免将某一规则集写死在全部业务逻辑中。

```typescript
interface RuleAdapter {
  validateAction(action: GameAction): ValidationResult;

  performCheck(
    character: Character,
    skill: string,
    difficulty?: string
  ): CheckResult;

  applyEffect(
    world: WorldState,
    effect: GameEffect
  ): WorldState;
}
```

### 4.2 骰子引擎

支持 D4、D6、D8、D10、D20、D100 和自定义骰子表达式。检定结果由游戏引擎产生，不能由 AI 编造。重要结果写入事件日志。

### 4.3 场景引擎

管理当前场景、场景描述、可交互对象、场景入口出口、切换条件和触发事件。

### 4.4 事件引擎

使用明确的条件和效果执行剧情事件。例如：

```json
{
  "event_id": "event_001",
  "trigger": "player_enter_scene",
  "condition": {
    "scene_id": "castle_hall"
  },
  "effects": [
    {
      "type": "narrative",
      "template_id": "midnight_bell"
    }
  ]
}
```

### 4.5 世界状态

```typescript
interface WorldState {
  worldId: string;
  version: number;
  currentSceneId: string;
  currentTurn: number;
  players: PlayerState[];
  npcs: NPCState[];
  unlockedClues: string[];
  worldFlags: Record<string, boolean>;
  inventory: InventoryState[];
}
```

`version` 用于检测并发行动或过期 AI 结果。世界状态是唯一权威数据源。

---

## 5. World Builder：PDF 世界构建器

### 5.1 功能目标

房主上传 PDF，系统提取文本、章节和表格，并尝试识别场景、NPC、对象、线索、事件、剧情分支和规则，生成结构化世界数据。

### 5.2 工作流程

```text
PDF Upload
    |
PDF Validation
    |
Document Extraction
    ├── Text Extraction
    ├── Table Extraction
    ├── Image Extraction
    └── OCR (Optional)
    |
Document Segmentation
    |
Semantic Extraction
    ├── NPC
    ├── Scene
    ├── Object
    ├── Clue
    ├── Event
    ├── Story Branch
    └── Rule
    |
World Structuring
    |
Consistency Validation
    |
Import Preview
    |
Host Confirmation
    |
World Initialization
```

### 5.3 解析原则

1. 优先使用传统 PDF 文本提取，不要一开始就让模型处理整本 PDF。
2. 先识别章节、标题、页码、段落和表格。
3. 语义抽取按章节或小段分批进行。
4. Tiny Transformer 负责分类、实体识别等有限任务，不负责独立理解整本剧本。
5. 低置信度内容保留原文并标记待确认。
6. 每个抽取结果记录来源文件、页码和原文片段。
7. 房主确认后才初始化世界。
8. 扫描 PDF OCR 是可选能力，先支持文本型 PDF。

### 5.4 世界数据结构

```text
World
├── Metadata
│   ├── world_id
│   ├── name
│   ├── description
│   └── ruleset
├── Characters
│   ├── NPCs
│   └── Player Characters
├── Locations
│   ├── Scenes
│   └── Objects
├── Story
│   ├── Main Plot
│   ├── Events
│   ├── Branches
│   └── Endings
├── Knowledge
│   ├── Public Information
│   ├── KP Information
│   ├── NPC Knowledge
│   └── Hidden Information
├── Assets
│   ├── Images
│   ├── Maps
│   └── Attachments
└── Runtime State
    ├── Current Scene
    ├── Player Status
    ├── NPC Status
    └── Unlocked Clues
```

### 5.5 信息权限

必须区分公开信息、KP 私有信息、NPC 私有知识、玩家个人秘密和已解锁线索。玩家客户端只能获得当前玩家有权查看的数据，不能下载完整 KP 私有剧本数据。

### 5.6 导入预览

显示剧本名称、页数、场景/NPC/线索/事件数量、剧情分支、解析失败项目和待确认项目。第一版只需提供查看、编辑关键字段和确认初始化，不要求完整可视化编辑器。

---

## 6. Language Engine：特化语言处理引擎

### 6.1 目标

开发专门面向 TRPG 的轻量语言理解模块，而不是训练通用大语言模型。

主要任务：

- 行为识别。
- 意图分类。
- 目标实体识别。
- 行动方式识别。
- 技能需求建议。
- 情绪和语气识别。
- 自然语言转结构化行动。

### 6.2 建议架构

采用轻量 Encoder-only Transformer，参考 TinyBERT / MiniLM 的思路。优先从合适的中文预训练编码器微调，不建议从随机初始化开始训练。

| 规格 | 层数 | Hidden Size | 参数量研发目标 |
|---|---:|---:|---:|
| Tiny | 2 | 128 | 约 1–3M |
| Small | 4 | 256 | 约 5–15M |
| Medium | 4 | 384 | 约 15–30M |

以上是实验目标，最终参数量取决于词表、Embedding、任务头和具体实现，必须实测。

### 6.3 多任务输出

第一版支持：

1. Intent Classification。
2. Entity Recognition。
3. Action Classification。
4. Target Extraction。
5. Method Extraction。
6. Emotion Classification（可选）。

输入示例：

> 我假装相信管家，然后趁他不注意把钥匙藏起来。

输出示例：

```json
{
  "intent": "steal",
  "target": "key",
  "target_npc": "butler",
  "method": "conceal",
  "secondary_action": "deception",
  "suggested_skill": "sleight_of_hand",
  "confidence": 0.92
}
```

模型输出仅作为行动解析建议。实体必须映射到当前世界真实存在的对象；无法识别时返回 `unknown`，不能擅自创建实体。

### 6.4 第一版行动分类

- MOVE
- INVESTIGATE
- OBSERVE
- TALK
- QUESTION
- PERSUADE
- DECEIVE
- INTIMIDATE
- STEALTH
- STEAL
- ATTACK
- DEFEND
- USE_ITEM
- SKILL_CHECK
- SPECIAL_ACTION
- UNKNOWN

### 6.5 三层处理机制

**第一层：规则解析器**  
处理明确、固定的指令，例如移动、使用物品、攻击、掷骰。

**第二层：Tiny Transformer**  
处理口语、省略表达、复杂句和多步骤行动。

**第三层：特殊行动处理**  
对低置信度或高风险行动请求澄清，或交由 AI KP 辅助解释；不能直接执行未确认的世界状态修改。

### 6.6 训练数据计划

建立 TRPG 中文专项语料：

- 覆盖所有行动类别。
- 每类先收集数百条多样表达。
- 覆盖口语、错别字、省略、复杂句、多目标和连续动作。
- 包含 UNKNOWN 和歧义样本。
- 标注意图、实体、方法、技能建议和置信度评估集。

先建立标注规范和小规模验证集，再扩大到数千或数万条。不要在没有稳定评测集之前盲目扩充数据。

---

## 7. AI KP Engine：AI 主持人引擎

### 7.1 职责

AI KP 负责 NPC 对话、性格演绎、场景叙事、复杂自由行动的辅助解释和氛围描述。

AI 不负责骰子计算、直接修改属性、直接解锁线索、擅自创造核心秘密或绕过规则引擎。

### 7.2 处理流程

```text
Player Action
    |
Language Engine
    |
Action Structure
    |
Rule Engine
    |
AI KP (when needed)
    |
Output Validation
    |
Game Engine
    |
World State Update
```

### 7.3 上下文管理

每次模型调用只提供完成当前任务所需的信息：

- 当前场景。
- 相关 NPC。
- 当前玩家相关属性。
- 相关剧本秘密。
- 当前世界状态摘要。
- 必要的近期对话。

不允许每次发送整本 PDF 或完整聊天历史。上下文按权限过滤，不能把不应泄露给 NPC 或玩家的信息放入提示词。

### 7.4 NPC 数据

```typescript
interface NPC {
  id: string;
  name: string;
  personality: string[];
  background: string;
  knowledge: string[];
  secrets: string[];
  relationships: Record<string, number>;
  emotionalState: string;
  currentGoal: string;
}
```

NPC 的知识边界由游戏数据控制。模型只负责表达，不应自行扩大 NPC 的知识范围。

### 7.5 叙事降级

优先支持预设叙事模板、动态文本组合、NPC 性格模板、检定结果描述和事件触发描述。生成式模型不可用时，游戏仍可继续。

---

## 8. AI Runtime：硬件检测与模型调度

### 8.1 目标

主机启动时检测硬件，选择可运行的模型和推理设备。CPU 是基础运行路径，NVIDIA CUDA 是可选加速路径。第一版不要求 AMD 或 Intel GPU 加速。

### 8.2 检测内容

| 硬件 | 检测指标 |
|---|---|
| CPU | 架构、核心数、指令集 |
| RAM | 总内存、可用内存 |
| NVIDIA GPU | 型号、显存容量 |
| CUDA | 后端是否可初始化 |
| 磁盘 | 模型存储空间 |

不能只凭显卡名称判断 CUDA 可用，必须实际初始化后端。显存不足时允许 CPU/GPU 混合推理，或回退 CPU。

### 8.3 模型层次

| 档位 | 模型方向 | 目标用途 |
|---|---|---|
| Lite | 极小中文理解模型 + 模板 | 基础行动理解和模板叙事 |
| Standard | 小型中文理解模型，可选 1–2B 生成模型 | 日常 NPC 对话 |
| Advanced | 更强的本地生成模型 | 复杂叙事和自由行动辅助 |

模型名称和参数规模仅作为候选，不应在未做实测前写死。Tiny Transformer 负责理解；生成式模型负责自然语言生成，两者不能混为一谈。

### 8.4 推理深度设置

提供三个档位：

**极速模式**
- 短上下文。
- 较短生成长度。
- 优先规则解析和模板。
- 适合普通 NPC 对话。

**均衡模式**
- 适量上下文。
- 结合 NPC 人格和剧情状态。
- 适度生成。
- 作为默认模式。

**深度模式**
- 更完整的相关上下文。
- 更高推理预算。
- 复杂行动分析和重要 NPC 演绎。

推理深度、模型规格、上下文长度和运行设备必须是独立配置项。

### 8.5 性能测试

首次加载模型时执行预热和基准测试，记录模型加载时间、Prompt 处理速度、生成速度、RAM/VRAM 占用和错误情况。根据实测结果推荐档位。

模型加载失败时自动回退到规则解析和模板模式。

---

## 9. Multiplayer Engine：多人联机

### 9.1 架构

采用主机权威模式。房主电脑运行游戏服务、AI KP 和世界状态管理；玩家客户端只提交行动和接收状态。

### 9.2 网络方案

第一版推荐 Tailscale 组网。玩家加入同一 Tailnet 后，通过主机的 Tailscale 地址和游戏端口连接。

Tailscale 尽量建立设备直连；无法直连时可能通过中继转发，延迟和带宽表现取决于网络路径。Tailscale 是网络连接方案，不是游戏服务器。

网络层应预留抽象接口，以便以后替换为其他 VPN、专用中继或公网部署方案。

### 9.3 通信协议

建议使用 Socket.IO，初步事件包括：

```text
room:create
room:join
room:leave
room:state
player:ready
player:action
player:action_result
game:scene_update
game:event
game:state_sync
ai:thinking
ai:response
system:error
system:heartbeat
```

所有消息必须包含必要的 `roomId`、`requestId`、`playerId` 和状态版本信息。服务端验证身份、权限和行动合法性。

### 9.4 行动处理

```text
玩家输入
  |
player:action
  |
主机接收与校验
  |
Language Engine
  |
Rule Engine
  |
AI KP（必要时）
  |
Output Validation
  |
主机提交 World State
  |
写入 Event Log
  |
广播 game:state_sync
  |
所有玩家更新界面
```

### 9.5 并发与队列

- 所有行动先进入主机队列。
- 游戏引擎决定顺序和是否允许并行。
- 同一模型的生成请求由调度器管理。
- 每个 AI 请求绑定行动 ID 和世界状态版本。
- 若生成期间世界状态变化，必须重新验证结果。
- 不能让过期 AI 结果覆盖较新的状态。

### 9.6 断线恢复

支持玩家断线重连、定期存档、状态重新同步和行动日志恢复。第一版不要求主机故障自动迁移，但必须能够从最近存档恢复。

---

## 10. 数据库设计

使用 SQLite。建议至少包含：

| 表 | 用途 |
|---|---|
| worlds | 世界基础信息 |
| world_sources | 原始 PDF、文件哈希和来源 |
| scenes | 场景 |
| objects | 场景对象 |
| npcs | NPC |
| clues | 线索 |
| events | 事件 |
| story_branches | 剧情分支 |
| players | 玩家 |
| characters | 角色卡 |
| inventory | 物品 |
| world_state | 当前世界状态 |
| game_sessions | 跑团会话 |
| event_logs | 行动与事件记录 |
| model_configs | AI 配置 |

数据按 `world_id` 和 `session_id` 隔离。重要状态变更使用事务写入。事件日志记录行动、判定、结果和状态版本。

---

## 11. 用户界面

### 11.1 主界面

- 创建跑团。
- 加入跑团。
- 世界管理。
- AI 设置。
- 本地模型管理。

### 11.2 世界导入页面

- 选择 PDF。
- 显示解析进度。
- 查看剧本信息。
- 查看场景、NPC、线索和事件。
- 查看待确认项目。
- 编辑关键字段。
- 初始化世界。

### 11.3 游戏大厅

- 房间名称和房间码。
- 玩家列表。
- 玩家准备状态。
- 当前世界。
- 开始游戏。

### 11.4 跑团界面

建议采用三栏布局：

- 左侧：玩家列表、角色卡、当前场景。
- 中间：KP 叙事、玩家行动、NPC 对话和事件记录。
- 右侧：背包、技能、已发现线索和当前状态。

### 11.5 AI 设置页面

- 推理模式：极速 / 均衡 / 深度。
- 模型选择和管理。
- CPU / NVIDIA GPU / 自动选择。
- GPU 型号、显存和 CUDA 状态。
- 上下文长度。
- 最大生成长度。
- 性能测试。
- CPU 强制模式。

只有主机需要运行和管理 AI。玩家客户端不需要安装模型。

---

## 12. 安全与数据隔离

1. 玩家不能直接读取完整 KP 私有剧本。
2. 玩家不能读取其他玩家的个人秘密。
3. AI 输出不能直接修改世界状态。
4. 所有行动必须经过主机校验。
5. 房间加入需要房间码，可选房间密码。
6. 模型服务默认只监听本机，不暴露给 Tailnet 或公网。
7. PDF 导入限制文件类型和大小。
8. PDF 解析在受控流程中执行，不执行文档内脚本或外部链接。
9. 原始剧本不能通过未授权接口下载。
10. 重要世界状态变更写入日志。
11. 网络通信应验证房间成员身份和消息权限。
12. 不可信客户端提交的数据一律视为未经验证输入。

---

# 13. 理想开发计划

## 13.1 总体策略

采用 **先跑通闭环，再逐步增强智能；先单机，再联机；先规则，再模型；先文本 PDF，再复杂文档** 的开发策略。

不要一开始同时开发桌面端、完整 Transformer、PDF 智能解析、AI KP 和多人网络。这样会导致问题难以定位，Codex 也容易生成大量缺乏验证的代码。

建议按以下里程碑推进。时间为小团队或个人使用 Codex 辅助开发的粗略估算，不是交付承诺；实际周期取决于开发投入、模型选择和测试质量。

## 13.2 里程碑与建议周期

| 阶段 | 建议周期 | 主要成果 | 验收重点 |
|---|---:|---|---|
| M0 架构与技术验证 | 3–5 天 | 技术选型验证、接口草案、风险清单 | Tauri、Node、SQLite、Socket.IO 可运行 |
| M1 项目骨架 | 3–5 天 | 桌面应用、主机服务、基础 UI | Windows 可启动、服务可启停 |
| M2 单机 TRPG Core | 1–2 周 | 角色、骰子、检定、场景、事件、存档 | 不使用 AI 可完成一段短跑团 |
| M3 PDF World Builder | 1–2 周 | PDF 文本提取、章节切分、结构化预览 | 可导入一份文本型 PDF 并人工修正 |
| M4 语言理解 MVP | 1–2 周 | 规则解析器、初版意图/实体识别 | 常见行动能转成可靠结构化数据 |
| M5 AI KP MVP | 1–2 周 | 本地模型适配、上下文管理、NPC 对话 | 模型只叙事，不越权修改状态 |
| M6 硬件检测与优化 | 4–7 天 | CPU 检测、NVIDIA CUDA 检测、档位配置 | CPU 可运行，CUDA 可用时可加速 |
| M7 多人联机 | 1–2 周 | 房间、消息协议、Tailscale、重连 | 至少 3 名不同网络玩家完成一局 |
| M8 整合与稳定性 | 1–2 周 | 完整流程、压力和异常测试 | 长时间运行、断线恢复、数据一致 |
| M9 发布准备 | 4–7 天 | 安装包、日志、文档、示例剧本 | 新电脑可安装并按说明完成首局 |

**建议总周期：约 8–12 周。** 若仅做功能验证版，可以进一步缩小范围；若要达到可长期给朋友使用的稳定程度，应给测试和修复留出时间。

## 13.3 M0：架构与技术验证

先验证关键技术风险，不急于写完整产品。

任务：

1. 创建 Tauri + Vue 3 + TypeScript 最小工程。
2. 验证 Node.js 主机服务可以随桌面应用启动和关闭。
3. 验证 Socket.IO 本机通信。
4. 验证 SQLite 读写和事务。
5. 验证 PyMuPDF 对一份真实 PDF 的提取效果。
6. 验证 llama.cpp 在目标开发电脑上的 CPU 推理。
7. 若有 NVIDIA 显卡，再单独验证 CUDA 后端。
8. 验证 Tailscale 两台不同网络设备之间的连通性。

交付物：

- 技术验证记录。
- 项目目录草案。
- 核心接口草案。
- 风险和待决策清单。

验收标准：每项技术都有可运行的小型 PoC，不以文档或模拟输出代替真实验证。

## 13.4 M1：项目骨架

任务：

- 建立前端、主机服务和共享类型目录。
- 建立统一配置管理。
- 建立日志系统。
- 建立 SQLite 初始化和迁移机制。
- 建立主机服务生命周期管理。
- 建立基本页面和错误提示。

验收标准：

- Windows 桌面应用能够启动。
- 主机服务能够启动、停止和报告状态。
- 数据库可以初始化。
- 前后端可以完成一次健康检查。

## 13.5 M2：单机 TRPG Core

这是第一项核心里程碑。

任务：

- 定义 World、Scene、NPC、Player、Character、Clue、Event 数据类型。
- 实现一个基础规则适配器。
- 实现骰子和技能检定。
- 实现场景切换。
- 实现对象交互。
- 实现事件触发。
- 实现世界状态版本号。
- 实现存档和事件日志。
- 准备一个原创小型测试剧本。

验收标准：

不连接任何模型，房主可以创建世界、创建角色、移动场景、调查对象、掷骰、触发线索并保存进度。

## 13.6 M3：PDF World Builder

先支持文本型 PDF，不追求一次性支持所有复杂排版。

任务：

- 文件格式和大小校验。
- PDF 文本提取并保留页码。
- 章节和标题切分。
- 表格提取作为辅助。
- 场景、NPC、线索和事件的初步识别。
- 输出统一 JSON。
- 校验引用关系和必填字段。
- 显示导入预览和待确认列表。
- 房主确认后创建 World。

验收标准：

使用一份经过许可、结构清晰的测试 PDF，能够生成可编辑的世界草稿；每条重要抽取结果都能追溯到原文页码。解析错误不能静默丢弃。

后续再增加 OCR、图片地图提取和更复杂的语义分析。

## 13.7 M4：Language Engine MVP

不要一开始就训练自己的 Transformer。

推荐顺序：

1. 先建立行动分类标签体系。
2. 实现规则和词典解析器。
3. 建立人工标注的中文测试集。
4. 选用合适的中文预训练 Encoder 做基线。
5. 微调意图分类和实体识别任务。
6. 导出 ONNX。
7. 测试 CPU 推理速度和准确率。
8. 再评估是否需要蒸馏成 Tiny 模型。

验收标准：

常见行动可以可靠地识别意图、目标和方法；低置信度行动会请求澄清，不会错误地修改世界状态。

## 13.8 M5：AI KP MVP

任务：

- 定义统一的 ModelProvider 接口。
- 集成本地推理运行时。
- 实现上下文筛选和权限过滤。
- 实现 NPC 人格数据。
- 实现 NPC 对话和场景叙事。
- 实现输出结构校验。
- 实现请求队列和超时。
- 实现模型不可用时的模板降级。

验收标准：

AI 能依据当前场景和 NPC 数据进行对话；不能泄露无权信息；不能直接改骰子、属性、线索或世界状态。

## 13.9 M6：硬件检测与推理配置

任务：

- 检测 CPU 架构、核心数和指令集。
- 检测系统内存和可用内存。
- 检测 NVIDIA GPU 和显存。
- 实际初始化 CUDA 后端。
- 提供 CPU 强制模式。
- 提供 CPU/GPU 混合推理配置。
- 提供极速、均衡、深度三档。
- 增加模型加载和推理基准测试。
- 根据内存预算选择模型，不只根据 GPU 型号选择。

验收标准：

无独显主机可以进入 Lite 模式并完成基础跑团；支持的 NVIDIA GPU 可以启用加速；加速失败时自动回退 CPU。

## 13.10 M7：多人联机

任务：

- 主机创建和关闭房间。
- 玩家通过房间码加入。
- 玩家准备状态。
- 行动消息和请求 ID。
- 服务端身份与权限校验。
- 主机权威状态同步。
- AI 请求队列。
- 断线重连和状态快照。
- Tailscale 网络连接说明和诊断页。

验收标准：

至少三名位于不同网络的玩家能够加入同一房间，进行行动、检定、NPC 对话和场景切换；断线重连后状态一致。

## 13.11 M8：整合与稳定性测试

重点测试：

- 连续运行数小时。
- 多人同时提交行动。
- 模型推理期间玩家断线。
- AI 响应返回时世界状态已变化。
- 主机异常退出和恢复。
- PDF 解析失败和超大文件。
- 模型加载失败。
- 内存不足。
- CUDA 初始化失败。
- 未授权玩家访问私有信息。
- 重复消息和乱序消息。

验收标准：

没有未经校验的状态写入；错误可诊断；存档可恢复；玩家之间看到的权威状态一致。

## 13.12 M9：发布准备

任务：

- Windows 安装包。
- 首次启动向导。
- 模型下载和校验。
- Tailscale 安装/连接说明。
- 示例剧本。
- 用户操作说明。
- 日志导出。
- 崩溃诊断。
- 数据备份和恢复说明。

验收标准：

一台干净的 Windows 电脑可以按照说明安装软件、导入示例剧本、创建房间并邀请其他玩家加入。

---

## 14. 测试策略与验收指标

### 14.1 功能测试

| 测试项 | 预期结果 |
|---|---|
| 创建世界 | 生成独立 world_id |
| 导入 PDF | 生成可预览草稿 |
| 修正抽取结果 | 修改后可重新校验 |
| 初始化世界 | 创建场景、NPC、线索等数据 |
| 玩家行动 | 主机接收并验证 |
| 技能检定 | 规则引擎生成结果 |
| NPC 对话 | AI 或模板生成响应 |
| 状态同步 | 所有玩家获得相同权威状态 |
| 断线重连 | 玩家恢复最新状态 |
| 模型不可用 | 基础游戏仍可继续 |

### 14.2 性能测试

不要在未实测前承诺固定 Token/s 或固定延迟。建立基准测试，至少记录：

- 模型加载时间。
- Prompt 处理速度。
- 生成速度。
- 峰值 RAM 和 VRAM。
- 单个请求耗时。
- 多玩家排队等待时间。
- PDF 每页解析耗时。
- 世界状态同步耗时。

建议在低配 CPU、普通办公电脑和带 NVIDIA GPU 的主机上分别测试。

### 14.3 低配置兜底

最低配置目标是“基础游戏可运行”，而不是保证最低配置也能运行所有生成式模型。

当主机无法加载生成模型时：

1. 规则解析器继续工作。
2. Tiny 语言理解模型若可用则继续工作。
3. NPC 和场景使用模板文本。
4. 复杂行动可以请求玩家补充说明或由房主手动裁定。
5. 游戏状态和多人联机不受影响。

---

## 15. 建议的项目目录

```text
trpg-platform/
├── apps/
│   ├── desktop/              # Tauri + Vue 客户端
│   └── host-server/          # 主机服务
├── packages/
│   ├── shared-types/         # 共享类型和协议
│   ├── trpg-core/            # 规则、骰子、世界状态
│   ├── multiplayer/          # 房间和通信
│   ├── language-engine/      # 行动理解接口
│   ├── ai-kp/                # AI KP 调度和上下文
│   └── world-schema/         # 世界数据结构和校验
├── services/
│   ├── world-builder/        # PDF 解析服务
│   └── model-runtime/        # 本地模型运行适配
├── models/
│   ├── manifests/            # 模型元数据，不直接提交大模型文件
│   └── benchmarks/           # 基准测试记录
├── data/
│   ├── worlds/
│   ├── saves/
│   └── logs/
├── tests/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
├── docs/
└── README.md
```

Codex 应根据实际依赖和 Tauri 运行方式调整目录，但必须保持模块职责清晰。

---

## 16. 给 Codex 的开发要求

1. 先完整阅读本文件，再制定实现计划。
2. 不要一次性实现所有模块。
3. 先生成目录结构、数据模型和接口定义。
4. 每个模块有独立职责和测试。
5. 不允许跨模块随意修改内部状态。
6. 每个阶段都提供可运行版本。
7. 核心游戏逻辑不能依赖 AI。
8. 模型接口必须可替换。
9. PDF 解析必须允许人工修正。
10. CPU 推理是基础路径，NVIDIA CUDA 是可选路径。
11. 对未实现功能使用明确的接口和 Mock，不得伪装为已完成。
12. 不要在第一阶段训练自定义 Transformer。
13. 不要把大模型权重提交到 Git 仓库。
14. 不要在客户端暴露模型服务或主机管理接口。
15. 重要设计决策和依赖版本写入文档。
16. 每次完成一个里程碑，更新 README、开发进度和测试记录。

### 首轮任务

第一轮只完成：

A. 项目目录结构。  
B. 核心模块边界和接口。  
C. World Data 数据结构。  
D. Game State 数据结构。  
E. Multiplayer 消息协议。  
F. AI Runtime 抽象接口。  
G. PDF World Builder 抽象接口。  
H. 最小桌面应用和主机服务启动。  
I. 基础自动化测试。

完成后提交：

- 项目结构说明。
- 模块职责说明。
- 核心接口文档。
- 数据库设计。
- 技术风险清单。
- M0/M1 实施计划。
- 可运行的最小工程。

完成架构检查后，再进入 M1，不要提前堆叠全部功能。

---

## 17. 最终产品定义

本项目最终是一款能够在普通个人电脑上运行、支持多人跨网络联机的本地 AI TRPG 跑团平台。

房主通过 PDF 导入剧本并初始化世界，由自己的电脑担任主机，运行规则引擎和本地 AI KP。其他玩家通过网络加入，使用自然语言进行行动。

系统以确定性游戏引擎维护规则和世界状态，以轻量 Transformer 理解玩家行动，以可选本地生成模型进行 NPC 演绎和叙事。

**核心原则：游戏引擎负责世界真实发生了什么，AI 负责理解玩家想做什么以及如何把结果讲述出来。**
