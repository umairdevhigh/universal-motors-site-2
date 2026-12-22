import type { Metadata } from 'next';
import PortalClient from '../portal/portal-client';

export const metadata: Metadata = {
  title: 'Login or Create Account | Universal Motors',
  description: 'Sign in or create a customer or dealer account with Universal Motors.',
  robots: { index: false, follow: false }
};
export const dynamic = 'force-dynamic';

export default function LoginPage() { return <PortalClient />; }
