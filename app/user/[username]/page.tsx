import type { Metadata } from 'next';
import AccountProfile from '@/components/portal/AccountProfile';
export const metadata: Metadata = { title: 'Customer Profile | Universal Motors', robots: { index:false, follow:false } };
export const dynamic = 'force-dynamic';
export default async function CustomerProfilePage({params}:{params:Promise<{username:string}>}) { const {username}=await params; return <AccountProfile username={decodeURIComponent(username)} expectedRole="customer"/>; }
