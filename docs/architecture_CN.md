# 架构设计

[English](./architecture.md) | **中文**

## 概述

OpenCode Remote 是一套模块化、可插拔的系统，让移动设备能够远程访问运行在 PC 上的 OpenCode AI 编程助手。整体采用客户端—服务端模型，由部署在云端的**中继服务器**在移动端与 PC 端之间转发消息。

## 系统组件

### 1. 中继服务器（Relay Server）

中继服务器是核心消息枢纽，负责 PC 代理与移动端之间的通信。

**职责：**

- 接受 PC 代理与移动端 Web 的 WebSocket 连接
- 基于 Token 进行连接认证
- 在 PC 代理与移动端之间路由消息
- 管理连接生命周期与断线重连
- 通过心跳机制监控连接健康状态

**技术栈：**

- Node.js + TypeScript
- WebSocket（`ws` 库）
- EventEmitter 处理内部事件

**核心类：**

| 类名 | 说明 |
|------|------|
| `RelayServer` | 主服务类，协调各子模块 |
| `ConnectionManager` | 跟踪与管理所有活跃连接 |
| `MessageRouter` | 在连接之间路由消息 |
| `AuthHandler` | 认证逻辑 |

### 2. PC 端代理（PC Agent）

PC 代理运行在用户电脑上，与 OpenCode 集成，提供远程访问能力。

**职责：**

- 连接中继服务器并保持长连接
- 接收来自移动端的命令并转发给 OpenCode 执行
- 将执行结果（含流式输出）回传给移动端
- 自动处理断线重连

**技术栈：**

- Node.js + TypeScript
- WebSocket 客户端
- OpenCode 插件体系

**核心类：**

| 类名 | 说明 |
|------|------|
| `OpenCodePlugin` | 与 OpenCode 集成的主插件类 |
| `RelayClient` | 与中继服务器通信的 WebSocket 客户端 |

### 3. 移动端 Web（Mobile Web）

为手机浏览器提供响应式界面，用于与 OpenCode 助手交互。

**职责：**

- 通过 WebSocket 连接中继服务器
- 提供对话式界面发送 Prompt
- 展示代理返回的流式响应
- 显示连接状态并处理重连

**技术栈：**

- React 18 + TypeScript
- Vite 构建
- 浏览器 WebSocket API

**核心模块：**

| 模块 | 说明 |
|------|------|
| `App` | 主应用组件 |
| `WebSocketService` | WebSocket 通信封装 |

## 数据流

### 命令执行流程

```
移动端                     中继服务器                    PC 代理
   │                           │                           │
   │─── Command（prompt）─────▶│                           │
   │                           │─── 转发 Command ─────────▶│
   │                           │                           │
   │                           │                           │─── 执行 ───▶ OpenCode
   │                           │                           │
   │                           │◀─── Stream Chunk ─────────│
   │◀─── Stream Chunk ─────────│                           │
   │                           │                           │
   │                           │◀─── Stream End ───────────│
   │◀─── Stream End ───────────│                           │
```

### 连接生命周期

1. 客户端发起 WebSocket 连接
2. 服务器接受连接并分配 `connectionId`
3. 客户端发送 `AUTH_REQUEST`（携带 Token）
4. 服务器校验 Token 并返回 `AUTH_RESPONSE`
5. 认证通过后，双方可收发业务消息
6. 心跳（PING/PONG）维持连接
7. 断线后客户端按配置自动重连

## 安全模型

### 认证

- 所有连接使用共享 Token 认证（可扩展为每用户独立 Token）
- Token 须保密，生产环境应使用 WSS 传输

### 连接安全

- 生产环境使用 WSS（WebSocket over TLS）
- 未认证连接不得处理业务消息
- 对空闲连接实施超时断开

### 消息安全

- 限制单条消息大小，防止滥用
- 对所有入站消息做结构校验
- 不同移动端会话之间隔离

## 可扩展性

### 水平扩展

中继服务器可通过以下方式水平扩展：

- 负载均衡分发 WebSocket 连接（需会话粘性）
- 使用 Redis / RabbitMQ 等做跨实例消息同步

### 连接限制

- 可配置单实例最大连接数
- 定期清理僵死连接

## 插件与扩展

### PC 代理插件架构

- 可新增命令处理器
- 可对接不同 AI 提供方
- 可自定义消息处理逻辑

### 自定义消息类型

1. 在 `types.ts` 的 `MessageType` 枚举中新增类型
2. 在 `MessageRouter` 中注册处理分支
3. 在 PC 代理与移动端实现对应收发逻辑

## 配置说明

各组件通过环境变量配置：

| 组件 | 配置文件 | 主要变量 |
|------|----------|----------|
| 中继服务器 | `relay-server/.env` | `RELAY_PORT`、`RELAY_AUTH_TOKEN` |
| PC 代理 | `pc-agent/.env` | `RELAY_URL`、`AUTH_TOKEN`、`SESSION_ID` |
| 移动端 Web | `mobile-web/.env` | `VITE_RELAY_URL`、`VITE_AUTH_TOKEN` |

完整变量说明见 [API 参考（中文）](./api_CN.md)。

## 部署方式

| 方式 | 适用场景 |
|------|----------|
| Docker Compose | 最快上手，适合单机/VPS |
| 手动部署 | 需要精细控制各进程 |
| FRP（可选） | 仅在中继本身位于内网等场景 |

> **说明：** PC 代理主动出站连接中继，PC 通常无需公网 IP，常规场景**不需要** FRP。

详见 [部署指南（中文）](./deployment_CN.md)。
