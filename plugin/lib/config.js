// ========================================
// Aria2 Bridge — Config（配置加载与 Badge 状态）
// 被 background.js importScripts 加载，与其余 lib/*.js 共享 SW 全局作用域
// ========================================

const DEFAULT_CONFIG = {
  rpcUrl: "http://localhost:6800/jsonrpc",
  rpcSecret: "",
  enabled: true,
  interceptMagnet: true,
  skipTokenDownloads: true,
  notifyDownloadComplete: true,
  bypassDomains: [],
  downloadExts: [
    ".zip",
    ".rar",
    ".7z",
    ".tar",
    ".gz",
    ".bz2",
    ".xz",
    ".zst",
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".mp3",
    ".mp4",
    ".avi",
    ".mkv",
    ".mov",
    ".flv",
    ".wmv",
    ".webm",
    ".iso",
    ".dmg",
    ".exe",
    ".msi",
    ".apk",
    ".deb",
    ".rpm",
    ".torrent",
    ".psd",
    ".ai",
    ".skp",
    ".epub",
    ".mobi",
    ".cbr",
  ],
};

let config = {};

async function loadConfig() {
  config = await chrome.storage.sync.get(DEFAULT_CONFIG);
  // v2.0.0 迁移：自动拦截已移除（右键手动发送），enabled 不再有 UI 开关。
  // 旧版本用户可能存过 enabled=false → 强制 true 并写回，避免
  // processDownload（夸克批量下载）被短路、工具栏 Badge 常显 OFF。
  if (config.enabled !== true) {
    config.enabled = true;
    chrome.storage.sync.set({ enabled: true });
  }
  updateBadge();
}

function updateBadge() {
  if (config.enabled) {
    chrome.action.setBadgeText({ text: "" });
  } else {
    chrome.action.setBadgeText({ text: "OFF" });
    chrome.action.setBadgeBackgroundColor({ color: "#888" });
  }
}
