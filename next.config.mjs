/** @type {import('next').NextConfig} */
const nextConfig = {
  // Report p.10/15: one trailing-slash style. Every URL ends with "/"; the other form 308s to it.
  trailingSlash: true,
  // Trailing-slash and case redirects are issued as 301 by middleware.ts (report asks for 301s).
  skipTrailingSlashRedirect: true,
  // Keep middleware Location headers exactly as written (otherwise NextURL re-formats the slash).
  skipMiddlewareUrlNormalize: true,
  poweredByHeader: false,
  // Keep response compression enabled for HTML, CSS, JavaScript and JSON.
  compress: true,
  reactStrictMode: true,
  async headers() {
    return [
      // Public files use stable names, so use a short browser TTL and allow background revalidation.
      // Next.js hashed /_next/static assets retain their built-in immutable caching policy.
      ...['/flags/:path*', '/brands/:path*', '/logo.png', '/icon.png', '/hero.jpg'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=604800' }]
      })),
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com; upgrade-insecure-requests" },
          // Pre-launch: noindex on every response (pages, sitemaps, API, redirects). Set NEXT_PUBLIC_NOINDEX=0 to lift.
          ...(process.env.NEXT_PUBLIC_NOINDEX !== '0' ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] : [])
        ]
      }
    ];
  }
};
export default nextConfig;
