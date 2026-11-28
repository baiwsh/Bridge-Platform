# 桥牌汇 BridgeHub

**在线桥牌活动平台** —— 免下载、打开浏览器即玩。快速匹配、好友约战、人机练习、每日双人赛，支持**精确制**与**自然制**两种叫牌体系，内置标准**双人赛（MP）记分规则**。

[![Version](https://img.shields.io/badge/version-1.10.0-blue)](https://github.com/baiwsh/Bridge-Platform/releases/tag/v1.10.0)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org/)

---

## ✨ 功能特性

| 模块 | 说明 |
| --- | --- |
| 🏠 活动大厅 | 快速匹配、好友约战（约战码四人齐坐开赛）、人机练习桌 |
| 🏆 每日双人赛 | 每天 8 副牌，全场同牌竞技，比赛分（MP）排名，刷新最佳百分比 |
| 🤖 人机练习 | 与 AI 陪练对坐，熟悉精确制 / 自然制叫牌节奏，随时开桌无需等待；**v1.9.0 AI 升级**：记牌与剩余大牌推断、位置化跟牌、庄家统筹两手牌；**v1.9.1 AI 再升级**：叫牌引入短门调整点与联手长度/控制张评估（成局率与定约完成率双升、告别无脑冲满贯），打牌新增防守回攻同伴花色、庄家清将/送将吃/无将树立长套计划与防守忍让——千副基准牌配对均分 +24，逐副胜负 180:129；**AI 难度可选低 / 高**（低 = 基础叫牌 + 简单出牌，适合新手；建房时选定，牌桌与大厅均有标识） |
| 💡 叫牌说明 | 叫牌过程中**点击任意叫品**（面板格子或牌前卡条）弹出含义卡：叫品角色（开叫 / 应叫 / 再叫 / 竞叫）、体系约定含义（与体系卡一致）、叫品方牌手名与 AI / 真人标识；**v1.9.2 修复**：窄屏下对手牌前的叫牌卡不再被中央信息层挡住，均可点开查看 |
| 👤 账号体系 | 注册 / 登录，参赛成绩计入个人战绩与排行榜 |
| 👥 好友与在线状态 | **v1.10.0 新增**：按用户名或昵称搜索牌友、发送 / 接受 / 拒绝 / 取消好友申请；接受后双方实时同步好友列表，按实际 WebSocket 连接显示在线 / 离线，同一账号多处登录也能正确识别；关系随账号数据持久化 |
| 📖 两种叫牌体系 | 牌桌可选**精确制（Precision Club）**或**自然制（标准美式 / 二盖一）**，内置完整约定卡速查 |
| 🧮 双人赛记分 | 复式定约计分 + 比赛分（Matchpoints）排名，与线下双人赛规则一致 |
| 🏅 队式赛记分 | **v1.7.0 新增**：WBF 标准国际序分（IMP）换算，每副折算后累计，支持 MP / IMP 两种计分方式 |
| 🔒 安全加固 | **v1.7.0 新增**：安全响应头、IP 限流与退避惩罚、请求体限制、账号枚举防护、WebSocket 接入限流；**v1.7.1** 修正限流键取值，伪造 `X-Forwarded-For` 不再能绕过限流 |
| 🃏 打牌体验 | 明手**首攻后才摊牌**（符合桥牌规则）、牌面放大 50%（桌面 90×126 / 字号 30px）、每墩停顿 2 秒；**v1.9.0**：一副结束**无限期暂停复盘**（点「下一副」才继续）、可修改昵称；**v1.9.2**：轮到庄家手上出牌时可一键**摊牌（明牌）**——庄家手牌明放桌面（本副持续，可随时收起），轮到自己决策时可直接从摊牌中点选出牌；AI 做庄时也可见其手牌，方便学习 |
| 📱 手机端可读性 | **v1.8.2 修复**：明手牌的**点数与花色不再被相邻牌遮住**——横向牌堆按视口自适应重叠、纵向牌堆角标改为单行，13 张牌也不再溢出牌桌；**v1.9.4**：牌桌撑满手机可视高度，上下手牌扇形展开并放大角标，复盘时两侧手牌收紧、叫牌卡内移，并针对 Safari 地址栏 / 工具栏展开后的短视口继续收紧两侧牌距，四家牌与中央出牌互不遮挡 |
| 📱 多端适配 | 桌面、平板、手机全端自适应，手机端专属叫盘面版与紧凑牌桌 |
| 🔌 联机对战 | WebSocket 实时同步；玩家掉线自动 AI 托管，重连恢复手动 |

## 🖥️ 界面预览

### 桌面端

| 首页 | 联机牌桌 |
| --- | --- |
| ![首页](docs/screenshots/home-desktop.png) | ![牌桌](docs/screenshots/table-desktop.png) |

| 每日双人赛 | 叫牌体系卡 |
| --- | --- |
| ![每日双人赛](docs/screenshots/daily-desktop.png) | ![叫牌体系](docs/screenshots/systems-desktop.png) |

| 双人赛记分规则 |
| --- |
| ![记分规则](docs/screenshots/scoring-desktop.png) |

### 移动端

| 手机首页 | 手机叫盘面版 |
| --- | --- |
| ![手机首页](docs/screenshots/mobile-home.png) | ![手机叫牌](docs/screenshots/mobile-bidding.png) |

## 🏗️ 技术架构

前后端一体应用：

| 部分 | 技术栈 | 说明 |
| --- | --- | --- |
| 前端 | React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui | SPA，构建产物 `app/dist/` |
| 后端 | Node.js + Express 5 + ws | REST `/api/*`（账号）+ WebSocket `/ws`（牌桌实时同步） |
| 数据 | JSON 文件存储（`server/data/`） | 账号 / 会话 / 每日赛成绩持久化（演示级，可换 SQLite / PostgreSQL） |

后端自带静态托管：生产模式下一个 `node dist-server/index.js` 进程同时服务前端页面、REST 与 WebSocket（默认端口 `8100`），前置 Nginx 做入口代理。

```
Bridge-Platform/
├── app/
│   ├── src/            # 前端源码（页面 / 组件 / 牌局引擎）
│   ├── server/         # 后端源码（Express + ws）
│   ├── deploy/         # 部署资产：Dockerfile / nginx.conf / systemd unit / 部署脚本
│   ├── docs/           # 部署手册 / 用户使用手册（Markdown + PDF）
│   └── DEPLOYMENT.md   # Ubuntu 部署详细指南
└── docs/screenshots/   # README 用截图
```

## 🚀 快速开始（本地开发）

```bash
cd app
npm ci          # 安装依赖（Node.js >= 20）

# 终端 1：后端（REST + WebSocket，默认 :8100）
npm run server

# 终端 2：前端（Vite 开发服务器，默认 :5173）
npm run dev
```

## 🌿 Git 开发架构

- `main`：公网稳定版本，只接受发布与紧急修复分支。
- `develop`：开发集成分支，功能验证后通过 PR 合入。
- `feature/*`、`fix/*`：日常功能开发与问题修复。
- `release/*`、`hotfix/*`：版本发布与生产紧急修复。

完整分支生命周期、提交规范、测试要求和发布流程见 [开发协作指南](CONTRIBUTING.md)。

## 📦 生产部署（Ubuntu）

```bash
cd app
npm ci
npm run build          # 构建前端 -> dist/
npm run build:server   # 打包后端 -> dist-server/index.js
PORT=8100 npm start    # 单进程服务前端 + REST + WebSocket
```

完整指南（含 systemd 常驻、Nginx 反代、HTTPS、Docker）请参阅：

- 📘 [Ubuntu 部署指南](app/DEPLOYMENT.md)
- 📕 [部署手册（PDF）](app/docs/部署手册.pdf)
- 📗 [用户使用手册（PDF）](app/docs/用户使用手册.pdf)

## 🃏 叫牌体系与记分

- **自然制**：五张高花开叫、强无将 15–17、2♣ 人为强叫，适合入门到进阶。
- **精确制**：1♣ 人为强开叫（16+），其余开叫均为限定叫（11–15），点力范围窄、信息传递精确。
- **双人赛记分**：复式定约计分后，同方向成绩两两比较——每胜过一对得 2 个比赛分（MP），平局各 1 分，最终按 MP 百分比排名。平台内置定约计分器与 MP 换算演示。
- **队式赛记分（IMP）**：每副先算复式分，再按 WBF 标准换算表折算成 IMP（如净胜 450 分 = 10 IMP），
  逐副累加即为全场总 IMP。IMP 超墩收益远低于 MP，更注重定约选择的稳定性。完整对照表见[用户使用手册](app/docs/用户使用手册.md) 3.4 节。

## 🔒 服务端安全

v1.7.0 起后端内置零依赖安全模块 `server/security.ts`（v1.7.1 修正限流键取值）：

- REST 请求体上限 32KB；下发 CSP / X-Frame-Options / COOP-CORP 等安全响应头并隐藏技术栈
- 注册、登录等认证接口按 IP 限流，超限进入指数退避惩罚期（响应带 `Retry-After`）
- WebSocket 按 IP 限制新建连接与认证失败次数
- 登录失败统一文案，防止账号枚举
- 客户端 IP 优先取反向代理覆写的 `X-Real-IP`，`X-Forwarded-For` 取最右侧，
  因此伪造 XFF 无法获得新的配额桶（v1.7.1）

> **部署注意**：后端位于 Nginx 之后时，必须设置 `TRUST_PROXY=1`，
> 且 Nginx 的 `/ws` 块内需重复声明 `X-Forwarded-For`（Nginx 同名指令不继承），
> 否则所有请求 IP 会被识别为 `127.0.0.1`，导致全体用户被同一个限流桶锁死。
> 详见 [部署手册](app/docs/部署手册.md) 第 5.4 节。

## 🧪 自检

```bash
cd app
npx tsx engine-test.mts           # 引擎回测：240 副守恒与合法性校验
npx tsx imp-test.mts              # IMP 换算（50 个 WBF 边界取样）、安全配置、限流键防伪造自检
npx tsx ai-benchmark.mts          # AI 打牌水平对照：旧规则 vs 增强版（防守增益 / 庄家增益）
npx tsx ai-benchmark-bidding.mts  # AI 叫牌质量对照：v1.9.0 引擎 vs v1.9.1 引擎（同牌同打牌引擎配对计分）
node ws-test.mjs                  # 联机整场（双客户端 WebSocket）
node friends-test.mjs             # 好友申请、权限、持久化与实时上下线（需先起 :8100 后端）
node v180-verify.mjs              # v1.8.0 打牌体验（需先起 :8100 后端与 :7100 vite；桌面/手机双视口截图）
```

`v180-verify.mjs` 会自动断言三项改版行为并输出截图到 `app/shots/`：

1. 首攻前明手为牌背（明牌数 0），首攻落地后翻牌；
2. 一墩 4 张收齐到清台的间隔约 2 秒；本副最后一张牌打出后画面**无限期暂停**（四家牌摊开复盘），点「下一副」才继续；
3. 牌面实际渲染尺寸与字号较 v1.7.x 增大约 50%，且 13 张手牌不溢出视口。

## 📄 许可证

[MIT](LICENSE)
