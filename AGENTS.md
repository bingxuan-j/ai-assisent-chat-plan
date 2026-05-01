# AGENTS.md

## 项目概述

本项目是一个 Web 版 AI 聊天助手 MVP，目标是以尽可能低的实现复杂度，完成可用的聊天主流程：

- 基础问答
- 多轮上下文对话
- AI 流式回复
- 本地会话持久化
- Markdown 与代码高亮
- 角色切换
- 历史会话管理
- 本地参数配置

产品需求以 [PRD_AI_聊天助手.md](D:\ai训练师\coding\demo\PRD_AI_聊天助手.md) 为准，技术实现以 [tech_design_prd.md](D:\ai训练师\coding\demo\tech_design_prd.md) 为准。

## 当前阶段

当前阶段是 MVP 设计与实现期，优先级如下：

1. 先打通聊天主链路
2. 再完善会话管理与本地存储
3. 再补充 Markdown、代码高亮和异常处理
4. 最后处理体验优化和扩展能力预留

以下能力不属于当前 MVP 默认范围，除非用户明确要求，否则不要主动扩展：

- 用户登录/注册
- 云端同步
- 文件上传
- 多模态输入
- 联网搜索
- 团队协作
- 消息编辑与撤回

## 首选技术方案

如无用户明确要求，默认按以下方案实现：

- React 18
- TypeScript
- Vite 5
- Zustand
- Tailwind CSS
- `react-markdown`
- `remark-gfm`
- `rehype-highlight`
- 原生 `fetch`
- `localStorage`
- `dayjs`
- `nanoid`

默认采用纯前端 MVP 架构，直接对接 OpenAI 兼容接口。只有在以下情况下，才建议演进到后端代理模式：

- 第三方模型接口不支持浏览器 CORS
- 需要隐藏 API Key
- 需要统一鉴权、限流、审计或模型路由

## 产品与交互约束

- 布局参考 Web IM：左侧会话列表，右侧聊天区，底部输入框。
- 用户消息在右侧，AI 消息在左侧。
- 首次打开页面应能快速理解并开始提问。
- 输入框支持多行输入。
- 输入为空时禁止发送。
- AI 回复必须支持流式显示，不能等完整结果后一次性渲染。
- 页面刷新后必须恢复最近会话。
- 新会话默认不继承旧会话上下文。
- 清空当前对话必须带二次确认。

## 架构原则

- 优先简单直接，避免为未来需求过度设计。
- 所有会话状态与配置状态应集中管理，避免散落在组件内部。
- UI 组件负责展示，业务逻辑放入 store/service/utils。
- 本地存储读写统一封装，不在多个组件直接操作 `localStorage`。
- 与模型接口相关逻辑统一放在 `services/chatService` 一类模块中。
- 所有数据结构优先使用强类型定义。

## 推荐目录结构

在项目初始化后，优先使用以下结构：

```text
src/
  components/
    ChatWindow/
    Composer/
    MessageBubble/
    RoleSelector/
    SessionList/
    SettingsDrawer/
  pages/
    ChatPage/
  stores/
    sessionStore.ts
    configStore.ts
  services/
    chatService.ts
    storageService.ts
  constants/
    rolePresets.ts
    storageKeys.ts
  types/
    chat.ts
  utils/
    markdown.ts
    session.ts
  App.tsx
  main.tsx
```

如果实际代码结构已经存在，优先遵循仓库现有结构，而不是强行重排。

## 核心数据模型

实现时至少保持以下概念稳定：

```ts
type MessageRole = 'system' | 'user' | 'assistant';

type MessageStatus =
  | 'pending'
  | 'streaming'
  | 'done'
  | 'interrupted'
  | 'error';

type RolePresetKey =
  | 'general'
  | 'translator'
  | 'coder'
  | 'copywriter'
  | 'scriptwriter';
```

### 会话对象

- `sessionId`
- `title`
- `rolePreset`
- `createdAt`
- `updatedAt`
- `messageCount`
- `messages`

### 消息对象

- `messageId`
- `sessionId`
- `role`
- `content`
- `status`
- `createdAt`
- `updatedAt`
- `errorMessage` 可选

### 配置对象

- `apiKey`
- `baseUrl`
- `model`
- `temperature`
- `lastSelectedSessionId`
- `defaultRolePreset`

## API 约定

默认使用 OpenAI 兼容聊天接口：

- `POST {baseUrl}/chat/completions`
- Header 包含 `Authorization: Bearer {apiKey}`
- 请求体包含 `model`、`temperature`、`stream`、`messages`

发送请求前遵循以下规则：

1. 第一条消息为当前角色预设对应的 `system prompt`
2. 其后追加当前会话历史消息
3. 只传 `user` 和 `assistant` 正式消息
4. 过滤空消息和无效占位消息
5. 当上下文过长时，只保留最近若干条消息

推荐的 MVP 上下文策略：

- 保留 `system prompt`
- 保留最近 20 条消息

## 流式响应约定

- 必须支持基于 SSE 风格 `data:` 数据流的增量解析
- 收到 chunk 时立即更新当前 assistant 消息内容
- 消息生成完成后状态更新为 `done`
- 如果流式中断，保留已生成内容并标记为 `interrupted`
- 如果请求失败，保留错误态并提示用户

不要把流式结果先缓存在临时变量直到结束再一次性写入 UI。

## 本地持久化约定

- 所有会话和配置默认保存在浏览器本地
- 优先使用单一存储根对象，例如 `ai-chat-assistant.app-data`
- 读写操作统一通过 `storageService` 封装
- 流式更新期间应做节流写入，避免频繁刷盘
- 页面启动时应自动恢复：
  - 会话列表
  - 配置
  - 最近一次选中的会话

额外要求：

- 如果页面在流式中刷新，恢复后要把 `streaming` 状态转成 `interrupted`
- 不能让用户误以为未完成消息已经完整结束

## Markdown 渲染约定

- AI 消息支持 Markdown
- 支持标题、列表、引用、链接、表格
- 支持 fenced code block
- 支持代码高亮
- 长代码块需要横向滚动，不能撑坏布局
- 外链应新窗口打开，并添加安全属性

## 安全边界

当前 MVP 默认是纯前端方案，必须明确以下事实：

- API Key 仅保存在用户本地浏览器中
- 纯前端模式下，浏览器将直接请求模型服务
- 如果模型平台不支持 CORS，前端直连方案不可用

因此实现时需要注意：

- API Key 输入框默认掩码显示
- 不在日志、错误提示或 URL 中输出明文 API Key
- 若后续引入后端代理，优先把模型调用与密钥管理迁到服务端

## 实现优先级

除非用户另有要求，开发顺序建议为：

1. 页面基础布局
2. `sessionStore` 与 `configStore`
3. 输入发送与用户消息渲染
4. AI 流式调用与 assistant 消息渲染
5. `localStorage` 持久化与刷新恢复
6. 会话切换/新建/清空
7. Markdown 渲染与代码高亮
8. 异常态与边界处理

## 代码风格

- 默认使用 TypeScript 严格类型。
- 优先小而清晰的函数，不要堆叠超长组件。
- 展示组件尽量无副作用。
- 避免把 API 请求、状态更新、存储写入混在一个 UI 组件中。
- 命名优先语义清晰，例如 `appendAssistantChunk`、`validateConfig`、`buildApiMessages`。
- 新增注释应简短，只解释不明显的设计意图。

## 状态管理建议

- `sessionStore` 负责：
  - 会话列表
  - 当前活动会话
  - 新建/切换/清空会话
  - 消息写入与流式更新

- `configStore` 负责：
  - API Key
  - Base URL
  - Model
  - Temperature
  - 默认角色
  - 配置校验

不要把配置状态散落在多个表单组件本地 state 中作为唯一数据源。

## 异常处理要求

以下情况必须有明确反馈：

- 未填写 API Key、Base URL 或 Model 就发送
- 接口返回 4xx/5xx
- 网络超时或断开
- 流式返回中途断开
- 本地存储失败

处理原则：

- 不要静默失败
- 不要吞掉错误
- 尽量保留已生成内容
- 保证页面仍可继续使用

## 测试重点

如果项目引入测试，优先覆盖以下内容：

- 会话标题生成
- 配置校验
- 本地存储读写
- 流式分片解析
- 刷新恢复
- 会话切换
- 清空当前对话

## 完成标准

一次实现完成后，至少应自查以下内容：

- 发送消息后，用户消息立即显示在右侧
- AI 消息可流式增量显示
- 同一会话可连续追问并携带上下文
- 刷新后可以恢复最近会话
- 历史会话可查看与切换
- 新会话不继承旧上下文
- 清空对话有确认步骤
- Markdown 和代码块渲染正常
- 配置修改后可持久化
- 配置缺失和接口异常时有清晰提示

## 给后续 Agent 的工作方式建议

- 开工前先读本文件，再看 PRD 和技术设计文档。
- 若需求与本文件冲突，以用户最新指令优先，其次是 PRD，再其次是技术设计文档。
- 修改实现时优先保持 MVP 边界，不主动扩大需求范围。
- 如果只是补齐局部能力，优先沿用已有模式，不要做无必要的大重构。
- 如果发现纯前端方案无法满足目标，例如遇到跨域或密钥安全问题，应明确指出，并建议切换到 BFF 代理模式。
