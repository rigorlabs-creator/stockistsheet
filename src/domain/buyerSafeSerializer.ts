import type {
  BrandOperationalInfo,
  BuyerSafeBrandInfo,
  BuyerSafeCatalog,
  BuyerSafeSku,
  InternalSku,
} from './types';

export const FREE_TIER_MAX_SKUS = 6;
export const FREE_TIER_ATTRIBUTION_FOOTER =
  'Formatted with StockistSheet — stockistsheet.rigorlabs.dev';

export function toBrandSlug(brandName: string): string {
  const slug = brandName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return slug || 'catalog';
}

export interface BuyerSafeProjectionOptions {
  tier: 'free' | 'pro';
  maxFreeSkus?: number;
  exportedAtIso?: string;
}

/**
 * STRICT ALLOW-LIST SERIALIZER (C2-C5).
 * Constructs brand-new plain objects via explicit buyer-safe property picking ONLY.
 * NEVER uses object spread or block-list filtering. Private COGS, breakdowns, fees,
 * maker margins, and internalNotes can NEVER cross this boundary.
 */
export function toBuyerSafeCatalog(
  brand: BrandOperationalInfo,
  skus: readonly InternalSku[],
  photoMap: ReadonlyMap<string, string>,
  options: BuyerSafeProjectionOptions
): BuyerSafeCatalog {
  const maxFree = options.maxFreeSkus ?? FREE_TIER_MAX_SKUS;
  const activeSkus = skus.filter((s) => s.active);
  const cappedSkus = options.tier === 'free' ? activeSkus.slice(0, maxFree) : activeSkus;

  const safeBrand: BuyerSafeBrandInfo = Object.freeze({
    brandName: String(brand.brandName ?? '').trim(),
    tagline: String(brand.tagline ?? '').trim(),
    seasonLabel: String(brand.seasonLabel ?? '').trim(),
    logoDataUrl: brand.logoPhotoId ? (photoMap.get(brand.logoPhotoId) ?? null) : null,
    currencyCode: String(brand.currencyCode || 'USD').trim(),
    currencySymbol: String(brand.currencySymbol || '$').trim(),
    websiteOrPortalUrl: String(brand.websiteOrPortalUrl ?? '').trim(),
    openingOrderMinimum: String(brand.openingOrderMinimum ?? '').trim(),
    reorderMinimum: String(brand.reorderMinimum ?? '').trim(),
    leadTime: String(brand.leadTime ?? '').trim(),
    paymentPreference: String(brand.paymentPreference ?? '').trim(),
    shippingFreightNote: String(brand.shippingFreightNote ?? '').trim(),
    contactOrderingInstructions: String(brand.contactOrderingInstructions ?? '').trim(),
  });

  const safeItems: readonly BuyerSafeSku[] = Object.freeze(
    cappedSkus.map((sku): BuyerSafeSku =>
      Object.freeze({
        id: String(sku.id),
        sku: String(sku.sku ?? '').trim(),
        name: String(sku.name ?? '').trim(),
        variant: String(sku.variant ?? '').trim(),
        photoDataUrl: sku.photoId ? (photoMap.get(sku.photoId) ?? null) : null,
        wholesalePrice: Number.isFinite(sku.wholesalePrice) ? Math.max(0, sku.wholesalePrice) : 0,
        msrp: Number.isFinite(sku.msrp) ? Math.max(0, sku.msrp) : 0,
        casePackQty: Math.max(1, Math.floor(Number.isFinite(sku.casePackQty) ? sku.casePackQty : 1)),
        moq: Math.max(1, Math.floor(Number.isFinite(sku.moq) ? sku.moq : 1)),
      })
    )
  );

  return Object.freeze({
    exportedAtIso: options.exportedAtIso ?? new Date().toISOString(),
    tier: options.tier,
    attributionFooter: options.tier === 'free' ? FREE_TIER_ATTRIBUTION_FOOTER : null,
    brand: safeBrand,
    items: safeItems,
  });
}
