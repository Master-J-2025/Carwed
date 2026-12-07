const MAX_DOCX_SIZE = 10 * 1024 * 1024;

export async function extractLetterText(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt')) {
    return (await file.text()).trim();
  }

  if (!name.endsWith('.docx')) {
    return null;
  }

  if (file.size > MAX_DOCX_SIZE) {
    throw new Error('El documento Word supera el límite de 10 MB para mostrar su texto.');
  }

  const { default: mammoth } = await import('mammoth/mammoth.browser.js');
  const { value } = await mammoth.extractRawText({
    arrayBuffer: await file.arrayBuffer(),
  });
  return value.trim();
}
