# Contributing Guide

**English** | [中文](./contributing_CN.md)

Thank you for your interest in contributing to OpenCode Remote!

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported
2. Create a new issue with:
   - Clear title
   - Steps to reproduce
   - Expected behavior
   - Actual behavior
   - Environment details

### Suggesting Features

1. Check if the feature has already been suggested
2. Create a new issue with:
   - Clear title
   - Description of the feature
   - Use cases
   - Any implementation ideas

### Code Contributions

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Update documentation
6. Submit a pull request

## Development Workflow

### Setting Up Development Environment

```bash
git clone https://github.com/your-username/opencode-remote.git
cd opencode-remote
npm install
```

### Making Changes

1. Create a branch: `git checkout -b feature/your-feature`
2. Make changes
3. Run tests: `npm test`
4. Run lint: `npm run lint`
5. Commit: `git commit -m "feat: add your feature"`
6. Push: `git push origin feature/your-feature`

### Commit Message Format

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Test changes
- `chore`: Maintenance tasks

Examples:
```
feat(relay): add connection pooling
fix(mobile): resolve WebSocket reconnection issue
docs: update deployment guide
```

## Code Review Process

1. All PRs require at least one review
2. Address review comments
3. Ensure CI passes
4. Merge after approval

## Coding Standards

### TypeScript

- Use strict mode
- Define all types explicitly
- No `any` types
- Use interfaces for object shapes

### Documentation

- All public APIs must be documented
- Use JSDoc for code comments
- Update README for user-facing changes

### Testing

- Write tests for new features
- Maintain >80% code coverage
- Include both unit and integration tests

## Release Checklist

- [ ] All tests pass
- [ ] Documentation updated
- [ ] CHANGELOG updated
- [ ] Version bumped
- [ ] Git tag created
- [ ] GitHub release created

## Questions?

Feel free to open an issue for any questions about contributing.
