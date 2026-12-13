# Forma 开发规范文档

本文档基于项目前期关于 PL 自动研究与交互式工作台的讨论沉淀而成，用于规范 `forma/studio/`（**Forma · PL Theory Studio**）的后续产品演进、架构设计与数据采集标准。

---

文内路径以仓库根目录为基准。平台整体规划见 [ROADMAP](../ROADMAP.md)。本规范描述 Studio 的交互和运维约定，外部工作空间交换遵循 [Protocol v1](../protocol/README.md)。

## 1. 产品定位与仓库边界

Forma 是一个面向类型系统设计的 **AI-native PL Theory Research Workspace**（以 Disjoint Intersection Types 为首要案例，工具本身面向通用 PL 理论研究）。

### 核心原则
1. **研究体验优先**：第一阶段成功标准是 PL 研究者愿意将日常 type design 工作从通用对话工具迁至 Forma。实验分析、Benchmark 构造与 Skill 蒸馏不在前端打扰日常科研。
2. **零负担数据采集（Zero-Overhead Capture）**：专家自然开展科研时，系统自动记录可重建断点的完整现场；**禁止**要求专家在日常对话中强制填表、打分或人工标注反馈类别。
3. **固定标准 Harness，隔离实验变量**：Studio 默认的 Codex 研究对话运行在标准 **Codex App Server** 之上，将底层 Agent 框架固定，以便后续回放实验干净拆分 **Model × Tools × Skill** 三个独立变量。

### 仓库职责隔离
| 目录 | 定位与边界 |
|---|---|
| `forma/studio/` | **Forma** 科研工作台前端。API、Codex Agent 和 Lean Worker 分别位于 `forma/api/`、`forma/agent/`、`forma/lean-worker/`。独立构建部署。 |
| `benchmark/dashboard/` | 本地自动研究管理与离线 Replay / Meta-study 后台，与 `forma/studio/` 彻底解耦，**不部署至公开云端**。 |
| `admin/` | **人类独占目录**。任何代码、Agent 与部署流程均严禁读取、修改或打包。 |
| `protocol/` | 公开交换格式。Studio 内部任务仍沿用既有格式。 |
| `forma/infra/` | 部署与邀请码工具。默认不带文献，仅允许显式指定仓库外、经审查的共享语料。 |

---

## 2. 核心交互规范（UI / UX 不变量）

Forma 采用三栏可调布局：**左侧项目与分支树 / 中间 PL 理论主对话 / 右侧 Living Specification 与独立排版面板**。

### 2.1 PL Theory 主对话（高信噪比原则）
- **主对话仅保留研究结果层**：专家直觉与设计指导、模型研究发现、关键定义/反例/推导、待专家拍板的设计权衡、显式请求的验证结论。
- **内部过程降噪**：文件读写、检索、工具调用以轻量结构化活动状态展示；Subagent 内部对话、编译试错与思维链不进入主对话正文。
- **核心操作**：每条模型回复支持 **分支（Branch）**、**Astra 纸面推导**、**Lean 形式化验证**；执行中的 Codex 任务支持 **中途引导（Steer）** 与 **中止（Stop）**。

### 2.2 Living Specification（可演化文档）
- **结构化与稳定锚点**：文档由带稳定内部 `id` 的区块（`text` / `rule`）组成，支持版本历史、版本 Diff 对比与历史恢复（恢复为新版本，不覆盖历史）。
- **Proposed vs. Accepted 严格分离**：模型通过 `propose_spec` 提出的改动只能作为**候选提案（proposal）**呈现，必须由专家预览差异后显式接受或拒绝；**禁止**自动静默覆盖专家当前文档。
- **新建项目 v1 / v2 契约**：新建项目时收集设计目标及可选 spec 上传（UTF-8 `.md/.txt/.tex/.lean`，≤ 96 KiB）。**v1 永久保留专家原始输入**，模型整理的项目概述、区分性示例写入 **v2**，首轮追问进入讨论；若回复返回前用户已修改文档，或回复无法拆分为三段，则仅保留在讨论中，不覆盖文档。
- **选区定点批注（Anchored Comments）**：专家选中任意规则或段落，可直接发往 **Theory** 或 **Formatting** 频道；批注必须持久化原始 `version`、`block` ID、选区偏移与引用文本，确保文档演化后仍可回溯原始语境。

### 2.3 Theory 与 Formatting 双通道隔离
| 维度 | `theory`（理论频道） | `format`（排版频道） |
|---|---|---|
| 目标 | 数学定义、语义规则、反例与元理论 | 记号统一、规则排布、措辞与版式 |
| 上下文与历史 | 独立历史（最多 24 条），核心采集对象 | 独立历史（最多 24 条），与理论轨迹隔离 |
| 语义越界护栏 | 可提议规则与定义变更 | **严禁改变数学前提或语义**；一旦涉及规则合并或语义变化，必须提示升级至 `theory` 频道 |

### 2.4 按需异步验证（Astra & Lean）
- **显式触发、完全异步**：由专家决定在哪个关键节点调用验证；验证在后台执行，不阻塞继续讨论，也不得自动覆盖后续演化的 spec。
- **两种模式必须清晰区分**：
  - **Verify with Astra**：独立纸面数学审查，输出假设、精确陈述、完整推导或具体反例、未解 gap，**绝不宣称已机械化验证**。
  - **Verify with Lean**：在私有 Lean 4 沙箱中编译并执行公理审计。界面必须明确区分「代码编译通过」与「目标定理 `result` 通过公理审计（零 `sorry`、无自定义公理、无 `native_decide`）」，并提醒专家核对形式化陈述与非形式主张的一致性。
- **数学表示规范**：全系统默认使用 **Unicode 数学符号**（如 `λᵢ`, `<:`, `,,`, `&`, `⊤`, `⊥`, `↪`, `μX. A`），避免原始 LaTeX 定界符。界面提供中英文切换及字体/字号（`Aa`，85%–140%）调节，偏好仅存本地设备，不进入研究数据。

---

## 3. 数据采集与可回放性规范

> **工程底线**：UI 可以不断迭代重做，但缺失的研究上下文事后无法补齐。所有功能变更不得破坏断点重建能力。

### 3.1 必须持久化的数据（重建专家干预现场）
每次云端提交与运行必须保留以下状态链：
```text
S₀ (发言前 Spec 版本) → H₁ (专家消息 + 选区锚点 + 频道) → C₁ (可见上下文 + 模型 + Harness/Skill 版本 + 工具开关)
  → A₁ (模型研究输出 + 工具活动摘要) → Δ₁/D₁ (候选 Spec 提案与专家接受/拒绝决定) → S₁ (新 Spec 版本)
```
具体要求：
1. **不可变任务快照**：每次模型/验证任务在 Firestore `users/{digest}/runs/{id}` 中独立保存序列化请求、分支、模型、时间戳、状态、最终输出/反例与 Token 消耗。
2. **模型与知识溯源**：记录 `engine`（`codex` / `responses`）、`model`、Codex 版本、`skillHash`、工具活动（搜索来源 URL、命中文献数）以及运行中 `steer` 列表及其生效状态。
3. **试用工作区化名标识**：使用访问码的 SHA-256 摘要作为工作区标识，禁止将摘要导出为跨系统身份。另以获授权的化名支持未来 Personalization / Inter-expert / Cross-domain 迁移研究。
4. **无损分支溯源**：分支保留 `parent` 与 `forkAt`；回放统计时不得重复计算分支继承的历史消息。

### 3.2 严禁长期保存或上传的数据
- Subagent 内部对话、Lean 中间 tactic 试错轨迹、Shell 命令与完整编译日志。
- 模型内部思维链（reasoning traces）；Codex rollout checkpoint 仅保留经 `filterRollout` 过滤后的最小恢复状态。
- **未发送草稿（`drafts`）**：仅保存在本地内存/浏览器，严禁写入云端快照或导出 JSON。
- 公开访客（未登录本地模式）的任何输入与编辑，严禁发起上传请求。

---

## 4. 系统架构与云端运行规范

Forma 全部托管于 **Google Cloud（项目 `pl-theory-vooidtos`，香港区 `asia-east2`）**，模型推理走组内 **Sub2API** 网关。

```text
Browser (React + TS)
   │  静态资源 (Firebase Hosting, 仅 dist/)
   │  /api/** 反向代理
   ▼
forma-api (Cloud Run · forma/api) ──► Firestore (快照 / runs / invites / limits)
   │  ▲                                 Secret Manager (forma-model: base/key/model)
   │  │ Cloud Tasks 队列 `forma` (单次 opaque ticket)
   ├──┼──► forma-codex (私有 Cloud Run · forma/agent · Codex App Server + Tools)
   ├──┼──► forma-lean  (私有 Cloud Run · forma/lean-worker · Lean 4.36 沙箱)
   └──┴──► Sub2API 网关 (gpt-6.2-astra: 主对话/排版/纸面推导 · gpt-6.2-sol: Lean)
```

### 4.1 权限、安全与隔离红线
1. **服务最小权限**：`forma-lean` 与 `forma-codex` 必须保持 `--no-allow-unauthenticated`（仅允许 `forma-api` 服务账号调用）；`forma-lean` 严禁持有项目 IAM 角色或模型凭据；`forma-codex` 无 Firestore 权限，仅通过单次运行 `ticket` 向 `/bridge` 汇报进度并拉取 `steer`/`stop` 指令。
2. **数据与账号隔离**：每位参与者持有独立随机访问码（浏览器仅存内存，刷新即失效）；支持通过 `forma/infra/issue-invite.py` / `forma/infra/revoke-invite.py` 签发与撤销；跨账号访问返回 404/403。
3. **并发一致性**：云端工作区保存必须校验 `base === prev.revision`（乐观锁），版本冲突返回 HTTP 409，禁止静默覆盖。
4. **隐私与日志卫生**：服务端错误日志只记录错误类型与短错误码，**禁止打印研究正文、提示词或凭据**；`search_web` 工具严禁在公开查询词中泄露私有研究内容。
5. **部署范围约束**：前端仅发布 `forma/studio/dist`，API 和 Lean 分别从 `forma/api` 和 `forma/lean-worker` 构建，Codex 服务由 `forma/infra/deploy-agent.sh` 按清单打包，**严禁以仓库根目录作为构建/部署源**。

### 4.2 成本与配额边界（$40/月 Ultra 5x Credits）
- 所有 Cloud Run 服务保持 **最小实例数 = 0**，采用 Firestore 规避 Cloud SQL 固定月费。
- 维持应用层硬限制：单用户每日任务上限（100 jobs/UTC day）、工作区压缩体积上限（850 KB）、单次请求上下文上限（220 KB）、单次 Codex 工具调用与 Web Search 次数上限。
- 保持验证任务协议与执行器解耦，以便未来验证负载增长时，可平滑挂载组内常驻 Lean Worker 而无需重构平台。

---

## 5. 开发与发布检查清单

每次改动 `forma/studio/` 后、合并或部署前必须满足：
1. **在 `forma/studio/` 中完成本地测试**：
   - `npm test`（模型、项目流程、云端 API 与 Codex 契约单测）
   - `npm run build`（`tsc --noEmit` + Vite 生产构建）
   - 涉及交互改动时，运行 `CHROME_BIN="..." npm run test:browser` 及 `node tests/opening.mjs`
2. **线上安全回归**（涉及云端服务变更时）：
   - 验证私有服务匿名请求返回 403、跨账号读取返回 404、过期 `revision` 写入返回 409。
   - 验证未登录本地模式零上传请求、云端快照不包含 `drafts`。
3. **文档同步**：运维变更同步更新 [CLOUD.md](CLOUD.md)，用户流程变更同步更新 [Studio README](studio/README.md)。

---

## 6. 当前基线与后续演进路线

| 阶段 | 状态 | 范围 |
|---|---|---|
| **已落地基线** | ✅ 运行中 | 三栏工作台、中英文与字体偏好、v1/v2 引导式新建项目、选区批注、分支与版本 Diff、独立排版频道、Firebase Hosting + Cloud Run API + Firestore + 邀请访问码、Astra 纸面推导、Lean 4.36 单文件公理审计。 |
| **Codex 研究通道** | 已接入 | `forma/agent` 接入标准 Codex App Server（`thread/start、resume、fork`、`turn/steer、interrupt`、`pl-design` Skill、`search_web`、`search_literature`、`propose_spec` 提案预览与接受/拒绝）。 |
| **Studio 后续工作** | ⏳ 待实现 | ① 拆分 **Semantic 版本 `Sₙ` / Presentation 版本 `Pₘ`**，避免纯排版改动使验证失效；<br>② 完整验证状态机（`Conjectured` / `Tested` / `Paper proof` / `Mechanized` / `Refuted` / `Open` / `Stale` 失效检测）；<br>③ 项目级三档数据权限（`Private` / `Research opt-in` / `Shareable`）；<br>④ 按工作空间授权检索个人文献；<br>⑤ 面向大型演算的完整 Lake 项目级 Lean Worker（支持云端或组内常驻节点）。 |
| **暂缓（归属 `benchmark/dashboard/`）** | ⏸ 后置 | Skill 自动蒸馏演化、基于采集轨迹的断点回放与六组差分对照实验（待积累首批真实专家轨迹后启动）。 |
