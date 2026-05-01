# AI Chat Assistant

一个基于 React + TypeScript + Vite 的 Web 版 AI 聊天助手 MVP，当前实现聚焦聊天主链路、流式回复、本地会话持久化，以及后端代理模式下的模型调用。

## 功能特性

- 多轮对话与历史会话管理
- AI 流式输出
- Markdown 渲染与代码高亮
- 角色切换
- 本地会话持久化与刷新恢复
- 流式中断恢复为 `interrupted` 状态
- 前后端分离的本地开发模式
- 服务端代理 DeepSeek 兼容接口

## 当前实现

当前项目已经从“前端直接请求模型”调整为“前端调用本地后端代理”：

- 前端地址：`http://127.0.0.1:4174`
- 后端地址：`http://127.0.0.1:8787`
- 前端不再展示 API 设置入口
- API Key 由后端环境变量管理

## 技术栈

- React 19
- TypeScript
- Vite 8
- Zustand
- Tailwind CSS 4
- `react-markdown`
- `remark-gfm`
- `rehype-highlight`
- Vitest
- Node.js 原生 HTTP 服务

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`，并填写你的 DeepSeek API Key：

```env
DEEPSEEK_API_KEY=sk-your-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-flash
DEEPSEEK_TEMPERATURE=0.7
```

说明：

- `DEEPSEEK_API_KEY` 必填
- `DEEPSEEK_BASE_URL` 默认是 `https://api.deepseek.com`
- `DEEPSEEK_MODEL` 默认是 `deepseek-v4-flash`
- `DEEPSEEK_TEMPERATURE` 默认是 `0.7`

### 3. 启动本地服务

```bash
npm run dev
```

这会同时启动：

- 前端开发服务：`4174`
- 本地后端代理：`8787`

如果需要分开启动：

```bash
npm run dev:server
npm run dev:client
```

## 常用命令

```bash
npm run dev
npm run build
npm run preview
npm run test:run
```

说明：

- `npm run dev`：同时启动前端和后端
- `npm run build`：构建前端产物
- `npm run preview`：使用本地 Node 服务预览构建结果
- `npm run test:run`：运行测试

## 项目结构

```text
src/
  components/
  constants/
  pages/
  services/
  stores/
  styles/
  types/
  utils/
server/
  index.mjs
scripts/
  dev.mjs
  preview.mjs
```

目录职责：

- `src/components`：UI 组件
- `src/pages`：页面级组件
- `src/stores`：Zustand 状态管理
- `src/services`：聊天请求与本地存储封装
- `src/constants`：角色预设等常量
- `src/utils`：消息组装与会话辅助函数
- `server/index.mjs`：本地后端代理与静态资源服务
- `scripts/dev.mjs`：本地联动启动脚本

## 请求链路

当前聊天调用流程如下：

1. 前端整理 system prompt 与最近上下文消息
2. 前端请求 `/api/chat/completions`
3. 本地后端读取环境变量中的 DeepSeek 配置
4. 后端转发到 DeepSeek 兼容接口
5. 后端将 SSE 风格流式响应回传给前端
6. 前端按 chunk 增量渲染 assistant 消息

## 测试与质量

当前已覆盖的重点包括：

- 流式分片解析
- 本地存储恢复
- 中断消息恢复
- 会话标题生成
- 会话状态更新

执行：

```bash
npm run test:run
```

## 注意事项

- `.env.local` 不应提交到仓库
- 如果 `4174` 或 `8787` 被占用，启动会失败
- 如果未配置 `DEEPSEEK_API_KEY`，前端发送消息时会收到后端配置错误提示
- 当前为 MVP，未包含登录、云同步、文件上传、多模态等扩展能力

## 参考文档

- [PRD_AI_聊天助手.md](./PRD_AI_聊天助手.md)
- [tech_design_prd.md](./tech_design_prd.md)
- [AGENTS.md](./AGENTS.md)
