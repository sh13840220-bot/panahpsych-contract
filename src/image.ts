// Client-side signature image validation and compression.
// Guarantees a compact, valid JPEG or PNG data URL that matches submit_invited_contract
// while keeping upload sizes small enough for unreliable mobile connections.

export const SIGNATURE_DATA_URL_RE =
  /^data:image\/(jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/;

const MAX_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB source camera photo cap
const PASSTHROUGH_MAX_BYTES = 350 * 1024; // Keep small valid JPG/PNG untouched
const TARGET_MAX_DATA_URL_LEN = 550_000; // ~410 KB raw JPEG
const SERVER_MAX_DATA_URL_LEN = 6_990_540; // Must stay within submit_invited_contract limit

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode_failed'));
    img.src = src;
  });
}

function encodeCanvasToJpeg(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  initialMaxDim: number,
): string | null {
  if (!srcWidth || !srcHeight) return null;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const drawAtMaxDim = (maxDim: number) => {
    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, width, height);
  };

  let best = '';
  let maxDim = initialMaxDim;

  for (let pass = 0; pass < 3; pass++) {
    drawAtMaxDim(maxDim);
    const qualities = pass === 0 ? [0.86, 0.78, 0.68, 0.58] : [0.74, 0.62, 0.52];
    for (const q of qualities) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      if (SIGNATURE_DATA_URL_RE.test(candidate)) {
        best = candidate;
        if (candidate.length <= TARGET_MAX_DATA_URL_LEN) {
          canvas.width = 0;
          canvas.height = 0;
          return candidate;
        }
      }
    }
    maxDim = Math.max(600, Math.round(maxDim * 0.72));
  }

  canvas.width = 0;
  canvas.height = 0;
  return best || null;
}

async function compressBlobToJpeg(blob: Blob, maxDim: number): Promise<string | null> {
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(blob);
      const out = encodeCanvasToJpeg(bitmap, bitmap.width, bitmap.height, maxDim);
      if (out) return out;
    } catch {
      // Fall back to HTMLImageElement decoding below.
    } finally {
      bitmap?.close?.();
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(objectUrl);
    return encodeCanvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareSignatureImage(
  file: File,
  options: { abroad: boolean },
): Promise<string> {
  if (!file || !file.size) {
    throw new Error('فایل انتخاب‌شده خالی یا خراب است. لطفاً تصویر دیگری انتخاب کنید.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('حجم تصویر انتخاب‌شده بسیار زیاد است (حداکثر ۲۰ مگابایت). لطفاً عکس سبک‌تری انتخاب کنید.');
  }

  const isKnownImageMime = file.type.startsWith('image/');
  const isImageExt = IMAGE_EXT_RE.test(file.name || '');
  if (!isKnownImageMime && !(file.type === '' && isImageExt)) {
    throw new Error('لطفاً یک تصویر معتبر با فرمت JPG یا PNG انتخاب کنید.');
  }

  const maxDim = options.abroad ? 1800 : 1400;

  // Keep already-compact, genuinely valid JPG/PNG files untouched.
  if (file.size <= PASSTHROUGH_MAX_BYTES && (file.type === 'image/jpeg' || file.type === 'image/png')) {
    const raw = await readAsDataUrl(file);
    if (SIGNATURE_DATA_URL_RE.test(raw) && raw.length >= 100 && raw.length <= TARGET_MAX_DATA_URL_LEN) {
      return raw;
    }
  }

  const compressed = await compressBlobToJpeg(file, maxDim);
  if (
    compressed &&
    SIGNATURE_DATA_URL_RE.test(compressed) &&
    compressed.length >= 100 &&
    compressed.length <= SERVER_MAX_DATA_URL_LEN
  ) {
    return compressed;
  }

  // Fallback if canvas compression was unavailable but the original file is valid & under 5 MB.
  if (file.size <= 5 * 1024 * 1024 && (file.type === 'image/jpeg' || file.type === 'image/png')) {
    const raw = await readAsDataUrl(file);
    if (SIGNATURE_DATA_URL_RE.test(raw) && raw.length >= 100 && raw.length <= SERVER_MAX_DATA_URL_LEN) {
      return raw;
    }
  }

  throw new Error('فرمت این تصویر پشتیبانی نمی‌شود یا قابل پردازش نیست. لطفاً عکس با فرمت JPG یا PNG انتخاب کنید.');
}

export async function optimizeRestoredSignature(
  dataUrl: string,
  options: { abroad: boolean },
): Promise<string> {
  if (!dataUrl) return dataUrl;
  if (SIGNATURE_DATA_URL_RE.test(dataUrl) && dataUrl.length <= TARGET_MAX_DATA_URL_LEN) {
    return dataUrl;
  }
  try {
    const maxDim = options.abroad ? 1800 : 1400;
    const img = await loadHtmlImage(dataUrl);
    const out = encodeCanvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim);
    if (out && SIGNATURE_DATA_URL_RE.test(out) && out.length >= 100 && out.length <= SERVER_MAX_DATA_URL_LEN) {
      return out;
    }
  } catch {
    // Keep existing dataUrl if it is still valid.
  }
  return dataUrl;
}
