import assert from 'node:assert/strict';
import test from 'node:test';
import { createLetterPayload } from '../src/lib/letterPayload.js';

test('persists analysis separately from the letter text', () => {
  const payload = createLetterPayload({
    title: '  Una carta  ',
    body: '  Texto original  ',
    analysis: '  Mi interpretación\ncon notas.  ',
    attachmentPath: 'admin/carta.docx',
    attachmentName: 'carta.docx',
    updatedAt: '2026-12-08T12:00:00.000Z',
  });

  assert.deepEqual(payload, {
    title: 'Una carta',
    body: 'Texto original',
    analysis: 'Mi interpretación\ncon notas.',
    attachment_path: 'admin/carta.docx',
    attachment_name: 'carta.docx',
    updated_at: '2026-12-08T12:00:00.000Z',
  });
});
