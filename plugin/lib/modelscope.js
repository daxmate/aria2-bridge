// ========================================
// Aria2 Bridge — ModelScope 一键下载
// 被 background.js importScripts 加载，与其余 lib/*.js 共享 SW 全局作用域
// 支持 modelscope.cn（国内站）与 modelscope.ai（国际站），API 结构一致
// ========================================

// 跳过常见的元数据文件（与 HF 保持一致）
const MS_SKIP_PATTERNS = [
  /^\.gitattributes$/,
  /^\.gitignore$/,
  /^README\.md$/,
  /^LICENSE(\..*)?$/,
  /^CONTRIBUTING\.md$/,
  /^SECURITY\.md$/,
  /^CODE_OF_CONDUCT\.md$/,
  /^\.git\/.*/,
];

function shouldSkipMsFile(path) {
  return MS_SKIP_PATTERNS.some((p) => p.test(path));
}

/**
 * 拉取 ModelScope 模型文件列表。
 * 文件列表 API：{origin}/api/v1/models/{modelId}/repo/files?Revision=master&Recursive=true
 * 返回 Data.Files[]，文件条目 Type 为 "blob"（目录为 "tree"）。
 * 下载直链：{origin}/models/{modelId}/resolve/master/{path}（直接流式 200，无需跟随重定向）
 *
 * @param {string} modelId 如 "Qwen/Qwen2.5-0.5B-Instruct"
 * @param {string} origin  "https://modelscope.cn" 或 "https://modelscope.ai"
 * @returns {Promise<Array|null>} [{path, size, url}]，失败返回 null
 */
async function fetchMsFileList(modelId, origin) {
  try {
    // modelId 如 "org/model"，API 路径需要保留 /
    const resp = await fetch(
      `${origin}/api/v1/models/${modelId}/repo/files?Revision=master&Recursive=true`,
      { headers: { Accept: "application/json" } }
    );
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    const items = data?.Data?.Files;
    if (!Array.isArray(items)) throw new Error("bad payload");

    const files = [];
    for (const item of items) {
      if (item.Type !== "blob") continue; // 目录（tree）跳过
      if (shouldSkipMsFile(item.Path)) continue;

      const pathParts = item.Path.split("/");
      const encodedPath = pathParts.map(encodeURIComponent).join("/");

      files.push({
        path: item.Path,
        size: item.Size,
        url: `${origin}/models/${modelId}/resolve/master/${encodedPath}`,
      });
    }

    return files;
  } catch (e) {
    console.error("[Aria2 Bridge] ModelScope file list error:", e);
    return null;
  }
}
