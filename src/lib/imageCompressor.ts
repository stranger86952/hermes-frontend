// File: src/lib/imageCompressor.ts
import { ApiClientError } from "./apiClient";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_DIMENSION_PX = 1600;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const QUALITY_STEPS = [0.86, 0.76, 0.66, 0.56, 0.45];

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new ApiClientError(
          400,
          "IMAGE_DECODE_FAILED",
          "画像の読み込みに失敗しました。別の画像ファイルを選択してください。",
        ),
      );
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function replaceExtension(filename: string, ext: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  return `${base || "image"}.${ext}`;
}

/**
 * クライアント側で Canvas により長辺 1600px 以内・3MB 以下へ自動圧縮する。
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new ApiClientError(
      400,
      "INVALID_IMAGE_TYPE",
      "JPEG・PNG・WebP形式の画像を選択してください。",
    );
  }

  const image = await loadImageElement(file);
  const { naturalWidth, naturalHeight } = image;
  const maxSide = Math.max(naturalWidth, naturalHeight);

  if (maxSide <= MAX_DIMENSION_PX && file.size <= MAX_UPLOAD_BYTES) {
    return file;
  }

  const scale = maxSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / maxSide : 1;
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new ApiClientError(
      500,
      "CANVAS_UNAVAILABLE",
      "画像の圧縮処理を開始できませんでした。",
    );
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

  const preferredType =
    file.type === "image/png" ? "image/webp" : "image/jpeg";

  for (const mimeType of [preferredType, "image/jpeg"]) {
    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, mimeType, quality);
      if (blob && blob.size <= MAX_UPLOAD_BYTES) {
        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        return new File([blob], replaceExtension(file.name, ext), {
          type: blob.type || mimeType,
          lastModified: Date.now(),
        });
      }
    }
  }

  throw new ApiClientError(
    400,
    "IMAGE_TOO_LARGE",
    "画像を3MB以下に圧縮できませんでした。より小さい画像を選択してください。",
  );
}