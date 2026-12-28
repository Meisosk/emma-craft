import { describe, it, expect } from "vitest";
import { shopCategories } from "../../lib/categories";
import type { Product } from "../../types";

const photo = (url: string) => ({ items: [url], mainProductImgIdx: 0 });

let nextId = 1;
const product = (overrides: Partial<Product> = {}): Product => ({
  id: String(nextId++),
  name: "Item",
  sizes: [{ size: "", price: 10 }],
  tags: [],
  photos: { items: [], mainProductImgIdx: 0 },
  saleCount: 0,
  stock: 1,
  isActive: true,
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
  ...overrides,
});

describe("shopCategories", () => {
  it("lists the most used tags first, ties in name order", () => {
    const categories = shopCategories([
      product({ tags: ["Candles", "Gifts"] }),
      product({ tags: ["Gifts"] }),
      product({ tags: ["Bowls"] }),
      product({ tags: ["Candles"] }),
      product({ tags: ["Ornaments"] }),
      product({ tags: ["Gifts"] }),
    ]);

    expect(categories.map((c) => c.tag)).toEqual([
      "Gifts",
      "Candles",
      "Bowls",
      "Ornaments",
    ]);
  });

  it("keeps to four categories", () => {
    const categories = shopCategories(
      ["A", "B", "C", "D", "E"].map((tag) => product({ tags: [tag] }))
    );

    expect(categories.map((c) => c.tag)).toEqual(["A", "B", "C", "D"]);
  });

  it("leaves hidden products out", () => {
    const categories = shopCategories([
      product({ tags: ["Gifts"] }),
      product({ tags: ["Secret"], isActive: false }),
    ]);

    expect(categories.map((c) => c.tag)).toEqual(["Gifts"]);
  });

  it("uses a different product's photo for each category when it can", () => {
    const categories = shopCategories([
      product({ tags: ["Gifts", "Candles"], photos: photo("candle.jpg") }),
      product({ tags: ["Gifts"], photos: photo("bowl.jpg") }),
      product({ tags: ["Candles"] }),
    ]);

    expect(categories).toEqual([
      { tag: "Candles", image: "candle.jpg" },
      { tag: "Gifts", image: "bowl.jpg" },
    ]);
  });

  it("shares a photo when a category has no other, and has none without photos", () => {
    const categories = shopCategories([
      product({ tags: ["Gifts", "Candles"], photos: photo("candle.jpg") }),
      product({ tags: ["Gifts", "Candles"] }),
      product({ tags: ["Bowls"] }),
    ]);

    expect(categories).toEqual([
      { tag: "Candles", image: "candle.jpg" },
      { tag: "Gifts", image: "candle.jpg" },
      { tag: "Bowls", image: undefined },
    ]);
  });
});
