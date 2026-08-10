// ModelScope 一键下载测试：文件树获取、过滤、URL 编码、origin 参数、失败处理
import { test, expect } from "./fixtures.mjs";

test.describe("ModelScope 下载", () => {
  // 在 SW 中替换 fetch 来模拟 ModelScope API（扩展 SW 的 fetch 不受 page.route 拦截）
  async function mockMsApi(sw, payload) {
    return sw.evaluate(async (mockPayload) => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = async (url) => {
        if (String(url).includes("api/v1/models/")) {
          return { ok: true, json: async () => mockPayload };
        }
        return realFetch(url);
      };
      try {
        return await fetchMsFileList("org/model", "https://modelscope.cn");
      } finally {
        globalThis.fetch = realFetch;
      }
    }, payload);
  }

  test("获取文件树：过滤元数据/目录，URL 正确编码，resolve/master 直链", async ({ sw }) => {
    const files = await mockMsApi(sw, {
      Code: 200,
      Data: {
        Files: [
          { Path: "model.safetensors", Size: 123456, Type: "blob" },
          { Path: "config.json", Size: 512, Type: "blob" },
          { Path: "README.md", Size: 1024, Type: "blob" }, // 应过滤
          { Path: ".gitattributes", Size: 100, Type: "blob" }, // 应过滤
          { Path: "sub dir/weights.onnx", Size: 99, Type: "blob" }, // 路径含空格 → 编码
          { Path: "sub dir", Size: 0, Type: "tree" }, // 目录应跳过
        ],
      },
    });

    expect(files).not.toBeNull();
    expect(files.length).toBe(3);

    const model = files.find((f) => f.path === "model.safetensors");
    expect(model.url).toBe(
      "https://modelscope.cn/models/org/model/resolve/master/model.safetensors"
    );
    expect(model.size).toBe(123456);

    const spaced = files.find((f) => f.path === "sub dir/weights.onnx");
    expect(spaced.url).toBe(
      "https://modelscope.cn/models/org/model/resolve/master/sub%20dir/weights.onnx"
    );

    // 元数据被过滤
    expect(files.some((f) => f.path === "README.md")).toBe(false);
    expect(files.some((f) => f.path === ".gitattributes")).toBe(false);
  });

  test("origin 参数：modelscope.ai 国际站直链打对应域名", async ({ sw }) => {
    const files = await sw.evaluate(async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = async (url) => {
        if (String(url).includes("api/v1/models/")) {
          return {
            ok: true,
            json: async () => ({
              Code: 200,
              Data: { Files: [{ Path: "config.json", Size: 512, Type: "blob" }] },
            }),
          };
        }
        return realFetch(url);
      };
      try {
        return await fetchMsFileList("org/model", "https://modelscope.ai");
      } finally {
        globalThis.fetch = realFetch;
      }
    });

    expect(files).not.toBeNull();
    expect(files.length).toBe(1);
    expect(files[0].url).toBe("https://modelscope.ai/models/org/model/resolve/master/config.json");
  });

  test("API 失败（fetch 抛错）→ 返回 null", async ({ sw }) => {
    const result = await sw.evaluate(async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        throw new Error("network down");
      };
      try {
        return await fetchMsFileList("org/model", "https://modelscope.cn");
      } finally {
        globalThis.fetch = realFetch;
      }
    });
    expect(result).toBeNull();
  });

  test("API 非 200 → 返回 null", async ({ sw }) => {
    const result = await sw.evaluate(async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => ({
        ok: false,
        status: 500,
      });
      try {
        return await fetchMsFileList("org/model", "https://modelscope.cn");
      } finally {
        globalThis.fetch = realFetch;
      }
    });
    expect(result).toBeNull();
  });

  test("响应体缺少 Data.Files → 返回 null（防坏 payload）", async ({ sw }) => {
    const result = await sw.evaluate(async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({ Code: 500, Message: "boom" }),
      });
      try {
        return await fetchMsFileList("org/model", "https://modelscope.cn");
      } finally {
        globalThis.fetch = realFetch;
      }
    });
    expect(result).toBeNull();
  });
});
