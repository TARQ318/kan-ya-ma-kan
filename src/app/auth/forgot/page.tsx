import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { ForgotForm } from './ForgotForm';

export const metadata = { title: 'نسيت كلمة المرور · كان يا ما كان' };

export default function ForgotPage() {
  return (
    <AuthCard
      title="نسيت كلمة المرور"
      footer={
        <Link href="/auth/sign-in" className="font-bold text-ochre-ink underline underline-offset-4">
          رجوع لتسجيل الدخول
        </Link>
      }
    >
      <ForgotForm />
    </AuthCard>
  );
}
