import type { BrandOperationalInfo, InternalSku, WorkspaceState } from './types';
import { createDefaultChannelPresets, DEFAULT_GUARDRAILS } from './marginEngine';

export const SAMPLE_BRAND_INFO: BrandOperationalInfo = {
  brandName: 'Artisan Candle & Apothecary Co.',
  tagline:
    'Small-batch botanical soy candles, reed diffusers, and apothecary staples hand-poured in Portland, Oregon.',
  seasonLabel: '2027 Wholesale Line Sheet',
  logoPhotoId: null,
  currencyCode: 'USD',
  currencySymbol: '$',
  websiteOrPortalUrl: 'https://artisancandle.example',
  openingOrderMinimum: '$250 USD',
  reorderMinimum: '$150 USD',
  leadTime: '5–7 business days from order confirmation',
  paymentPreference:
    'Prepay via invoice or card; Net-30 available for returning stockists upon review',
  shippingFreightNote:
    'Ships from Portland, OR via ground carrier; freight billed at actual shipping cost',
  contactOrderingInstructions:
    'Email wholesale@artisancandle.example with SKU codes and desired case pack quantities',
};

/**
 * Reconciled 8-SKU Sample Catalog:
 * Pairs all 8 original inline SVGs (RIG-16 §4.2) 1-to-1 with the 8 verified numeric datasets (RIG-15 §5.2).
 */
export const SAMPLE_SKUS: readonly InternalSku[] = [
  {
    id: 'sample-sku-1',
    sku: 'ACA-CND-01',
    name: 'Hinoki & Cedar Soy Candle',
    variant: '8 oz Amber Glass',
    photoId: 'sample:candle',
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 2.4, packaging: 1.35, labor: 1.25 },
    unitCogs: 5.0,
    wholesalePrice: 16.0,
    msrp: 34.0,
    casePackQty: 6,
    moq: 12,
    active: true,
    internalNotes: 'Core evergreen vessel; batch pour of 48 units.',
  },
  {
    id: 'sample-sku-2',
    sku: 'ACA-DIF-02',
    name: 'Fig Leaf Reed Diffuser',
    variant: '6 oz Frosted Bottle',
    photoId: 'sample:diffuser',
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 3.6, packaging: 2.2, labor: 1.4 },
    unitCogs: 7.2,
    wholesalePrice: 19.0,
    msrp: 40.0,
    casePackQty: 6,
    moq: 6,
    active: true,
    internalNotes: 'Includes 8 rattan reeds and turned oak collar.',
  },
  {
    id: 'sample-sku-3',
    sku: 'ACA-SPR-03',
    name: 'Bergamot Linen Mist',
    variant: '4 oz Apothecary Spray',
    photoId: 'sample:mist',
    cogsMode: 'flat',
    cogsBreakdown: { materials: 0, packaging: 0, labor: 0 },
    unitCogs: 4.95,
    wholesalePrice: 11.0,
    msrp: 22.0,
    casePackQty: 6,
    moq: 12,
    active: true,
    internalNotes: 'Fine-mist atomizer; amber glass bottle.',
  },
  {
    id: 'sample-sku-4',
    sku: 'ACA-SOP-04',
    name: 'Oat & Honey Botanical Soap',
    variant: '4.5 oz Cold-Process Bar',
    photoId: 'sample:soap',
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 1.15, packaging: 0.45, labor: 0.7 },
    unitCogs: 2.3,
    wholesalePrice: 5.5,
    msrp: 11.0,
    casePackQty: 12,
    moq: 24,
    active: true,
    internalNotes: '4-week cure cycle; parchment belly band.',
  },
  {
    id: 'sample-sku-5',
    sku: 'ACA-BTH-05',
    name: 'Eucalyptus Bath Soak',
    variant: '8 oz Glass Apothecary Jar',
    photoId: 'sample:soak',
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 4.1, packaging: 2.3, labor: 1.4 },
    unitCogs: 7.8,
    wholesalePrice: 22.0,
    msrp: 48.0,
    casePackQty: 4,
    moq: 8,
    active: true,
    internalNotes: 'Dead sea salt + organic eucalyptus botanical blend.',
  },
  {
    id: 'sample-sku-6',
    sku: 'ACA-BAL-06',
    name: 'Calendula Hand Salve',
    variant: '2 oz Brass Tin',
    photoId: 'sample:salve',
    cogsMode: 'flat',
    cogsBreakdown: { materials: 0, packaging: 0, labor: 0 },
    unitCogs: 4.6,
    wholesalePrice: 10.0,
    msrp: 18.0,
    casePackQty: 6,
    moq: 6,
    active: true,
    internalNotes: 'Watch marketplace first-order margin and 1.80x keystone.',
  },
  {
    id: 'sample-sku-7',
    sku: 'ACA-ACC-07',
    name: 'Brushed Brass Wick Trimmer',
    variant: '7 in Matte Brass',
    photoId: 'sample:trimmer',
    cogsMode: 'flat',
    cogsBreakdown: { materials: 0, packaging: 0, labor: 0 },
    unitCogs: 2.75,
    wholesalePrice: 9.0,
    msrp: 18.0,
    casePackQty: 12,
    moq: 12,
    active: true,
    internalNotes: 'High-margin add-on accessory.',
  },
  {
    id: 'sample-sku-8',
    sku: 'ACA-INC-08',
    name: 'Sandalwood Incense Cones',
    variant: '40-Cone Keepsake Tin',
    photoId: 'sample:incense',
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 7.8, packaging: 4.4, labor: 3.3 },
    unitCogs: 15.5,
    wholesalePrice: 28.0,
    msrp: 54.0,
    casePackQty: 4,
    moq: 4,
    active: true,
    internalNotes: 'Includes stoneware dish; check gift bundle wholesale price.',
  },
];

export function cloneSampleBrand(): BrandOperationalInfo {
  return { ...SAMPLE_BRAND_INFO };
}

export function cloneSampleSkus(): InternalSku[] {
  return SAMPLE_SKUS.map((s) => ({
    ...s,
    cogsBreakdown: { ...s.cogsBreakdown },
  }));
}

export function createInitialWorkspaceState(): WorkspaceState {
  return {
    version: 1,
    brand: cloneSampleBrand(),
    skus: cloneSampleSkus(),
    channelPresets: createDefaultChannelPresets(),
    activeChannelId: 'marketplace_first',
    guardrails: { ...DEFAULT_GUARDRAILS },
    selectedTheme: 'minimal-editorial',
    paperSize: 'letter',
  };
}
