# 桥牌汇开发协作指南

本项目采用简化 Git Flow：`main` 始终对应可部署的稳定版本，`develop` 用于集成已完成的功能，所有日常开发在短命功能分支中进行。

## 1. 分支架构

```text
main                         公网稳定版；只接受 release/* 与 hotfix/*
├── release/1.x.y            发布准备；版本号、发布说明与回归修复
└── hotfix/紧急问题           生产紧急修复；完成后同步回 develop

develop                      开发集成分支；功能完成后通过 PR 合入
├── feature/功能名称          新功能
├── fix/问题名称              普通问题修复
├── refactor/重构名称         不改变外部行为的重构
└── docs/文档名称             独立文档改动
```

| 分支 | 来源 | 去向 | 规则 |
| --- | --- | --- | --- |
| `main` | 已发布版本 | 生产部署 | 不直接开发；每次发布创建 `vX.Y.Z` 标签 |
| `develop` | `main` | 下一次发布 | 不直接推送未完成工作；通过 PR 集成功能 |
| `feature/*` | `develop` | `develop` | 一个分支只做一项功能，保持短生命周期 |
| `fix/*` | `develop` | `develop` | 修复尚未发布的问题 |
| `release/*` | `develop` | `main` 与 `develop` | 只做发布准备和回归修复，不再加入新功能 |
| `hotfix/*` | `main` | `main` 与 `develop` | 只处理必须立即上线的生产问题 |

## 2. 日常功能开发

```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/short-name

# 开发并自检后，按逻辑单元提交
git add -p
git commit -m "feat(scope): 简要说明改动"
git push -u origin feature/short-name
```

随后创建目标为 `develop` 的 Pull Request。合并前必须满足：

1. 前后端生产构建通过。
2. 与改动相关的测试通过，联机功能至少完成双客户端验证。
3. 手机端界面改动检查窄屏布局，无横向溢出或关键内容遮挡。
4. README、版本号和用户／部署文档按需更新。
5. 不包含账号数据、令牌、密码、构建产物或临时截图。
6. PR 说明改动范围、验证结果和部署注意事项。

功能合并后删除已完成的远程与本地功能分支。未完成的改动不要直接放到 `main` 或 `develop`。

## 3. 提交规范

使用 Conventional Commits，标题采用 `类型(范围): 中文简述`：

| 类型 | 用途 |
| --- | --- |
| `feat` | 新功能 |
| `fix` | 问题修复 |
| `refactor` | 重构 |
| `perf` | 性能优化 |
| `test` | 测试补充或调整 |
| `docs` | 文档改动 |
| `chore` | 工具、依赖或工程配置 |
| `ci` | 持续集成配置 |

示例：`feat(friends): 增加好友申请与实时在线状态`。

一次提交只表达一个完整逻辑改动，不把无关格式化、重命名或文件混入功能提交。

## 4. 发布流程

1. 从最新 `develop` 创建 `release/X.Y.Z`。
2. 更新 `app/package.json`、README 版本信息和发布说明。
3. 执行完整构建与**全部功能测试**：牌局引擎、IMP／安全、联机 WebSocket、好友，以及受影响界面的双客户端和手机端验收；所有检查都必须实际执行并通过。
4. 任何测试失败、被跳过或未执行，都必须停止发布；修复后重新执行完整回归，不得以未执行或历史结果冒充本次通过。
5. 全部测试通过且 CI 成功后，通过 PR 合入 `main`，在合并后的提交上创建带注释标签 `vX.Y.Z`。
6. 将发布分支同步回 `develop`，确保版本号与发布修复不丢失。
7. 每次正式发布标签创建后，自动从 `main` 的已标记版本部署公网实例 `82.156.202.73:9100`，无需另行确认。功能提交、Pull Request 和 `develop` 合并不触发部署。
8. 部署前备份应用与用户数据；部署后核验版本号、健康接口、页面、WebSocket 和数据保留情况，并记录部署结果。

版本号遵循语义化版本：

- 主版本号：不兼容的重大调整。
- 次版本号：向后兼容的新功能。
- 修订号：向后兼容的问题修复。

## 5. 生产紧急修复

```bash
git switch main
git pull --ff-only origin main
git switch -c hotfix/critical-issue
```

修复并验证后，先合入 `main` 并创建新的修订版本标签，再同步到 `develop`。不要在 hotfix 中夹带新功能。

## 6. 本地验证命令

```bash
cd app
npm ci
npm run build
npm run build:server
npx tsx engine-test.mts
npx tsx imp-test.mts
```

涉及好友功能时，先使用隔离数据目录启动 `:8100` 后端，再运行：

```bash
BRIDGEHUB_DATA="$PWD/.tmp-friends-data" PORT=8100 npm run server
# 另一个终端
BRIDGEHUB_DATA="$PWD/.tmp-friends-data" node friends-test.mjs
```

测试完成后停止服务并删除隔离数据目录。

## 7. GitHub 仓库建议

在 GitHub 的 Branch protection rules 中为 `main` 和 `develop` 配置：

- 禁止 force push 与删除分支。
- 改动必须通过 Pull Request 合入。
- `main` 必须通过 CI；发布前由维护者确认。
- `develop` 必须通过 CI 后才能集成功能。

本仓库 CI 会自动检查前端／服务端构建、牌局引擎测试和 IMP／安全测试。GitHub Actions 目前负责 CI；正式发布后的公网部署由项目发布流程自动接续执行，不再单独请求确认。
