import { Redirect } from 'expo-router';
import useAccountAccess from '@/hooks/useAccountAccess';

/**
 * Wait for account hydration and route to contacts or account setup.
 *
 * @returns A route redirect, or null while account state is hydrating.
 */
export default function Index() {
  const { hasAccount, hydrated } = useAccountAccess();
  if (!hydrated) return null;
  return <Redirect href={hasAccount ? '/contacts' : '/account'} />;
}
