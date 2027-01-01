import { describe, it, expect } from "vitest";
import { fitInEmail, smallCopy } from "../../lib/orderPhotos";
import { testPhoto } from "../testPhoto";

// Random colors, so the photo is hard to compress, like a real one.
async function noisyPhoto(side: number, type: string) {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(side, side);
  for (let i = 0; i < image.data.length; i++)
    image.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
  context.putImageData(image, 0, 0);
  return new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!), type, 1)
  );
}

// Phones save photos sideways, with a tag that says how to turn them.
async function sidewaysPhoto(width: number, height: number) {
  const photo = await testPhoto("phone.jpg", width, height, "image/jpeg");
  const turnTag = [
    0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0,
    8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0,
  ];
  return new File(
    [photo.slice(0, 2), new Uint8Array(turnTag), photo.slice(2)],
    "phone.jpg",
    { type: "image/jpeg" }
  );
}

const sizeOf = async (photo: Blob) => {
  const { width, height } = await createImageBitmap(photo);
  return [width, height];
};

describe("fitInEmail", () => {
  it("leaves photos untouched when they fit", async () => {
    const files = [await testPhoto("a.png"), await testPhoto("b.png")];

    const fitted = await fitInEmail(files);
    expect(fitted[0]).toBe(files[0]);
    expect(fitted[1]).toBe(files[1]);
  });

  it("only makes the photos smaller that take more than their share", async () => {
    const small = await testPhoto("a.png");
    const big = await noisyPhoto(1500, "image/jpeg");
    const limit = Math.round(big.size * 0.9);

    const fitted = await fitInEmail([small, big], limit);

    expect(fitted[0]).toBe(small);
    expect(fitted[1].size).toBeLessThanOrEqual(limit / 2);
    expect((await sizeOf(fitted[1]))[0]).toBeGreaterThan(1000);
  });

  it("saves a large PNG as a JPG", async () => {
    const big = await noisyPhoto(1000, "image/png");

    const [fitted] = await fitInEmail([big], big.size / 2);

    expect(fitted.type).toBe("image/jpeg");
    expect(fitted.size).toBeLessThanOrEqual(big.size / 2);
  });
});

describe("smallCopy", () => {
  it("is a JPG of at most 1200 pixels and 400 KB", async () => {
    const copy = await smallCopy(await noisyPhoto(2000, "image/png"));

    expect(copy.type).toBe("image/jpeg");
    expect(copy.size).toBeLessThanOrEqual(400 * 1024);
    expect(Math.max(...(await sizeOf(copy)))).toBeLessThanOrEqual(1200);
  });

  it("keeps phone photos the right way up", async () => {
    const photo = await sidewaysPhoto(1600, 800);
    expect(await sizeOf(photo)).toEqual([800, 1600]);

    expect(await sizeOf(await smallCopy(photo))).toEqual([600, 1200]);
  });
});
