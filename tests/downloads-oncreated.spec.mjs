// onCreated 不再转发（v2.0.0）：JS 触发的浏览器下载不再被取消/转发 aria2，
// 一律浏览器原生完成。onCreated 兜底代码保留在 intercept.js
// （AUTO_INTERCEPT_ENABLED = false），相关纯函数（hasSignedUrlToken /
// cleanupStaleDownloads）仍有测试覆盖。
import { test, expect, gotoTestPage, TEST_PAGE } from "./fixtures.mjs";

const PAGE = TEST_PAGE;

// 进行中的浏览器下载项数（未被扩展 cancel = 结构性验证）
async function browserInProgressCount(sw) {
  return sw.evaluate(
    async () => (await chrome.downloads.search({})).filter((i) => i.state === "in_progress").length
  );
}

test.describe("onCreated 不再转发（v2.0.0）", () => {
  test.beforeEach(async ({ page, setupConfig }) => {
    await setupConfig();
    await gotoTestPage(page);
  });

  test("JS 触发浏览器下载 → 不取消、不转发，原生下载保持进行中", async ({ page, sw, mock }) => {
    // /hold.bin 是挂起下载（10MB 只发 1KB），下载永远 in_progress
    await page.click("#link-bin");

    // 浏览器下载进行中（未被扩展 cancel）
    await expect.poll(async () => browserInProgressCount(sw)).toBeGreaterThanOrEqual(1);

    // 不转发 aria2
    expect((await mock.addUris()).length).toBe(0);
  });

  test("JS 触发带一次性 token 的下载 → 不转发，浏览器原生下载", async ({ page, sw, mock }) => {
    // 以前这类 URL 由 onCreated 检测后放行浏览器；现在一律不拦，浏览器原生下载
    await page.evaluate((href) => {
      const a = document.createElement("a");
      a.href = href;
      a.download = "test.pdf";
      document.body.appendChild(a);
      a.click();
    }, `${PAGE}spa-download?t=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sig1.sig2`);

    // 浏览器下载进行中
    await expect.poll(async () => browserInProgressCount(sw)).toBeGreaterThanOrEqual(1);

    // 不转发 aria2
    expect((await mock.addUris()).length).toBe(0);
  });

  test("hasSignedUrlToken：Referrer 命中内置站点列表（jiaoyanyun 页面下载第三方 CDN 文件）", async ({
    sw,
  }) => {
    // 纯函数仍保留（processDownload 夸克链路用）：下载 URL 是普通 CDN（无签名参数），
    // 但页面（referrer）在 jiaoyanyun 域名下
    const result = await sw.evaluate(() =>
      hasSignedUrlToken(
        "https://cdn.example.com/files/paper.pdf",
        "https://xbresource.jiaoyanyun.com/#/exampaperDetail?id=abc"
      )
    );
    expect(result).toBe(true);
    // 对照：无签名参数且非内置站点的 URL → 不命中
    const negative = await sw.evaluate(() =>
      hasSignedUrlToken("https://cdn.example.com/files/paper.pdf", "https://example.com/page")
    );
    expect(negative).toBe(false);
  });

  test("cleanupStaleDownloads：清理 USER_CANCELED/USER_SHUTDOWN 残留，保留其他中断", async ({
    sw,
  }) => {
    // 在 SW 环境里临时替换 chrome.downloads（每个测试独立 context，不影响其他用例）
    const erased = await sw.evaluate(async () => {
      self.__erased = [];
      const realSearch = chrome.downloads.search;
      const realErase = chrome.downloads.erase;
      chrome.downloads.search = async () => [
        { id: 1, interruptReason: "USER_CANCELED" },
        { id: 2, interruptReason: "USER_SHUTDOWN" },
        { id: 3, interruptReason: "FILE_FAILED" }, // 其他原因中断：不应被清理
      ];
      chrome.downloads.erase = async (id) => {
        self.__erased.push(id);
      };
      await cleanupStaleDownloads();
      chrome.downloads.search = realSearch;
      chrome.downloads.erase = realErase;
      return self.__erased;
    });

    expect(erased).toEqual([1, 2]);
  });
});
