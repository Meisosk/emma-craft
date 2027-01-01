import { beforeEach, describe, it, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useProducts } from "../../hooks/useProducts";

const PREFIX = "https://example.supabase.co/storage/";

const db = vi.hoisted(() => {
  type Values = Record<string, unknown>;
  return {
    rows: [] as Values[],
    reviews: [] as Values[] | null,
    saved: [] as Values[],
    removed: [] as string[],
    uploads: 0,
    failUploadAt: 0,
    failSave: false,
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const save = (values: Record<string, unknown>, id?: string) => ({
      select: () => ({
        single: () => {
          if (db.failSave)
            return Promise.resolve({ data: null, error: { code: "PGRST204" } });
          db.saved.push(values);
          const row = db.rows.find((r) => r.id === id);
          return Promise.resolve({ data: { ...row, ...values }, error: null });
        },
      }),
    });
    return {
      from: () => ({
        select: () => ({
          order: () => Promise.resolve({ data: db.rows, error: null }),
          eq: () => ({
            order: () =>
              Promise.resolve({
                data: db.reviews,
                error: db.reviews ? null : { code: "PGRST205" },
              }),
          }),
        }),
        insert: (values: Record<string, unknown>) => save(values),
        update: (values: Record<string, unknown>) => ({
          eq: (_column: string, id: string) => save(values, id),
        }),
        delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
      }),
      storage: {
        from: () => ({
          getPublicUrl: (path: string) => ({
            data: { publicUrl: `https://example.supabase.co/storage/${path}` },
          }),
          upload: () => {
            db.uploads += 1;
            return Promise.resolve({
              error: db.uploads === db.failUploadAt ? { message: "no" } : null,
            });
          },
          remove: ([path]: string[]) => {
            db.removed.push(path);
            return Promise.resolve({ error: null });
          },
        }),
      },
    };
  },
}));

const url = (name: string) => `${PREFIX}${name}`;
const row = (image: string | null, images?: string[]) => ({
  id: "1",
  name: "Bowl",
  tags: [],
  image,
  ...(images && { images }),
});
const blob = () => new Blob(["photo"], { type: "image/jpeg" });

async function load(...rows: Record<string, unknown>[]) {
  db.rows = rows;
  const { result } = renderHook(() => useProducts());
  await act(() => result.current.refresh());
  await waitFor(() => expect(result.current.products).toHaveLength(rows.length));
  return result;
}

beforeEach(() => {
  Object.assign(db, {
    rows: [],
    reviews: [],
    saved: [],
    removed: [],
    uploads: 0,
    failUploadAt: 0,
    failSave: false,
  });
});

describe("reading product photos", () => {
  const photosOf = async (image: string | null, images?: string[]) =>
    (await load(row(image, images))).current.products[0].photos;

  it("uses the single photo when there's no list", async () => {
    expect(await photosOf("a")).toEqual({ items: ["a"], mainProductImgIdx: 0 });
    expect(await photosOf("a", [])).toEqual({ items: ["a"], mainProductImgIdx: 0 });
  });

  it("uses the list, in order, when the main photo is in it", async () => {
    expect(await photosOf("b", ["a", "b", "c"])).toEqual({
      items: ["a", "b", "c"],
      mainProductImgIdx: 1,
    });
  });

  it("ignores a list that doesn't have the main photo", async () => {
    expect(await photosOf("new", ["old"])).toEqual({ items: ["new"], mainProductImgIdx: 0 });
  });

  it("is empty without a main photo", async () => {
    expect(await photosOf(null, ["a"])).toEqual({ items: [], mainProductImgIdx: 0 });
  });
});

it("saves and reads what customers must add", async () => {
  const products = await load(row(null));
  const off = { requiresPhotos: false, requiresDescription: false };
  const on = { requiresPhotos: true, requiresDescription: true };
  expect(products.current.products[0]).toMatchObject(off);

  await act(() => products.current.edit("1", on));

  expect(db.saved[0]).toMatchObject({
    requires_photos: true,
    requires_description: true,
  });
  expect(products.current.products[0]).toMatchObject(on);
});

it("saves and reads a product's sizes", async () => {
  const products = await load({ ...row(null), size: "8 in", price: 20 });
  expect(products.current.products[0].sizes).toEqual([
    { size: "8 in", price: 20 },
  ]);
  const sizes = [
    { size: "10 in", price: 32 },
    { size: "8 in", price: 24 },
  ];

  await act(() => products.current.edit("1", { sizes }));

  expect(db.saved[0]).toMatchObject({ sizes, price: 24 });
  expect(products.current.products[0].sizes).toEqual(sizes);
});

describe("saving product photos", () => {
  it("leaves the photo list out for a one-photo product", async () => {
    const products = await load(row(url("a.jpg")));

    await act(() =>
      products.current.edit("1", {
        name: "Bigger bowl",
        photos: { items: [url("a.jpg")], mainProductImgIdx: 0 },
      })
    );

    expect(db.saved[0]).toMatchObject({
      name: "Bigger bowl",
      image: url("a.jpg"),
    });
    expect(db.saved[0]).not.toHaveProperty("images");
    expect(db.removed).toEqual([]);
  });

  it("replaces a single photo without needing the list", async () => {
    const products = await load(row(url("a.jpg")));

    await act(() =>
      products.current.edit("1", { photos: { items: [blob()], mainProductImgIdx: 0 } })
    );

    expect(db.saved[0].image).toMatch(/^https.*\.jpg$/);
    expect(db.saved[0]).not.toHaveProperty("images");
    expect(db.removed).toEqual(["a.jpg"]);
  });

  it("saves several photos in order, with the starred one as the main photo", async () => {
    const products = await load(row(url("a.jpg")));

    await act(() =>
      products.current.edit("1", {
        photos: { items: [url("a.jpg"), blob(), blob()], mainProductImgIdx: 1 },
      })
    );

    const { image, images } = db.saved[0] as { image: string; images: string[] };
    expect(images).toHaveLength(3);
    expect(images[0]).toBe(url("a.jpg"));
    expect(image).toBe(images[1]);
    expect(db.removed).toEqual([]);
  });

  it("shortens the list and deletes removed photos", async () => {
    const products = await load(
      row(url("a.jpg"), [url("a.jpg"), url("b.jpg"), url("c.jpg")])
    );

    await act(() =>
      products.current.edit("1", {
        photos: { items: [url("b.jpg")], mainProductImgIdx: 0 },
      })
    );

    expect(db.saved[0]).toMatchObject({
      image: url("b.jpg"),
      images: [url("b.jpg")],
    });
    expect(db.removed.sort()).toEqual(["a.jpg", "c.jpg"]);
  });

  it("clears everything when every photo is removed", async () => {
    const products = await load(
      row(url("a.jpg"), [url("a.jpg"), url("b.jpg")])
    );

    await act(() =>
      products.current.edit("1", { photos: { items: [], mainProductImgIdx: -1 } })
    );

    expect(db.saved[0]).toMatchObject({ image: null, images: [] });
    expect(db.removed.sort()).toEqual(["a.jpg", "b.jpg"]);
  });

  it("deletes the new files, and nothing else, when saving fails", async () => {
    const products = await load(row(url("a.jpg")));
    db.failSave = true;

    await act(() =>
      expect(
        products.current.edit("1", { photos: { items: [blob(), blob()], mainProductImgIdx: 0 } })
      ).rejects.toMatchObject({ code: "PGRST204" })
    );

    expect(db.removed).toHaveLength(2);
    expect(db.removed).not.toContain("a.jpg");
  });

  it("deletes the files that made it when one upload fails", async () => {
    const products = await load();
    db.failUploadAt = 2;

    await act(() =>
      expect(
        products.current.add({
          name: "Vase",
          sizes: [{ size: "", price: 5 }],
          stock: 1,
          tags: [],
          isActive: true,
          saleCount: 0,
          photos: { items: [blob(), blob(), blob()], mainProductImgIdx: 0 },
        })
      ).rejects.toBeTruthy()
    );

    expect(db.saved).toEqual([]);
    expect(db.removed).toHaveLength(2);
  });

  it("deletes every photo along with the product", async () => {
    const products = await load(
      row(url("a.jpg"), [url("a.jpg"), url("b.jpg")])
    );

    await act(() => products.current.remove("1"));

    expect(db.removed.sort()).toEqual(["a.jpg", "b.jpg"]);
  });

  it("deletes the photos in the product's reviews too", async () => {
    const products = await load(row(url("a.jpg")));
    db.reviews = [
      { id: "r1", quote: "Lovely", image: url("review.jpg") },
      { id: "r2", quote: "Great", image: null },
    ];

    await act(() => products.current.remove("1"));

    expect(db.removed.sort()).toEqual(["a.jpg", "review.jpg"]);
  });

  it("still deletes the product when its reviews can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const products = await load(row(url("a.jpg")));
    db.reviews = null;

    await act(() => products.current.remove("1"));

    expect(products.current.products).toEqual([]);
    expect(db.removed).toEqual(["a.jpg"]);
  });
});
