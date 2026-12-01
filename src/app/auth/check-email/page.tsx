import { AuthCard } from '@/components/auth/AuthCard';
import { CheckEmail } from './CheckEmail';

export const metadata = { title: 'أكّد إيميلك · كان يا ما كان' };

export default function CheckEmailPage() {
  return (
    <AuthCard title="أكّد إيميلك">
      <CheckEmail />
    </AuthCard>
  );
}
