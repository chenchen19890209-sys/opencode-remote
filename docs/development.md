# Development Guide

**English** | [中文](./development_CN.md)

## Getting Started

### Prerequisites

- Node.js >= 18
- npm >= 9
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote

# Install dependencies
npm install
```

### Configure local `.env` files

Copy templates and use the **same token** everywhere:

```bash
cp relay-server/.env.example relay-server/.env
cp pc-agent/.env.example pc-agent/.env
cp mobile-web/.env.example mobile-web/.env
```

### Development mode

```bash
# Relay (default ws://0.0.0.0:8080)
npm run dev:relay

# PC agent
npm run dev:pc

# Mobile UI at http://localhost:3000 (see mobile-web/vite.config.ts)
npm run dev:mobile
```

## Project Structure

```
opencode-remote/
├── relay-server/          # Cloud relay server
│   ├── src/
│   │   ├── index.ts       # Entry point
│   │   ├── server.ts      # Main server class
│   │   ├── connection-manager.ts  # Connection management
│   │   ├── message-router.ts      # Message routing
│   │   ├── auth-handler.ts        # Authentication
│   │   └── types.ts       # Type definitions
│   ├── .env.example       # Environment template
│   ├── Dockerfile         # Docker build
│   └── package.json
│
├── pc-agent/              # PC agent plugin
│   ├── src/
│   │   ├── index.ts       # Entry point
│   │   ├── opencode-plugin.ts   # OpenCode integration
│   │   ├── relay-client.ts      # Relay client
│   │   └── types.ts       # Type definitions
│   ├── .env.example
│   └── package.json
│
├── mobile-web/            # Mobile web UI
│   ├── src/
│   │   ├── main.tsx       # Entry point
│   │   ├── App.tsx        # Main component
│   │   ├── App.css        # Styles
│   │   ├── services/
│   │   │   └── websocket.ts   # WebSocket service
│   │   └── types/
│   │       └── index.ts   # Type definitions
│   ├── index.html
│   ├── vite.config.ts
│   ├── .env.example
│   └── package.json
│
├── docs/                  # Documentation
├── docker-compose.yml     # Docker orchestration
└── package.json           # Root package (npm workspaces)
```

## Adding New Features

### Adding a New Message Type

1. Add the message type to the enum in `types.ts`:

```typescript
export enum MessageType {
  // ... existing types
  NEW_MESSAGE_TYPE = 'new_message_type',
}
```

2. Add the message interface:

```typescript
export interface NewMessageMessage extends BaseMessage {
  type: MessageType.NEW_MESSAGE_TYPE;
  // Add your fields
}
```

3. Add handler in `message-router.ts`:

```typescript
case MessageType.NEW_MESSAGE_TYPE:
  return this.handleNewMessage(message as NewMessageMessage, senderConnection);
```

4. Implement the handler:

```typescript
private handleNewMessage(
  message: NewMessageMessage,
  senderConnection: ConnectionInfo
): boolean {
  // Your logic here
  return true;
}
```

### Adding a New Component

1. Create the component file in the appropriate directory
2. Add exports to the module's index file
3. Update documentation

## Code Style

### TypeScript

- Use strict mode
- Always define return types for functions
- Use interfaces for object shapes
- Prefer `const` over `let`

### Naming Conventions

- Classes: PascalCase (`RelayServer`)
- Functions: camelCase (`handleMessage`)
- Constants: UPPER_SNAKE_CASE (`MAX_MESSAGE_SIZE`)
- Files: kebab-case (`message-router.ts`)

### Comments

All public methods must have JSDoc comments:

```typescript
/**
 * Brief description of what the method does.
 * 
 * @param paramName - Description of parameter
 * @returns Description of return value
 * @throws ErrorType - When this error is thrown
 */
public myMethod(paramName: string): boolean {
  // Implementation
}
```

## Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests for specific module
cd relay-server && npm test
```

### Writing Tests

Use Jest for unit tests:

```typescript
import { ConnectionManager } from './connection-manager';

describe('ConnectionManager', () => {
  let manager: ConnectionManager;

  beforeEach(() => {
    manager = new ConnectionManager(defaultConfig);
  });

  test('should register a connection', () => {
    const ws = new MockWebSocket();
    const id = manager.registerConnection(ws, ConnectionType.PC_AGENT);
    expect(id).toBeDefined();
    expect(manager.getConnection(id)).toBeDefined();
  });
});
```

## Building for Production

```bash
# Build all modules
npm run build

# Build specific module
cd relay-server && npm run build
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

### Pull Request Guidelines

- Include a clear description of changes
- Add tests for new functionality
- Update documentation as needed
- Ensure all tests pass

## Release Process

1. Update version in all `package.json` files
2. Update CHANGELOG.md
3. Create a git tag
4. Publish to npm (if applicable)
5. Create GitHub release
