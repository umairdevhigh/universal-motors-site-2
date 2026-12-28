// Best-effort per-instance abuse controls for anonymous endpoints.
// Vercel Firewall / a shared persistent limiter should supplement this across instances.
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function allowRequest(key: string, limit: number, windowMs: number): boolean {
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

export function requestIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('x-real-ip') || 'unknown';
}

export function hasOversizedBody(req: Request, maxBytes: number): boolean {
  const raw = req.headers.get('content-length');
  return raw !== null && (!/^\\d+$/.test(raw) || Number(raw) > maxBytes);
}
