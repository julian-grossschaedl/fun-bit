// Uploaded files in Vercel Blob (private store). Server only.
// Files never pass through our server: it only signs short-lived links, because a request to Vercel may have at most 4.5 MB.
import { issueSignedToken, presignUrl, type IssuedSignedToken } from '@vercel/blob';
import { MAX_BYTES, type MediaKind } from './limits';
import { newName, PREFIX, typeOf } from './names';

const HOUR = 60 * 60 * 1000;
/** Blob deletes the file by itself after this. Rooms live 12 hours after their last use. */
const KEEP_DAYS = 2;
const pathOf = (name: string) => `media/${name}`;

/** Lets the browser upload exactly one file of this type. `put` is where to send it, `url` its address afterwards. */
export async function blobTicket(kind: MediaKind, type: string): Promise<{ put: string; url: string }> {
  const name = newName(kind, type), pathname = pathOf(name);
  const limits = { validUntil: Date.now() + HOUR, allowedContentTypes: [type], maximumSizeInBytes: MAX_BYTES[kind] };
  const token = await issueSignedToken({ pathname, operations: ['put'], ...limits });
  const { presignedUrl } = await presignUrl(token, { access: 'private', operation: 'put', pathname, ...limits, ttlDays: KEEP_DAYS });
  return { put: presignedUrl, url: PREFIX + name };
}

// Asking Blob for a token takes time, signing a link with it does not. So one token is used for many links.
let reader: Promise<IssuedSignedToken> | null = null, readerUntil = 0;
function readToken(): Promise<IssuedSignedToken> {
  if (!reader || readerUntil - Date.now() < 3 * HOUR) {
    readerUntil = Date.now() + 6 * HOUR;
    reader = issueSignedToken({ pathname: '*', operations: ['get'], validUntil: readerUntil });
    reader.catch(() => { reader = null; });
  }
  return reader;
}

/** Sends the browser on to a private link. Blob itself understands Range, which iPhones need for video. */
export async function serveBlob(name: string): Promise<Response> {
  if (!typeOf(name)) return new Response(null, { status: 404 });
  const { presignedUrl } = await presignUrl(await readToken(), { access: 'private', operation: 'get', pathname: pathOf(name), validUntil: Date.now() + 2 * HOUR });
  return new Response(null, { status: 302, headers: { Location: presignedUrl, 'Cache-Control': 'private, max-age=3600' } });
}
