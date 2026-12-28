import { describe, it, expect } from "vitest";
import { pickRelatedProducts } from "../../lib/relatedProducts";
import type { Product } from "../../types";

function mockProduct(overrides: Partial<Product>): Product {
  return {
    id: "1",
    name: "Widget",
    sizes: [{ size: "", price: 9.99 }],
    stock: 5,
    tags: [],
    photos: { items: [], mainProductImgIdx: 0 },
    isActive: true,
    saleCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const bowl = mockProduct({ id: "1", name: "Bowl", tags: ["home", "gift"] });
const mug = mockProduct({ id: "2", name: "Mug", tags: ["home"] });
const plate = mockProduct({ id: "3", name: "Plate", tags: ["home", "gift"] });
const scarf = mockProduct({ id: "4", name: "Scarf", tags: ["wearable"] });
const soap = mockProduct({ id: "5", name: "Soap", tags: [] });

const names = (products: Product[]) => products.map((p) => p.name);

describe("pickRelatedProducts", () => {
  it("puts products sharing the most tags first", () => {
    const related = pickRelatedProducts(bowl, [scarf, mug, bowl, plate, soap]);

    expect(names(related)).toEqual(["Plate", "Mug", "Scarf"]);
  });

  it("never includes the product itself", () => {
    expect(names(pickRelatedProducts(bowl, [bowl]))).toEqual([]);
  });

  it("fills up with other products when few share a tag", () => {
    const related = pickRelatedProducts(scarf, [bowl, mug, scarf]);

    expect(names(related)).toEqual(["Bowl", "Mug"]);
  });

  it("leaves out products hidden from the store", () => {
    const hidden = mockProduct({
      id: "6",
      name: "Vase",
      tags: ["home", "gift"],
      isActive: false,
    });

    expect(names(pickRelatedProducts(bowl, [hidden, mug]))).toEqual(["Mug"]);
  });
});
