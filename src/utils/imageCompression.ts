import { isSupportedImageDataUrl } from "../lib/image-validation.ts";

export type ImageCompressionErrorCode =
  | "unsupported-type"
  | "too-large"
  | "read-failed"
  | "decode-failed";

export class ImageCompressionError extends Error {
  readonly code: ImageCompressionErrorCode;

  constructor(code: ImageCompressionErrorCode) {
    super(code);
    this.name = "ImageCompressionError";
    this.code = code;
  }
}

const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new ImageCompressionError("read-failed"));
    reader.onabort = () =>
      reject(new ImageCompressionError("read-failed"));
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new ImageCompressionError("read-failed"));
      }
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImage(
  file: File,
  maxWidth = 1024,
  maxHeight = 1024,
): Promise<string> {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new ImageCompressionError("unsupported-type");
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new ImageCompressionError("too-large");
  }

  const dataUrl = await readImageFile(file);
  if (!isSupportedImageDataUrl(dataUrl)) {
    throw new ImageCompressionError("read-failed");
  }
  if (typeof Image === "undefined" || typeof document === "undefined") {
    throw new ImageCompressionError("decode-failed");
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new ImageCompressionError("decode-failed"));
    image.onload = () => {
      if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
        reject(new ImageCompressionError("decode-failed"));
        return;
      }

      const scale = Math.min(
        1,
        maxWidth / image.naturalWidth,
        maxHeight / image.naturalHeight,
      );
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");
      if (!context) {
        reject(new ImageCompressionError("decode-failed"));
        return;
      }

      try {
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      } catch {
        reject(new ImageCompressionError("decode-failed"));
      }
    };
    image.src = dataUrl;
  });
}
