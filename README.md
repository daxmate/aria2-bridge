# ⚡ Aria2 Bridge

轻量 Chrome 扩展，自动拦截浏览器下载并转发到本地 [aria2](https://aria2.github.io/) RPC，让你享受 aria2 的多线程加速。
轻量 Chrome 扩展：默认不拦截任何下载，需要走 aria2 时在下载链接上右键 →「用 Aria2 下载」一键发送到本地 [aria2](https://aria2.github.io/) RPC，享受 aria2 的多线程加速。

## 功能

- **右键发送到 aria2（唯一下载入口）** — 在链接、图片、视频、音频上右键 →「用 Aria2 下载」，一键把任务交给 aria2；**默认不拦截任何下载**，浏览器原生下载行为完全不受影响（需要 aria2 的才手动发送，简单直接）
- **磁力 / BT 下载** — 磁力链接（magnet:）右键发送给 aria2（原生支持，含 .torrent 种子文件）
- **发送队列查重** — 同一 URL 任务已在 aria2 队列时不重复添加，弹通知提示
- **Hugging Face 一键下载** — 在 Hugging Face 模型页面右键 →「📥 下载该模型所有文件到 Aria2」，自动获取完整文件树并批量发送
- **夸克网盘一键下载** — 在夸克网盘（pan.quark.cn）勾选文件后右键 →「📥 发送选中文件到 Aria2」，自动提取选中文件的下载直链并批量推送到 aria2
- **工具栏直达 AriaNg** — 点击扩展图标直接打开 AriaNg 管理面板
- **弹窗通知** — 发送成功 / 失败 / 已在队列时弹出系统通知，Badge 同步反馈
- **下载完成通知** — 发送到 aria2 的长任务下载完成或失败时发送系统通知（点击通知直达 AriaNg），可在设置页关闭
- **RPC 密钥支持** — 支持 `--rpc-secret` 认证，连接有密码保护的 aria2
- **Cookie/UA 透传** — 自动携带浏览器 Cookie 和 User-Agent，登录态下载无压力

> v2.0.0 起不再自动拦截下载（此前自动拦截引发过一次性 token 下载失败、签名直链 CDN 返回损坏文件、点击落空、任务自动复活等一系列问题）。拦截代码完整保留在仓库中（`AUTO_INTERCEPT_ENABLED`），为后续批量下载功能预留。

## 工作原理

```
┌─────────────────┐  Right-click  ┌──────────────────┐  JSON-RPC   ┌─────────┐
│     Browser     │ ────────────→ │ Service Worker   │ ──────────→ │  Aria2  │
│ (右键菜单发送)   │               │ (查重 + Cookie/UA) │             │ (Local) │
└─────────────────┘               └──────────────────┘             └─────────┘
```

右键「用 Aria2 下载」时，Service Worker 会：

1. 校验协议（仅 http/https/magnet）
2. 队列查重（同 URL 任务已在 aria2 → 提示，不重复添加）
3. 发送到 aria2（自动携带请求头部，见下表）

发送下载时自动携带以下 HTTP 头部：

| 头部 | 来源 | 作用 |
|------|------|------|
| `User-Agent` | 浏览器 navigator.userAgent | 避免被服务器识别为奇怪客户端 |
| `Referer` | 当前页面 URL | 防盗链来源校验 |
| `Cookie` | chrome.cookies API（目标域名） | 登录态下载，无需重新认证 |

## 安装

### 方式一：从 GitHub Releases 下载（推荐）

不需要克隆仓库，直接下载打包好的 zip：

1. 前往 [Releases 页面](https://github.com/daxmate/aria2-bridge/releases)，下载最新版本的 `aria2-bridge-vX.X.X.zip`
2. 解压到本地（得到 `aria2-bridge-vX.X.X/` 目录）
3. 打开 Chrome → `chrome://extensions`
4. 开启右上角「开发者模式」
5. 点击「加载已解压的扩展程序」→ 选择解压后的 `aria2-bridge-vX.X.X/` 目录
6. ✅ 完成

> **升级版本**：下载新版 zip 解压覆盖原目录（或解压到新目录），回到 `chrome://extensions` 点击扩展卡片上的刷新按钮（🔄）重新加载即可。

### 方式二：从源码加载（开发模式）

1. 克隆或下载本项目
2. 打开 Chrome → `chrome://extensions`
3. 开启右上角「开发者模式」
4. 点击「加载已解压的扩展程序」→ 选择 `plugin/` 目录
5. ✅ 完成

### 前提条件

需要本地运行 aria2 并开启 JSON-RPC：

```bash
# macOS (Homebrew)
brew install aria2
aria2c --enable-rpc --rpc-listen-all

# 或带密钥
aria2c --enable-rpc --rpc-listen-all --rpc-secret=MySecret

# 或带配置文件
aria2c --conf-path=/path/to/aria2.conf
```

默认 RPC 地址为 `http://localhost:6800/jsonrpc`，可在设置页修改。

## 使用

1. 右键任意链接/图片/视频 →「用 Aria2 下载」发送任务
2. 点击扩展工具栏图标 → 直接打开 AriaNg 管理面板
3. 右键扩展图标 → 「📊 打开 AriaNg 管理面板」
4. 右键 Hugging Face / ModelScope 模型页面 → 「📥 下载该模型所有文件到 Aria2」
5. 右键扩展图标 →「选项」进入设置页

### 设置项

| 设置 | 说明 |
|------|------|
| **Aria2 RPC 地址** | aria2 JSON-RPC 接口地址，默认 `http://localhost:6800/jsonrpc` |
| **RPC 密钥** | `--rpc-secret=xxx` 中设置的密码，仅填密码本身（扩展自动加 `token:` 前缀）。留空表示无密码 |
| **下载完成通知** | 发送到 aria2 的任务下载完成/失败时发送系统通知（点击直达 AriaNg）。默认开启 |

> v2.0.0 起不再提供拦截相关设置（不拦截域名 / 拦截后缀 / 拦截磁力 / 启用自动拦截 / 跳过签名 URL 下载均已移除）——默认不拦截，需要 aria2 的任务右键发送即可。

设置页还提供了「测试连接」按钮和「恢复默认」按钮。

### AriaNg 管理面板

项目内置了 [AriaNg](https://github.com/mayswind/AriaNg) 管理面板（以 submodule 追踪源码），可通过右键扩展图标 →「📊 打开 AriaNg 管理面板」快速打开。

首次使用前需运行以下命令生成面板文件：

```bash
./scripts/update-aria-ng.sh
```

**自动同步 RPC 配置**：打开 AriaNg 时，插件会自动将设置页中配置的 RPC 地址和密钥通过 URL 参数传递给 AriaNg，无需手动重新配置 RPC 连接。

**Chrome 扩展兼容**：内置了对 `chrome-extension://` 协议的支持，通过 `scripts/aria-ng-fix.js` 解决了 AngularJS $sce 将 `chrome-extension://` 链接标记为不安全的问题。

支持的功能：

- 查看下载进度和速度
- 暂停/继续/删除任务
- 管理全局设置和 RPC 连接
- 添加新的下载任务

## 项目结构

```
aria2-bridge/
├── plugin/                   # 扩展目录 — Chrome 加载此文件夹
│   ├── manifest.json         # 扩展清单 (Manifest V3)
│   ├── background.js         # Service Worker 入口 — 事件监听、初始化
│   ├── lib/                  # SW 模块（importScripts 加载）
│   │   ├── config.js         # 配置加载与 Badge 状态
│   │   ├── rpc.js            # aria2 JSON-RPC 通信、文件名提取
│   │   ├── removed.js        # 去重与已删除任务记忆
│   │   ├── hf.js             # Hugging Face 一键下载
│   │   ├── intercept.js      # 下载拦截（onCreated 兜底，v2.0.0 停用、代码保留）
│   │   └── context-menu.js   # 右键菜单与 AriaNg 入口
│   ├── content.js            # Content Script — HF/夸克支持（点击拦截 v2.0.0 停用、代码保留）
│   ├── options.html          # 设置页
│   ├── options.js            # 设置页逻辑
│   ├── _locales/             # 多语言资源
│   ├── icons/                # 图标 (16/48/128)
│   └── aria-ng/              # AriaNg 管理面板（构建产物）
├── submodules/
│   └── AriaNg/               # AriaNg 源码 submodule
├── scripts/
│   ├── update-aria-ng.sh     # 从 submodule 构建并拷贝 AriaNg 到 plugin/aria-ng/
│   ├── aria-ng-fix.js        # Angular $sce chrome-extension 协议白名单（构建时注入）
│   └── package.sh            # 打包 release zip
└── README.md / LICENSE

> `plugin/aria-ng/` 为构建产物，不提交到仓库。克隆后先运行 `./scripts/update-aria-ng.sh` 生成。


## 开发

### 构建/开发

纯原生 Chrome Extension，核心功能无需构建。AriaNg 面板通过 submodule 管理，克隆后运行以下命令生成：

```bash
./scripts/update-aria-ng.sh
```

### 更新 AriaNg 版本

```bash
./scripts/update-aria-ng.sh
```

### 打包发布

```bash
./scripts/package.sh v1.1.0
```

### 权限说明

| 权限 | 用途 |
|------|------|
| `downloads` | 清理历史残留的取消下载记录（v2.0.0 起不再拦截/取消浏览器下载） |
| `contextMenus` | 添加右键菜单 |
| `storage` | 持久化设置 |
| `notifications` | 发送成功/失败/下载完成通知 |
| `cookies` | 读取目标域名 Cookie，传递到 aria2 以维持登录态 |
| `tabs` | 管理 AriaNg 标签页（避免重复打开） |
| `host_permissions` | 允许 cookies API 和 aria2 RPC 通信 |

## 注意事项

- aria2 默认不开启 RPC，需要在启动时加 `--enable-rpc` 参数
- 如果设置了 `--rpc-secret`，必须在扩展设置页填写对应的密钥（仅填密码本身，扩展自动加 `token:` 前缀）
- 如果 aria2 未运行，右键发送会弹出失败通知（浏览器原生下载不受影响——本来就不拦截）
- `cookies` 权限仅用于读取当前访问站点的 Cookie 并转发给 aria2，不会被记录或上传
- 右键发送仅处理 http/https/magnet 链接；blob:/data: 等浏览器内部 URL 不会出现在发送流程
- 同一 URL 已在 aria2 队列时右键发送会提示「任务已在队列」，不会重复添加
- Hugging Face 下载会跳过 `.gitattributes`、`README.md` 等元数据文件，只下载模型文件
- 批量下载时工具栏 Badge 会显示文件总数，完成后闪烁 ✓

## 测试

项目使用 [Playwright](https://playwright.dev/) 做端到端测试（与 DeepPage 相同的模式）：

```bash
npm install          # 首次安装依赖
npx playwright install chromium   # 首次安装浏览器（如未装过）
npm test             # 一键跑全部测试（pretest 自动做 i18n 校验）
```

代码质量工具（与 DeepPage 一致）：

```bash
npm run lint        # ESLint 检查（flat config，分区：扩展全局脚本 / CJS / Node ESM）
npm run lint:fix    # ESLint 自动修复
npm run format      # Prettier 格式化
npm run format:check # Prettier 检查
```

测试不依赖真实 aria2 —— `tests/mock-server.js` 模拟 aria2 JSON-RPC（端口 18951），可配置失败模式（RPC error / HTTP 500 / 挂起），并记录全部 RPC 请求供断言。

### 覆盖的功能点

- **默认不拦截**：点击 .zip / 磁力 / SPA 挂起下载均为浏览器原生下载，无 Toast、无 RPC 转发
- **RPC 转发**：JSON-RPC 请求格式、`rpc-secret`（token: 前缀）、UA/Referer/Cookie 透传、文件名提取
- **右键发送失败**：aria2 不可用（error/500）→ 失败通知；blob: 等非法协议 → 静默忽略
- **右键发送查重**：同 URL 已在 aria2 队列 → 不重复添加 + 提示
- **onCreated 停用**：JS 触发下载一律浏览器原生（不取消不转发）；纯函数保留（hasSignedUrlToken / cleanupStaleDownloads）
- **右键菜单**：菜单创建、语言切换实时更新标题
- **模型批量下载**：Hugging Face / ModelScope（cn + ai）文件树获取、元数据过滤、URL 编码、失败处理
- **下载完成通知**：转发任务跟踪（storage.session 持久化）、tellStatus 轮询（complete/error/removed）、24h 超时清理、开关关闭不轮询、点击通知打开 AriaNg
- **设置页**：默认值回显、自动保存、字段格式化、enabled → Badge OFF、语言切换
- **AriaNg**：buildAriaNgUrl（secret → URL-safe base64 hash 路由）、页面渲染、aria-ng-fix.js 生效
- **i18n**：zh_CN/en 的 key 一致性、非空、占位符完整性（`scripts/check-i18n.mjs`）；content script 自定义 locale 加载（web_accessible_resources 白名单）

## Made by

这个扩展最初是写给自己的 —— 浏览器下载太慢、不好管理，于是把下载都交给 aria2。

由 [daxmate](https://github.com/daxmate) 维护，如果觉得好用，欢迎 [Star](https://github.com/daxmate/aria2-bridge)，或在 [Issues](https://github.com/daxmate/aria2-bridge/issues) 里聊聊你的想法。

## License

MIT
