import type { NextRequest } from 'next/server';
import { serveMedia } from '@/core/media/store';

/** Pictures, sounds and videos of quizzes in use. Only people who were told the random name can find them. */
export const GET = async (req: NextRequest, { params }: { params: Promise<{ name: string }> }) => serveMedia((await params).name, req.headers.get('range'));
