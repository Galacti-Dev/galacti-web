import { ImageOff } from 'lucide-react';
import { useState } from 'react';

interface NewsImageProps {
  src: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  /** Pictures at the top of a page should not wait */
  eager?: boolean;
  /** For thumbnails, which have no room for the text */
  iconOnly?: boolean;
}

/** A picture from a news site, or a neutral field when there is none or it cannot be loaded. */
export function NewsImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  eager = false,
  iconOnly = false,
}: NewsImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--g-surface-container-high)] text-[13px] text-[var(--g-on-surface-variant)] ${className}`}
      >
        <ImageOff className="h-5 w-5 opacity-60" aria-hidden="true" />
        {!iconOnly && <span>Zdjęcie niedostępne</span>}
      </div>
    );
  }
  return (
    <div className={`news-photo overflow-hidden bg-[var(--g-surface-container-high)] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
