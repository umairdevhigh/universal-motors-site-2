import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, verifyToken } from '@/lib/adminAuth';
import { CANONICAL_HOST, COOKIE, NOINDEX, ROBOTS_HEADER } from '@/lib/config';
import { resolvePath } from '@/lib/route';
import { legacyRedirect } from '@/lib/legacy';
import { TARGET_COUNTRIES, targetBySlug } from '@/data/countries';
import { stockByCode } from '@/data/taxonomy';

// Housekeeping + URL rules (report p.10, p.13–15, p.23):
//  • non-www → www (301)                • uppercase → lowercase (301)
//  • one trailing-slash style (301)     • old URLs → one-hop 301, old search → 410
//  • product/model/filter canonical redirects decided by the shared resolver
//  • IP selects the default destination country (when supported) and stock-country selection.
//    Manual destination cookie always wins; unsupported/unknown IP countries resolve to Global.

const PASS = /^\/(_next|api|favicon\.ico|icon\.svg|icon\.png|logo\.png|flags\/|robots\.txt|sitemap\.xml|sitemaps\/|og\.png|manifest\.webmanifest)/;

function redirect301(req: NextRequest, to: string) {
  // Build from the raw request URL: NextURL can re-format trailing slashes.
  const url = new URL(to, req.url);
  return new NextResponse(null, { status: 301, headers: { location: url.toString(), ...(NOINDEX ? { 'x-robots-tag': ROBOTS_HEADER } : {}) } });
}

export async function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = req.headers.get('host') || '';

  // non-www → www (only on the production apex; previews keep their own host)
  if (host === CANONICAL_HOST.replace(/^www\./, '')) {
    const to = new URL(url.pathname + url.search, `https://${CANONICAL_HOST}`);
    return NextResponse.redirect(to, 301);
  }

  // Admin area: require a valid session for all private pages and APIs. Always noindex.
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    const isLogin = /^\/admin\/login\/?$/.test(url.pathname);
    const authed = !!(await verifyToken(req.cookies.get(ADMIN_COOKIE)?.value));
    const to = !authed && !isLogin ? '/admin/login/' : authed && isLogin ? '/admin/' : null;
    const res = to ? NextResponse.redirect(new URL(to, req.url), 303) : NextResponse.next();
    res.headers.set('x-robots-tag', 'noindex, nofollow, noarchive');
    res.headers.set('cache-control', 'no-store');
    return res;
  }

  // Portal administration shares the Owner Console's signed admin session.
  if (url.pathname === '/portal/admin' || url.pathname.startsWith('/portal/admin/')) {
    const authed = !!(await verifyToken(req.cookies.get(ADMIN_COOKIE)?.value));
    if (!authed) {
      const target = new URL('/admin/login/', req.url);
      target.searchParams.set('next', url.pathname + url.search);
      const res = NextResponse.redirect(target, 303);
      res.headers.set('x-robots-tag', 'noindex, nofollow, noarchive');
      res.headers.set('cache-control', 'no-store');
      return res;
    }
    const res = NextResponse.next();
    res.headers.set('x-robots-tag', 'noindex, nofollow, noarchive');
    res.headers.set('cache-control', 'no-store');
    return res;
  }

  if (PASS.test(url.pathname)) return NextResponse.next();

  // Legacy URLs first (they contain uppercase and query strings by design)
  const legacy = legacyRedirect(url);
  if (legacy) {
    if (legacy.status === 410) return new NextResponse('410 Gone — this search URL has been retired.', { status: 410, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
    return redirect301(req, legacy.to);
  }

  let path = url.pathname;
  const lower = path.toLowerCase();
  const slashed = lower.endsWith('/') ? lower : `${lower}/`;
  // Any search/tracking-free URL with wrong case or missing slash → single 301 to its final form.
  if (slashed !== path) {
    const r = resolvePath(slashed);
    const final = r.kind === 'redirect' ? r.to : slashed;
    return redirect301(req, final + url.search);
  }

  const r = resolvePath(path);
  if (r.kind === 'redirect') return redirect301(req, r.to + url.search);

  // Pass the page language + effective stock country to the layout/page via request headers.
  const headers = new Headers(req.headers);
  const lang = r.kind === 'notfound' ? (path.split('/')[1] && /^(fr|es|pt|sw|de|nl|pl)$/.test(path.split('/')[1]) ? path.split('/')[1] : 'en') : r.lang;
  headers.set('x-um-lang', lang);
  // Soft preferences (changeable any time): stock country ('all' by default) and destination ('global' by default).
  let stock = req.cookies.get(COOKIE.stock)?.value || 'all';
  if (stock !== 'all' && !stockByCode(stock)) stock = 'all';
  const setCookie = false;
  headers.set('x-um-stock', stock);
  const savedDest = req.cookies.get(COOKIE.dest)?.value;
  // An existing cookie represents an explicit user choice, including the literal "global".
  // Only infer a destination from IP when no preference has ever been saved.
  let dest = 'global';
  if (savedDest !== undefined) {
    dest = savedDest === 'global' || targetBySlug(savedDest) ? savedDest : 'global';
  } else {
    // Vercel supplies an ISO-3166-1 alpha-2 country code after IP geolocation.
    // VPNs, private/local requests, and unrecognized countries safely fall back to Global.
    const ipCountry = (req.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
    const detected = ipCountry.length === 2
      ? TARGET_COUNTRIES.find((country) => country.iso.toUpperCase() === ipCountry)
      : undefined;
    dest = detected?.slug || 'global';
  }
  headers.set('x-um-dest', dest);

  const res = NextResponse.next({ request: { headers } });
  if (r.kind === 'notfound') res.headers.set('x-um-status', '404');
  if (NOINDEX) res.headers.set('x-robots-tag', ROBOTS_HEADER);
  res.headers.set('content-language', lang);
  if (setCookie) res.cookies.set(COOKIE.stock, stock, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)']
};
