'use client';

import { useActionState } from 'react';
import { updateBookAction, type SaveState } from '@/app/admin/actions';
import type { BookStatus } from '@/lib/admin/books';
import { STATUS_LABEL } from '../status';

const field = 'w-full rounded-lg border border-[#C9A877] bg-white/70 px-3 py-2 text-lg text-earth focus-visible:border-ochre';

export function BookForm({
  book,
  sections,
}: {
  book: { slug: string; description: string; sectionId: number; status: BookStatus };
  sections: { id: number; name: string }[];
}) {
  const [state, save, saving] = useActionState<SaveState, FormData>(updateBookAction, null);
  return (
    <form action={save} className="mt-6 flex max-w-2xl flex-col gap-5">
      <input type="hidden" name="slug" value={book.slug} />
      <label className="flex flex-col gap-1 text-lg font-bold">
        الوصف
        <textarea name="description" defaultValue={book.description} rows={6} maxLength={5000} className={`${field} font-normal`} />
      </label>
      <label className="flex flex-col gap-1 text-lg font-bold">
        القسم
        <select name="sectionId" defaultValue={book.sectionId} className={`${field} font-normal`}>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-lg font-bold">
        الحالة
        <select name="status" defaultValue={book.status} className={`${field} font-normal`}>
          {(Object.keys(STATUS_LABEL) as BookStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <span className="text-base font-normal text-earth-soft">«مخفي» و«مسودة» ما يشوفهم الزوار، ولا يطلعون في البحث.</span>
      </label>

      {state && (
        <p
          role={state.ok ? 'status' : 'alert'}
          className={`rounded-lg border px-3 py-2 text-lg ${
            state.ok ? 'border-[#B9C79A] bg-[#E8EDD7] text-[#3E4A22]' : 'border-[#E2B4A6] bg-[#F7E2DA] text-[#8E2B1E]'
          }`}
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="cursor-pointer self-start rounded-lg bg-ochre px-8 py-2.5 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4625] disabled:cursor-wait disabled:opacity-70"
      >
        احفظ
      </button>
    </form>
  );
}
