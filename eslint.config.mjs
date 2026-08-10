// ESLint flat config — Aria2 Bridge
// 环境分区：
//   plugin/*.js + plugin/js/*.js → 全局脚本（background SW / content script / options / i18n）
//   tests/mock-server.js + playwright.config.js → CommonJS（Node）
//   tests/*.mjs + scripts/*.mjs → Node ESM
import eslintJs from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";

export default [
  {
    ignores: [
      "plugin/aria-ng/**", // 第三方 AriaNg 构建产物
      "plugin/vendor/**", // 第三方库（sweetalert2 压缩版，不 lint）
      "test-results/**",
      "dist/**",
      "node_modules/**",
    ],
  },
  eslintJs.configs.recommended,
  eslintConfigPrettier,
  {
    // 扩展全局脚本：background.js（SW 入口，importScripts 加载）、
    // content.js（content script）、options.js（options.html 普通 script）、
    // js/i18n.js、lib/*.js（SW 模块，共享全局作用域）
    files: ["plugin/*.js", "plugin/js/*.js", "plugin/lib/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        // Chrome API（SW 与扩展页面）
        chrome: "readonly",
        importScripts: "readonly",
        // browser globals
        self: "readonly",
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        location: "readonly",
        localStorage: "readonly",
        alert: "readonly", // options.js（页面脚本）
        console: "readonly",
        URL: "readonly",
        fetch: "readonly",
        btoa: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        requestAnimationFrame: "readonly",
        // 项目内部全局（i18n.js 导出，被其他文件共享引用）
        Aria2I18n: "readonly",
        // vendor/sweetalert2（content script 注入，UMD 挂载全局）
        Sweetalert2: "readonly",
        // ---- SW 模块（lib/*.js + background.js）共享的顶层符号 ----
        // 定义在哪个文件见 lib/ 头部注释；no-redeclare off 允许 globals 与本地声明重叠
        config: "writable", // lib/config.js（loadConfig / storage.onChanged 赋值）
        DEFAULT_CONFIG: "readonly",
        loadConfig: "readonly",
        updateBadge: "readonly",
        aria2Rpc: "readonly",
        getCookieString: "readonly",
        buildHeaders: "readonly",
        aria2AddUri: "readonly",
        shouldBypass: "readonly",
        MIME_EXT_MAP: "readonly",
        guessExtFromMime: "readonly",
        extractFilename: "readonly",
        showNotification: "readonly",
        DEDUPE_WINDOW_MS: "readonly",
        recentForwards: "readonly",
        isRecentlyForwarded: "readonly",
        markForwarded: "readonly",
        REMOVED_TTL_MS: "readonly",
        removedUrls: "readonly",
        loadRemovedUrls: "readonly",
        persistRemovedUrls: "readonly",
        isRemovedUrl: "readonly",
        markRemoved: "readonly",
        forgetRemoved: "readonly",
        isRemovedInAria2: "readonly",
        syncRemovedTasks: "readonly",
        HF_SKIP_PATTERNS: "readonly",
        shouldSkipHfFile: "readonly",
        fetchHfFileList: "readonly",
        shouldSkipMsFile: "readonly",
        fetchMsFileList: "readonly",
        QUARK_UA_RULE_ID: "readonly", // lib/quark-net.js（DNR 改夸克客户端 UA）
        QUARK_CLIENT_UA: "readonly",
        QUARK_API_URL_FILTER: "readonly",
        registerQuarkUaRule: "readonly",
        isSelfRedirect: "writable", // lib/intercept.js
        fetchDownloadHeadersFromTab: "readonly",
        processDownload: "readonly",
        cleanupStaleDownloads: "readonly", // lib/intercept.js
        isAlreadyInQueue: "readonly", // lib/intercept.js（context-menu 右键发送查重）
        sendLinkToAria2: "readonly", // lib/context-menu.js（右键发送核心，测试可调）
        MENU_ID_SEND: "readonly",
        MENU_ID_OPEN: "readonly",
        MENU_ID_MODEL_DOWNLOAD: "readonly",
        buildAriaNgUrl: "readonly",
        openAriaNg: "readonly",
        updateContextMenus: "readonly",
        NOTIFY_TRACK_TTL_MS: "readonly", // lib/notify.js
        NOTIF_ID_PREFIX: "readonly",
        trackedDownloads: "readonly",
        loadTrackedDownloads: "readonly",
        persistTrackedDownloads: "readonly",
        trackDownload: "readonly",
        untrackDownload: "readonly",
        notifyDownloadComplete: "readonly",
        notifyDownloadError: "readonly",
        checkDownloadStatus: "readonly",
        flashBadge: "readonly", // background.js（intercept/context-menu 调用）
        _i18nReady: "readonly", // background.js（context-menu onInstalled 引用）
      },
    },
    rules: {
      // 全局脚本：顶层声明即全局，与 globals 白名单重叠是预期行为
      "no-redeclare": "off",
      "no-unused-vars": [
        "warn",
        { args: "none", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "no-var": "warn",
      "prefer-const": "warn",
      "eqeqeq": ["warn", "smart"],
      // 模板字符串内的转义（如 SVG path 的 \"）无害且常见，不阻塞
      "no-useless-escape": "warn",
      // 空 catch 块是刻意忽略错误，允许
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // plugin/quark.js：注入夸克页面的浏览器脚本（页面上下文，无扩展 API）
    files: ["plugin/quark.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        window: "readonly",
        document: "readonly",
        location: "readonly",
        console: "readonly",
        fetch: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        setTimeout: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["warn", { args: "none", varsIgnorePattern: "^_", caughtErrors: "none" }],
    },
  },
  {
    // scripts/aria-ng-fix.js：注入 AriaNg 页面的浏览器脚本（angular 全局）
    files: ["scripts/aria-ng-fix.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        angular: "readonly",
        location: "readonly",
        console: "readonly",
        window: "readonly",
        document: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["warn", { args: "none", varsIgnorePattern: "^_" }],
      "no-var": "warn",
      "prefer-const": "warn",
    },
  },
  {
    // CommonJS：tests/mock-server.js（http server）、playwright.config.js
    files: ["tests/mock-server.js", "playwright.config.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: {
        require: "readonly",
        module: "writable",
        process: "readonly",
        console: "readonly",
        setTimeout: "readonly",
        URL: "readonly",
        Buffer: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
      },
    },
    rules: {
      "no-unused-vars": [
        "warn",
        { args: "none", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "eqeqeq": ["warn", "smart"],
    },
  },
  {
    // Node ESM：tests/*.mjs、scripts/*.mjs
    files: ["tests/*.mjs", "scripts/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        // Node
        console: "readonly",
        process: "readonly",
        setTimeout: "readonly",
        fetch: "readonly",
        URL: "readonly",
        Buffer: "readonly",
        // page.evaluate / sw.evaluate 内是（扩展）浏览器上下文，需要 browser globals
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        location: "readonly",
        localStorage: "readonly",
        requestAnimationFrame: "readonly",
        chrome: "readonly",
        self: "readonly",
        // evaluate 回调里访问的扩展内部全局（SW evaluate 可调 top-level 函数）
        markRemoved: "readonly",
        updateContextMenus: "readonly",
        buildAriaNgUrl: "readonly",
        extractFilename: "readonly",
        shouldBypass: "readonly",
        shouldSkipHfFile: "readonly",
        fetchHfFileList: "readonly",
        fetchMsFileList: "readonly",
        aria2AddUri: "readonly",
        sendLinkToAria2: "readonly", // context-menu.js 右键发送（测试 evaluate 调用）
        isAlreadyInQueue: "readonly", // intercept.js 队列查重
        loadConfig: "readonly",
        trackDownload: "readonly",
        untrackDownload: "readonly",
        checkDownloadStatus: "readonly",
        cleanupStaleDownloads: "readonly", // tests/evaluate 访问 intercept.js 全局
        hasSignedUrlToken: "readonly", // tests/evaluate 访问 intercept.js 全局
        trackedDownloads: "readonly",
        persistTrackedDownloads: "readonly",
        config: "readonly",
      },
    },
    rules: {
      "no-unused-vars": [
        "warn",
        { args: "none", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "no-var": "warn",
      "prefer-const": "warn",
      "eqeqeq": ["warn", "smart"],
      "no-empty-pattern": "off",
    },
  },
];
