/**
 * Purpose: Parses WhatsApp .txt chat exports into structured messages with deterministic hashes.
 * Related feature: WhatsApp Import & Duplicate Detection (Blueprint Section 3).
 * Expected behavior: Supports iOS ([DD/MM/YYYY, HH:MM:SS AM/PM]) and Android (DD/MM/YY, HH:MM - ) export formats,
 *                    multi-line continuation lines, and image/media filename detection.
 * Possible failure cases: Empty file, unsupported binary file, or malformed date strings (falls back safely with line index).
 */

export interface ParsedWhatsAppMessage {
  lineNumber: number;
  displayTimestamp: string;
  timestampIso: string;
  sender: string;
  body: string;
  hasMedia: boolean;
  mediaFileName?: string;
  messageHash: string;
}

export interface WhatsAppParseResult {
  messages: ParsedWhatsAppMessage[];
  detectedSenders: string[];
  referencedMediaFiles: string[];
  skippedSystemLines: number;
  warnings: string[];
}

const BRACKETED_PATTERN = /^\[(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\]\s+([^:]+):\s?(.*)$/;
const DASH_PATTERN = /^(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\s+-\s+([^:]+):\s?(.*)$/;
const SYSTEM_DASH_PATTERN = /^(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\s+-\s+(.*)$/;

const MEDIA_EXT_REGEX = /([A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|gif))/i;

function computeStableHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return `wa_${combined.toString(36)}_${input.length}`;
}

function parseToIso(datePart: string, timePart: string): string {
  const cleanDate = datePart.trim();
  const sep = cleanDate.includes('/') ? '/' : cleanDate.includes('-') ? '-' : '.';
  const parts = cleanDate.split(sep).map((p) => Number(p));
  let year = 2026;
  let month = 1;
  let day = 1;

  if (parts.length === 3) {
    if (parts[0] > 31) {
      [year, month, day] = parts;
    } else if (parts[1] > 12) {
      [month, day, year] = parts;
    } else {
      [day, month, year] = parts;
    }
    if (year < 100) {
      year += 2000;
    }
  }

  const timeClean = timePart.trim().toUpperCase();
  const isPM = timeClean.includes('PM');
  const isAM = timeClean.includes('AM');
  const numPart = timeClean.replace(/\s?(AM|PM)/g, '');
  const [hStr, mStr, sStr] = numPart.split(':');
  let hour = Number(hStr || 0);
  const minute = Number(mStr || 0);
  const second = Number(sStr || 0);

  if (isPM && hour < 12) hour += 12;
  if (isAM && hour === 12) hour = 0;

  const dt = new Date(Date.UTC(year, Math.max(0, month - 1), day, hour, minute, second));
  if (Number.isNaN(dt.getTime())) {
    return new Date().toISOString();
  }
  return dt.toISOString();
}

function detectMedia(body: string): { hasMedia: boolean; mediaFileName?: string } {
  const cleaned = body.replace(/[\u200e\u200f]/g, '').trim();
  const fileMatch = cleaned.match(MEDIA_EXT_REGEX);
  if (fileMatch) {
    return { hasMedia: true, mediaFileName: fileMatch[1] };
  }
  if (
    cleaned.includes('<Media omitted>') ||
    cleaned.toLowerCase().includes('image omitted') ||
    cleaned.toLowerCase().includes('(file attached)')
  ) {
    return { hasMedia: true };
  }
  return { hasMedia: false };
}

export function parseWhatsAppExport(rawText: string): WhatsAppParseResult {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const messages: ParsedWhatsAppMessage[] = [];
  const senderSet = new Set<string>();
  const mediaFiles = new Set<string>();
  const warnings: string[] = [];
  let skippedSystemLines = 0;

  let current: ParsedWhatsAppMessage | null = null;

  const finalizeCurrent = () => {
    if (!current) return;
    const trimmedBody = current.body.trim();
    const media = detectMedia(trimmedBody);
    current.body = trimmedBody || '(empty message)';
    current.hasMedia = media.hasMedia;
    if (media.mediaFileName) {
      current.mediaFileName = media.mediaFileName;
      mediaFiles.add(media.mediaFileName);
    }
    current.messageHash = computeStableHash(
      `${current.displayTimestamp}|${current.sender.toLowerCase()}|${current.body.slice(0, 500)}`
    );
    messages.push(current);
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].replace(/^[\uFEFF\u200e\u200f]+/, '');
    if (!rawLine.trim()) continue;

    const bracketMatch = rawLine.match(BRACKETED_PATTERN);
    const dashMatch = bracketMatch ? null : rawLine.match(DASH_PATTERN);
    const matched = bracketMatch || dashMatch;

    if (matched) {
      finalizeCurrent();
      const [, datePart, timePart, senderRaw, bodyRaw] = matched;
      const sender = senderRaw.trim();
      const displayTimestamp = `${datePart}, ${timePart}`;
      const timestampIso = parseToIso(datePart, timePart);
      senderSet.add(sender);
      current = {
        lineNumber: i + 1,
        displayTimestamp,
        timestampIso,
        sender,
        body: bodyRaw,
        hasMedia: false,
        messageHash: '',
      };
      continue;
    }

    if (SYSTEM_DASH_PATTERN.test(rawLine)) {
      finalizeCurrent();
      skippedSystemLines++;
      continue;
    }

    if (current) {
      current.body += `\n${rawLine}`;
    } else if (messages.length === 0 && i < 5) {
      warnings.push(`Line ${i + 1} did not match standard WhatsApp timestamp syntax and was skipped.`);
    }
  }

  finalizeCurrent();

  if (messages.length === 0) {
    warnings.push('No valid WhatsApp messages were detected. Ensure the file is a standard WhatsApp .txt export.');
  }

  return {
    messages,
    detectedSenders: Array.from(senderSet),
    referencedMediaFiles: Array.from(mediaFiles),
    skippedSystemLines,
    warnings,
  };
}
