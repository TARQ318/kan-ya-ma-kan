'use server';

import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { nameSchema } from '@/lib/auth/input';
import { requireUser } from '@/lib/auth/session';

export type NameState = { error?: string; saved?: boolean };

/** «احفظ» in «معلوماتي». The same name rules as sign-up; Better Auth's hook checks them again. */
export async function updateNameAction(_prev: NameState, form: FormData): Promise<NameState> {
  await requireUser('/my/settings');
  const name = nameSchema.safeParse(form.get('name'));
  if (!name.success) return { error: name.error.issues[0].message };
  try {
    await auth.api.updateUser({ headers: await headers(), body: { name: name.data } });
  } catch {
    return { error: 'ما قدرنا نحفظ اسمك، جرّب مرة ثانية' };
  }
  refresh();
  return { saved: true };
}
