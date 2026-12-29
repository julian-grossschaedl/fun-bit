import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
/** The server's clock, so every device can show the same countdown. */
export const GET = () => NextResponse.json({ now: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
