import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { extractLetterText } from '../src/lib/extractLetterText.js';

test('extracts Word paragraphs as plain text for the letter reader', async () => {
  const docx = await readFile(new URL('../node_modules/mammoth/test/test-data/single-paragraph.docx', import.meta.url));
  const file = {
    name: 'carta.docx',
    size: docx.byteLength,
    arrayBuffer: async () => docx.buffer.slice(docx.byteOffset, docx.byteOffset + docx.byteLength),
  };

  assert.equal(await extractLetterText(file), 'Walking on imported air');
});

test('reads text files and leaves unsupported document formats as attachments', async () => {
  const textFile = {
    name: 'carta.txt',
    text: async () => '  Primer párrafo.\n\nSegundo párrafo.  ',
  };
  const legacyWordFile = { name: 'carta.doc' };

  assert.equal(await extractLetterText(textFile), 'Primer párrafo.\n\nSegundo párrafo.');
  assert.equal(await extractLetterText(legacyWordFile), null);
});

test('rejects Word documents over the preview size limit without reading them', async () => {
  const file = {
    name: 'carta.docx',
    size: 10 * 1024 * 1024 + 1,
    arrayBuffer: async () => {
      throw new Error('The oversized file should not be read.');
    },
  };

  await assert.rejects(extractLetterText(file), /supera el límite de 10 MB/);
});
