'use client';

import { useRef, useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth/client';
import { deleteAccountErrorMessage } from '@/lib/auth/messages';
import { clearLocal } from '@/lib/reading/local-store';

export const CONFIRM_PHRASE = 'احذف حسابي';

/**
 * The danger zone in «الإعدادات». A modal dialog says what goes with the account, asks for the
 * exact phrase and, for email accounts, the password. Deleting signs out and leaves no reading
 * behind in this browser either.
 */
export function DeleteAccount({ needsPassword }: { needsPassword: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [phrase, setPhrase] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const ready = phrase.trim() === CONFIRM_PHRASE && (!needsPassword || password.length > 0);

  function open() {
    setPhrase('');
    setPassword('');
    setError('');
    dialog.current?.showModal();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setError('');
    const { error } = await authClient.deleteUser(needsPassword ? { password } : {});
    if (error) {
      setPending(false);
      setError(deleteAccountErrorMessage(error));
      return;
    }
    clearLocal();
    // A full load, so nothing from the account stays in memory; replace, so «رجوع» doesn't land here.
    window.location.replace('/');
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="cursor-pointer rounded-full border-[1.5px] border-[#8E2B1E] px-5 py-2 text-lg font-bold text-[#8E2B1E] hover:bg-[#8E2B1E] hover:text-[#FFF6E6]"
      >
        {CONFIRM_PHRASE}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="delete-dialog-title"
        onClose={() => setPending(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#E2B4A6] bg-[#FFFBF3] p-6 text-earth shadow-2xl backdrop:bg-earth/50 backdrop:backdrop-blur-[2px]"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <h2 id="delete-dialog-title" className="text-2xl font-bold text-[#8E2B1E]">
            متأكد تبي تحذف حسابك؟
          </h2>
          <div className="text-lg leading-relaxed">
            <p>الحذف نهائي وما نقدر نرجّعه. بيروح معه:</p>
            <ul className="mt-1 list-inside list-disc text-earth-soft marker:text-clay">
              <li>مكانك في كل كتاب تقرأه</li>
              <li>رفوفك ومفضلتك</li>
              <li>سلسلة القراءة وهدفك اليومي وتحدي السنة</li>
            </ul>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="delete-phrase" className="text-lg font-bold">
              اكتب «{CONFIRM_PHRASE}» للتأكيد
            </label>
            <input
              id="delete-phrase"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              autoComplete="off"
              className="rounded-lg border-[1.5px] border-clay bg-white/70 px-3 py-2 text-lg focus-visible:border-ochre"
            />
          </div>

          {needsPassword ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="delete-password" className="text-lg font-bold">
                كلمة المرور
              </label>
              <input
                id="delete-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="rounded-lg border-[1.5px] border-clay bg-white/70 px-3 py-2 text-lg focus-visible:border-ochre"
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-lg border border-[#E2B4A6] bg-[#F7E2DA] px-3 py-2 text-lg text-[#8E2B1E]">
              {error}
            </p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!ready || pending}
              aria-busy={pending || undefined}
              className="cursor-pointer rounded-full bg-[#8E2B1E] px-5 py-2 text-lg font-bold text-[#FFF6E6] hover:bg-[#74231A] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {CONFIRM_PHRASE} نهائيًا
            </button>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="cursor-pointer rounded-full px-4 py-2 text-lg font-bold text-ochre-ink hover:bg-sand-light"
            >
              تراجع
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
