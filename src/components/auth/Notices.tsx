import Link from 'next/link';

export function ErrorAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="mb-4 rounded-lg border border-[#E2B4A6] bg-[#F7E2DA] px-3 py-2 text-lg text-[#8E2B1E]">
      {message}
    </p>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  return (
    <p role="status" className="mb-4 rounded-lg border border-[#B9C79A] bg-[#E8EDD7] px-3 py-2 text-lg text-[#3E4A22]">
      {message}
    </p>
  );
}

/** Shown when a verification or reset link is expired, broken or already used. */
export function LinkError({ retryHref }: { retryHref: string }) {
  return (
    <div>
      <p className="mb-5 text-xl leading-relaxed">انتهت صلاحية الرابط أو استُخدم من قبل</p>
      <Link
        href={retryHref}
        className="inline-block rounded-lg bg-ochre px-5 py-2.5 text-xl font-bold text-[#FFF6E6] hover:bg-[#7E4625]"
      >
        اطلب رابطًا جديدًا
      </Link>
    </div>
  );
}
