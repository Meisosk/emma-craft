import { beforeEach, describe, it, expect, vi } from "vitest";
import { MAX_COPY_BYTES } from "../../../supabase/functions/notify-owner/contactPhotos";
import {
  type CleanUpDeps,
  type OrderPhotoDeps,
  MAX_SAVED_PHOTOS,
  cleanUpOrderPhotos,
  saveOrderPhotos,
} from "../../../supabase/functions/notify-owner/orderPhotos";
import { testPhoto } from "../testPhoto";

const orderId = "0b9f6f0e-3c1d-4a53-9d59-0d6a6f1f7a10";

const order = (overrides = {}) => ({
  items: [
    {
      product_id: "1",
      name: "Candle",
      size: "8 in",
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
  created_at: new Date().toISOString(),
  ...overrides,
});

const copy = () => testPhoto("copy.jpg", 20, 20, "image/jpeg");

const formWith = (
  copies: (Blob | string)[],
  fields = {},
  emailed = copies.length
) => {
  const form = new FormData();
  const all = { order_id: orderId, product_id: "1", size: "8 in", ...fields };
  Object.entries(all).forEach(([key, value]) =>
    form.append(key, value as string)
  );
  for (let i = 0; i < emailed; i++) form.append("photos", new Blob(["full"]));
  copies.forEach((file) => form.append("copies", file));
  return form;
};

const deps = {
  loadOrder: vi.fn<OrderPhotoDeps["loadOrder"]>(),
  countPhotos: vi.fn<OrderPhotoDeps["countPhotos"]>(),
  addRows: vi.fn<OrderPhotoDeps["addRows"]>(),
  uploadFile: vi.fn<OrderPhotoDeps["uploadFile"]>(),
};

const expectNothingSaved = () => {
  expect(deps.addRows).not.toHaveBeenCalled();
  expect(deps.uploadFile).not.toHaveBeenCalled();
};

beforeEach(() => {
  deps.loadOrder.mockReset().mockResolvedValue(order());
  deps.countPhotos.mockReset().mockResolvedValue(0);
  deps.addRows.mockReset().mockResolvedValue(undefined);
  deps.uploadFile.mockReset().mockResolvedValue(undefined);
});

describe("saveOrderPhotos", () => {
  it("saves the copies under the item they belong to", async () => {
    const result = await saveOrderPhotos(
      formWith([await copy(), await copy()], { unit: "2" }),
      deps
    );

    expect(result).toBe("saved");
    const [rows] = deps.addRows.mock.calls[0];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      order_id: orderId,
      product_id: "1",
      size: "8 in",
      unit: 2,
    });
    expect(rows[0].path).toMatch(new RegExp(`^${orderId}/.+\\.jpg$`));
    expect(deps.uploadFile.mock.calls.map(([path]) => path)).toEqual(
      rows.map((row) => row.path)
    );
  });

  it("matches an item without a size", async () => {
    const result = await saveOrderPhotos(
      formWith([await copy()], { product_id: "2", size: "" }),
      deps
    );

    expect(result).toBe("saved");
    expect(deps.addRows.mock.calls[0][0][0]).toMatchObject({
      product_id: "2",
      size: null,
      unit: null,
    });
  });

  it("leaves contact form photos alone", async () => {
    const form = new FormData();
    form.append("photos", await copy());

    expect(await saveOrderPhotos(form, deps)).toBe("no_order");
    expectNothingSaved();
  });

  it("refuses an order that doesn't exist or isn't new", async () => {
    deps.loadOrder.mockResolvedValueOnce(null);
    expect(await saveOrderPhotos(formWith([await copy()]), deps)).toBe(
      "unknown_order"
    );

    const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    deps.loadOrder.mockResolvedValueOnce(order({ created_at: old }));
    expect(await saveOrderPhotos(formWith([await copy()]), deps)).toBe(
      "unknown_order"
    );
    expectNothingSaved();
  });

  it.each([{ product_id: "3" }, { size: "10 in" }])(
    "refuses an item that isn't in the order: %o",
    async (fields) => {
      expect(
        await saveOrderPhotos(formWith([await copy()], fields), deps)
      ).toBe("unknown_order");
      expectNothingSaved();
    }
  );

  it("refuses an order id that isn't one", async () => {
    expect(
      await saveOrderPhotos(formWith([await copy()], { order_id: "../1" }), deps)
    ).toBe("unknown_order");
    expect(deps.loadOrder).not.toHaveBeenCalled();
    expectNothingSaved();
  });

  it("lists emailed photos without a file when their copies can't be used", async () => {
    const huge = new Uint8Array(MAX_COPY_BYTES + 1);
    huge.set([0xff, 0xd8, 0xff]);
    const photo = await copy();

    for (const copies of [
      [],
      [photo],
      ["text", photo],
      [new Blob(["<script>"]), photo],
      [new Blob([huge]), photo],
    ]) {
      deps.addRows.mockClear();
      expect(await saveOrderPhotos(formWith(copies, {}, 2), deps)).toBe(
        "no_copies"
      );
      const [rows] = deps.addRows.mock.calls[0];
      expect(rows.map((row) => row.path)).toEqual([null, null]);
      expect(rows[0]).toMatchObject({ order_id: orderId, product_id: "1" });
    }
    expect(deps.uploadFile).not.toHaveBeenCalled();
  });

  it("stops saving once the space set aside is full", async () => {
    deps.countPhotos.mockResolvedValue(MAX_SAVED_PHOTOS - 1);

    expect(
      await saveOrderPhotos(formWith([await copy(), await copy()]), deps)
    ).toBe("full");
    expect(deps.addRows.mock.calls[0][0].map((row) => row.path)).toEqual([
      null,
      null,
    ]);
    expect(deps.uploadFile).not.toHaveBeenCalled();
    expect(await saveOrderPhotos(formWith([await copy()]), deps)).toBe("saved");
  });
});

describe("cleanUpOrderPhotos", () => {
  const cleanUp = {
    expiredPhotos: vi.fn<CleanUpDeps["expiredPhotos"]>(),
    removeFiles: vi.fn<CleanUpDeps["removeFiles"]>(),
    removeRows: vi.fn<CleanUpDeps["removeRows"]>(),
  };

  beforeEach(() => {
    cleanUp.expiredPhotos.mockReset().mockResolvedValue([]);
    cleanUp.removeFiles.mockReset().mockResolvedValue(undefined);
    cleanUp.removeRows.mockReset().mockResolvedValue(undefined);
  });

  it("deletes the files and their rows until none are left", async () => {
    cleanUp.expiredPhotos
      .mockResolvedValueOnce([
        { id: "a", path: "1/a.jpg" },
        { id: "b", path: "1/b.jpg" },
      ])
      .mockResolvedValueOnce([{ id: "c", path: "2/c.jpg" }]);

    expect(await cleanUpOrderPhotos(cleanUp)).toBe(3);
    expect(cleanUp.removeFiles.mock.calls).toEqual([
      [["1/a.jpg", "1/b.jpg"]],
      [["2/c.jpg"]],
    ]);
    expect(cleanUp.removeRows.mock.calls).toEqual([[["a", "b"]], [["c"]]]);
  });

  it("deletes rows that never had a file", async () => {
    cleanUp.expiredPhotos.mockResolvedValueOnce([{ id: "a", path: null }]);

    expect(await cleanUpOrderPhotos(cleanUp)).toBe(1);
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
