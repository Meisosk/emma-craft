import { describe, it, expect } from "vitest";
import { mainPhoto } from "../../lib/utils";

describe("mainPhoto", () => {
  it("is the starred photo, wherever it is in the list", () => {
    expect(mainPhoto({ photos: { items: ["a", "b"], mainProductImgIdx: 1 } })).toBe("b");
  });

  it("is missing when there are no photos", () => {
    expect(mainPhoto({ photos: { items: [], mainProductImgIdx: 0 } })).toBeUndefined();
  });
});
