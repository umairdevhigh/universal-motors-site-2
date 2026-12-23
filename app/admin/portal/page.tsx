import type { Metadata } from 'next';
import PortalAdmin from '../../portal/admin/portal-admin';

export const metadata: Metadata = {
  title: 'Portal Administration | Universal Motors',
  robots: { index: false, follow: false }
};

export const dynamic = 'force-dynamic';

export default function PortalAdminPage() {
  return <PortalAdmin />;
}
