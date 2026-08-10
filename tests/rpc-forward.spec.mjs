// RPC 转发细节测试（v2.0.0）：请求格式、rpc-secret、headers（UA/Referer/Cookie）、
// 文件名提取。触发方式：sendLinkToAria2（右键发送主链路，见 context-menu.spec.mjs）
import { test, expect } from "./fixtures.mjs";

const PAGE = "https://example.com/";
const ZIP_URL = `${PAGE}files/pack.zip`;

// 通过 sendLinkToAria2 发送 pack.zip 并等待 addUri 到达 mock
// 注意：evaluate 回调运行在 SW 上下文，闭包变量必须作为参数传入
async function sendZip(sw, mock) {
  await sw.evaluate(({ url, referer }) => sendLinkToAria2(url, referer), {
    url: ZIP_URL,
    referer: PAGE,
  });
  await expect.poll(async () => (await mock.addUris()).length).toBeGreaterThanOrEqual(1);
}

test.describe("RPC 转发", () => {
  test.beforeEach(async ({ sw, setupConfig }) => {
    await setupConfig();
  });

  test("addUri 请求体符合 aria2 JSON-RPC 规范", async ({ sw, mock }) => {
    await sendZip(sw, mock);
    const [add] = await mock.addUris();

    expect(add.body.jsonrpc).toBe("2.0");
    expect(add.body.method).toBe("aria2.addUri");
    expect(typeof add.body.id).toBe("string");
    expect(add.body.id).toMatch(/^bridge_/);
    // params[0] = URL 数组
    expect(Array.isArray(add.params[0])).toBe(true);
    expect(add.params[0][0]).toBe(ZIP_URL);
  });

  test("配置 rpcSecret → 请求带 token: 前缀参数", async ({ sw, mock, setupConfig }) => {
    await setupConfig({ rpcSecret: "MySecret" });
    await sendZip(sw, mock);

    const [add] = await mock.addUris();
    expect(add.params[0]).toBe("token:MySecret");
    expect(add.params[1][0]).toBe(ZIP_URL);
  });

  test("未配置 secret → 不带 token 参数", async ({ sw, mock }) => {
    await sendZip(sw, mock);
    const [add] = await mock.addUris();
    expect(add.params[0][0]).toBe(ZIP_URL);
  });

  test("透传 User-Agent / Referer / Cookie 头部", async ({ sw, mock, context }) => {
    // 给目标域种一个 cookie（模拟登录态下载）
    await context.addCookies([{ name: "sid", value: "abc123", url: PAGE }]);
    await sendZip(sw, mock);

    const [add] = await mock.addUris();
    const headers = add.params[1].header;
    expect(Array.isArray(headers)).toBe(true);

    // UA：与浏览器一致（取 SW 真实 UA，断言前缀即可）
    const ua = headers.find((h) => h.startsWith("User-Agent: "));
    expect(ua).toBeTruthy();

    // Referer：右键发送时传入的页面 URL
    expect(headers).toContain(`Referer: ${PAGE}`);

    // Cookie：种下的 sid 透传
    expect(headers).toContain("Cookie: sid=abc123");
  });

  test("URL 带文件名 → options.out 提取文件名", async ({ sw, mock }) => {
    await sendZip(sw, mock);
    const [add] = await mock.addUris();
    expect(add.params[1].out).toBe("pack.zip");
  });
});
