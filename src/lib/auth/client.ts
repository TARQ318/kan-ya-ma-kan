'use client';

import { createAuthClient } from 'better-auth/react';

/** Browser client for the auth API at /api/auth (same origin). */
export const authClient = createAuthClient();

export const PENDING_EMAIL_KEY = 'kymk:pending-email';
