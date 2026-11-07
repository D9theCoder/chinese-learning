import { limits, type ImagePart } from "./types";

const maxImageSide = 1536;
export const acceptedImageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];

export class ImageInputError extends Error {}

/** Size the longest side down to `max`, keeping the aspect ratio. */
export function fitWithin(width: number, height: number, max = maxImageSide) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Downscales a photo or screenshot in the browser and re-encodes it as JPEG. */
export async function prepareImage(file: Blob): Promise<ImagePart> {
  if (!file.type.startsWith("image/")) throw new ImageInputError("Choose an image file.");
  if (file.size > 25_000_000) throw new ImageInputError("The image is larger than 25 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageInputError("This image format cannot be read in this browser.");
  }
  try {
    // Shrink until the encoded image fits what one request may carry.
    for (let side = maxImageSide; side >= 512; side = Math.round(side * 0.75)) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, side);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new ImageInputError("The image could not be prepared.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.85, 0.7, 0.55]) {
        const url = canvas.toDataURL("image/jpeg", quality);
        const data = url.slice(url.indexOf(",") + 1);
        if (data.length <= limits.imageChars) return { type: "image", mediaType: "image/jpeg", data };
      }
    }
  } finally {
    bitmap.close();
  }
  throw new ImageInputError("The image could not be made small enough to send.");
}

export const imageSrc = (part: ImagePart) => `data:${part.mediaType};base64,${part.data}`;
