import { beforeEach, describe, it, expect, vi } from "vitest";
import type { OrderRequestRecord } from "../../../supabase/functions/notify-owner/emails";
import {
  type AttachDeps,
  type CleanUpDeps,
  type OrderPhotoRow,
  type StartDeps,
  MAX_EMAIL_PHOTO_BYTES,
  MAX_ORDER_PHOTOS,
  MAX_ORIGINALS,
  MAX_SAVED_PHOTOS,
  cleanUpOrderPhotos,
  isOrderId,
  loadOrderPhotos,
  startOrderPhotos,
} from "../../../supabase/functions/notify-owner/orderPhotos";
import * as site from "../../lib/orderPhotos";

const orderId = "0b9f6f0e-3c1d-4a53-9d59-0d6a6f1f7a10";

const order = (overrides = {}): OrderRequestRecord => ({
  id: orderId,
  customer_name: "Ann",
  customer_email: "ann@example.com",
  customer_phone: null,
  note: null,
  items: [
    {
      product_id: "1",
      name: "Candle",
      size: '8" tall',
      price: 12,
      quantity: 2,
      line_total: 24,
    },
    {
      product_id: "2",
      name: "Mug",
      size: null,
      price: 18,
      quantity: 1,
      line_total: 18,
    },
  ],
  total: 42,
  email_sent: false,
  created_at: new Date().toISOString(),
  ...overrides,
});

const row = (overrides: Partial<OrderPhotoRow> = {}): OrderPhotoRow => ({
  order_id: orderId,
  product_id: "1",
  size: '8" tall',
  unit: null,
  path: null,
  original_path: null,
  ...overrides,
});

it("uses the same limits as the site", () => {
  expect(site.MAX_ORDER_PHOTOS).toBe(MAX_ORDER_PHOTOS);
  expect(site.MAX_EMAIL_PHOTO_BYTES).toBe(MAX_EMAIL_PHOTO_BYTES);
});

it("recognizes an order's id", () => {
  expect(isOrderId(orderId)).toBe(true);
  for (const id of ["../1", "", null, 1, `${orderId}&x=1`])
    expect(isOrderId(id)).toBe(false);
});

describe("startOrderPhotos", () => {
  const deps = {
    loadOrder: vi.fn<StartDeps["loadOrder"]>(),
    loadRows: vi.fn<StartDeps["loadRows"]>(),
    countCopies: vi.fn<StartDeps["countCopies"]>(),
    countOriginals: vi.fn<StartDeps["countOriginals"]>(),
    addRows: vi.fn<StartDeps["addRows"]>(),
    signUpload: vi.fn<StartDeps["signUpload"]>(),
  };
  const candle = {
    product_id: "1",
    size: '8" tall',
    unit: 2,
    type: "image/png",
  };
  const mug = { product_id: "2", size: null, unit: null, type: "image/jpeg" };
  const start = (...photos: unknown[]) =>
    startOrderPhotos(orderId, photos, deps);

  beforeEach(() => {
    deps.loadOrder.mockReset().mockResolvedValue(order());
    deps.loadRows.mockReset().mockResolvedValue([]);
    deps.countCopies.mockReset().mockResolvedValue(0);
    deps.countOriginals.mockReset().mockResolvedValue(0);
    deps.addRows.mockReset().mockResolvedValue(undefined);
    deps.signUpload
      .mockReset()
      .mockImplementation(async (bucket, path) => ({ path, token: bucket }));
  });

  it("lists the photos under their items and gives a link for each file", async () => {
    const { status, body } = await start(candle, mug);

    expect(status).toBe(200);
    const [rows] = deps.addRows.mock.calls[0];
    expect(rows).toMatchObject([
      { order_id: orderId, product_id: "1", size: '8" tall', unit: 2 },
      { order_id: orderId, product_id: "2", size: null, unit: null },
    ]);
    expect(rows[0].original_path).toMatch(new RegExp(`^${orderId}/.+\\.png$`));
    expect(rows[1].original_path).toMatch(/\.jpg$/);
    expect(rows[0].path).toMatch(/\.jpg$/);
    expect(body).toEqual({
      uploads: rows.map(({ path, original_path }) => ({
        original: { path: original_path, token: "order-originals" },
        copy: { path, token: "order-photos" },
      })),
    });
  });

  it("lists the photos before giving links, so clean-up can find every file", async () => {
    deps.addRows.mockRejectedValue(new Error("Database 500"));

    await expect(start(candle)).rejects.toThrow("Database 500");
    expect(deps.signUpload).not.toHaveBeenCalled();
  });

  it("refuses an order that is gone, old, emailed or already has photos", async () => {
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    for (const found of [
      null,
      order({ created_at: old }),
      order({ email_sent: true }),
    ]) {
      deps.loadOrder.mockResolvedValueOnce(found);
      expect((await start(candle)).status).toBe(404);
    }
    deps.loadRows.mockResolvedValueOnce([row()]);
    expect((await start(candle)).status).toBe(409);
    expect(deps.addRows).not.toHaveBeenCalled();
  });

  it("refuses photos that aren't photos or aren't for an item in the order", async () => {
    for (const photo of [
      null,
      "photo",
      { ...candle, product_id: "3" },
      { ...candle, size: "10 in" },
      { ...candle, type: "text/html" },
    ])
      expect((await start(mug, photo)).status).toBe(400);
    expect((await start()).status).toBe(400);
    const many = Array.from({ length: MAX_ORDER_PHOTOS + 1 }, () => mug);
    expect((await start(...many)).status).toBe(400);
    expect(deps.addRows).not.toHaveBeenCalled();
  });

  it("stops keeping files once the space set aside is full", async () => {
    deps.countOriginals.mockResolvedValue(MAX_ORIGINALS);
    expect((await start(mug)).body).toMatchObject({
      uploads: [{ original: null, copy: { token: "order-photos" } }],
    });

    deps.countOriginals.mockResolvedValue(0);
    deps.countCopies.mockResolvedValue(MAX_SAVED_PHOTOS);
    expect((await start(mug)).body).toMatchObject({
      uploads: [{ original: { token: "order-originals" }, copy: null }],
    });
  });
});

describe("loadOrderPhotos", () => {
  const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const deps = {
    loadRows: vi.fn<AttachDeps["loadRows"]>(),
    listFiles: vi.fn<AttachDeps["listFiles"]>(),
    readStart: vi.fn<AttachDeps["readStart"]>(),
    signDownload: vi.fn<AttachDeps["signDownload"]>(),
  };
  const files = (
    originals: Record<string, number>,
    copies: Record<string, number> = {}
  ) =>
    deps.listFiles.mockImplementation(
      async (bucket) =>
        new Map(
          Object.entries(bucket === "order-originals" ? originals : copies)
        )
    );

  beforeEach(() => {
    deps.loadRows.mockReset();
    deps.listFiles.mockReset();
    deps.readStart.mockReset().mockResolvedValue(JPG);
    deps.signDownload
      .mockReset()
      .mockImplementation(async (bucket, path) => `link:${bucket}/${path}`);
  });

  it("attaches the originals, named after their items", async () => {
    deps.loadRows.mockResolvedValue([
      row({ product_id: "2", size: null, original_path: "m", path: "mc" }),
      row({ unit: 2, original_path: "b", path: "bc" }),
      row({ unit: 1, original_path: "a", path: "ac" }),
      row({ unit: 2, original_path: "c", path: "cc" }),
    ]);
    files({ m: 5, a: 5, b: 5, c: 5 });

    const photos = await loadOrderPhotos(order(), deps);

    expect(photos).toEqual({
      files: [
        ['Candle (8" tall) #1', "Candle (8 tall) #1 - photo 1.jpg"],
        ['Candle (8" tall) #2', "Candle (8 tall) #2 - photo 1.jpg"],
        ['Candle (8" tall) #2', "Candle (8 tall) #2 - photo 2.jpg"],
        ["Mug", "Mug - photo 1.jpg"],
      ].map(([item, filename]) => ({ item, filename })),
      smaller: 0,
      missing: [],
      attachments: [
        ["Candle (8 tall) #1 - photo 1.jpg", "a"],
        ["Candle (8 tall) #2 - photo 1.jpg", "b"],
        ["Candle (8 tall) #2 - photo 2.jpg", "c"],
        ["Mug - photo 1.jpg", "m"],
      ].map(([filename, path]) => ({
        filename,
        path: `link:order-originals/${path}`,
      })),
    });
  });

  it("adds small previews in the room that's left", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deps.loadRows.mockResolvedValue([
      row({ unit: 1, original_path: "a", path: "ac" }),
      row({ unit: 2, original_path: "b", path: "bc" }),
      row({ product_id: "2", size: null, original_path: "m", path: "mc" }),
    ]);
    files({ a: MAX_EMAIL_PHOTO_BYTES - 20, b: 5, m: 5 }, { ac: 4, bc: 7, mc: 4 });
    deps.signDownload.mockImplementation(async (bucket, path) => {
      if (path === "mc") throw new Error("Storage 500");
      return `link:${bucket}/${path}`;
    });

    const photos = await loadOrderPhotos(order(), deps);

    expect(photos.files.map(({ preview }) => preview)).toEqual([
      "preview-1",
      undefined,
      undefined,
    ]);
    expect(photos.attachments).toHaveLength(4);
    expect(photos.attachments[3]).toEqual({
      filename: "Candle (8 tall) #1 - photo 1 (small preview).jpg",
      path: "link:order-photos/ac",
      content_id: "preview-1",
    });
  });

  it("falls back to the small copy, and says which photos are missing", async () => {
    deps.loadRows.mockResolvedValue([
      row({ original_path: "a", path: "ac" }),
      row({ product_id: "2", size: null, original_path: "m", path: "mc" }),
    ]);
    files({}, { ac: 5 });

    const photos = await loadOrderPhotos(order(), deps);

    expect(photos.attachments[0].path).toBe("link:order-photos/ac");
    expect(photos).toMatchObject({
      files: [{ item: 'Candle (8" tall)' }],
      smaller: 1,
      missing: ["Mug"],
    });
  });

  it("keeps the email under its size limit", async () => {
    deps.loadRows.mockResolvedValue([
      row({ unit: 1, original_path: "a", path: "ac" }),
      row({ unit: 2, original_path: "b", path: "bc" }),
    ]);
    files({ a: MAX_EMAIL_PHOTO_BYTES - 10, b: 11 }, { ac: 6, bc: 5 });

    const photos = await loadOrderPhotos(order(), deps);

    expect(photos.attachments.map(({ path }) => path)).toEqual([
      "link:order-originals/a",
      "link:order-photos/bc",
      "link:order-photos/bc",
    ]);
  });

  it("doesn't attach files that aren't photos", async () => {
    deps.loadRows.mockResolvedValue([row({ original_path: "a" })]);
    files({ a: 5 });
    deps.readStart.mockResolvedValue(new TextEncoder().encode("<script>"));

    expect(await loadOrderPhotos(order(), deps)).toMatchObject({
      attachments: [],
      missing: ['Candle (8" tall)'],
    });
  });

  it("doesn't look for files when the order has no photos", async () => {
    deps.loadRows.mockResolvedValue([]);

    expect((await loadOrderPhotos(order(), deps)).attachments).toEqual([]);
    expect(deps.listFiles).not.toHaveBeenCalled();
  });
});

describe("cleanUpOrderPhotos", () => {
  const cleanUp = {
    expiredOriginals: vi.fn<CleanUpDeps["expiredOriginals"]>(),
    expiredPhotos: vi.fn<CleanUpDeps["expiredPhotos"]>(),
    removeFiles: vi.fn<CleanUpDeps["removeFiles"]>(),
    forgetOriginals: vi.fn<CleanUpDeps["forgetOriginals"]>(),
    removeRows: vi.fn<CleanUpDeps["removeRows"]>(),
  };

  beforeEach(() => {
    cleanUp.expiredOriginals.mockReset().mockResolvedValue([]);
    cleanUp.expiredPhotos.mockReset().mockResolvedValue([]);
    cleanUp.removeFiles.mockReset().mockResolvedValue(undefined);
    cleanUp.forgetOriginals.mockReset().mockResolvedValue(undefined);
    cleanUp.removeRows.mockReset().mockResolvedValue(undefined);
  });

  it("deletes the files and their rows until none are left", async () => {
    cleanUp.expiredPhotos
      .mockResolvedValueOnce([
        { id: "a", path: "1/a.jpg" },
        { id: "b", path: "1/b.jpg" },
      ])
      .mockResolvedValueOnce([{ id: "c", path: "2/c.jpg" }]);

    expect(await cleanUpOrderPhotos(cleanUp)).toEqual({ originals: 0, copies: 3 });
    expect(cleanUp.removeFiles.mock.calls).toEqual([
      ["order-photos", ["1/a.jpg", "1/b.jpg"]],
      ["order-photos", ["2/c.jpg"]],
    ]);
    expect(cleanUp.removeRows.mock.calls).toEqual([[["a", "b"]], [["c"]]]);
  });

  it("deletes emailed originals but keeps their copies", async () => {
    cleanUp.expiredOriginals.mockResolvedValueOnce([{ id: "a", path: "1/a.png" }]);

    expect(await cleanUpOrderPhotos(cleanUp)).toEqual({ originals: 1, copies: 0 });
    expect(cleanUp.removeFiles.mock.calls).toEqual([
      ["order-originals", ["1/a.png"]],
    ]);
    expect(cleanUp.forgetOriginals).toHaveBeenCalledWith(["a"]);
    expect(cleanUp.removeRows).not.toHaveBeenCalled();
  });

  it("deletes rows that never had a file", async () => {
    cleanUp.expiredPhotos.mockResolvedValueOnce([{ id: "a", path: null }]);

    expect((await cleanUpOrderPhotos(cleanUp)).copies).toBe(1);
    expect(cleanUp.removeFiles).not.toHaveBeenCalled();
    expect(cleanUp.removeRows).toHaveBeenCalledWith(["a"]);
  });

  it("keeps the rows when the files can't be deleted, to try again", async () => {
    cleanUp.expiredPhotos.mockResolvedValue([{ id: "a", path: "1/a.jpg" }]);
    cleanUp.removeFiles.mockRejectedValue(new Error("Storage 500"));

    await expect(cleanUpOrderPhotos(cleanUp)).rejects.toThrow("Storage 500");
    expect(cleanUp.removeRows).not.toHaveBeenCalled();
  });
});
