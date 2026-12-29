// Uploaded files on this computer, in .data/media (git-ignored). On Vercel blob.ts does this job. Server only.
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, open, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { RuleError } from '../room/types';
import { MAX_BYTES, mediaProblem, type MediaKind } from './limits';
import { newName, PREFIX, typeOf } from './names';

const DIR = join(process.cwd(), '.data', 'media');
const KEEP_MS = 48 * 60 * 60 * 1000;

/** Saves an upload under a random name, so the name never gives away an answer. Returns its address. */
export async function saveMedia(kind: MediaKind, type: string, body: ReadableStream<Uint8Array>): Promise<string> {
  await mkdir(DIR, { recursive: true });
  const name = newName(kind, type), path = join(DIR, name);
  const file = await open(path, 'wx');
  let bytes = 0;
  try {
    for await (const chunk of Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]) as AsyncIterable<Uint8Array>) {
      bytes += chunk.length;
      // Counts what really arrives: a browser could lie about the size.
      if (bytes > MAX_BYTES[kind]) break;
      await file.write(chunk);
    }
  } catch (e) {
    await file.close();
    await rm(path, { force: true });
    throw e;
  }
  await file.close();
  const problem = mediaProblem(kind, type, bytes);
  if (problem) {
    await rm(path, { force: true });
    throw new RuleError(problem);
  }
  return PREFIX + name;
}

/** Throws out files nobody can need any more. Rooms live 12 hours after their last use. */
export async function sweepMedia(now: number): Promise<void> {
  for (const name of await readdir(DIR).catch(() => [])) {
    const s = await stat(join(DIR, name)).catch(() => null);
    if (s && now - s.mtimeMs > KEEP_MS) await rm(join(DIR, name), { force: true });
  }
}

export const hasFile = (name: string) => existsSync(join(DIR, name));

/** Answers a request for a file. Understands Range, because iPhones do not play video without it. */
export async function serveMedia(name: string, range: string | null): Promise<Response> {
  const type = typeOf(name);
  const path = join(DIR, name), info = type ? await stat(path).catch(() => null) : null;
  if (!type || !info) return new Response(null, { status: 404 });
  const headers: Record<string, string> = {
    'Content-Type': type, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=86400, immutable', 'Content-Security-Policy': "default-src 'none'; sandbox",
  };
  const stream = (start: number, end: number) => Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream;
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || (!m[1] && !m[2])) return new Response(stream(0, info.size - 1), { headers: { ...headers, 'Content-Length': String(info.size) } });
  const start = m[1] ? +m[1] : Math.max(0, info.size - +m[2]!), end = m[1] && m[2] ? Math.min(+m[2], info.size - 1) : info.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
  return new Response(stream(start, end), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': String(end - start + 1) } });
}
