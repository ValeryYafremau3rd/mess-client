import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import useAccountAccess from '@/hooks/useAccountAccess';

/**
 * Wait for account hydration, then render protected content or redirect to account setup.
 *
 * @param props - Component properties.
 * @param props.children - Content rendered inside the component.
 * @returns Protected children, an account redirect, or null while hydrating.
 */
export default function AccountGate({ children }: { children: ReactNode }) {
  const { hasAccount, hydrated } = useAccountAccess();
  if (!hydrated) return null;
  return hasAccount ? children : <Redirect href="/account" />;
}
