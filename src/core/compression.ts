export function formatBytes(bytes?: number, lang: 'en' | 'ar' = 'en'): string {
  if (!bytes || bytes <= 0) return lang === 'ar' ? '0 ك.ب' : '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(kb < 10 ? 1 : 0)} ${lang === 'ar' ? 'ك.ب' : 'KB'}`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 2 : 1)} ${lang === 'ar' ? 'م.ب' : 'MB'}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface CompressionResult {
  blob: Blob;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  mimeType: string;
  fileName: string;
}

/**
 * Client-side smart image compressor (WebP / JPEG fallback).
 * For PDFs, preserves vector integrity and passes through cleanly (server/CLI Ghostscript compresses PDFs).
 */
export async function compressUploadedFile(
  file: File,
  maxDimension = 1600,
  quality = 0.72
): Promise<CompressionResult> {
  const orig = file.size;

  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.type !== 'image/gif') {
    try {
      const bitmap = await createImageBitmap(file);
      let { width, height } = bitmap;
      if (Math.max(width, height) > maxDimension) {
        const ratio = maxDimension / Math.max(width, height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(bitmap, 0, 0, width, height);
        const outBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/webp', quality)
        );
        bitmap.close();
        if (outBlob && outBlob.size < orig) {
          const saved = Math.round((1 - outBlob.size / orig) * 1000) / 10;
          const cleanName = file.name.replace(/\.[^.]+$/, '') + '.webp';
          return {
            blob: outBlob,
            originalBytes: orig,
            compressedBytes: outBlob.size,
            savedPercent: saved,
            mimeType: 'image/webp',
            fileName: cleanName,
          };
        }
      }
    } catch {
      // Fallback to original file if canvas decode fails
    }
  }

  return {
    blob: file,
    originalBytes: orig,
    compressedBytes: orig,
    savedPercent: 0,
    mimeType: file.type || 'application/pdf',
    fileName: file.name,
  };
}

/**
 * Resolves a course item URL safely for both:
 * - Web (GitHub Pages / localhost): relative "./materials/..."
 * - Tiny Capacitor Android APK: fetches remote compressed materials from GitHub Pages CDN
 */
export function resolveItemUrl(url: string | undefined, remoteBaseUrl: string): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const cleanRel = url.replace(/^\.?\//, '');
  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

  if (isCapacitorNative && remoteBaseUrl) {
    const base = remoteBaseUrl.endsWith('/') ? remoteBaseUrl : `${remoteBaseUrl}/`;
    return `${base}${cleanRel}`;
  }
  return `./${cleanRel}`;
}

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getDueStatus(dueDate?: string): {
  kind: 'none' | 'overdue' | 'today' | 'tomorrow' | 'soon' | 'later';
  days: number;
} {
  if (!dueDate) return { kind: 'none', days: 999 };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dueDate);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - now.getTime()) / 86400000);
  if (diff < 0) return { kind: 'overdue', days: diff };
  if (diff === 0) return { kind: 'today', days: 0 };
  if (diff === 1) return { kind: 'tomorrow', days: 1 };
  if (diff <= 7) return { kind: 'soon', days: diff };
  return { kind: 'later', days: diff };
}
