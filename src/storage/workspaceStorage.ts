import type {
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  PaperSize,
  PdfThemeId,
  WorkspaceState,
} from '../domain/types';
import { createInitialWorkspaceState } from '../domain/sampleCatalog';
import {
  CHANNEL_ORDER,
  createDefaultChannelPresets,
  DEFAULT_GUARDRAILS,
  round2,
} from '../domain/marginEngine';
import { clearLicenseStorage } from '../checkout/checkout-kit';
import { STOCKISTSHEET_PRODUCT_SLUG } from '../checkout/config';
import { clearAllLocalMedia } from './localMediaStore';

export const WORKSPACE_STORAGE_KEY = 'stockistsheet.workspace.v1';
export const LEGACY_PRO_LICENSE_STORAGE_KEY = 'stockistsheet.proLicense.v1';

const VALID_THEMES = new Set<PdfThemeId>(['minimal-editorial', 'boutique-grid', 'compact-table']);
const VALID_PAPERS = new Set<PaperSize>(['letter', 'a4']);
const VALID_CHANNELS = new Set<ChannelPresetId>(CHANNEL_ORDER);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function safeNonNeg(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? round2(n) : fallback;
}

function safePosInt(v: unknown, fallback = 1): number {
  const n = typeof v === 'number' ? Math.trunc(v) : typeof v === 'string' ? parseInt(v, 10) : NaN;
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

function safeStr(v: unknown, fallback: string, maxLen: number): string {
  return typeof v === 'string' ? v.slice(0, maxLen) : fallback;
}

export function normalizeSku(raw: Record<string, unknown>, index: number): InternalSku {
  const rawBd = isPlainObject(raw.cogsBreakdown) ? raw.cogsBreakdown : {};
  const cogsBreakdown = {
    materials: safeNonNeg(rawBd.materials, 0),
    packaging: safeNonNeg(rawBd.packaging, 0),
    labor: safeNonNeg(rawBd.labor, 0),
  };
  const cogsMode: 'flat' | 'breakdown' = raw.cogsMode === 'breakdown' ? 'breakdown' : 'flat';
  const breakdownSum = round2(cogsBreakdown.materials + cogsBreakdown.packaging + cogsBreakdown.labor);
  const unitCogs = cogsMode === 'breakdown' ? breakdownSum : safeNonNeg(raw.unitCogs, 0);

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim().slice(0, 80)
        : `sku-restored-${index + 1}`,
    sku: safeStr(raw.sku, `SKU-${String(index + 1).padStart(3, '0')}`, 40),
    name: safeStr(raw.name, '', 120),
    variant: safeStr(raw.variant, '', 80),
    photoId: typeof raw.photoId === 'string' && raw.photoId.trim() ? raw.photoId : null,
    cogsMode,
    cogsBreakdown,
    unitCogs,
    wholesalePrice: safeNonNeg(raw.wholesalePrice, 0),
    msrp: safeNonNeg(raw.msrp, 0),
    casePackQty: safePosInt(raw.casePackQty, 1),
    moq: safePosInt(raw.moq, 1),
    active: typeof raw.active === 'boolean' ? raw.active : true,
    internalNotes: safeStr(raw.internalNotes, '', 400),
  };
}

function normalizeWorkspaceObject(parsed: Record<string, unknown>): WorkspaceState {
  const defaults = createInitialWorkspaceState();
  const rawBrand = isPlainObject(parsed.brand) ? parsed.brand : {};
  const brand = {
    ...defaults.brand,
    brandName: safeStr(rawBrand.brandName, defaults.brand.brandName, 240),
    tagline: safeStr(rawBrand.tagline, defaults.brand.tagline, 240),
    seasonLabel: safeStr(rawBrand.seasonLabel, defaults.brand.seasonLabel, 240),
    logoPhotoId:
      rawBrand.logoPhotoId === null
        ? null
        : typeof rawBrand.logoPhotoId === 'string' && rawBrand.logoPhotoId.trim()
          ? rawBrand.logoPhotoId
          : defaults.brand.logoPhotoId,
    currencyCode: safeStr(rawBrand.currencyCode, defaults.brand.currencyCode, 8),
    currencySymbol: safeStr(rawBrand.currencySymbol, defaults.brand.currencySymbol, 8),
    websiteOrPortalUrl: safeStr(rawBrand.websiteOrPortalUrl, defaults.brand.websiteOrPortalUrl, 240),
    openingOrderMinimum: safeStr(rawBrand.openingOrderMinimum, defaults.brand.openingOrderMinimum, 240),
    reorderMinimum: safeStr(rawBrand.reorderMinimum, defaults.brand.reorderMinimum, 240),
    leadTime: safeStr(rawBrand.leadTime, defaults.brand.leadTime, 240),
    paymentPreference: safeStr(rawBrand.paymentPreference, defaults.brand.paymentPreference, 240),
    shippingFreightNote: safeStr(rawBrand.shippingFreightNote, defaults.brand.shippingFreightNote, 240),
    contactOrderingInstructions: safeStr(
      rawBrand.contactOrderingInstructions,
      defaults.brand.contactOrderingInstructions,
      400
    ),
  };

  const defaultPresets = createDefaultChannelPresets();
  const rawPresets = isPlainObject(parsed.channelPresets) ? parsed.channelPresets : {};
  const channelPresets = { ...defaultPresets } as Record<ChannelPresetId, ChannelPreset>;
  for (const cid of CHANNEL_ORDER) {
    const rawP = rawPresets[cid];
    if (isPlainObject(rawP)) {
      channelPresets[cid] = {
        ...defaultPresets[cid],
        commissionPct: Math.min(80, safeNonNeg(rawP.commissionPct, defaultPresets[cid].commissionPct)),
        orderFlatFee: Math.min(1000, safeNonNeg(rawP.orderFlatFee, defaultPresets[cid].orderFlatFee)),
        payoutPct: Math.min(30, safeNonNeg(rawP.payoutPct, defaultPresets[cid].payoutPct)),
        payoutFlatFee: Math.min(1000, safeNonNeg(rawP.payoutFlatFee, defaultPresets[cid].payoutFlatFee)),
      };
    }
  }

  const rawGuard = isPlainObject(parsed.guardrails) ? parsed.guardrails : {};
  const targetNetMarginPct = Math.min(
    85,
    Math.max(5, safeNonNeg(rawGuard.targetNetMarginPct, DEFAULT_GUARDRAILS.targetNetMarginPct))
  );
  const cautionFloorMarginPct = Math.min(
    Math.max(0, targetNetMarginPct - 1),
    safeNonNeg(rawGuard.cautionFloorMarginPct, DEFAULT_GUARDRAILS.cautionFloorMarginPct)
  );
  const guardrails = {
    targetNetMarginPct,
    cautionFloorMarginPct,
    flatFeeAmortizationMode:
      rawGuard.flatFeeAmortizationMode === 'assumed_order_units'
        ? ('assumed_order_units' as const)
        : ('sku_moq' as const),
    assumedOpeningOrderUnits: Math.min(
      10000,
      safePosInt(rawGuard.assumedOpeningOrderUnits, DEFAULT_GUARDRAILS.assumedOpeningOrderUnits)
    ),
  };

  const rawSkus = Array.isArray(parsed.skus) ? parsed.skus : null;
  const skus = rawSkus
    ? rawSkus.filter(isPlainObject).map((s, idx) => normalizeSku(s, idx))
    : defaults.skus;

  const activeChannelId: ChannelPresetId =
    typeof parsed.activeChannelId === 'string' && VALID_CHANNELS.has(parsed.activeChannelId as ChannelPresetId)
      ? (parsed.activeChannelId as ChannelPresetId)
      : defaults.activeChannelId;

  const selectedTheme: PdfThemeId =
    typeof parsed.selectedTheme === 'string' && VALID_THEMES.has(parsed.selectedTheme as PdfThemeId)
      ? (parsed.selectedTheme as PdfThemeId)
      : defaults.selectedTheme;

  const paperSize: PaperSize =
    typeof parsed.paperSize === 'string' && VALID_PAPERS.has(parsed.paperSize as PaperSize)
      ? (parsed.paperSize as PaperSize)
      : defaults.paperSize;

  return {
    version: 1,
    brand,
    skus,
    channelPresets,
    activeChannelId,
    guardrails,
    selectedTheme,
    paperSize,
  };
}

/**
 * Strictly validates and normalizes a JSON backup string before touching workspace state
 * or localStorage. Rejects invalid JSON, non-object roots, or non-array skus cleanly.
 */
export function parseAndNormalizeWorkspaceBackup(
  rawJson: string
): { ok: true; state: WorkspaceState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Could not restore JSON backup — invalid JSON syntax.' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Could not restore JSON backup — expected a workspace JSON object.' };
  }
  if (!Array.isArray(parsed.skus) || !isPlainObject(parsed.brand)) {
    return { ok: false, error: 'Could not restore JSON backup — missing valid brand or skus list.' };
  }
  if (parsed.skus.some((item) => !isPlainObject(item))) {
    return { ok: false, error: 'Could not restore JSON backup — one or more SKU entries are invalid.' };
  }
  return { ok: true, state: normalizeWorkspaceObject(parsed) };
}

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return createInitialWorkspaceState();
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return createInitialWorkspaceState();
    return normalizeWorkspaceObject(parsed);
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded — handled gracefully
  }
}

/**
 * Permanently wipes BOTH localStorage (workspace, checkout-kit license, legacy license)
 * and IndexedDB media for StockistSheet (C2-C9, RIG-35 §3.2).
 */
export async function clearAllLocalData(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'> | null
): Promise<void> {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
        ? window.localStorage
        : null;
  if (targetStorage) {
    targetStorage.removeItem(WORKSPACE_STORAGE_KEY);
    targetStorage.removeItem(LEGACY_PRO_LICENSE_STORAGE_KEY);
    clearLicenseStorage(STOCKISTSHEET_PRODUCT_SLUG, targetStorage);
  }
  await clearAllLocalMedia();
}
