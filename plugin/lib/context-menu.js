// ========================================
// Aria2 Bridge — 右键菜单与 AriaNg 入口
// 被 background.js importScripts 加载，与其余 lib/*.js 共享 SW 全局作用域
// ========================================

const MENU_ID_SEND = "aria2-bridge-send";
const MENU_ID_OPEN = "aria2-bridge-open-ariang";
const MENU_ID_MODEL_DOWNLOAD = "aria2-bridge-model-download";
const MENU_ID_QUARK_DOWNLOAD = "aria2-bridge-quark-download";

// 右键菜单可发送到 aria2 的协议（blob:/data:/javascript: 等 aria2 无法处理）
const SENDABLE_PROTOCOLS = ["http:", "https:", "magnet:"];

// ========================================
// 右键“发送到 aria2”核心逻辑（v2.0.0 起唯一下载入口）
//
// 2.0.0 起默认不拦截任何下载，右键菜单是发送任务到 aria2 的唯一切入点：
//   - 只处理 http/https/magnet，其他协议（blob:/data: 等）静默忽略
//   - 队列查重：同 URL 任务已在 aria2（active/waiting/paused）→ 提示，不重复添加
//   - 发送成功/失败/已存在均通过系统通知 + Badge 反馈
// ========================================
async function sendLinkToAria2(url, referer) {
  // 协议过滤：aria2 无法处理的 URL 直接忽略
  let protocol;
  try {
    protocol = new URL(url).protocol;
  } catch {
    return; // 非法 URL
  }
  if (!SENDABLE_PROTOCOLS.includes(protocol)) {
    console.log(`[Aria2 Bridge] Right-click send skipped (unsupported protocol): ${url}`);
    return;
  }

  // 队列查重：同 URL 任务已在 aria2 → 不重复添加，提示用户
  if (await isAlreadyInQueue(url)) {
    console.log(`[Aria2 Bridge] Right-click send skipped (already in queue): ${url}`);
    flashBadge("·", "#9e9e9e");
    showNotification(Aria2I18n.t("notifSentTitle"), Aria2I18n.t("notifAlreadyInQueue"));
    return;
  }

  const options = {};
  if (referer) options.referer = referer;

  // 从 URL 提取文件名（磁力链无文件名 → 不设 out，交给 aria2 默认命名）
  const filename = extractFilename(url);
  if (filename) options.out = filename;

  try {
    const gid = await aria2AddUri(url, options);
    const label = url.split("/").pop() || url;
    // 跟踪该任务：下载完成/失败时发系统通知
    trackDownload(gid, label, url);
    showNotification(Aria2I18n.t("notifSentTitle"), label);
    flashBadge("✓", "#4caf50");
    setTimeout(() => chrome.notifications.clear(gid), 3000);
  } catch (err) {
    showNotification(Aria2I18n.t("notifFailTitle"), err.message);
    flashBadge("✗", "#f44336");
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  // 等待 i18n 初始化完成，确保菜单使用正确的语言
  await _i18nReady;

  chrome.contextMenus.create({
    id: MENU_ID_SEND,
    title: Aria2I18n.t("menuSend"),
    contexts: ["link", "image", "video", "audio"],
  });
  chrome.contextMenus.create({
    id: MENU_ID_OPEN,
    title: Aria2I18n.t("menuOpenAriaNg"),
    contexts: ["action"],
  });
  chrome.contextMenus.create({
    id: MENU_ID_MODEL_DOWNLOAD,
    title: Aria2I18n.t("menuModelDownload"),
    contexts: ["page"],
    // 模型平台：Hugging Face / ModelScope（cn + ai 国际站）
    documentUrlPatterns: [
      "https://huggingface.co/*",
      "https://modelscope.cn/*",
      "https://modelscope.ai/*",
    ],
  });
  chrome.contextMenus.create({
    id: MENU_ID_QUARK_DOWNLOAD,
    title: Aria2I18n.t("menuQuarkDownload"),
    contexts: ["page"],
    documentUrlPatterns: ["https://pan.quark.cn/*"],
  });
});

/**
 * Build AriaNg URL with RPC settings passed via hash params.
 */
function buildAriaNgUrl() {
  // 没配 secret 时不传 hash 路由，让 AriaNg 用自己的 localStorage 中的设置
  // 否则每次打开都会用空 secret 覆盖用户手工保存的密钥
  if (!config.rpcSecret) {
    return chrome.runtime.getURL("aria-ng/index.html");
  }

  let protocol = "http";
  let host = "localhost";
  let port = "6800";
  let iface = "jsonrpc";

  try {
    const url = new URL(config.rpcUrl || "http://localhost:6800/jsonrpc");
    protocol = url.protocol.replace(":", "") || "http";
    host = url.hostname || "localhost";
    port = url.port || "6800";
    const match = url.pathname.match(/\/([^/]+)$/);
    if (match) iface = match[1];
  } catch {}

  const secret = btoa(config.rpcSecret).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  return (
    chrome.runtime.getURL("aria-ng/index.html") +
    "#!/settings/rpc/set/" +
    encodeURIComponent(protocol) +
    "/" +
    encodeURIComponent(host) +
    "/" +
    encodeURIComponent(port) +
    "/" +
    encodeURIComponent(iface) +
    "/" +
    encodeURIComponent(secret)
  );
}

// 打开 AriaNg 管理界面（复用已有标签页，找不到才新建）
async function openAriaNg() {
  const baseUrl = chrome.runtime.getURL("aria-ng/index.html");

  // 查找已有的 AriaNg 标签页（tabs 权限支持按 URL 匹配）
  const tabs = await chrome.tabs.query({ url: baseUrl + "*" });

  if (tabs.length > 0) {
    // 已有 → 切换到第一个
    await chrome.tabs.update(tabs[0].id, { active: true });
    await chrome.windows.update(tabs[0].windowId, { focused: true });
  } else {
    // 找不到才新建
    chrome.tabs.create({ url: buildAriaNgUrl() });
  }
}

// 更新右键菜单语言
async function updateContextMenus() {
  await Aria2I18n.reload();
  try {
    chrome.contextMenus.update(MENU_ID_SEND, { title: Aria2I18n.t("menuSend") });
    chrome.contextMenus.update(MENU_ID_OPEN, { title: Aria2I18n.t("menuOpenAriaNg") });
    chrome.contextMenus.update(MENU_ID_MODEL_DOWNLOAD, { title: Aria2I18n.t("menuModelDownload") });
    chrome.contextMenus.update(MENU_ID_QUARK_DOWNLOAD, { title: Aria2I18n.t("menuQuarkDownload") });
  } catch (e) {
    console.warn("[Aria2 Bridge] Failed to update context menus:", e.message);
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  // Menu: Open AriaNg
  if (info.menuItemId === MENU_ID_OPEN) {
    openAriaNg();
    return;
  }

  // Menu: 模型平台（Hugging Face / ModelScope）— 下载全部模型文件
  if (info.menuItemId === MENU_ID_MODEL_DOWNLOAD) {
    chrome.action.setBadgeBackgroundColor({ color: "#2196f3" });
    chrome.action.setBadgeText({ text: "···" });

    try {
      // 先从 content script 获取模型仓库信息（provider / modelId / origin）
      const repoResponse = await chrome.tabs.sendMessage(tab.id, { action: "getModelRepoInfo" });
      if (!repoResponse || !repoResponse.modelId) {
        flashBadge("✗", "#f44336");
        showNotification("Aria2 Bridge", Aria2I18n.t("notifModelIdFail"));
        return;
      }

      const { provider, modelId, origin } = repoResponse;
      const files =
        provider === "modelscope"
          ? await fetchMsFileList(modelId, origin)
          : await fetchHfFileList(modelId);

      if (!files || files.length === 0) {
        flashBadge("✗", "#f44336");
        showNotification("Aria2 Bridge", Aria2I18n.t("notifNoFiles"));
        return;
      }

      const modelName = modelId.split("/").pop() || modelId;

      // Badge 显示文件总数
      chrome.action.setBadgeText({ text: String(files.length) });

      // 批量发送
      const results = await Promise.allSettled(
        files.map((file) => {
          const outPath = modelName + "/" + file.path;
          return aria2AddUri(file.url, { out: outPath });
        })
      );

      const successCount = results.filter((r) => r.status === "fulfilled").length;
      const failCount = results.filter((r) => r.status === "rejected").length;

      flashBadge(failCount > 0 ? "⚠" : "✓", failCount > 0 ? "#ff9800" : "#4caf50");
      showNotification(
        "Aria2 Bridge — Model",
        failCount > 0
          ? Aria2I18n.t("notifModelPartial", [String(successCount), String(failCount)])
          : Aria2I18n.t("notifModelSuccess", [String(successCount)])
      );
    } catch (err) {
      console.warn("[Aria2 Bridge] Model download error:", err.message);
      flashBadge("✗", "#f44336");
      showNotification("Aria2 Bridge", Aria2I18n.t("notifFileListError"));
    }
    return;
  }

  // Menu: Quark — download selected files
  if (info.menuItemId === MENU_ID_QUARK_DOWNLOAD) {
    try {
      // content script 负责注入 quark.js 并批量发送
      const response = await chrome.tabs.sendMessage(tab.id, { action: "quarkDownload" });
      if (!response || !response.ok) {
        flashBadge("✗", "#f44336");
        showNotification("Aria2 Bridge", Aria2I18n.t("notifQuarkNotReady"));
      }
    } catch (err) {
      // 页面未加载 content script（如夸克网盘首页未完成渲染）
      console.warn("[Aria2 Bridge] Quark download error:", err.message);
      flashBadge("✗", "#f44336");
      showNotification("Aria2 Bridge", Aria2I18n.t("notifQuarkNotReady"));
    }
    return;
  }

  // Menu: Send to aria2（v2.0.0 起唯一下载入口）
  const url = info.linkUrl || info.srcUrl;
  if (!url) return;
  const referer = (tab && tab.url) || info.pageUrl || "";
  sendLinkToAria2(url, referer).catch((err) =>
    console.warn("[Aria2 Bridge] Right-click send error:", err.message)
  );
});
