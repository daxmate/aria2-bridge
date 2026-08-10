// 默认不拦截验证（v2.0.0）：
// 点击下载不再被扩展拦截 → 浏览器原生下载，无 Toast、无 aria2 转发。
// 需要走 aria2 的任务通过右键菜单“发送到 aria2”（见 context-menu.spec.mjs）
import { test, expect, gotoTestPage, TEST_PAGE } from "./fixtures.mjs";

const PAGE = TEST_PAGE;

// 当前浏览器下载管理器中的下载项数
// （扩展不拦截 → 下载应出现在浏览器下载管理器，而不是被 cancel+转发）
async function browserDownloadCount(sw) {
  return sw.evaluate(async () => (await chrome.downloads.search({})).length);
}

// 进行中的浏览器下载项数（SPA 挂起下载等）
async function browserInProgressCount(sw) {
  return sw.evaluate(
    async () => (await chrome.downloads.search({})).filter((i) => i.state === "in_progress").length
  );
}

test.describe("默认不拦截（v2.0.0）", () => {
  test.beforeEach(async ({ page, setupConfig }) => {
    await setupConfig();
    await gotoTestPage(page);
  });

  test("左键点击 .zip 链接 → 浏览器原生下载，不转发 aria2，无 Toast", async ({
    page,
    sw,
    mock,
  }) => {
    await page.click("#link-zip");

    // 浏览器发起下载（mock /files/ 带 attachment 头 → 真实下载项）
    await expect.poll(async () => browserDownloadCount(sw)).toBeGreaterThanOrEqual(1);

    // 扩展不拦截：无 Toast、无 RPC 转发
    expect(await page.locator(".swal2-toast").count()).toBe(0);
    expect((await mock.addUris()).length).toBe(0);
  });

  test("无后缀普通链接 → 不拦截，正常导航", async ({ page, mock }) => {
    await page.click("#link-plain");
    await expect(page).toHaveURL(/\/page$/);
    await expect(page.locator("h1")).toContainText("Plain Page");

    // 不应有任何 RPC 请求
    const { requests } = await mock.requests();
    expect(requests.length).toBe(0);
  });

  test("hash 链接 → 不拦截", async ({ page, mock }) => {
    await page.click("#link-hash");
    await expect(page).toHaveURL(/#section$/);
    expect(await page.locator(".swal2-toast").count()).toBe(0);
    const { requests } = await mock.requests();
    expect(requests.length).toBe(0);
  });

  test("download 属性 + 无后缀（SPA 挂起下载）→ 浏览器原生下载保持进行中，不转发", async ({
    page,
    sw,
    mock,
  }) => {
    await page.click("#link-dlattr");

    // 浏览器下载进行中（未被扩展 cancel）
    await expect.poll(async () => browserInProgressCount(sw)).toBeGreaterThanOrEqual(1);

    // 无 Toast、无转发
    expect(await page.locator(".swal2-toast").count()).toBe(0);
    expect((await mock.addUris()).length).toBe(0);
  });

  test("中键点击 download 属性 + .zip 链接 → 不拦截", async ({ page, sw, mock }) => {
    await page.click("#link-mid", { button: "middle" });

    // 浏览器原生下载发生
    await expect.poll(async () => browserDownloadCount(sw)).toBeGreaterThanOrEqual(1);

    // 无 Toast、无 RPC 转发
    expect(await page.locator(".swal2-toast").count()).toBe(0);
    expect((await mock.addUris()).length).toBe(0);
  });

  test("Ctrl+点击 → 不拦截（新标签页打开）", async ({ page, context, mock }) => {
    // macOS 上 Ctrl+点击是右键菜单：新标签页修饰键 macOS 用 Meta，Linux/Windows 用 Control
    const NEW_TAB_MOD = process.platform === "darwin" ? "Meta" : "Control";
    const [newPage] = await Promise.all([
      context.waitForEvent("page"),
      page.click("#link-plain", { modifiers: [NEW_TAB_MOD] }),
    ]);
    await expect(newPage).toHaveURL(/\/page$/);
    await newPage.close();

    expect(await page.locator(".swal2-toast").count()).toBe(0);
    const { requests } = await mock.requests();
    expect(requests.length).toBe(0);
  });

  test("左键点击 magnet 链接 → 不拦截（无 Toast 无 RPC）", async ({ page, mock }) => {
    await page.click("#link-magnet");

    // 无 Toast、无 RPC 转发（浏览器尝试调用外部协议 handler）
    await page.waitForTimeout(600);
    expect(await page.locator(".swal2-toast").count()).toBe(0);
    const { requests } = await mock.requests();
    expect(requests.length).toBe(0);
  });
});
