// Helpers for the API routes. Server only.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { NextResponse, type NextRequest } from 'next/server';
import { CODE_LENGTH, RuleError } from '../room/types';
import { getStore } from '../storage/store';

const COOKIE = 'funbit_device';
type Device = { secret: string; isNew: boolean };

/** The secret of this device from its httpOnly cookie, or a new one. */
export function device(req: NextRequest): Device {
  const old = req.cookies.get(COOKIE)?.value;
  return old && /^[0-9a-f]{64}$/.test(old) ? { secret: old, isNew: false } : { secret: randomBytes(32).toString('hex'), isNew: true };
}

/** Public player id. Others see it, but it does not reveal the secret, and it is different in every room. */
export const playerIdOf = (secret: string, code: string) => createHash('sha256').update(`${secret}:${code}`).digest('hex').slice(0, 20);

export function withDevice(res: NextResponse, req: NextRequest, d: Device): NextResponse {
  if (d.isNew) {
    res.cookies.set(COOKIE, d.secret, {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365,
      // Phones open the local server over plain http, where browsers throw away secure cookies.
      secure: protoOf(req) === 'https',
    });
  }
  return res;
}

// No 0/O or 1/I/L: people read the code out loud across the room.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const randomCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('');
export const rng = () => randomInt(2 ** 32) / 2 ** 32;

const protoOf = (req: NextRequest) => req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.nextUrl.protocol.replace(':', '');

/** Address for invite links. "localhost" only works on this computer, so it becomes the network address. */
export function originOf(req: NextRequest): string {
  const at = new URL(`${protoOf(req)}://${req.headers.get('host') ?? req.nextUrl.host}`);
  if (['localhost', '127.0.0.1', '[::1]'].includes(at.hostname)) {
    const lan = Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.'));
    if (lan) at.hostname = lan.address;
  }
  return at.origin;
}

const ipOf = (req: NextRequest) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';

/** 30 wrong codes a minute per address. Enough for a whole party behind one router, useless for trying them all. */
export async function guardGuessing(req: NextRequest, wrong: boolean): Promise<void> {
  if ((await getStore().hits(`guess:${ipOf(req)}`, 60_000, wrong ? 1 : 0)) > 30) throw new RuleError('Too many wrong codes. Wait a minute.');
}

export async function guardSpeed(key: string, max: number, windowMs: number): Promise<void> {
  if ((await getStore().hits(key, windowMs, 1)) > max) throw new RuleError('Slow down a little.');
}

export async function readJson(req: NextRequest, max = 10_000): Promise<unknown> {
  // Other websites cannot send this type without asking first, so they cannot act for the player.
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new RuleError('That did not work.');
  const text = await req.text();
  if (text.length > max) throw new RuleError('That was too big.');
  try {
    return JSON.parse(text);
  } catch {
    throw new RuleError('That did not work.');
  }
}

export const notFound = () => NextResponse.json({ error: 'missing' }, { status: 404 });

/** Turns a RuleError into a friendly answer. Anything else is a real bug and stays one. */
export async function answer(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RuleError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
