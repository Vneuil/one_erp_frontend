/**
 * Client-side image compression for scanned documents (S3-05).
 * Resizes large JPG/PNG images down to maxDimension px on the longest side and
 * encodes as JPEG so uploads are smaller before hitting object storage.
 */
export interface CompressResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  compressed: boolean;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1800,
  quality = 0.78
): Promise<CompressResult> {
  const originalSize = file.size;
  const isImage = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
  if (!isImage || typeof document === "undefined") {
    return { file, originalSize, compressedSize: originalSize, compressed: false };
  }

  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (e) => reject(e);
      el.src = dataUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.max(1, Math.round((height * maxDimension) / width));
        width = maxDimension;
      } else {
        width = Math.max(1, Math.round((width * maxDimension) / height));
        height = maxDimension;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, originalSize, compressedSize: originalSize, compressed: false };
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
    );
    if (!blob || blob.size >= originalSize) {
      return { file, originalSize, compressedSize: originalSize, compressed: false };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "scan";
    const outFile = new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
    return {
      file: outFile,
      originalSize,
      compressedSize: outFile.size,
      compressed: true,
    };
  } catch {
    return { file, originalSize, compressedSize: originalSize, compressed: false };
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
