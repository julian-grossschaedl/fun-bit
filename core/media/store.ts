// Where uploads go: Vercel Blob when it is connected, otherwise a folder on this computer. Server only.
import { blobTicket, serveBlob } from './blob';
import type { MediaKind } from './limits';
import { hasFile, serveMedia as serveFile } from './local';
import { nameIn } from './names';

export { saveMedia, sweepMedia } from './local';

const useBlob = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

/** null = there is no Blob, send the file to our own server. */
export const uploadTicket = async (kind: MediaKind, type: string) => (useBlob() ? blobTicket(kind, type) : null);

export const serveMedia = (name: string, range: string | null) => (useBlob() ? serveBlob(name) : serveFile(name, range));

/** With Blob only the name is checked. A wrong one shows a broken picture, and only in the quiz of whoever made it up. */
export function isStoredMedia(kind: MediaKind, url: string): boolean {
  const name = nameIn(kind, url);
  return !!name && (useBlob() || hasFile(name));
}
