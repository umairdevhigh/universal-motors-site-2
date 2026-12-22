import type { Metadata } from 'next';
import PortalClient from './portal-client';

export const metadata: Metadata = {
  title: 'Customer & Dealer Portal | Universal Motors',
  description: 'Manage your Universal Motors account, saved vehicles, enquiries and dealer listings.',
  robots: { index: false, follow: false }
};
export const dynamic = 'force-dynamic';

export default function PortalPage() {
  return <PortalClient />;
}
