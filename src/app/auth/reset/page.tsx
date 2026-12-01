import { Suspense } from 'react';
import { AuthCard } from '@/components/auth/AuthCard';
import { ResetForm } from './ResetForm';

export const metadata = { title: 'كلمة مرور جديدة · كان يا ما كان' };

export default function ResetPage() {
  return (
    <AuthCard title="كلمة مرور جديدة">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthCard>
  );
}
