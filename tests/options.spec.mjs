// 设置页测试：默认值回显、自动保存、字段格式化、enabled → Badge、语言切换
import { test, expect } from "./fixtures.mjs";

// 收集页面中未解析的 i18n 文本：data-i18n 元素文本仍等于 key 本身（或 placeholder 未替换）
async function unresolvedKeys(page) {
  return page.evaluate(() => {
    const bad = [];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (el.textContent.trim() === key) bad.push(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (el.placeholder === key) bad.push(key + " (placeholder)");
    });
    return bad;
  });
}

test.describe("设置页", () => {
  test.beforeEach(async ({ page, setupConfig, extensionId }) => {
    await setupConfig();
    await page.goto(`chrome-extension://${extensionId}/options.html`, {
      waitUntil: "domcontentloaded",
    });
    // 等 settings 加载完成（DOMContentLoaded 异步 loadSettings）
    await expect(page.locator("#rpcUrl")).toHaveValue("http://127.0.0.1:18951/jsonrpc", {
      timeout: 15000,
    });
  });

  test("所有 data-i18n 文案均已渲染（zh_CN，无原始 key 残留）", async ({ page }) => {
    // 回归覆盖：options.html 曾引用不存在的 key（optionsSectionRpc/optionsRpcSecretLabel），
    // 界面直接显示 key 文本（applyI18n 回退返回 key 本身）
    await expect.poll(() => unresolvedKeys(page)).toEqual([]);
  });

  test("切换英文后所有 data-i18n 文案均已渲染", async ({ page }) => {
    await page.selectOption("#localeSelect", "en");
    await expect.poll(() => unresolvedKeys(page)).toEqual([]);
  });

  test("默认值回显（未配置时）", async ({ page, sw, extensionId }) => {
    // 清空 storage 配置 → 重新打开选项页应回显代码默认值
    await sw.evaluate(() => chrome.storage.sync.clear());
    await page.goto(`chrome-extension://${extensionId}/options.html`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator("#rpcUrl")).toHaveValue("http://localhost:6800/jsonrpc", {
      timeout: 15000,
    });
    await expect(page.locator("#notifyDownloadComplete")).toBeChecked();
  });

  test("拦截相关选项已移除（v2.0.0 默认不拦截）", async ({ page }) => {
    // 2.0.0 起自动拦截停用：不拦截域名 / 拦截后缀 / 总开关 / 拦磁力 / 跳 token 的 UI 全部移除
    for (const id of [
      "bypassDomains",
      "downloadExts",
      "enabled",
      "interceptMagnet",
      "skipTokenDownloads",
    ]) {
      expect(await page.locator(`#${id}`).count()).toBe(0);
    }
    // 保留：下载完成通知开关 + 手动发送提示
    await expect(page.locator("#notifyDownloadComplete")).toBeVisible();
  });

  test("notifyDownloadComplete 开关 → change 自动保存到 storage", async ({ page, sw }) => {
    // 默认开启（setupConfig 未覆盖该字段 → 走 DEFAULT_CONFIG）
    await expect(page.locator("#notifyDownloadComplete")).toBeChecked();

    await page.locator("#notifyDownloadComplete").uncheck();
    await expect
      .poll(async () => {
        const data = await sw.evaluate(() => chrome.storage.sync.get("notifyDownloadComplete"));
        return data.notifyDownloadComplete;
      })
      .toBe(false);

    // 重新勾选 → 恢复 true
    await page.locator("#notifyDownloadComplete").check();
    await expect
      .poll(async () => {
        const data = await sw.evaluate(() => chrome.storage.sync.get("notifyDownloadComplete"));
        return data.notifyDownloadComplete;
      })
      .toBe(true);
  });

  test("设置页保存不再覆盖拦截相关字段（v2.0.0）", async ({ page, sw }) => {
    // 预置旧版本存的拦截字段值
    await sw.evaluate(() =>
      chrome.storage.sync.set({ skipTokenDownloads: false, downloadExts: [".bin"] })
    );
    // 页面触发一次保存（改 RPC 地址）
    await page.fill("#rpcUrl", "http://192.168.1.10:6800/jsonrpc");
    await page.locator("#rpcUrl").blur();

    // 拦截字段保持原值：options.js 不再读写它们（UI 已移除）
    await expect
      .poll(async () => {
        const data = await sw.evaluate(() =>
          chrome.storage.sync.get(["skipTokenDownloads", "downloadExts"])
        );
        return data;
      })
      .toEqual({ skipTokenDownloads: false, downloadExts: [".bin"] });
  });

  test("修改 RPC 地址/密钥 → change 自动保存到 storage", async ({ page, sw }) => {
    await page.fill("#rpcUrl", "http://192.168.1.10:6800/jsonrpc");
    await page.fill("#rpcSecret", "s3cret");
    await page.locator("#rpcSecret").blur();

    await expect
      .poll(async () => {
        const data = await sw.evaluate(() => chrome.storage.sync.get(["rpcUrl", "rpcSecret"]));
        return data;
      })
      .toEqual({
        rpcUrl: "http://192.168.1.10:6800/jsonrpc",
        rpcSecret: "s3cret",
      });
  });

  test("语言切换 zh_CN → en → 界面即时更新", async ({ page, setupConfig, extensionId }) => {
    await setupConfig({ locale: "zh_CN" });
    await page.goto(`chrome-extension://${extensionId}/options.html`, {
      waitUntil: "domcontentloaded",
    });
    // 中文界面
    await expect(page.locator("h2")).toContainText("设置", { timeout: 15000 });

    await page.selectOption("#localeSelect", "en");

    // 标题与 RPC 地址 label 变英文
    await expect(page.locator("h2")).toContainText("Settings");
    await expect(page.locator('label[for="rpcUrl"]')).toHaveText("Aria2 RPC URL");
  });
});
