// 右键发送失败反馈（v2.0.0）：右键菜单“发送到 aria2”时 aria2 不可用
// （RPC error / HTTP 500）→ 系统通知失败信息 + Badge ✗
// 成功场景见 context-menu.spec.mjs 的 sendLinkToAria2 用例组
import { test, expect } from "./fixtures.mjs";

// 在 SW 里 patch chrome.notifications.create，记录通知调用
// （headless 下真实通知不展示，用调用记录断言）
async function watchNotifications(sw) {
  await sw.evaluate(() => {
    globalThis.__notifications = [];
    const orig = chrome.notifications.create;
    chrome.notifications.create = (opts) => {
      globalThis.__notifications.push({ title: opts.title, message: opts.message });
      return orig(opts);
    };
  });
}

async function notifications(sw) {
  return sw.evaluate(() => globalThis.__notifications || []);
}

test.describe("右键发送失败 → 通知反馈", () => {
  test.beforeEach(async ({ sw, setupConfig }) => {
    await setupConfig();
    await watchNotifications(sw);
  });

  test("RPC 返回 error → 失败通知包含错误信息，无 addUri 成功", async ({ sw, mock }) => {
    await mock.config({ failMode: "error", errorMessage: "RPC secret mismatch" });

    await sw.evaluate(() =>
      sendLinkToAria2("https://example.com/files/pack.zip", "https://example.com/")
    );

    await expect.poll(async () => (await notifications(sw)).length).toBeGreaterThanOrEqual(1);
    const notif = (await notifications(sw))[0];
    // 错误信息来自 mock（语言无关），标题固定含 "Aria2 Bridge"（i18n 前后缀一致）
    expect(notif.message).toContain("RPC secret mismatch");
    expect(notif.title).toContain("Aria2 Bridge");
  });

  test("HTTP 500 → 失败通知包含 HTTP 状态码", async ({ sw, mock }) => {
    await mock.config({ failMode: "http500" });

    await sw.evaluate(() =>
      sendLinkToAria2("https://example.com/files/pack.zip", "https://example.com/")
    );

    await expect.poll(async () => (await notifications(sw)).length).toBeGreaterThanOrEqual(1);
    const notif = (await notifications(sw))[0];
    expect(notif.message).toContain("HTTP 500");
  });

  test("非法 URL（blob:）→ 不调 RPC，无通知", async ({ sw, mock }) => {
    await sw.evaluate(() =>
      sendLinkToAria2("blob:https://example.com/uuid", "https://example.com/")
    );

    await new Promise((r) => setTimeout(r, 500));
    expect((await mock.addUris()).length).toBe(0);
    expect((await notifications(sw)).length).toBe(0);
  });
});
