# AGENTS.md — aria2-bridge 项目守则

> 给任何进入本仓库的编码代理：开工先读本文件。全局协作规则在工作区，项目事实以本仓库为准。

## 项目定位

- 目标：轻量 Chrome 扩展（Manifest V3），通过右键菜单把链接 / 磁力 / Hugging Face / ModelScope / 夸克网盘文件发送到本地 aria2 JSON-RPC（默认 `http://localhost:6800/jsonrpc`）。v2.0.0 起默认不拦截浏览器下载，只有手动右键发送的任务走 aria2。
- 技术栈 / 平台：纯原生 JavaScript Chrome Extension（核心功能无构建步骤）+ Playwright E2E 测试；内置 AriaNg 管理面板由 git submodule `submodules/AriaNg` 构建后注入 `plugin/aria-ng/`。
- 关键入口：`plugin/manifest.json`、`plugin/background.js`（Service Worker）、`plugin/lib/`（config / rpc / removed / hf / intercept / context-menu）、`plugin/content.js`、`plugin/options.html|js`、`plugin/_locales/{zh_CN,en}/messages.json`；`tests/`；`scripts/`。
- 细文档：`README.md`（功能、项目结构、安装、测试）、`CHANGELOG.md`、`TODO.md`。

## AOCI 仓库认知

本仓库未接入 AOCI 索引——原因：尚无 `aoci.txt`（仓库根目录无 `aoci.txt` / `aoci.code.txt`）。

## 构建 / 测试 / 门禁

- 构建：核心扩展无构建步骤；AriaNg 面板通过 `./scripts/update-aria-ng.sh` 从 submodule 构建并注入 `plugin/aria-ng/`（`plugin/aria-ng/` 是 gitignore 的构建产物，测试前需先生成）。
- 测试：`npm test`（= `playwright test tests/`；`pretest` 自动执行 `npm run check:i18n`）。首次需 `npm install` + `npx playwright install chromium`。
- 预检：无独立 preflight 脚本；CI 等价顺序 = 构建 AriaNg → `npm ci` → 版本一致性检查（`plugin/manifest.json` 与 `package.json` 的 `version` 必须相等）→ `npm run lint` → `npm run format:check` → `npm test`。
- lint / format：`npm run lint` / `npm run lint:fix`；`npm run format` / `npm run format:check`（Prettier 配置见 `.prettierrc.json`、`.prettierignore`）。
- 打包：`./scripts/package.sh [version]`（复制 `plugin/` + README/LICENSE，默认输出 `/tmp/aria2-bridge-release/aria2-bridge-<ver>.zip`）。
- 零警告口径：以 CI 的 `npm run lint` + `npm run format:check` + `npm test` 全部通过为准。
- CI 门禁：`.github/workflows/ci.yml`（job `test`：Lint + Format + E2E）；`.github/workflows/release.yml`（push tag `v*` 打包并创建 GitHub Release）。
- E2E 测试使用 `tests/mock-server.js` 在端口 18951 mock aria2 RPC，Playwright 串行执行（`workers: 1`、`fullyParallel: false`）。

## 工作方式

- 分支 / worktree：改动放独立本地 worktree（如 `.worktrees/<name>`）与本地分支；主检出保持干净，不清理别人的未提交改动。
- 提交：一个提交一件事，使用 conventional commit 风格；生成物不提交。
- 禁改：不提交 `plugin/aria-ng/`（构建产物）；不直接改 `submodules/AriaNg` 源码（更新走 `scripts/update-aria-ng.sh`）；依赖未变时不动 `package-lock.json`。

## 项目红线 / 非显然约束

- `plugin/manifest.json` 的 `version` 必须与 `package.json` 的 `version` 同步（CI 的 Version consistency check 会拦）。
- `plugin/_locales/zh_CN/messages.json` 与 `plugin/_locales/en/messages.json` 的 key 集合必须一致、非空（`pretest` 的 `npm run check:i18n` 会拦）。
- AriaNg 在 Chrome 扩展内可用依赖 `scripts/aria-ng-fix.js`（Angular `$sce` 的 `chrome-extension://` 协议白名单）：构建时复制到 `plugin/aria-ng/js/aria-ng-fix.js` 并在 `index.html` 注入 `<script src="js/aria-ng-fix.js"></script>`；CI 与 `update-aria-ng.sh` 都按此流程。
- v2.0.0 起自动拦截下载停用（保留在仓库中，`AUTO_INTERCEPT_ENABLED` 等拦截代码不再启用）；勿擅自恢复拦截或删除保留代码。
- 权限用途见 README「权限说明」；`Cookie` / `User-Agent` / `Referer` 只透传给本地 aria2，不记录、不上传。

## 收尾检查

- [ ] AOCI：本仓库未接入，无需刷新
- [ ] 本地 CI 等价检查全绿：版本一致、`npm run lint`、`npm run format:check`、`npm test`（需要时先构建 `plugin/aria-ng/`）
- [ ] 未提交生成物：`plugin/aria-ng/`、`dist/`、`test-results/`、`playwright-report/`、`node_modules/`
- [ ] 变更完成后同步更新 `README.md` / 本文件（改命令、门禁、工作方式时）
