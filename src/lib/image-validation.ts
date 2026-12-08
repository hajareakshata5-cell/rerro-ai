export type ImageValidationError =
  | "invalid-data-url"
  | "invalid-base64"
  | "mime-signature-mismatch";

export type ImageValidationResult =
  | { ok: true; mimeType: string; data: string }
  | { ok: false; error: ImageValidationError };

interface ParsedImageDataUrl {
  mimeType: string;
  data: string;
}

const DATA_URL_PATTERN =
  /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/u;
const BASE64_PATTERN =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function parseImageDataUrl(
  value: unknown,
): ParsedImageDataUrl | { error: "invalid-data-url" | "invalid-base64" } {
  if (typeof value !== "string") return { error: "invalid-data-url" };

  const match = DATA_URL_PATTERN.exec(value);
  if (!match) return { error: "invalid-data-url" };

  const [, format, data] = match;
  if (data.length % 4 !== 0 || !BASE64_PATTERN.test(data)) {
    return { error: "invalid-base64" };
  }

  return { mimeType: `image/${format}`, data };
}

export function isSupportedImageDataUrl(value: unknown): value is string {
  return !("error" in parseImageDataUrl(value));
}

export function validateAndDecodeImage(value: unknown): ImageValidationResult {
  const parsed = parseImageDataUrl(value);
  if ("error" in parsed) return { ok: false, error: parsed.error };

  let bytes: Uint8Array;
  try {
    const binary = atob(parsed.data);
    if (btoa(binary) !== parsed.data || binary.length === 0) {
      return { ok: false, error: "invalid-base64" };
    }
    bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return { ok: false, error: "invalid-base64" };
  }

  const isJpeg =
    parsed.mimeType === "image/jpeg" &&
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;
  const isPng =
    parsed.mimeType === "image/png" &&
    bytes.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
  const isWebp =
    parsed.mimeType === "image/webp" &&
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";

  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, error: "mime-signature-mismatch" };
  }

  return { ok: true, mimeType: parsed.mimeType, data: parsed.data };
}
