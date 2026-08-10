// ========================================
// Aria2 Bridge — Service Worker（入口）
// 模块划分见 lib/：
//   config.js       — 配置加载与 Badge 状态
//   rpc.js          — aria2 JSON-RPC 通信与文件名提取
//   removed.js      — 去重与已删除任务记忆
//   hf.js           — Hugging Face 一键下载
//   modelscope.js   — ModelScope 一键下载（modelscope.cn / modelscope.ai）
//   intercept.js    — 下载拦截（onCreated 兜底）
//   context-menu.js — 右键菜单与 AriaNg 入口
// ========================================

importScripts(
  "js/i18n.js",
  "lib/config.js",
  "lib/rpc.js",
  "lib/removed.js",
  "lib/hf.js",
  "lib/modelscope.js",
  "lib/quark-net.js",
  "lib/intercept.js",
  "lib/context-menu.js",
  "lib/notify.js"
);

const _i18nReady = Aria2I18n.init();

// ========================================
// Message from content script
// ========================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "download") {
    processDownload(message.url, message.referer, message.out)
      .then(() => {
        flashBadge("✓", "#4caf50");
        sendResponse({ success: true });
      })
      .catch((err) => {
        // aria2 down 或 skip（去重/队列/一次性 token）→ 回退浏览器原生下载
        console.warn(
          "[Aria2 Bridge] Forward failed, falling back to browser download:",
          err.message
        );
        flashBadge("!", "#ff9800");
        isSelfRedirect = true;
        chrome.downloads
          .download({ url: message.url })
          .catch(() => {
            // magnet: 等浏览器无法原生下载的 URL 静默忽略
          })
          .finally(() => {
            isSelfRedirect = false;
          });
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  // Update locale (from options page)
  if (message.action === "updateLocale") {
    updateContextMenus().then(() => sendResponse({ ok: true }));
    return true;
  }
});

// ========================================
// Toolbar action — 打开 AriaNg 管理界面（复用已有标签页）
// ========================================

chrome.action.onClicked.addListener(openAriaNg);

/**
 * Briefly flash a status badge icon then restore normal state.
 * Used for download feedback when the user isn't looking at the page.
 */
let badgeFlashTimer = null;

function flashBadge(text, color) {
  if (badgeFlashTimer) clearTimeout(badgeFlashTimer);

  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });

  badgeFlashTimer = setTimeout(() => {
    updateBadge();
    badgeFlashTimer = null;
  }, 1500);
}

// ========================================
// Config sync
// ========================================

chrome.storage.onChanged.addListener((changes) => {
  for (const [key, { newValue }] of Object.entries(changes)) {
    config[key] = newValue;
  }
  updateBadge();
});

// ========================================
// Init
// ========================================

loadConfig();
loadRemovedUrls().then(() => {
  // 启动时同步一次：把用户已删除的任务 URL 记入黑名单
  syncRemovedTasks();
});
loadTrackedDownloads();

// 启动时清理残留的取消下载项（防“重试种子”再次触发 onCreated → 任务复活）
cleanupStaleDownloads();

// 夸克直链接口需要夸克客户端 UA（fetch 无法设置 UA，用 DNR 网络层改写）
registerQuarkUaRule();

// 定期同步：捕获用户在 AriaNg 里删除的任务（status=removed）
chrome.alarms.create("aria2-sync-removed", { periodInMinutes: 1 });
// 定期清理残留取消下载项（下载管理器里的“重试种子”）
chrome.alarms.create("aria2-cleanup-downloads", { periodInMinutes: 5 });
// 轮询跟踪任务状态：下载完成/失败 → 系统通知（MV3 alarms 最小周期 30s）
chrome.alarms.create("aria2-download-status", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "aria2-sync-removed") syncRemovedTasks();
  if (alarm.name === "aria2-cleanup-downloads") cleanupStaleDownloads();
  if (alarm.name === "aria2-download-status") checkDownloadStatus();
});
