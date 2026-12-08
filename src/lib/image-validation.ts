import { Buffer } from "node:buffer";

export type ImageValidationError =
  | "invalid-data-url"
  | "invalid-base64"
  | "mime-signature-mismatch";

export type ImageValidationResult =
  | { ok: true; mimeType: string; data: string }
  | { ok: false; error: ImageValidationError };

const DATA_URL_PATTERN =
  /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/u;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function validateAndDecodeImage(value: unknown): ImageValidationResult {
  if (typeof value !== "string") {
    return { ok: false, error: "invalid-data-url" };
  }

  const match = DATA_URL_PATTERN.exec(value);
  if (!match) return { ok: false, error: "invalid-data-url" };

  const [, format, data] = match;
  if (
    data.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(
      data,
    )
  ) {
    return { ok: false, error: "invalid-base64" };
  }

  const bytes = Buffer.from(data, "base64");
  if (bytes.length === 0 || bytes.toString("base64") !== data) {
    return { ok: false, error: "invalid-base64" };
  }

  const isJpeg =
    format === "jpeg" &&
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;
  const isPng =
    format === "png" &&
    bytes.length >= PNG_SIGNATURE.length &&
    bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
  const isWebp =
    format === "webp" &&
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";

  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, error: "mime-signature-mismatch" };
  }

  return { ok: true, mimeType: `image/${format}`, data };
}
