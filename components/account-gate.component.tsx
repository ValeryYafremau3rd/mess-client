import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import useAccountAccess from '@/hooks/useAccountAccess';

export default function AccountGate({ children }: { children: ReactNode }) {
  const { hasAccount, hydrated } = useAccountAccess();
  if (!hydrated) return null;
  return hasAccount ? children : <Redirect href="/account" />;
}
