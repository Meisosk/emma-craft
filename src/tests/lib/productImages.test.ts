import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  storagePathFromUrl,
  uploadProductImage,
  deleteProductImage,
} from "../../lib/productImages";

// Mocks by relative path don't apply in browser mode here (the space in the
// project folder's path breaks the match), so fake the Supabase package instead.
const PREFIX =
  "https://example.supabase.co/storage/v1/object/public/emma-craft-images/";

const { upload, remove, from } = vi.hoisted(() => {
  const upload = vi.fn(() => Promise.resolve({ error: null }));
  const remove = vi.fn(() => Promise.resolve({ error: null }));
  const from = vi.fn(() => ({
    upload,
    remove,
    getPublicUrl: (path: string) => ({
      data: {
        publicUrl: `https://example.supabase.co/storage/v1/object/public/emma-craft-images/${path}`,
      },
    }),
  }));
  return { upload, remove, from };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ storage: { from } }),
}));

beforeEach(() => {
  upload.mockClear();
  remove.mockClear();
});

describe("productImages", () => {
  it("finds the file path in a storage link", () => {
    expect(storagePathFromUrl(`${PREFIX}products/a.jpg`)).toBe("products/a.jpg");
  });

  it("ignores photos stored somewhere else", () => {
    expect(storagePathFromUrl("data:image/jpeg;base64,cGhvdG8=")).toBeNull();
    expect(storagePathFromUrl(undefined)).toBeNull();
  });

  it("uploads under a fresh name with long-lived caching", async () => {
    const file = new Blob(["photo"], { type: "image/jpeg" });

    const url = await uploadProductImage(file);

    expect(from).toHaveBeenCalledWith("emma-craft-images");
    expect(upload).toHaveBeenCalledWith(
      expect.stringMatching(/^products\/[\w-]+\.jpg$/),
      file,
      { contentType: "image/jpeg", cacheControl: "31536000" }
    );
    expect(url.startsWith(`${PREFIX}products/`)).toBe(true);
  });

  it("deletes stored files and skips photos stored elsewhere", async () => {
    await deleteProductImage(`${PREFIX}products/a.jpg`);
    await deleteProductImage("data:image/jpeg;base64,cGhvdG8=");

    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(["products/a.jpg"]);
  });
});
