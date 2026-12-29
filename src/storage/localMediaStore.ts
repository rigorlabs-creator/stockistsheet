/**
 * 100% browser-local IndexedDB media store + HTML5 Canvas compressor (C2-C7, C2-C9).
 * Zero server uploads, zero external storage.
 */

const DB_NAME = 'stockistsheet-media-v1';
const STORE_NAME = 'images';
const DB_VERSION = 1;

export const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB guard
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function putLocalMedia(id: string, dataUrl: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save image locally'));
    };
  });
}

export async function deleteLocalMedia(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore if unavailable
  }
}

export async function loadAllLocalMedia(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (typeof indexedDB === 'undefined') return map;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            map.set(cursor.key, cursor.value);
          }
          cursor.continue();
        } else {
          db.close();
          resolve();
        }
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    // Graceful degradation if IndexedDB is blocked
  }
  return map;
}

export async function clearAllLocalMedia(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Attempt database delete fallback
  }
  await new Promise<void>((resolve) => {
    try {
      const del = indexedDB.deleteDatabase(DB_NAME);
      del.onsuccess = () => resolve();
      del.onerror = () => resolve();
      del.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

export const IMAGE_MIME_ERROR_MESSAGE = 'Please choose a PNG, JPG, WebP, or SVG image.';

export interface CompressImageOptions {
  preserveTransparency?: boolean;
}

function parseSvgNumericAttr(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.endsWith('%')) return null;
  const match = trimmed.match(/^([0-9]*\.?[0-9]+)\s*(px)?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Extracts positive intrinsic pixel dimensions from an SVG's width/height or viewBox attributes.
 */
export function parseSvgIntrinsicDimensions(svgText: string): { width: number; height: number } | null {
  const svgOpenMatch = svgText.match(/<svg\b([^>]*)>/i);
  if (!svgOpenMatch) return null;
  const attrs = svgOpenMatch[1];

  const widthAttr = attrs.match(/\bwidth\s*=\s*["']([^"']+)["']/i)?.[1];
  const heightAttr = attrs.match(/\bheight\s*=\s*["']([^"']+)["']/i)?.[1];
  const parsedW = parseSvgNumericAttr(widthAttr);
  const parsedH = parseSvgNumericAttr(heightAttr);

  if (parsedW !== null && parsedH !== null) {
    return { width: parsedW, height: parsedH };
  }

  const viewBoxAttr = attrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i)?.[1];
  if (viewBoxAttr) {
    const parts = viewBoxAttr
      .trim()
      .split(/[\s,]+/)
      .map((p) => parseFloat(p));
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2] > 0 && parts[3] > 0) {
      return { width: parts[2], height: parts[3] };
    }
  }

  return null;
}

/**
 * Ensures an SVG has explicit pixel width/height attributes scaled within maxWidth x maxHeight
 * so HTMLImageElement + HTML5 Canvas never collapse viewBox-only SVGs to 1x1 pixels.
 */
export function prepareSvgDataUrlWithDimensions(
  svgText: string,
  maxWidth = 800,
  maxHeight = 800
): { dataUrl: string; width: number; height: number } | null {
  const dims = parseSvgIntrinsicDimensions(svgText);
  if (!dims) return null;

  const ratio = Math.min(1, maxWidth / dims.width, maxHeight / dims.height);
  const targetW = Math.max(1, Math.round(dims.width * ratio));
  const targetH = Math.max(1, Math.round(dims.height * ratio));

  const patched = svgText.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    const cleaned = attrs
      .replace(/\s*\bwidth\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s*\bheight\s*=\s*["'][^"']*["']/gi, '');
    return `<svg${cleaned} width="${targetW}" height="${targetH}">`;
  });

  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(patched)}`,
    width: targetW,
    height: targetH,
  };
}

/**
 * Resizes and compresses a local image file strictly in-browser via HTML5 Canvas.
 * Preserves aspect ratio within maxWidth x maxHeight, preserves transparency as PNG for
 * SVGs/PNGs/logos, and outputs compact JPEG for opaque raster photos.
 */
export async function compressLocalImageFile(
  file: File,
  maxWidth = 800,
  maxHeight = 800,
  options: CompressImageOptions = {}
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(IMAGE_MIME_ERROR_MESSAGE);
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('Image exceeds the 15 MB local file size limit.');
  }

  let rawDataUrl: string;
  let fallbackWidth = 0;
  let fallbackHeight = 0;

  if (file.type === 'image/svg+xml') {
    const svgText = await file.text();
    const prepared = prepareSvgDataUrlWithDimensions(svgText, maxWidth, maxHeight);
    if (!prepared) {
      throw new Error('SVG is missing valid width, height, or viewBox dimensions.');
    }
    rawDataUrl = prepared.dataUrl;
    fallbackWidth = prepared.width;
    fallbackHeight = prepared.height;
  } else {
    rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read the selected image file.'));
      reader.readAsDataURL(file);
    });
  }

  const preservePng =
    Boolean(options.preserveTransparency) ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/png';

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth > 0 ? img.naturalWidth : fallbackWidth;
        const srcH = img.naturalHeight > 0 ? img.naturalHeight : fallbackHeight;
        if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
          reject(new Error('Image has invalid dimensions and could not be processed.'));
          return;
        }
        const ratio = Math.min(1, maxWidth / srcW, maxHeight / srcH);
        const w = Math.max(1, Math.round(srcW * ratio));
        const h = Math.max(1, Math.round(srcH * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable in this browser.'));
          return;
        }
        if (preservePng) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        }
      } catch {
        reject(new Error('Could not process image locally.'));
      }
    };
    img.onerror = () => reject(new Error(IMAGE_MIME_ERROR_MESSAGE));
    img.src = rawDataUrl;
  });
}
