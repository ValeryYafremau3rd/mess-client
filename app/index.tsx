import { Redirect } from 'expo-router';
import useAccountAccess from '@/hooks/useAccountAccess';

export default function Index() {
  const { hasAccount, hydrated } = useAccountAccess();
  if (!hydrated) return null;
  return <Redirect href={hasAccount ? '/contacts' : '/account'} />;
}
