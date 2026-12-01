'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { DAILY_GOALS, setDailyGoal, setYearlyChallenge, toggleShelf } from '@/lib/reading/library';

const goalSchema = z.coerce.number().refine((n): n is (typeof DAILY_GOALS)[number] => (DAILY_GOALS as readonly number[]).includes(n));
const challengeSchema = z.coerce.number().int().min(1).max(365);
const shelfSchema = z.object({ slug: z.string().min(1).max(200), shelf: z.enum(['want', 'favorite']) });

export async function setDailyGoalAction(form: FormData) {
  const user = await requireUser('/my');
  const pages = goalSchema.safeParse(form.get('pages'));
  if (!pages.success) return;
  await setDailyGoal(db, user.id, pages.data);
  refresh();
}

export async function setYearlyChallengeAction(form: FormData) {
  const user = await requireUser('/my');
  const books = challengeSchema.safeParse(form.get('books'));
  if (!books.success) return;
  await setYearlyChallenge(db, user.id, books.data, new Date());
  refresh();
}

export async function toggleShelfAction(form: FormData) {
  const input = shelfSchema.safeParse({ slug: form.get('slug'), shelf: form.get('shelf') });
  if (!input.success) return;
  const user = await requireUser(`/books/${input.data.slug}`);
  await toggleShelf(db, user.id, input.data.slug, input.data.shelf);
  refresh();
}
