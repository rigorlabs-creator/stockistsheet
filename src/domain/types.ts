export interface CogsBreakdown {
  materials: number;
  packaging: number;
  labor: number;
}

/** PRIVATE internal catalog record. NEVER pass directly to Buyer PDF or Buyer CSV exporters. */
export interface InternalSku {
  id: string;
  sku: string;
  name: string;
  variant: string;
  photoId: string | null;
  cogsMode: 'flat' | 'breakdown';
  cogsBreakdown: CogsBreakdown;
  unitCogs: number;
  wholesalePrice: number;
  msrp: number;
  casePackQty: number;
  moq: number;
  active: boolean;
  internalNotes: string;
}

/** Strictly 6 concise operational ordering fields ONLY (Counsel Gate 2 C2-C4). */
export interface BrandOperationalInfo {
  brandName: string;
  tagline: string;
  seasonLabel: string;
  logoPhotoId: string | null;
  currencyCode: string;
  currencySymbol: string;
  websiteOrPortalUrl: string;
  // Strictly 6 operational ordering details (NO legal contract boilerplate):
  openingOrderMinimum: string;
  reorderMinimum: string;
  leadTime: string;
  paymentPreference: string;
  shippingFreightNote: string;
  contactOrderingInstructions: string;
}

/** ALLOW-LISTED buyer-safe SKU projection. Zero COGS, fee, margin, or internal-note keys. */
export interface BuyerSafeSku {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly variant: string;
  readonly photoDataUrl: string | null;
  readonly wholesalePrice: number;
  readonly msrp: number;
  readonly casePackQty: number;
  readonly moq: number;
}

export interface BuyerSafeBrandInfo {
  readonly brandName: string;
  readonly tagline: string;
  readonly seasonLabel: string;
  readonly logoDataUrl: string | null;
  readonly currencyCode: string;
  readonly currencySymbol: string;
  readonly websiteOrPortalUrl: string;
  readonly openingOrderMinimum: string;
  readonly reorderMinimum: string;
  readonly leadTime: string;
  readonly paymentPreference: string;
  readonly shippingFreightNote: string;
  readonly contactOrderingInstructions: string;
}

/** The ONLY data structure accepted by Buyer PDF renderer and Buyer Order Form CSV exporter. */
export interface BuyerSafeCatalog {
  readonly exportedAtIso: string;
  readonly tier: 'free' | 'pro';
  readonly attributionFooter: string | null;
  readonly brand: BuyerSafeBrandInfo;
  readonly items: readonly BuyerSafeSku[];
}

export type ChannelPresetId =
  | 'direct_invoice'
  | 'marketplace_first'
  | 'marketplace_reorder'
  | 'direct_referral';

export interface ChannelPreset {
  id: ChannelPresetId;
  label: string;
  shortLabel: string;
  description: string;
  commissionPct: number;
  orderFlatFee: number;
  payoutPct: number;
  payoutFlatFee: number;
}

export type FlatFeeAmortizationMode = 'sku_moq' | 'assumed_order_units';

export interface MarginGuardrailConfig {
  targetNetMarginPct: number;
  cautionFloorMarginPct: number;
  flatFeeAmortizationMode: FlatFeeAmortizationMode;
  assumedOpeningOrderUnits: number;
}

export type MarginHealthStatus = 'healthy' | 'caution' | 'danger';

export interface SkuMarginMetrics {
  effectiveUnitCogs: number;
  retailerMarginPct: number | null;
  keystoneRatio: number | null;
  isBelowKeystone: boolean;
  directMakerProfit: number;
  directMakerMarginPct: number | null;
  casePackTotal: number;
  skuMoqWholesaleTotal: number;
  amortizationUnits: number;
  commissionFeePerUnit: number;
  payoutPctFeePerUnit: number;
  amortizedFlatFeePerUnit: number;
  totalChannelFeePerUnit: number;
  netPayoutPerUnit: number;
  channelNetProfitPerUnit: number;
  channelNetMarginPct: number | null;
  moqChannelNetProfit: number;
  status: MarginHealthStatus;
  suggestedMinWholesale: number | null;
  suggestedKeystoneMsrp: number | null;
}

export type PdfThemeId = 'minimal-editorial' | 'boutique-grid' | 'compact-table';
export type PaperSize = 'letter' | 'a4';

export interface WorkspaceState {
  version: 1;
  brand: BrandOperationalInfo;
  skus: InternalSku[];
  channelPresets: Record<ChannelPresetId, ChannelPreset>;
  activeChannelId: ChannelPresetId;
  guardrails: MarginGuardrailConfig;
  selectedTheme: PdfThemeId;
  paperSize: PaperSize;
}

export interface ProLicenseRecord {
  key: string;
  activatedAtIso: string;
}
