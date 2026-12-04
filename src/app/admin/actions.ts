'use server';

import { updateTag } from 'next/cache';
import { z } from 'zod';
import { updateBook } from '@/lib/admin/books';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { LIBRARY_TAG } from '@/lib/library/cached';
import { STATUS_LABEL } from './books/status';

export type SaveState = { message: string; ok: boolean } | null;

const editSchema = z.object({
  slug: z.string().min(1).max(200),
  description: z.string().max(5000),
  sectionId: z.coerce.number().int().positive(),
  status: z.enum(['draft', 'published', 'hidden']),
});

/** A server action can be called from any page, so it checks the role itself. */
export async function updateBookAction(_prev: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin('/admin/books');
  const input = editSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, message: 'فيه خانة ناقصة أو طويلة زيادة.' };

  const { slug, ...edit } = input.data;
  const result = await updateBook(db, slug, edit, new Date());
  if (result === 'not-found') return { ok: false, message: 'الكتاب هذا مو موجود.' };
  if (result === 'bad-section') return { ok: false, message: 'اختر قسم من القائمة.' };

  // Every cached library read carries this tag: the book page, its section and the home page.
  updateTag(LIBRARY_TAG);
  return { ok: true, message: `انحفظ. الكتاب الحين ${STATUS_LABEL[edit.status]}، والموقع تحدّث.` };
}
