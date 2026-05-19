# 部署指南

[English](./deployment.md) | **中文**

## 前置要求

- Node.js >= 18
- Docker 与 Docker Compose（容器化部署时）
- 具有公网 IP 的云服务器（部署中继服务器）
- PC 上已安装 [OpenCode](https://opencode.ai)

## 使用 Docker Compose 快速部署

### 1. 获取代码

```bash
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote
```

### 2. 配置环境变量

#### 中继服务器

```bash
cd relay-server
cp .env.example .env
```

编辑 `relay-server/.env`：

```env
RELAY_HOST=0.0.0.0
RELAY_PORT=8080
RELAY_AUTH_TOKEN=请替换为强随机字符串
RELAY_DEBUG=false
```

#### 移动端 Web

```bash
cd ../mobile-web
cp .env.example .env
```

编辑 `mobile-web/.env`（`your-server-ip` 改为云服务器公网 IP 或域名）：

```env
VITE_RELAY_URL=ws://your-server-ip:8080
VITE_AUTH_TOKEN=与中继服务器相同的 Token
VITE_SESSION_ID=mobile-client-001
```

> **说明：** PC 代理不在 Docker Compose 中，需在用户 PC 上单独运行（见下文「PC 端代理」）。

### 3. 启动服务

```bash
cd ..
docker-compose up -d
```

### 4. 验证部署

中继服务为 **纯 WebSocket**（无 HTTP `/health` 接口）。建议：

```bash
# 查看容器/进程日志，应出现 "Relay server is ready!"
docker-compose logs relay-server

# 用 WebSocket 客户端探测（需先安装 wscat）
npx wscat -c "ws://your-server-ip:8080/pc?sessionId=test"

# 检查移动端 Web（Docker 映射 3000 → 容器 80）
curl -I http://your-server-ip:3000
```

浏览器访问：`http://<服务器IP>:3000`

---

## 手动部署

### 中继服务器（云服务器）

```bash
cd relay-server
npm install
cp .env.example .env
# 编辑 .env
npm run build
npm start
```

开发模式（热重载）：

```bash
npm run dev
# 或在仓库根目录：npm run dev:relay
```

### PC 端代理（用户 PC）

```bash
cd pc-agent
npm install
cp .env.example .env
```

编辑 `pc-agent/.env`：

```env
RELAY_URL=ws://your-server-ip:8080
AUTH_TOKEN=与中继服务器相同的 Token
SESSION_ID=agent-001
AGENT_NAME=我的 OpenCode 代理
WORK_DIR=.
```

```bash
npm run build
npm start
# 开发模式：npm run dev 或根目录 npm run dev:pc
```

### 移动端 Web

**生产构建：**

```bash
cd mobile-web
npm install
cp .env.example .env
# 编辑 .env 后
npm run build
npm run preview   # 本地预览构建结果
```

**本地开发（Vite，`vite.config.ts` 中 `server.port` 为 3000）：**

```bash
npm run dev
# 或根目录：npm run dev:mobile
```

访问 `http://localhost:3000`。构建后预览默认 `http://localhost:4173`（`npm run preview`）。

---

## 网络与 FRP 说明

**常规部署不需要 FRP：** PC 代理作为 WebSocket **客户端**主动连接云端中继，PC 在内网/NAT 后亦可使用，只要 PC 能访问中继的 `8080`（或 WSS）端口。

**何时考虑 FRP：** 仅当**中继服务器本身**没有公网 IP、或需将内网中的 HTTP/WebSocket 服务映射到公网时，才部署 [FRP](https://github.com/fatedier/frp)。

### FRP 示例（中继在内网时）

### 1. 在云服务器部署 FRP 服务端

从 [FRP Releases](https://github.com/fatedier/frp/releases) 下载对应平台二进制。

创建 `frps.toml`：

```toml
bindPort = 7000
auth.token = "your-frp-token"
```

启动：

```bash
./frps -c frps.toml
```

### 2. 在 PC 部署 FRP 客户端

创建 `frpc.toml`：

```toml
serverAddr = "your-cloud-server-ip"
serverPort = 7000
auth.token = "your-frp-token"

[[proxies]]
name = "pc-agent"
type = "tcp"
localIP = "127.0.0.1"
localPort = 9000
remotePort = 9000
```

启动：

```bash
./frpc -c frpc.toml
```

### 3. 配置客户端

将 `RELAY_URL` / `VITE_RELAY_URL` 指向 FRP **公网侧**映射后的 WebSocket 地址，例如：

```env
RELAY_URL=ws://your-cloud-server-ip:8080
```

PC 代理与移动端均连接该地址；Token 仍须与中继 `RELAY_AUTH_TOKEN` 一致。

---

## 生产环境建议

### 使用 PM2 管理 Node 进程

```bash
npm install -g pm2

cd relay-server
pm2 start dist/index.js --name relay-server

cd ../pc-agent
pm2 start dist/index.js --name pc-agent

pm2 save
pm2 startup
```

### 使用 systemd（Linux）

创建 `/etc/systemd/system/opencode-relay.service`：

```ini
[Unit]
Description=OpenCode Remote Relay Server
After=network.target

[Service]
Type=simple
User=opencode
WorkingDirectory=/opt/opencode-remote/relay-server
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

启用并启动：

```bash
sudo systemctl enable opencode-relay
sudo systemctl start opencode-relay
```

---

## SSL/TLS（WSS）

### Nginx 反向代理示例

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location /ws/ {
        proxy_pass http://localhost:8080/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
    }
}
```

移动端 `.env` 使用 `wss://your-domain.com/ws`（路径按 Nginx 配置调整）。

### Let's Encrypt

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 监控与日志

### 健康检查

中继无 HTTP 健康接口，可检查进程日志或使用：

```bash
npx wscat -c "ws://localhost:8080/pc?sessionId=test"
```

### Docker 日志

```bash
docker-compose logs -f relay-server
docker-compose logs -f mobile-web
```

### 文件日志

可将标准输出重定向到文件，例如：

```bash
node dist/index.js >> relay.log 2>&1
```

---

## 故障排查

### 无法连接

1. **防火墙**（云服务器安全组 + 系统防火墙）：

```bash
sudo ufw allow 8080/tcp
sudo ufw allow 3000/tcp
```

2. **确认中继已启动：** 日志中出现 `Relay server is ready!`

3. **测试 WebSocket：**

```bash
npx wscat -c "ws://localhost:8080/pc?sessionId=test"
```

### 认证失败

- 确认 `RELAY_AUTH_TOKEN`、`AUTH_TOKEN`、`VITE_AUTH_TOKEN` 完全一致
- 检查 `.env` 中 Token 首尾是否有多余空格

### PC 代理连不上

- `RELAY_URL` 必须以 `ws://` 或 `wss://` 开头，不能写 `http://`
- 确认 PC 能访问中继服务器 IP/端口
- 使用 FRP 时检查 `frpc` 日志与端口映射

### 端口被占用（EADDRINUSE）

修改 `relay-server/.env` 中的 `RELAY_PORT`，并同步更新所有客户端的 WebSocket 地址。
