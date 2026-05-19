# Deployment Guide

**English** | [中文](./deployment_CN.md)

## Prerequisites

- Node.js >= 18
- Docker and Docker Compose (for containerized deployment)
- A cloud server with public IP (for relay server)
- OpenCode installed on your PC

## Quick Start with Docker Compose

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote
```

### 2. Configure Environment Variables

#### Relay Server

```bash
cd relay-server
cp .env.example .env
```

Edit `.env`:
```
RELAY_HOST=0.0.0.0
RELAY_PORT=8080
RELAY_AUTH_TOKEN=your-secure-token-here
RELAY_DEBUG=false
```

#### Mobile Web

```bash
cd ../mobile-web
cp .env.example .env
```

Edit `.env`:
```
VITE_RELAY_URL=ws://your-server-ip:8080
VITE_AUTH_TOKEN=your-secure-token-here
VITE_SESSION_ID=mobile-client-001
```

### 3. Start Services

```bash
cd ..
docker-compose up -d
```

### 4. Verify deployment

The relay is **WebSocket-only** (no HTTP `/health` endpoint):

```bash
# Check logs for "Relay server is ready!"
docker-compose logs relay-server

# Probe WebSocket (requires wscat)
npx wscat -c "ws://your-server-ip:8080/pc?sessionId=test"

# Check mobile web (Docker maps 3000 → container port 80)
curl -I http://your-server-ip:3000
```

## Manual Deployment

### Relay Server

```bash
cd relay-server
npm install
cp .env.example .env
# Edit .env with your settings
npm run build
npm start
```

### PC Agent

On your PC:

```bash
cd pc-agent
npm install
cp .env.example .env
```

Edit `.env`:
```
RELAY_URL=ws://your-server-ip:8080
AUTH_TOKEN=your-secure-token-here
SESSION_ID=agent-001
```

```bash
npm run build
npm start
```

### Mobile Web

```bash
cd mobile-web
npm install
cp .env.example .env
# Edit .env with your settings
npm run build
npm run preview
```

## Network and FRP

**FRP is usually not required:** The PC agent connects **outbound** to the cloud relay. A PC behind NAT can work as long as it can reach the relay on port 8080 (or WSS).

**Use FRP when:** The **relay server** has no public IP, or you need to expose an internal WebSocket service to the internet.

### FRP example (relay on a private network)

### 1. Set Up FRP Server (on cloud)

Download FRP from https://github.com/fatedier/frp/releases

Create `frps.toml`:
```toml
bindPort = 7000
auth.token = "your-frp-token"
```

Start FRP server:
```bash
./frps -c frps.toml
```

### 2. Set Up FRP Client (on PC)

Create `frpc.toml`:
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

Start FRP client:
```bash
./frpc -c frpc.toml
```

### 3. Configure clients

Point `RELAY_URL` and `VITE_RELAY_URL` at the **public** WebSocket URL after FRP mapping, for example:

```env
RELAY_URL=ws://your-cloud-server-ip:8080
```

## Production Deployment

### Using PM2 (Node.js Process Manager)

```bash
npm install -g pm2

# Start relay server
cd relay-server
pm2 start dist/index.js --name relay-server

# Start PC agent
cd ../pc-agent
pm2 start dist/index.js --name pc-agent

# Save and setup startup
pm2 save
pm2 startup
```

### Using systemd (Linux)

Create `/etc/systemd/system/opencode-relay.service`:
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

Enable and start:
```bash
sudo systemctl enable opencode-relay
sudo systemctl start opencode-relay
```

## SSL/TLS Configuration

### Using Nginx as Reverse Proxy

Install Nginx:
```bash
sudo apt install nginx
```

Create `/etc/nginx/sites-available/opencode-remote`:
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

    # Relay server WebSocket
    location /ws/ {
        proxy_pass http://localhost:8080/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    # Mobile web
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/opencode-remote /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### Using Let's Encrypt for SSL

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Monitoring and Logging

### Health checks

There is no HTTP health endpoint. Check logs or probe WebSocket:

```bash
npx wscat -c "ws://localhost:8080/pc?sessionId=test"
```

### Log Files

- Relay Server: Console output, redirect to file with `>> relay.log`
- PC Agent: Console output, redirect to file with `>> agent.log`

### Using Docker Logs

```bash
docker-compose logs -f relay-server
docker-compose logs -f mobile-web
```

## Troubleshooting

### Connection Issues

1. Check firewall settings:
```bash
sudo ufw allow 8080/tcp
sudo ufw allow 3000/tcp
```

2. Verify relay logs show `Relay server is ready!`

3. Check WebSocket connection:
```bash
npx wscat -c "ws://localhost:8080/pc?sessionId=test"
```

### Authentication Failures

- Ensure AUTH_TOKEN matches on both relay server and clients
- Check for trailing spaces in environment variables

### PC Agent Not Connecting

- Verify RELAY_URL is correct (use ws:// not http://)
- Check FRP configuration if using intranet penetration
- Ensure PC agent has network access to relay server
