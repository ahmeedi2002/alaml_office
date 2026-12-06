export const CLIENT_ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const CLIENT_MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export function buildWhatsAppUrl(whatsappNumber: string, text: string): string {
  const digits = whatsappNumber.replace(/[^0-9]/g, '');
  const safeDigits = digits.length >= 9 ? digits : '966541813728';
  return `https://wa.me/${safeDigits}?text=${encodeURIComponent(text)}`;
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxEdge = 1400
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: maxEdge, height: maxEdge };
  if (width <= maxEdge && height <= maxEdge) return { width, height };
  const ratio = Math.min(maxEdge / width, maxEdge / height);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Optimizes an image file in the browser before uploading to Cloudflare R2
 * to minimize R2 storage and free-tier egress while preserving crisp quality.
 */
export async function optimizeImageBeforeUpload(file: File): Promise<{
  file: File;
  originalBytes: number;
  optimizedBytes: number;
}> {
  if (!CLIENT_ALLOWED_MIMES.has(file.type)) {
    throw new Error('نوع الصورة غير مدعوم. يُرجى اختيار صورة بصيغة JPG أو PNG أو WebP.');
  }

  const originalBytes = file.size;

  // Small already-optimized files under 180KB do not need re-encoding
  if (originalBytes <= 180 * 1024) {
    return { file, originalBytes, optimizedBytes: originalBytes };
  }

  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    if (originalBytes > CLIENT_MAX_UPLOAD_BYTES) {
      throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح به (2 ميجابايت).');
    }
    return { file, originalBytes, optimizedBytes: originalBytes };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const target = computeScaledDimensions(bitmap.width, bitmap.height, 1400);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { file, originalBytes, optimizedBytes: originalBytes };
    }

    ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    bitmap.close();

    const preferredType = file.type === 'image/png' ? 'image/webp' : file.type;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), preferredType, 0.82)
    );

    if (!blob || blob.size >= originalBytes) {
      if (originalBytes > CLIENT_MAX_UPLOAD_BYTES) {
        throw new Error('حجم الصورة لا يزال أكبر من 2 ميجابايت. يرجى اختيار صورة أصغر.');
      }
      return { file, originalBytes, optimizedBytes: originalBytes };
    }

    if (blob.size > CLIENT_MAX_UPLOAD_BYTES) {
      throw new Error('حجم الصورة بعد الضغط لا يزال أكبر من 2 ميجابايت. يرجى اختيار صورة أصغر.');
    }

    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'service-image';
    const optimizedFile = new File([blob], `${baseName}.${ext}`, { type: blob.type });

    return {
      file: optimizedFile,
      originalBytes,
      optimizedBytes: optimizedFile.size,
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('2 ميجابايت')) {
      throw err;
    }
    if (originalBytes > CLIENT_MAX_UPLOAD_BYTES) {
      throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح به (2 ميجابايت).');
    }
    return { file, originalBytes, optimizedBytes: originalBytes };
  }
}
