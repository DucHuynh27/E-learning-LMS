import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../lib/learning-api";

afterEach(() => vi.unstubAllGlobals());

describe("LMS API responses", () => {
  it("returns data from the standard response envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: null })));

    await expect(api<null>("/quiz-attempts/active")).resolves.toBeNull();
  });

  it("rejects a successful response without the standard envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ result: [] })));

    await expect(api("/courses")).rejects.toMatchObject({
      message: "Phản hồi từ máy chủ LMS không đúng định dạng.",
      status: 200,
    } satisfies Partial<ApiError>);
  });
});
