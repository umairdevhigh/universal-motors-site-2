import { createClient } from '@supabase/supabase-js';

// Shared database-backed limiter is authoritative in Production. The in-memory
// fallback keeps local/preview development usable if the server-only key is absent.
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let sharedClient: ReturnType<typeof createClient> | null = null;

function localFallback(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [id, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(id);
    }
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export async function allowRequest(key: string, limit: number, windowMs: number): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
      const hashedKey = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      sharedClient ||= createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const rpcClient = sharedClient as unknown as {
        rpc: (name: 'consume_api_rate_limit', args: { p_key: string; p_limit: number; p_window_seconds: number }) => Promise<{ data: unknown; error: { message: string } | null }>;
      };
      const { data, error } = await rpcClient.rpc('consume_api_rate_limit', {
        p_key: hashedKey,
        p_limit: limit,
        p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000))
      });
      if (!error && typeof data === 'boolean') return data;
      console.error('[api-protection] shared rate limiter unavailable; using per-instance fallback:', error?.message || 'invalid response');
    } catch (error) {
      console.error('[api-protection] shared rate limiter failed; using per-instance fallback:', error instanceof Error ? error.message : 'unknown error');
    }
  }
  return localFallback(key, limit, windowMs);
}

export function requestIp(req: Request): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return realIp || forwarded || 'unknown';
}
