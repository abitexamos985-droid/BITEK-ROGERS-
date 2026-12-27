import { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackClassName = '',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const initials = (fallbackLabel || alt || 'J')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');

    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200 text-slate-600 font-semibold select-none ${fallbackClassName || className}`}
      >
        <span className="text-sm tracking-tight">{initials}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
