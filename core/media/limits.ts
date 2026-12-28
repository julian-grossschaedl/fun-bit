// What may be uploaded. The browser checks this first for a quick message, the server checks it again.
export type MediaKind = 'pic' | 'snd' | 'vid';

const MB = 1024 * 1024;
export const MAX_BYTES: Record<MediaKind, number> = { pic: 5 * MB, snd: 10 * MB, vid: 50 * MB };

// No SVG: it can contain scripts.
export const EXTENSIONS: Record<MediaKind, Record<string, string>> = {
  pic: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif' },
  snd: { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'weba', 'audio/flac': 'flac' },
  vid: { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/ogg': 'ogv' },
};
export const TYPES: Record<MediaKind, string[]> = { pic: Object.keys(EXTENSIONS.pic), snd: Object.keys(EXTENSIONS.snd), vid: Object.keys(EXTENSIONS.vid) };

const WORDS: Record<MediaKind, [name: string, examples: string]> = { pic: ['picture', 'JPG, PNG, GIF or WebP'], snd: ['sound', 'MP3, M4A, WAV or OGG'], vid: ['video', 'MP4 or WebM'] };

/** Why this file cannot be used, in words for the player. Empty = fine. */
export function mediaProblem(kind: MediaKind, type: string, bytes: number): string {
  const [name, examples] = WORDS[kind];
  if (!TYPES[kind].includes(type)) return `This kind of file does not work as a ${name}. Try ${examples}.`;
  if (!bytes) return 'This file is empty.';
  if (bytes > MAX_BYTES[kind]) return `This ${name} is too big (${(bytes / MB).toFixed(1)} MB). The limit is ${MAX_BYTES[kind] / MB} MB.`;
  return '';
}
