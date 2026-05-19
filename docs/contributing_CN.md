# 贡献指南

[English](./contributing.md) | **中文**

感谢你有兴趣为 OpenCode Remote 做贡献！

## 如何参与

### 报告 Bug

1. 先搜索 Issue，确认是否已有相同问题
2. 新建 Issue 时请包含：
   - 清晰的标题
   - 复现步骤
   - 期望行为与实际行为
   - 环境信息（OS、Node 版本、部署方式等）

### 功能建议

1. 确认是否已有类似建议
2. 新建 Issue 时请说明：
   - 功能描述
   - 使用场景
   - 可选的实现思路

### 提交代码

1. Fork 本仓库
2. 创建功能分支
3. 实现改动并补充测试（如适用）
4. 更新中英文文档（用户可见变更须同步 `*_CN.md`）
5. 提交 Pull Request

## 开发流程

### 环境搭建

```bash
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote
npm install

cp relay-server/.env.example relay-server/.env
cp pc-agent/.env.example pc-agent/.env
cp mobile-web/.env.example mobile-web/.env
```

详见 [开发指南（中文）](./development_CN.md)。

### 日常开发

```bash
git checkout -b feature/your-feature
# 修改代码…
npm run build
npm run lint
git commit -m "feat: 你的功能描述"
git push origin feature/your-feature
```

### 提交信息规范

采用 [Conventional Commits](https://www.conventionalcommits.org/)：

```
<type>(<scope>): <description>
```

| type | 含义 |
|------|------|
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `docs` | 文档 |
| `style` | 格式（不影响逻辑） |
| `refactor` | 重构 |
| `test` | 测试 |
| `chore` | 构建/工具等 |

示例：

```
feat(relay): add connection pooling
fix(mobile): resolve WebSocket reconnection issue
docs: 更新中文部署指南
```

## Code Review

1. 所有 PR 至少需要一名维护者 Review
2. 根据评论修改后重新推送
3. CI 通过后合并

## 编码标准

### TypeScript

- 使用 strict 模式
- 避免 `any`
- 对象形状使用 `interface`

### 文档

- 公开 API 须有 JSDoc
- 用户可见变更须更新 `README.md` / `README_CN.md` 及 `docs/` 下对应中英文文件

### 测试

- 新功能尽量附带测试
- 保持合理覆盖率
- 区分单元测试与集成测试

## 发布检查清单

- [ ] 测试通过
- [ ] 文档已更新（含中文）
- [ ] CHANGELOG 已更新
- [ ] 版本号已提升
- [ ] 已打 Git 标签
- [ ] 已创建 GitHub Release

## 有疑问？

欢迎通过 Issue 提问，我们会尽快回复。
