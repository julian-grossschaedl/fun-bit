// Names of uploaded files: random, so they never give away an answer. Server only.
import { randomBytes } from 'node:crypto';
import { EXTENSIONS, type MediaKind } from './limits';

export const PREFIX = '/api/media/';
const NAME = /^[0-9a-f]{32}\.([a-z0-9]+)$/;

export const newName = (kind: MediaKind, type: string) => `${randomBytes(16).toString('hex')}.${EXTENSIONS[kind][type]}`;

/** The file name inside an address of ours, if it is one and fits this kind. */
export function nameIn(kind: MediaKind, url: string): string | null {
  const name = url.startsWith(PREFIX) ? url.slice(PREFIX.length) : '', ext = NAME.exec(name)?.[1];
  return ext && Object.values(EXTENSIONS[kind]).includes(ext) ? name : null;
}

/** Content type of a file of ours. undefined = not one of our names. */
export function typeOf(name: string): string | undefined {
  const ext = NAME.exec(name)?.[1];
  return ext && Object.values(EXTENSIONS).flatMap((x) => Object.entries(x)).find(([, e]) => e === ext)?.[0];
}
