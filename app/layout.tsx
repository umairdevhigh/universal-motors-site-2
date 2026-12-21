import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import Script from 'next/script';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { BackToTop } from '@/components/BackToTop';
import { DirectChatWidget } from '@/components/DirectChatWidget';
import { GA4_ID, isLang, SITE_URL } from '@/lib/config';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  icons: { icon: [{ url: '/icon.png', type: 'image/png', sizes: '256x256' }], apple: '/icon.png' },
  formatDetection: { telephone: false }
};
export const viewport: Viewport = { themeColor: '#25254e', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const raw = h.get('x-um-lang') || 'en';
  const lang = isLang(raw) ? raw : 'en';
  return (
    <html lang={lang}>
      <head>
        <meta httpEquiv="content-language" content={lang} />
        {/* Warm connections for the external hero and vehicle-photo origins used across the site. */}
        <link rel="preconnect" href="https://universal-motors-global.vercel.app" />
        <link rel="preconnect" href="https://umstorage2026.blob.core.windows.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://img.youtube.com" />
      </head>
      <body>
        {children}
        <DirectChatWidget />
        <BackToTop />
        {GA4_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_ID}',{content_group:document.documentElement.lang});`}</Script>
          </>
        )}
      </body>
    </html>
  );
}
