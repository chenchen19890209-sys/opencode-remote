# OpenCode Remote

**English** | [中文文档](./README_CN.md)

A remote access solution for [OpenCode](https://opencode.ai) that enables mobile devices to connect to your PC-based AI coding agent.

## Features

- **Mobile access**: Control your OpenCode agent from a mobile browser
- **Plug and play**: Environment-variable configuration
- **Secure**: Token authentication; use WSS in production
- **Modular**: Deploy relay, PC agent, and mobile web independently
- **Docker ready**: `docker-compose up -d` for cloud components
- **FRP optional**: Only when the relay itself is on a private network

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Mobile Web │────▶│  Relay Server    │◀────│  PC Agent       │
│  (Browser)  │     │  (Cloud/VPS)     │     │  (OpenCode)     │
└─────────────┘     └──────────────────┘     └─────────────────┘
```

The PC agent connects **outbound** to the relay; your PC usually does not need a public IP.

### Components

| Component | Description | Tech stack |
|-----------|-------------|------------|
| **relay-server** | Cloud WebSocket message broker | Node.js + WebSocket |
| **pc-agent** | OpenCode remote plugin on PC | TypeScript |
| **mobile-web** | Responsive mobile UI | React + Vite |

See [Architecture](./docs/architecture.md) for details.

## Quick start

### Prerequisites

- Node.js >= 18
- OpenCode installed on your PC
- A cloud server with a public IP (for the relay)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Use the **same token** in all three `.env` files:

```bash
cd relay-server && cp .env.example .env
cd ../pc-agent && cp .env.example .env
cd ../mobile-web && cp .env.example .env
```

Example (local dev):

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

### 3. Start services

Open three terminals at the repo root:

```bash
npm run dev:relay    # relay on ws://0.0.0.0:8080
npm run dev:pc       # PC agent
npm run dev:mobile   # UI at http://localhost:3000
```

### 4. Access

| Scenario | URL |
|----------|-----|
| Local dev UI | `http://localhost:3000` |
| Build preview | `http://localhost:4173` (`npm run preview` in `mobile-web`) |
| Docker mobile UI | `http://<server-ip>:3000` |
| Relay WebSocket (PC) | `ws://<server-ip>:8080/pc?sessionId=agent-001` |
| Relay WebSocket (mobile) | `ws://<server-ip>:8080/mobile?sessionId=mobile-001` |

### 5. Production build

```bash
npm run build
```

## Deployment

### Docker Compose

Includes **relay-server** and **mobile-web** only. Run **pc-agent** on the user's PC separately.

```bash
# Configure relay-server/.env and mobile-web/.env first
docker-compose up -d
```

See [Deployment guide](./docs/deployment.md).

## Documentation

| English | 中文 |
|---------|------|
| [Architecture](./docs/architecture.md) | [架构设计](./docs/architecture_CN.md) |
| [Deployment](./docs/deployment.md) | [部署指南](./docs/deployment_CN.md) |
| [API reference](./docs/api.md) | [API 参考](./docs/api_CN.md) |
| [Development](./docs/development.md) | [开发指南](./docs/development_CN.md) |
| [Contributing](./docs/contributing.md) | [贡献指南](./docs/contributing_CN.md) |

## Contributing

See [Contributing guide](./docs/contributing.md).

## License

MIT License — see [LICENSE](./LICENSE).
