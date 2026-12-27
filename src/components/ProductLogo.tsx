import { useState } from 'react';
import { getProductInitials, getSafeImageUrl } from '@/src/lib/format';

interface ProductLogoProps {
  name: string;
  logoUrl: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<ProductLogoProps['size']>, string> = {
  sm: 'h-10 w-10 rounded-md text-xs',
  md: 'h-14 w-14 rounded-lg text-sm',
  lg: 'h-20 w-20 rounded-lg text-lg',
};

export function ProductLogo({ name, logoUrl, size = 'md' }: ProductLogoProps) {
  const [failed, setFailed] = useState(false);
  const safeUrl = getSafeImageUrl(logoUrl);
  const showImage = Boolean(safeUrl) && !failed;

  if (showImage && safeUrl) {
    return (
      <div
        className={`shrink-0 overflow-hidden border border-border bg-surface-subtle ${SIZE_CLASSES[size]}`}
      >
        <img
          src={safeUrl}
          alt={`Logo ${name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`Inisial ${name}`}
      className={`flex shrink-0 items-center justify-center border border-border bg-surface-subtle font-semibold tracking-tight text-ink-secondary select-none ${SIZE_CLASSES[size]}`}
    >
      {getProductInitials(name)}
    </div>
  );
}
