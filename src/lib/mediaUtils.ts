/**
 * Purpose: Compresses images and converts attachments to safe Data URLs with SHA-256 deduplication hashes.
 * Related feature: WhatsApp Media & Task Attachments (Blueprint Sections 3 & 10).
 * Possible failure cases: File exceeds size limit after compression or unsupported corrupt image.
 */

export interface ProcessedMediaFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  fileHash: string;
}

const MAX_FIRESTORE_BLOB_BYTES = 720 * 1024; // Safe under Firestore 1MB document limit

export async function computeFileHash(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    const bytes = Array.from(new Uint8Array(hashBuf));
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `file_${file.name}_${file.size}_${file.lastModified}`;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file payload.'));
    reader.readAsDataURL(blob);
  });
}

async function compressImage(file: File): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const originalUrl = await readAsDataUrl(file);
  if (originalUrl.length <= MAX_FIRESTORE_BLOB_BYTES) {
    return { dataUrl: originalUrl, mimeType: file.type || 'image/jpeg', sizeBytes: file.size };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
    image.src = originalUrl;
  });

  const maxDim = 1280;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable for image compression.');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let compressed = canvas.toDataURL('image/jpeg', quality);
  while (compressed.length > MAX_FIRESTORE_BLOB_BYTES && quality > 0.35) {
    quality -= 0.12;
    compressed = canvas.toDataURL('image/jpeg', quality);
  }

  if (compressed.length > MAX_FIRESTORE_BLOB_BYTES) {
    throw new Error(`Image "${file.name}" exceeds maximum storage size even after compression.`);
  }

  return {
    dataUrl: compressed,
    mimeType: 'image/jpeg',
    sizeBytes: Math.round((compressed.length * 3) / 4),
  };
}

export async function prepareMediaForUpload(file: File): Promise<ProcessedMediaFile> {
  const fileHash = await computeFileHash(file);
  const isImage = file.type.startsWith('image/');

  if (isImage) {
    const compressed = await compressImage(file);
    return {
      fileName: file.name,
      mimeType: compressed.mimeType,
      sizeBytes: compressed.sizeBytes,
      dataUrl: compressed.dataUrl,
      fileHash,
    };
  }

  const dataUrl = await readAsDataUrl(file);
  if (dataUrl.length > MAX_FIRESTORE_BLOB_BYTES) {
    throw new Error(`File "${file.name}" is too large (${Math.round(file.size / 1024)} KB). Maximum file size is 500 KB.`);
  }

  return {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    dataUrl,
    fileHash,
  };
}
