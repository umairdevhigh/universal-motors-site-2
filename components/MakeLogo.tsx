'use client';

import { useState } from 'react';

/** Brand mark with a clean wordmark fallback when an optional SVG is absent or invalid. */
export function MakeLogo({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const label = alt.replace(/\\s+logo$/i, '').trim();

  return (
    <span className="mk__logo">
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="mk__fallback" role="img" aria-label={alt}>{label}</span>
      )}
    </span>
  );
}
