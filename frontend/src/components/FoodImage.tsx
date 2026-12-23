'use client';
import { useEffect, useRef, useState } from 'react';
import { type PhotoKey, photoAlt, photoUrl } from '@/lib/photos';

/**
 * A real food photo that fades in once loaded. If the image host is unreachable it falls back to a warm
 * gradient, so a layout never shows a broken-image icon.
 */
export function FoodImage({ photo, w = 800, h, className = '', alt, zoom = false }: { photo: PhotoKey; w?: number; h?: number; className?: string; alt?: string; zoom?: boolean }) {
  const [state, setState] = useState<'loading' | 'ok' | 'fail'>('loading');
  const ref = useRef<HTMLImageElement>(null);
  // An image can finish loading before React hydrates, so onLoad never fires: check once on mount.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'ok' : 'fail');
  }, []);
  return (
    <span className={`relative block overflow-hidden bg-[linear-gradient(135deg,#e9dcc8,#d9c2a3)] ${className}`}>
      {state !== 'fail' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={ref}
          src={photoUrl(photo, w, h)}
          alt={alt ?? photoAlt(photo)}
          loading="lazy"
          decoding="async"
          onLoad={() => setState('ok')}
          onError={() => setState('fail')}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out ${state === 'ok' ? 'opacity-100' : 'opacity-0'} ${zoom ? 'group-hover:scale-[1.06]' : ''}`}
        />
      ) : null}
    </span>
  );
}
