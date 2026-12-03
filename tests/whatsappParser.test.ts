import assert from 'node:assert/strict';
import { parseWhatsAppExport } from '../src/lib/whatsappParser.ts';

const sample = `
12/03/2026, 09:15 - Messages and calls are end-to-end encrypted.
12/03/2026, 09:16 - Client 100: Please file our TM 01 application for Alpha Mark.
Multi-line instruction included here.
[12/03/2026, 9:20:05 AM] Operator: Received, attaching IMG-20260312-WA0001.jpg for review.
12/03/2026, 09:22 - Client 100: <Media omitted>
`;

const parsed = parseWhatsAppExport(sample);
assert.equal(parsed.messages.length, 3, 'Should parse exactly 3 user messages and skip system notice');
assert.equal(parsed.messages[0].sender, 'Client 100');
assert.ok(parsed.messages[0].body.includes('Multi-line instruction'), 'Should preserve multi-line body');
assert.equal(parsed.messages[1].hasMedia, true, 'Should detect explicit image filename');
assert.equal(parsed.messages[1].mediaFileName, 'IMG-20260312-WA0001.jpg');
assert.equal(parsed.messages[2].hasMedia, true, 'Should detect <Media omitted>');

const reimport = parseWhatsAppExport(sample);
assert.equal(
  parsed.messages[0].messageHash,
  reimport.messages[0].messageHash,
  'Deterministic hash must match across re-imports for duplicate detection'
);

console.log('WhatsApp parser unit tests passed (3 messages, deterministic duplicate hashes verified).');
