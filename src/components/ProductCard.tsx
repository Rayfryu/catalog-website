import { Link } from 'react-router-dom';
import { ProductLogo } from '@/src/components/ProductLogo';
import { formatRupiah, getLowestPrice } from '@/src/lib/format';
import type { ProductWithRelations } from '@/src/types/database';

interface ProductCardProps {
  product: ProductWithRelations;
  backTo?: string;
}

export function ProductCard({ product, backTo }: ProductCardProps) {
  const lowestPrice = getLowestPrice(product.packages);
  const categoryName = product.categories?.name || 'Lainnya';

  return (
    <Link
      to={`/produk/${product.slug}`}
      state={backTo ? { backTo } : undefined}
      className="group flex flex-col rounded-lg border border-border bg-surface p-3.5 transition-colors duration-150 hover:border-border-strong active:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-3 sm:mb-4">
        <ProductLogo name={product.name} logoUrl={product.logo_url} size="md" />
      </div>

      <div className="mb-1 text-xs text-ink-muted truncate">{categoryName}</div>

      <h2 className="mb-3 line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-accent sm:text-base">
        {product.name}
      </h2>

      <div className="mt-auto flex flex-col gap-1 border-t border-border pt-2.5 sm:pt-3">
        {lowestPrice !== null ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-ink-muted">Mulai dari</span>
            <span className="text-sm font-semibold text-ink tabular-nums sm:text-[15px]">
              {formatRupiah(lowestPrice)}
            </span>
          </div>
        ) : (
          <span className="text-xs text-ink-muted">Harga belum tersedia</span>
        )}

        <span
          className={`text-xs font-medium ${
            product.in_stock ? 'text-accent' : 'text-ink-muted'
          }`}
        >
          {product.in_stock ? 'Tersedia' : 'Stok habis'}
        </span>
      </div>
    </Link>
  );
}
