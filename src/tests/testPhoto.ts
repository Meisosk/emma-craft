export async function testPhoto(
  name = "photo.png",
  width = 40,
  height = 30,
  type = "image/png"
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.fillRect(0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type)
  );
  return new File([blob!], name, { type });
}
