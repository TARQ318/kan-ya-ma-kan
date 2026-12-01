import type { InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string };

export function Field({ id, label, error, ...input }: Props) {
  const errorId = `${id}-error`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-lg font-bold">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-lg border border-[#C9A877] bg-white/70 px-3 py-2 text-lg text-earth placeholder:text-[#8A7253] focus-visible:border-ochre"
        {...input}
      />
      {error ? (
        <p id={errorId} className="mt-1 text-base text-[#8E2B1E]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
