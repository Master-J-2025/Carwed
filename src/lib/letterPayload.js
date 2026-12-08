export function createLetterPayload({
  title,
  body,
  analysis,
  attachmentPath,
  attachmentName,
  updatedAt,
}) {
  return {
    title: title.trim(),
    body: body.trim(),
    analysis: analysis.trim(),
    attachment_path: attachmentPath,
    attachment_name: attachmentName,
    updated_at: updatedAt,
  };
}
