# AI 聊天助手技术设计文档

## 1. 文档目标

本文档基于 [PRD_AI_聊天助手.md](D:\ai训练师\coding\demo\PRD_AI_聊天助手.md) 输出 AI 聊天助手 MVP 的技术实现方案，覆盖：

- 技术栈选型
- 系统架构设计
- 核心数据结构
- AI API 调用方案
- 流式响应处理
- 本地持久化设计
- 异常处理与边界策略
- 非功能与扩展设计

## 2. 设计原则

- MVP 优先：先满足基础聊天、多轮上下文、流式响应、本地会话管理。
- 前端优先落地：首版以纯前端 Web 为主，降低开发和部署复杂度。
- 兼容 OpenAI 风格接口：方便接入 OpenAI 或兼容协议的第三方模型服务。
- 本地优先：会话与配置默认保存在浏览器本地，不依赖账号体系。
- 可扩展：后续可平滑增加后端代理、多模态、云同步、RAG 等能力。

## 3. 技术栈

## 3.1 前端技术栈

- 框架：React 18 + TypeScript
- 构建工具：Vite 5
- 状态管理：Zustand
- UI 组件：Ant Design 或基于 Radix UI 的轻量组件封装
- 样式方案：Tailwind CSS
- Markdown 渲染：`react-markdown`
- Markdown 扩展：`remark-gfm`
- 代码高亮：`rehype-highlight`
- 本地存储：`localStorage`
- 时间处理：`dayjs`
- 唯一 ID：`nanoid`
- HTTP 请求：原生 `fetch`

选择理由：

- React + Vite 适合单页聊天应用，开发效率高，生态成熟。
- Zustand 足够轻量，适合会话、配置、流式状态管理。
- `react-markdown` + `remark-gfm` 能较好覆盖 Markdown、表格、代码块需求。
- 纯前端实现可快速验证 MVP。

## 3.2 可选后端技术栈

MVP 默认不强依赖后端，但建议预留 BFF 层演进方案：

- Node.js 20
- NestJS 或 Express
- SSE/流式转发
- Redis 或数据库作为未来云同步存储

适用场景：

- 模型供应商不支持浏览器跨域请求
- 不希望 API Key 暴露在浏览器请求中
- 需要统一鉴权、审计、限流、模型路由

## 4. 总体架构

## 4.1 MVP 架构

```text
+-----------------------+
|     Browser Client    |
|-----------------------|
| React UI              |
| Session Store         |
| Config Store          |
| Chat Service          |
| Markdown Renderer     |
| localStorage Adapter  |
+----------+------------+
           |
           | HTTPS (OpenAI-compatible API)
           v
+-----------------------+
|   Model Provider API  |
| OpenAI / Compatible   |
+-----------------------+
```

## 4.2 模块划分

前端建议按以下模块组织：

- `pages/ChatPage`：聊天页整体布局
- `components/SessionList`：左侧会话列表
- `components/ChatWindow`：消息区
- `components/MessageBubble`：单条消息渲染
- `components/Composer`：输入区
- `components/SettingsDrawer`：参数配置面板
- `components/RoleSelector`：角色选择器
- `stores/sessionStore`：会话状态
- `stores/configStore`：配置状态
- `services/chatService`：AI 请求与流式消费
- `services/storageService`：本地持久化
- `utils/markdown`：Markdown 渲染配置
- `utils/session`：标题生成、消息组装、状态计算

## 5. 功能架构设计

## 5.1 功能清单与实现映射

| PRD 功能 | 技术实现 |
|---|---|
| 基础问答 | 输入消息后调用聊天接口，写入会话消息流 |
| 多轮上下文 | 当前会话全部消息或裁剪后的消息作为上下文传入模型 |
| 流式输出 | 使用 `fetch + ReadableStream` 消费服务端流 |
| 本地保存聊天记录 | `localStorage` 持久化会话和配置 |
| 清空当前对话 | 清空当前会话消息数组或创建新会话替代 |
| Markdown + 代码高亮 | `react-markdown + remark-gfm + rehype-highlight` |
| 角色设定 | 角色映射系统提示词，保存在会话级别 |
| 历史会话与切换 | Zustand 管理会话列表，点击切换活动会话 |
| 参数配置 | 设置面板维护模型、温度、API Key、Base URL |

## 6. 核心页面设计

## 6.1 布局结构

- 左侧边栏：历史会话列表、新建会话按钮
- 顶部区域：当前会话标题、角色选择、设置入口
- 中间主区域：消息流、空态、加载状态
- 底部输入区：多行输入框、发送按钮

## 6.2 交互状态

- 初始空态：展示欢迎语和示例提问
- 发送中：禁用重复发送或允许排队发送
- 流式中：AI 消息实时增长，状态显示“生成中”
- 异常中断：消息保留，状态标记为 `interrupted` 或 `error`
- 无配置：在发送前弹出配置提示

## 7. 数据结构设计

## 7.1 TypeScript 类型定义

```ts
export type MessageRole = 'system' | 'user' | 'assistant';

export type MessageStatus =
  | 'pending'
  | 'streaming'
  | 'done'
  | 'interrupted'
  | 'error';

export type RolePresetKey =
  | 'general'
  | 'translator'
  | 'coder'
  | 'copywriter'
  | 'scriptwriter';

export interface ChatMessage {
  messageId: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  sessionId: string;
  title: string;
  rolePreset: RolePresetKey;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  messages: ChatMessage[];
}

export interface ChatConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  lastSelectedSessionId?: string;
  defaultRolePreset: RolePresetKey;
}

export interface AppStorageSchema {
  version: '1.0.0';
  sessions: ChatSession[];
  config: ChatConfig;
}
```

## 7.2 角色预设结构

```ts
export interface RolePreset {
  key: RolePresetKey;
  label: string;
  systemPrompt: string;
  description: string;
}
```

示例：

- `general`：通用问答
- `translator`：翻译与润色
- `coder`：代码解释与示例生成

## 7.3 本地存储 Key 设计

```ts
const STORAGE_KEYS = {
  APP_DATA: 'ai-chat-assistant.app-data',
};
```

说明：

- 使用单一根对象存储，便于版本迁移。
- 后续升级可通过 `version` 做 schema migration。

## 8. 状态管理设计

## 8.1 sessionStore

职责：

- 维护会话列表
- 维护当前选中会话 ID
- 新建/删除/清空/切换会话
- 写入消息
- 更新消息流式内容
- 持久化同步

建议状态：

```ts
interface SessionState {
  sessions: ChatSession[];
  activeSessionId?: string;
  isStreaming: boolean;
  createSession: (rolePreset?: RolePresetKey) => string;
  switchSession: (sessionId: string) => void;
  clearSession: (sessionId: string) => void;
  appendUserMessage: (sessionId: string, content: string) => string;
  createAssistantPlaceholder: (sessionId: string) => string;
  appendAssistantChunk: (sessionId: string, messageId: string, chunk: string) => void;
  finishAssistantMessage: (sessionId: string, messageId: string) => void;
  failAssistantMessage: (sessionId: string, messageId: string, error: string) => void;
  restoreFromStorage: () => void;
}
```

## 8.2 configStore

职责：

- 保存 API 配置
- 管理默认角色
- 控制设置抽屉开关

建议状态：

```ts
interface ConfigState {
  config: ChatConfig;
  updateConfig: (patch: Partial<ChatConfig>) => void;
  validateConfig: () => { valid: boolean; reason?: string };
}
```

## 9. API 设计

## 9.1 接口协议选择

MVP 使用 OpenAI 兼容聊天接口：

- Endpoint：`POST {baseUrl}/chat/completions`
- Content-Type：`application/json`
- Authorization：`Bearer {apiKey}`

兼容以下类型服务：

- OpenAI
- Azure OpenAI 兼容网关
- One API / New API 等兼容代理
- 支持 OpenAI Chat Completions 协议的模型平台

## 9.2 请求参数

```json
{
  "model": "gpt-4o-mini",
  "temperature": 0.7,
  "stream": true,
  "messages": [
    {
      "role": "system",
      "content": "你是一个专业、简洁的代码助手。"
    },
    {
      "role": "user",
      "content": "帮我解释一下快速排序。"
    }
  ]
}
```

## 9.3 请求消息组装规则

发送前需构造 `messages`：

1. 第一条插入角色预设对应的 `system prompt`
2. 追加当前会话内历史消息
3. 仅传递 `role in [user, assistant]` 的正式消息
4. 过滤空消息、错误占位消息
5. 如上下文过长，按 token 预算做裁剪

示例组装逻辑：

```ts
function buildApiMessages(session: ChatSession, rolePreset: RolePreset): Array<{ role: string; content: string }> {
  const systemMessage = {
    role: 'system',
    content: rolePreset.systemPrompt,
  };

  const history = session.messages
    .filter((msg) => ['user', 'assistant'].includes(msg.role))
    .filter((msg) => msg.content.trim().length > 0)
    .map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

  return [systemMessage, ...history];
}
```

## 9.4 流式响应格式

若接入 OpenAI 风格 SSE 流，服务端典型返回如下：

```text
data: {"id":"...","choices":[{"delta":{"content":"你好"},"index":0}]}

data: {"id":"...","choices":[{"delta":{"content":"，有什么可以帮你？"},"index":0}]}

data: [DONE]
```

## 9.5 流式消费实现

前端使用 `fetch` 获取响应体，并通过 `ReadableStream` 分段读取。

关键步骤：

1. 创建 assistant 占位消息，状态设为 `streaming`
2. 调用聊天接口并读取字节流
3. 逐段解析 `data:` 行
4. 提取 `delta.content`
5. 增量拼接到当前 assistant 消息
6. 收到 `[DONE]` 后将状态改为 `done`
7. 若中断或异常，则保留已生成内容并标记状态

示例伪代码：

```ts
async function streamChat(params: ChatRequestParams) {
  const response = await fetch(`${params.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(params.payload),
  });

  if (!response.ok || !response.body) {
    throw new Error(`Request failed: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const data = trimmed.replace(/^data:\s*/, '');
      if (data === '[DONE]') return;

      const json = JSON.parse(data);
      const chunk = json.choices?.[0]?.delta?.content ?? '';
      if (chunk) {
        params.onChunk(chunk);
      }
    }
  }
}
```

## 10. 关键业务流程

## 10.1 首次发送流程

```text
用户输入消息
  -> 校验配置
  -> 若无活动会话则创建会话
  -> 写入用户消息
  -> 创建 assistant 占位消息
  -> 组装上下文请求
  -> 调用 AI 流式接口
  -> 持续写入 chunk
  -> 完成后更新状态 done
  -> 同步 localStorage
```

## 10.2 会话切换流程

```text
点击左侧会话
  -> 更新 activeSessionId
  -> 渲染目标会话 messages
  -> 记录 lastSelectedSessionId
  -> 持久化
```

## 10.3 清空当前对话流程

```text
点击清空
  -> 二次确认
  -> 清空 messages
  -> 重置 title/messageCount
  -> 更新 updatedAt
  -> 持久化
```

## 11. 会话标题生成策略

建议使用首条用户消息自动生成标题：

- 截取前 20 到 30 个字符
- 去除换行和多余空格
- 如果为空，使用“新会话”

示例：

```ts
function buildSessionTitle(firstUserMessage: string): string {
  const normalized = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) return '新会话';
  return normalized.slice(0, 30);
}
```

## 12. 本地持久化设计

## 12.1 持久化策略

- 初始化时从 `localStorage` 读取全量数据
- 每次会话或配置变更后做节流写入
- 建议 300ms 到 500ms 合并写，避免高频 chunk 导致卡顿

## 12.2 存储时机

- 新建会话后
- 切换会话后
- 发送用户消息后
- 每次流式 chunk 到达后可先更新内存，按节流频率刷盘
- 流式完成/失败后
- 修改设置后

## 12.3 恢复策略

页面启动时：

1. 尝试读取本地数据
2. 校验 schema 版本
3. 恢复会话列表和配置
4. 恢复 `lastSelectedSessionId`
5. 若找不到目标会话，则选择最新会话
6. 若没有任何会话，则展示空态页

## 12.4 未完成消息恢复

如果页面在流式中刷新：

- 恢复消息内容
- 将 `streaming` 状态统一转为 `interrupted`
- UI 显示“回答已中断，可重新提问”

这样能避免用户误判消息已完整结束。

## 13. Markdown 渲染设计

## 13.1 渲染链路

```text
assistant content
  -> react-markdown
  -> remark-gfm
  -> rehype-highlight
  -> custom code block renderer
```

## 13.2 渲染要求

- 支持标题、列表、引用、表格、链接
- 支持 fenced code block
- 代码块区域横向滚动
- 长单词自动换行或溢出滚动
- 外链默认新窗口打开并添加安全属性

示例：

```tsx
<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[rehypeHighlight]}
  components={{
    a: ({ ...props }) => <a target="_blank" rel="noreferrer" {...props} />,
    code: CodeBlock,
  }}
>
  {content}
</ReactMarkdown>
```

## 14. 安全设计

## 14.1 MVP 安全边界

由于 PRD 明确要求本地保存配置，且 MVP 可不引入后端，因此需明确以下边界：

- API Key 保存在浏览器本地，存在本机暴露风险
- 浏览器会直接请求第三方模型接口
- 供应商接口必须支持 CORS，否则纯前端无法调用

## 14.2 降低风险措施

- API Key 输入框默认掩码显示
- 设置面板提供“显示/隐藏 Key”
- 不将 API Key 写入 URL、日志或错误弹窗明文
- 刷新恢复后仅回填掩码态
- 文档中明确建议生产环境切换为后端代理模式

## 14.3 后续推荐方案

生产版建议接入 BFF：

- 前端只请求自有后端
- 后端安全存储平台密钥
- 后端统一转发模型请求与流式响应

## 15. 异常处理设计

## 15.1 配置缺失

触发条件：

- `apiKey` 为空
- `baseUrl` 为空
- `model` 为空

处理方式：

- 阻止发送
- 弹出设置面板
- 显示明确提示，如“请先配置 API Key 和接口地址”

## 15.2 接口报错

触发条件：

- HTTP 4xx/5xx
- 超时
- 网络断开

处理方式：

- assistant 占位消息状态置为 `error`
- 保留错误提示，如“请求失败，请检查模型配置或网络连接”
- 允许用户继续提问

## 15.3 流式中断

触发条件：

- SSE 半路断开
- 用户刷新页面
- 浏览器终止请求

处理方式：

- 保留已生成内容
- 消息状态置为 `interrupted`
- UI 提示“生成已中断”

## 15.4 本地存储失败

触发条件：

- `localStorage` 空间不足
- 浏览器隐私模式限制
- 读写 JSON 解析失败

处理方式：

- 兜底提示“本地保存失败，刷新后记录可能丢失”
- 保持内存态继续可用
- 捕获异常，避免页面崩溃

## 16. 性能设计

## 16.1 渲染性能

- 消息列表使用分区渲染，避免每次 chunk 全量重绘
- 将正在流式更新的消息单独维护，减少列表 diff 成本
- 本地存储写入做节流

## 16.2 上下文控制

MVP 可先使用“当前会话全量消息”作为上下文；当消息较多时引入裁剪策略：

- 保留 `system prompt`
- 保留最近 N 轮对话
- 或按字符数 / token 数近似裁剪

推荐初版：

- 保留最近 20 条消息
- 超出部分丢弃最旧消息

## 16.3 会话列表性能

当历史会话较多：

- 会话列表按 `updatedAt` 倒序
- 标题预先计算并持久化
- 超过 200 条后可考虑虚拟列表

## 17. 目录结构建议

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

## 18. 测试设计

## 18.1 单元测试

- 会话标题生成
- 消息状态转换
- 配置校验
- 本地存储读写
- 流式分片解析

推荐工具：

- Vitest
- React Testing Library

## 18.2 集成测试

- 首次发送消息
- 流式消息逐步渲染
- 刷新后会话恢复
- 会话切换
- 清空当前对话

## 18.3 验收映射

PRD 的 10 条验收标准均可映射为自动化或手工测试用例，重点覆盖：

- 发送链路
- 流式链路
- 恢复链路
- 配置链路
- 异常链路

## 19. 版本演进建议

## 19.1 V1.0 MVP

- 纯前端
- 本地存储
- OpenAI 兼容接口
- 单角色提示词 + 多会话

## 19.2 V1.1

- 停止生成
- 重新生成
- 会话重命名
- 消息复制

## 19.3 V1.2

- 后端代理模式
- 云端同步
- 登录体系
- 会话搜索

## 19.4 V2.0

- 文件上传
- 多模态输入
- 知识库问答
- 插件/工具调用

## 20. 实施结论

该 PRD 对应的 MVP 最适合采用“React + TypeScript + Zustand + localStorage + OpenAI 兼容流式接口”的纯前端方案。该方案实现简单、验证速度快，能够覆盖聊天、会话管理、配置管理、Markdown 渲染和流式响应等核心需求。

需要特别说明的是，纯前端方案仅适合 MVP 或个人部署场景；如果面向生产用户，建议尽快演进到“前端 + BFF 代理”的安全架构，以降低 API Key 暴露和跨域兼容问题。
