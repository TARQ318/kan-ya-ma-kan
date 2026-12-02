'use client';

import { useActionState } from 'react';
import { updateNameAction, type NameState } from '@/app/(site)/my/settings/actions';

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<NameState, FormData>(updateNameAction, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="name" className="text-lg font-bold">
        الاسم
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="name"
          name="name"
          defaultValue={name}
          maxLength={60}
          autoComplete="name"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? 'name-error' : undefined}
          className="min-w-0 flex-1 rounded-lg border-[1.5px] border-clay bg-[#FFFBF3] px-3 py-2 text-lg focus-visible:border-ochre"
        />
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending || undefined}
          className="cursor-pointer rounded-full bg-ochre px-6 py-2 text-lg font-bold text-[#FFF6E6] hover:bg-ochre-ink disabled:cursor-wait disabled:opacity-70"
        >
          احفظ
        </button>
      </div>
      {state.error ? (
        <p id="name-error" className="text-base text-[#8E2B1E]">
          {state.error}
        </p>
      ) : null}
      <p role="status" className="text-base text-[#3E4A22]">
        {state.saved && !pending ? 'انحفظ اسمك' : ''}
      </p>
    </form>
  );
}
