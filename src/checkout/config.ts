import {
  DEFAULT_LICENSE_WORKER_URL,
  DEFAULT_SUPPORT_EMAIL,
  type CheckoutKitConfig,
  type CheckoutMode,
} from './checkout-kit';

/**
 * Single-file Go-Live switch for StockistSheet self-serve checkout (RIG-35 / RIG-52).
 *
 * PRODUCTION GUARDRAIL:
 * Keep CHECKOUT_MODE = "waitlist" and POLAR_CHECKOUT_URL = "" until Itamar completes
 * Polar.sh live onboarding and grants explicit written Go-Live approval.
 * Flipping to live later is a 1-file edit:
 *   1. Set CHECKOUT_MODE = "live"
 *   2. Set POLAR_CHECKOUT_URL = "https://buy.polar.sh/<live-checkout-link-id>"
 */
export const CHECKOUT_MODE: CheckoutMode = 'waitlist';
export const POLAR_CHECKOUT_URL = '';

export const STOCKISTSHEET_PRODUCT_SLUG = 'stockistsheet';
export const STOCKISTSHEET_PRODUCT_NAME = 'StockistSheet';
export const STOCKISTSHEET_PRICE_USD = 29;
export const STOCKISTSHEET_SUBDOMAIN = 'stockistsheet.rigorlabs.dev';

export const STOCKISTSHEET_FREE_LIMITS: string[] = [
  'Unlimited wholesale margin & marketplace fee simulations',
  'Buyer-safe PDF line sheets (up to 6 SKUs, Minimal Editorial theme)',
  'Subtle attribution footer on Free PDF exports',
  'Private Internal Margin Audit CSV & local JSON backup',
];

export const STOCKISTSHEET_PRO_FEATURES: string[] = [
  'Unlimited SKUs in buyer-safe PDF line sheets (US Letter & A4)',
  'All 3 editorial PDF themes (Minimal Editorial, Boutique Grid, Compact Table)',
  'Unbranded PDF exports (attribution footer removed)',
  'Local Shopify, Etsy & Generic CSV import + Buyer Order Form CSV',
];

export function createStockistSheetCheckoutConfig(
  overrides: Partial<CheckoutKitConfig> = {}
): CheckoutKitConfig {
  return {
    productSlug: STOCKISTSHEET_PRODUCT_SLUG,
    productName: STOCKISTSHEET_PRODUCT_NAME,
    subtitle: 'One-time $29 unlock for unlimited SKUs, unbranded PDFs, all 3 themes & CSV import.',
    priceUsd: STOCKISTSHEET_PRICE_USD,
    billingType: 'one_time',
    freeLimits: STOCKISTSHEET_FREE_LIMITS,
    proFeatures: STOCKISTSHEET_PRO_FEATURES,
    checkoutMode: CHECKOUT_MODE,
    checkoutUrl: POLAR_CHECKOUT_URL,
    supportEmail: DEFAULT_SUPPORT_EMAIL,
    licenseWorkerUrl: DEFAULT_LICENSE_WORKER_URL,
    termsUrl: '/terms',
    privacyUrl: '/privacy',
    ...overrides,
  };
}
