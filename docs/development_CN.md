# 开发指南

[English](./development.md) | **中文**

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9
- Git

### 安装

```bash
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote
npm install
```

### 配置本地环境

在三个子项目中分别复制环境模板（Token 须保持一致）：

```bash
cp relay-server/.env.example relay-server/.env
cp pc-agent/.env.example pc-agent/.env
cp mobile-web/.env.example mobile-web/.env
```

本地开发示例：

| 文件 | 关键配置 |
|------|----------|
| `relay-server/.env` | `RELAY_PORT=8080`，`RELAY_AUTH_TOKEN=你的开发 Token` |
| `pc-agent/.env` | `RELAY_URL=ws://localhost:8080`，`AUTH_TOKEN=同上` |
| `mobile-web/.env` | `VITE_RELAY_URL=ws://localhost:8080`，`VITE_AUTH_TOKEN=同上` |

### 开发模式

需要**三个终端**分别启动（顺序建议：中继 → PC 代理 → 移动端）：

```bash
# 终端 1：中继服务器（默认 8080）
npm run dev:relay

# 终端 2：PC 代理
npm run dev:pc

# 终端 3：移动端 Web（Vite 默认 http://localhost:3000）
npm run dev:mobile
```

### 生产构建

```bash
npm run build
```

构建产物：

- `relay-server/dist/`
- `pc-agent/dist/`
- `mobile-web/dist/`

---

## 项目结构

```
opencode-remote/
├── relay-server/              # 云端中继
│   ├── src/
│   │   ├── index.ts           # 入口
│   │   ├── server.ts          # 主服务
│   │   ├── connection-manager.ts
│   │   ├── message-router.ts
│   │   ├── auth-handler.ts
│   │   └── types.ts
│   ├── .env.example
│   └── package.json
│
├── pc-agent/                  # PC 端代理
│   ├── src/
│   │   ├── index.ts
│   │   ├── opencode-plugin.ts
│   │   ├── relay-client.ts
│   │   └── types.ts
│   ├── .env.example
│   └── package.json
│
├── mobile-web/                # 移动端 Web
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── services/websocket.ts
│   │   ├── types/index.ts
│   │   └── vite-env.d.ts      # Vite 环境变量类型
│   ├── .env.example
│   └── package.json
│
├── docs/                      # 文档（含 *_CN.md 中文版）
├── docker-compose.yml
└── package.json               # Monorepo 根配置（workspaces）
```

根目录 `package.json` 通过 npm workspaces 管理三个子包。

---

## 扩展开发

### 新增消息类型

1. 在 `relay-server/src/types.ts` 的 `MessageType` 枚举中添加：

```typescript
export enum MessageType {
  // ...existing
  NEW_MESSAGE_TYPE = 'new_message_type',
}
```

2. 定义消息接口：

```typescript
export interface NewMessageMessage extends BaseMessage {
  type: MessageType.NEW_MESSAGE_TYPE;
  // 自定义字段
}
```

3. 在 `message-router.ts` 的 `routeMessage` 中增加分支：

```typescript
case MessageType.NEW_MESSAGE_TYPE:
  return this.handleNewMessage(message as NewMessageMessage, senderConnection);
```

4. 实现 `handleNewMessage`，并在 PC 代理 / 移动端补充收发逻辑。

### 新增 UI 组件

1. 在 `mobile-web/src/` 下新增组件文件
2. 在 `App.tsx` 或父组件中引用
3. 更新 [API 参考](./api_CN.md) 与用户文档

---

## 代码规范

### TypeScript

- 启用 `strict` 模式
- 为函数显式声明返回类型
- 对象形状优先使用 `interface`
- 优先使用 `const`

### 命名约定

| 类型 | 风格 | 示例 |
|------|------|------|
| 类 | PascalCase | `RelayServer` |
| 函数/方法 | camelCase | `handleMessage` |
| 常量 | UPPER_SNAKE_CASE | `MAX_MESSAGE_SIZE` |
| 文件名 | kebab-case | `message-router.ts` |

### 注释

公开方法应编写 JSDoc：

```typescript
/**
 * 简要说明方法作用。
 *
 * @param paramName - 参数说明
 * @returns 返回值说明
 */
public myMethod(paramName: string): boolean {
  return true;
}
```

---

## 测试

```bash
# 全量测试（若已配置）
npm test

# 单模块
cd relay-server && npm test
```

使用 Jest 编写单元测试示例：

```typescript
import { ConnectionManager } from './connection-manager';
import { ConnectionType } from './types';

describe('ConnectionManager', () => {
  test('should register a connection', () => {
    const manager = new ConnectionManager(defaultConfig);
    const ws = new MockWebSocket();
    const id = manager.registerConnection(ws, ConnectionType.PC_AGENT);
    expect(id).toBeDefined();
    expect(manager.getConnection(id)).toBeDefined();
  });
});
```

---

## 代码检查

```bash
npm run lint
```

---

## 提交与 PR

1. Fork 仓库
2. 创建分支：`git checkout -b feature/my-feature`
3. 提交：`git commit -m "feat: 描述你的改动"`
4. 推送并开启 Pull Request

PR 请包含：变更说明、相关 Issue、文档更新、测试结果。

提交信息建议遵循 [Conventional Commits](https://www.conventionalcommits.org/)，例如：

- `feat(relay): 添加连接池`
- `fix(mobile): 修复 WebSocket 重连`
- `docs: 更新中文部署文档`

更多协作流程见 [贡献指南（中文）](./contributing_CN.md)。

---

## 发布流程

1. 更新各子包 `package.json` 版本号
2. 更新 CHANGELOG
3. 打 Git 标签
4. 创建 GitHub Release
