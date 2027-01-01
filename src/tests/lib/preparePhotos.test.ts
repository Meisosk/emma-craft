import { describe, it, expect } from "vitest";
import { preparePhotos } from "sosk-ui-lib";
import { testPhoto } from "../testPhoto";

describe("preparePhotos", () => {
  const prepare = async (photo: File) =>
    (await preparePhotos([photo], { max: 1 })).photos[0].file;
  const sizeOf = async (photo: Blob) => {
    const { width, height } = await createImageBitmap(photo);
    return [width, height];
  };

  it("shrinks large photos, keeping their shape, and saves them as JPG", async () => {
    const photo = await prepare(await testPhoto("big.png", 3000, 1500));

    expect(photo.type).toBe("image/jpeg");
    expect(await sizeOf(photo)).toEqual([2000, 1000]);
  });

  it("doesn't enlarge small photos", async () => {
    const photo = await prepare(await testPhoto("small.png", 40, 30));

    expect(await sizeOf(photo)).toEqual([40, 30]);
  });

  it("leaves photos untouched when asked to, but still checks them", async () => {
    const photo = await testPhoto("big.png", 3000, 1500);
    const broken = new File(["not a photo"], "broken.jpg", {
      type: "image/jpeg",
    });

    const { photos, problems } = await preparePhotos([photo, broken], {
      keepOriginal: true,
    });

    expect(photos).toHaveLength(1);
    expect(photos[0].file).toBe(photo);
    expect(problems).toEqual([
      "broken.jpg couldn't be read. Please try another photo.",
    ]);
  });

  it("keeps the good photos and explains the others", async () => {
    const { photos, problems } = await preparePhotos(
      [
        await testPhoto("good.png"),
        new File(["notes"], "notes.pdf", { type: "application/pdf" }),
        new File([new Uint8Array(11 * 1024 * 1024)], "huge.jpg", {
          type: "image/jpeg",
        }),
        new File(["not a photo"], "broken.jpg", { type: "image/jpeg" }),
      ],
      { max: 4 }
    );

    expect(photos.map((photo) => photo.name)).toEqual(["good.png"]);
    expect(problems).toEqual([
      "notes.pdf can't be added. Please use a JPG, PNG or WebP photo.",
      "huge.jpg is too large (11.0 MB). Photos can be up to 10 MB each.",
      "broken.jpg couldn't be read. Please try another photo.",
    ]);
  });

  it("only mentions the limit when there are too many", async () => {
    const files = [await testPhoto("1.png"), await testPhoto("2.png")];

    expect((await preparePhotos(files, { max: 2 })).problems).toEqual([]);

    const over = await preparePhotos(files, { max: 3, alreadyAdded: 2 });
    expect(over.photos).toHaveLength(1);
    expect(over.problems).toEqual([
      "You can add up to 3 photos. Remove one to add another.",
    ]);
  });
});
