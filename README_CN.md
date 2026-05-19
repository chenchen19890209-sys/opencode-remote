# OpenCode Remote

[English Documentation](./README.md) | **中文文档**

让移动设备通过浏览器远程连接 PC 端 [OpenCode](https://opencode.ai) AI 编程助手的解决方案。

## 功能特性

- **移动端访问**：手机浏览器随时向 PC 上的 OpenCode 发送指令
- **即插即用**：环境变量配置，兼容现有 OpenCode 安装
- **安全可靠**：Token 认证 + WebSocket（生产环境建议 WSS）
- **模块化**：中继 / PC 代理 / 移动端可独立部署
- **Docker 支持**：`docker-compose up -d` 一键启动云端组件
- **FRP 支持**：PC 无公网 IP 时可配合内网穿透

## 架构设计

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  移动端 Web  │────▶│  中继服务器       │────▶│  PC 端代理       │
│  (浏览器)   │     │  (云服务器/VPS)   │     │  (OpenCode)     │
└─────────────┘     └──────────────────┘     └─────────────────┘
```

### 组件说明

| 组件 | 描述 | 技术栈 |
|------|------|--------|
| **relay-server** | 云端 WebSocket 消息中继 | Node.js + WebSocket |
| **pc-agent** | PC 端 OpenCode 远程插件 | TypeScript |
| **mobile-web** | 响应式移动端 Web UI | React + Vite |

详细设计见 [架构设计（中文）](./docs/architecture_CN.md)。

## 快速开始

### 前置要求

- Node.js >= 18
- PC 上已安装 OpenCode
- 具有公网 IP 的云服务器（部署中继；PC 代理跑在用户电脑上）

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

三个子项目的 **Token 必须一致**。

```bash
# 中继服务器
cd relay-server
cp .env.example .env
# 编辑 RELAY_AUTH_TOKEN 等

# PC 代理
cd ../pc-agent
cp .env.example .env
# 编辑 RELAY_URL、AUTH_TOKEN、SESSION_ID

# 移动端 Web
cd ../mobile-web
cp .env.example .env
# 编辑 VITE_RELAY_URL、VITE_AUTH_TOKEN
```

本地开发可参考：

```env
# relay-server/.env
RELAY_AUTH_TOKEN=your-dev-token

# pc-agent/.env
RELAY_URL=ws://localhost:8080
AUTH_TOKEN=your-dev-token

# mobile-web/.env
VITE_RELAY_URL=ws://localhost:8080
VITE_AUTH_TOKEN=your-dev-token
```

### 3. 启动服务

在仓库根目录开三个终端：

```bash
# 终端 1：中继（默认 ws://0.0.0.0:8080）
npm run dev:relay

# 终端 2：PC 代理
npm run dev:pc

# 终端 3：移动端 Web（Vite 开发服，默认 http://localhost:3000）
npm run dev:mobile
```

### 4. 访问

| 场景 | 地址 |
|------|------|
| 本地开发（`npm run dev:mobile`） | `http://localhost:3000` |
| 本地预览构建（`npm run preview`） | `http://localhost:4173`（Vite 默认） |
| Docker 部署移动端 | `http://<服务器IP>:3000` |
| 中继 WebSocket（PC 代理） | `ws://<服务器IP>:8080/pc?sessionId=agent-001` |
| 中继 WebSocket（移动端） | `ws://<服务器IP>:8080/mobile?sessionId=mobile-001` |

> PC 代理为**出站**连接云端中继，PC 通常**无需公网 IP**，也无需 FRP。详见 [部署指南 - 网络说明](./docs/deployment_CN.md#网络与-frp-说明)。

### 5. 生产构建

```bash
npm run build
```

## 部署方式

### Docker Compose

仅包含**中继服务器**与**移动端 Web**；PC 代理需在用户 PC 上单独运行。

```bash
# 先配置 relay-server/.env 与 mobile-web/.env
docker-compose up -d
```

详见 [部署指南（中文）](./docs/deployment_CN.md)。

### FRP 内网穿透（可选）

仅在中继服务器本身位于内网等少数场景需要；常规部署下 PC 代理直连云端中继即可。见 [部署指南 - 网络与 FRP](./docs/deployment_CN.md#网络与-frp-说明)。

## 文档

| 中文 | English |
|------|---------|
| [架构设计](./docs/architecture_CN.md) | [Architecture](./docs/architecture.md) |
| [部署指南](./docs/deployment_CN.md) | [Deployment](./docs/deployment.md) |
| [API 参考](./docs/api_CN.md) | [API Reference](./docs/api.md) |
| [开发指南](./docs/development_CN.md) | [Development](./docs/development.md) |
| [贡献指南](./docs/contributing_CN.md) | [Contributing](./docs/contributing.md) |

## 贡献

欢迎提交 Issue 与 PR！请阅读 [贡献指南（中文）](./docs/contributing_CN.md)。

## 许可证

MIT License — 详见 [LICENSE](./LICENSE)。
