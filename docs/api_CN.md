# API 参考

[English](./api.md) | **中文**

## WebSocket 协议

组件之间通过 **WebSocket** 传输 **JSON** 消息。

### 连接地址

| 组件 | URL 模式 | 示例 |
|------|----------|------|
| PC 代理 | `ws://host:port/pc?sessionId={id}` | `ws://localhost:8080/pc?sessionId=agent-001` |
| 移动端 | `ws://host:port/mobile?sessionId={id}` | `ws://localhost:8080/mobile?sessionId=mobile-001` |

> 连接时若 URL 包含 `/pc` 或 `/agent` 则识别为 PC 代理，否则为移动端（`relay-server/src/server.ts`）。认证前会收到 `registered` 类型的欢迎消息。

> 中继服务**仅提供 WebSocket**，无 HTTP `/health` 接口。

## 消息类型

### 基础结构

所有消息均包含以下字段：

```typescript
interface BaseMessage {
  id: string;        // 唯一消息 ID（建议 UUID）
  type: string;      // 消息类型
  timestamp: number; // Unix 时间戳（毫秒）
}
```

### 认证

#### AUTH_REQUEST

客户端连接后发送，用于认证。

```typescript
interface AuthRequestMessage extends BaseMessage {
  type: 'auth_request';
  connectionType: 'pc_agent' | 'mobile_client';
  token: string;           // 认证 Token
  sessionId: string;       // 会话 ID
  agentName?: string;      // 显示名称（仅 PC 代理）
}
```

#### AUTH_RESPONSE

服务端认证结果。

```typescript
interface AuthResponseMessage extends BaseMessage {
  type: 'auth_response';
  success: boolean;        // 是否成功
  connectionId?: string;   // 分配的连接 ID
  error?: string;          // 失败原因
}
```

### 命令

#### COMMAND

移动端发往 PC 代理执行命令。

```typescript
interface CommandMessage extends BaseMessage {
  type: 'command';
  sessionId: string;       // 目标会话
  targetAgentId: string;   // 目标代理连接 ID
  payload: {
    action: 'execute' | 'cancel' | 'status';
    prompt?: string;       // 用户输入（execute 时）
    options?: object;      // 附加选项
  };
}
```

### 结果

#### RESULT

PC 代理返回的命令结果。

```typescript
interface ResultMessage extends BaseMessage {
  type: 'result';
  sessionId: string;
  payload: {
    status: 'success' | 'error' | 'partial';
    data?: any;
    error?: string;
  };
}
```

#### STREAM_CHUNK

流式输出片段。

```typescript
interface StreamChunkMessage extends BaseMessage {
  type: 'stream_chunk';
  sessionId: string;
  chunk: string;           // 文本片段
  chunkIndex: number;      // 序号
}
```

#### STREAM_END

流式输出结束。

```typescript
interface StreamEndMessage extends BaseMessage {
  type: 'stream_end';
  sessionId: string;
}
```

### 心跳

#### PING / PONG

服务端发送 `ping`，客户端回复 `pong`，用于保活。

```typescript
interface PingMessage extends BaseMessage {
  type: 'ping';
}

interface PongMessage extends BaseMessage {
  type: 'pong';
}
```

### 错误

#### ERROR

```typescript
interface ErrorMessage extends BaseMessage {
  type: 'error';
  requestId?: string;
  error: string;
}
```

---

## 环境变量

### 中继服务器（relay-server）

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `RELAY_HOST` | 否 | `0.0.0.0` | 监听地址 |
| `RELAY_PORT` | 否 | `8080` | 监听端口 |
| `RELAY_AUTH_TOKEN` | **是** | - | 认证 Token（客户端须一致） |
| `RELAY_HEARTBEAT_INTERVAL` | 否 | `30000` | 心跳间隔（毫秒） |
| `RELAY_CONNECTION_TIMEOUT` | 否 | `300000` | 连接超时（毫秒） |
| `RELAY_MAX_MESSAGE_SIZE` | 否 | `1048576` | 最大消息大小（字节） |
| `RELAY_DEBUG` | 否 | `false` | 调试日志 |

### PC 代理（pc-agent）

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `RELAY_URL` | **是** | - | 中继 WebSocket 地址 |
| `AUTH_TOKEN` | **是** | - | 与中继一致的 Token |
| `SESSION_ID` | **是** | - | 本代理唯一会话 ID |
| `AGENT_NAME` | 否 | `My OpenCode Agent` | 显示名称 |
| `RECONNECT_INTERVAL` | 否 | `5000` | 重连间隔（毫秒） |
| `MAX_RECONNECT_ATTEMPTS` | 否 | `0` | 最大重连次数（0=无限） |
| `WORK_DIR` | 否 | `.` | OpenCode 工作目录 |
| `DEBUG` | 否 | `false` | 调试日志 |

### 移动端 Web（mobile-web）

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `VITE_RELAY_URL` | 否 | `ws://localhost:8080` | 中继 WebSocket 地址 |
| `VITE_AUTH_TOKEN` | 否 | - | 认证 Token |
| `VITE_SESSION_ID` | 否 | 自动生成 | 移动端会话 ID |
| `VITE_DEBUG` | 否 | `false` | 调试日志 |

> Vite 仅在**构建时**注入 `VITE_*` 变量；修改 `.env` 后需重新 `npm run build` 或重启 `npm run dev`。

---

## WebSocket 关闭码

| 代码 | 说明 |
|------|------|
| 1000 | 正常关闭 |
| 1001 | 服务端关闭 |
| 1008 | 认证失败或策略违规 |

---

## 限流说明

当前版本**未内置**消息限流。生产环境建议：

- 按连接限制消息频率
- 按 IP 限制连接数
- 在 Nginx 等反向代理层配置限流
