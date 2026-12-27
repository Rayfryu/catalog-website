import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { formatShortDateId, getSafeImageUrl, getSafePromoHref } from '@/src/lib/format';
import type { Promo } from '@/src/types/database';

interface PromoCardItemProps {
  promo: Promo;
  featured?: boolean;
}

function PromoCardItem({ promo, featured = false }: PromoCardItemProps) {
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);

  const safeImageUrl = !imageError ? getSafeImageUrl(promo.image_url) : null;
  const safeHref = getSafePromoHref(promo.cta_url);
  const isExternal = Boolean(safeHref && !safeHref.startsWith('/'));
  const validUntilLabel = formatShortDateId(promo.valid_until);
  const ctaText = promo.cta_label.trim() || 'Lihat promo';
  const hasCode = Boolean(promo.promo_code.trim());

  const handleCopyCode = async () => {
    const code = promo.promo_code.trim();
    if (!code) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
      } else {
        const helper = document.createElement('textarea');
        helper.value = code;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const metaParts: string[] = [];
  if (promo.highlight_label.trim()) {
    metaParts.push(promo.highlight_label.trim());
  }
  if (validUntilLabel) {
    metaParts.push(`s.d. ${validUntilLabel}`);
  }

  return (
    <article
      className={`group flex h-full overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-border-strong ${
        featured ? 'flex-col sm:flex-row sm:items-stretch' : 'flex-col'
      }`}
    >
      {safeImageUrl && (
        <div
          className={`relative overflow-hidden bg-surface-subtle shrink-0 ${
            featured
              ? 'aspect-[16/9] w-full sm:aspect-auto sm:w-[280px] sm:border-r sm:border-border md:w-[320px]'
              : 'aspect-[16/9] w-full border-b border-border'
          }`}
        >
          <img
            src={safeImageUrl}
            alt={promo.title}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div
        className={`flex flex-1 flex-col p-4 sm:p-5 ${
          featured ? 'sm:justify-between sm:gap-4 sm:p-6' : 'gap-3'
        }`}
      >
        <div className="space-y-1.5">
          {metaParts.length > 0 && (
            <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
              {metaParts.join(' · ')}
            </p>
          )}
          <h2
            className={`font-bold tracking-tight text-ink ${
              featured ? 'text-base sm:text-xl' : 'text-[15px] leading-snug'
            }`}
          >
            {promo.title}
          </h2>
          {promo.subtitle.trim() && (
            <p
              className={`text-ink-secondary ${
                featured ? 'max-w-xl text-sm leading-relaxed' : 'line-clamp-2 text-[13px] leading-relaxed'
              }`}
            >
              {promo.subtitle.trim()}
            </p>
          )}
        </div>

        {(hasCode || safeHref) && (
          <div
            className={`mt-auto flex flex-wrap items-center gap-2 pt-2 ${
              featured ? 'border-t border-border sm:border-t-0 sm:pt-0' : 'border-t border-border pt-3'
            }`}
          >
            {hasCode && (
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                aria-label={`Salin kode promo ${promo.promo_code.trim()}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-dashed border-border-strong bg-surface-subtle px-3 text-xs font-semibold tracking-wider text-ink transition-colors hover:border-accent hover:text-accent active:scale-[0.98]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span className="tracking-normal text-accent">Tersalin</span>
                  </>
                ) : (
                  <>
                    <span className="tabular-nums">{promo.promo_code.trim()}</span>
                    <Copy className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  </>
                )}
              </button>
            )}

            {safeHref &&
              (isExternal ? (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.98] whitespace-nowrap"
                >
                  <span>{ctaText}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  to={safeHref}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.98] whitespace-nowrap"
                >
                  <span>{ctaText}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
          </div>
        )}
      </div>
    </article>
  );
}

interface PromoSectionProps {
  promos: Promo[];
}

export function PromoSection({ promos }: PromoSectionProps) {
  if (promos.length === 0) {
    return null;
  }

  if (promos.length === 1) {
    return (
      <section aria-label="Promo aktif" className="mb-6 sm:mb-8">
        <PromoCardItem promo={promos[0]} featured />
      </section>
    );
  }

  return (
    <section aria-label="Promo aktif" className="mb-6 sm:mb-8">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Promo aktif
        </h2>
        <span className="text-xs text-ink-muted tabular-nums sm:hidden">
          Geser · {promos.length} promo
        </span>
      </div>

      {/* Mobile: horizontal snap-scroll carousel. Tablet/Desktop: grid */}
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
        {promos.map((promo) => (
          <div
            key={promo.id}
            className={`w-[84vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none sm:shrink ${
              promos.length === 2 ? 'lg:col-span-1' : ''
            }`}
          >
            <PromoCardItem promo={promo} />
          </div>
        ))}
      </div>
    </section>
  );
}
