import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';
import { guardBots, vercelBotCheck } from '@/lib/auth/bot-guard';

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;
export const POST = guardBots(handlers.POST, vercelBotCheck);
