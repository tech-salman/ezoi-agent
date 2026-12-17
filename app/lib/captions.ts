/** Keep only the latest sentence (or tail) so captions stay short. */
export function shortCaption(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 110) return clean;

  const sentences = clean.split(/(?<=[۔.!?])\s+/);
  const lastSentence = sentences[sentences.length - 1] ?? clean;
  if (lastSentence.length <= 110) return lastSentence;

  const tail = clean.slice(-110);
  const firstSpace = tail.indexOf(" ");
  return `…${firstSpace > 0 ? tail.slice(firstSpace + 1) : tail}`;
}

/**
 * Merge a transcription fragment into the running buffer.
 * Some models send cumulative text, others send small deltas.
 */
export function mergeTranscript(buffer: string, fragment: string): string {
  const cleanFragment = fragment.replace(/\s+/g, " ").trim();
  if (!cleanFragment) return buffer;
  if (!buffer) return cleanFragment;
  if (cleanFragment.startsWith(buffer)) return cleanFragment;
  if (buffer.endsWith(cleanFragment)) return buffer;
  return `${buffer} ${cleanFragment}`.replace(/\s+/g, " ").trim();
}
