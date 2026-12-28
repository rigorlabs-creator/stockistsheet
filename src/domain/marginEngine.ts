import type {
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  MarginGuardrailConfig,
  MarginHealthStatus,
  SkuMarginMetrics,
} from './types';

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function ceilToCent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.ceil(value * 100 - 1e-9) / 100;
}

export function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function getEffectiveUnitCogs(sku: InternalSku): number {
  if (sku.cogsMode === 'breakdown') {
    const m = clampNonNegative(sku.cogsBreakdown.materials);
    const p = clampNonNegative(sku.cogsBreakdown.packaging);
    const l = clampNonNegative(sku.cogsBreakdown.labor);
    return round2(m + p + l);
  }
  return clampNonNegative(sku.unitCogs);
}

export const DEFAULT_CHANNEL_PRESETS: Record<ChannelPresetId, ChannelPreset> = {
  direct_invoice: {
    id: 'direct_invoice',
    label: 'Direct Boutique Invoice',
    shortLabel: 'Direct Boutique',
    description: 'Direct ACH / check / Net-30 invoice (editable for card fees)',
    commissionPct: 0.0,
    orderFlatFee: 0.0,
    payoutPct: 0.0,
    payoutFlatFee: 0.0,
  },
  marketplace_first: {
    id: 'marketplace_first',
    label: 'Wholesale Marketplace — First Order (e.g., Faire illustrative)',
    shortLabel: 'Marketplace 1st Order',
    description: 'Illustrative NA opening-order commission + new-buyer fee + payout estimate',
    commissionPct: 15.0,
    orderFlatFee: 10.0,
    payoutPct: 2.4,
    payoutFlatFee: 0.3,
  },
  marketplace_reorder: {
    id: 'marketplace_reorder',
    label: 'Wholesale Marketplace — Reorder (e.g., Faire illustrative)',
    shortLabel: 'Marketplace Reorder',
    description: 'Illustrative repeat marketplace order without new-buyer flat fee',
    commissionPct: 15.0,
    orderFlatFee: 0.0,
    payoutPct: 2.4,
    payoutFlatFee: 0.3,
  },
  direct_referral: {
    id: 'direct_referral',
    label: 'Direct Referral Link (e.g., Faire Direct illustrative)',
    shortLabel: 'Direct Referral',
    description: '0% commission referral channel with payout processing fee only',
    commissionPct: 0.0,
    orderFlatFee: 0.0,
    payoutPct: 2.4,
    payoutFlatFee: 0.3,
  },
};

export const CHANNEL_ORDER: readonly ChannelPresetId[] = [
  'marketplace_first',
  'direct_invoice',
  'marketplace_reorder',
  'direct_referral',
];

export const DEFAULT_GUARDRAILS: MarginGuardrailConfig = {
  targetNetMarginPct: 40.0,
  cautionFloorMarginPct: 25.0,
  flatFeeAmortizationMode: 'sku_moq',
  assumedOpeningOrderUnits: 24,
};

export function createDefaultChannelPresets(): Record<ChannelPresetId, ChannelPreset> {
  return {
    direct_invoice: { ...DEFAULT_CHANNEL_PRESETS.direct_invoice },
    marketplace_first: { ...DEFAULT_CHANNEL_PRESETS.marketplace_first },
    marketplace_reorder: { ...DEFAULT_CHANNEL_PRESETS.marketplace_reorder },
    direct_referral: { ...DEFAULT_CHANNEL_PRESETS.direct_referral },
  };
}

export function computeSkuMetrics(
  sku: InternalSku,
  preset: ChannelPreset,
  guardrails: MarginGuardrailConfig
): SkuMarginMetrics {
  const C = getEffectiveUnitCogs(sku);
  const W = clampNonNegative(sku.wholesalePrice);
  const R = clampNonNegative(sku.msrp);
  const CP = Math.max(1, Math.floor(Number.isFinite(sku.casePackQty) ? sku.casePackQty : 1));
  const MOQ = Math.max(1, Math.floor(Number.isFinite(sku.moq) ? sku.moq : 1));

  const retailerMarginPct = R > 0 ? ((R - W) / R) * 100 : null;
  const keystoneRatio = W > 0 ? R / W : null;
  const isBelowKeystone = keystoneRatio !== null && keystoneRatio < 2.0 - 1e-9;

  const directMakerProfit = W - C;
  const directMakerMarginPct = W > 0 ? ((W - C) / W) * 100 : null;

  const casePackTotal = W * CP;
  const skuMoqWholesaleTotal = W * MOQ;

  const N =
    guardrails.flatFeeAmortizationMode === 'assumed_order_units'
      ? Math.max(1, Math.floor(guardrails.assumedOpeningOrderUnits || 1))
      : MOQ;

  const fComm = clampNonNegative(preset.commissionPct) / 100;
  const fPay = clampNonNegative(preset.payoutPct) / 100;
  const fTotal = fComm + fPay;
  const fUnit = (clampNonNegative(preset.orderFlatFee) + clampNonNegative(preset.payoutFlatFee)) / N;

  const commissionFeePerUnit = W * fComm;
  const payoutPctFeePerUnit = W * fPay;
  const amortizedFlatFeePerUnit = fUnit;
  const totalChannelFeePerUnit = W * fTotal + fUnit;
  const netPayoutPerUnit = W - totalChannelFeePerUnit;
  const channelNetProfitPerUnit = W - C - totalChannelFeePerUnit;
  const channelNetMarginPct = W > 0 ? (channelNetProfitPerUnit / W) * 100 : null;
  const moqChannelNetProfit = channelNetProfitPerUnit * MOQ;

  let status: MarginHealthStatus;
  if (channelNetMarginPct === null || channelNetMarginPct < guardrails.cautionFloorMarginPct - 1e-9) {
    status = 'danger';
  } else if (channelNetMarginPct < guardrails.targetNetMarginPct - 1e-9) {
    status = 'caution';
  } else {
    status = 'healthy';
  }

  const mTarget = clampNonNegative(guardrails.targetNetMarginPct) / 100;
  const denom = 1 - fTotal - mTarget;
  const suggestedMinWholesale = denom > 1e-9 ? ceilToCent((C + fUnit) / denom) : null;
  const suggestedKeystoneMsrp = suggestedMinWholesale !== null ? round2(suggestedMinWholesale * 2.0) : null;

  return {
    effectiveUnitCogs: C,
    retailerMarginPct,
    keystoneRatio,
    isBelowKeystone,
    directMakerProfit,
    directMakerMarginPct,
    casePackTotal,
    skuMoqWholesaleTotal,
    amortizationUnits: N,
    commissionFeePerUnit,
    payoutPctFeePerUnit,
    amortizedFlatFeePerUnit,
    totalChannelFeePerUnit,
    netPayoutPerUnit,
    channelNetProfitPerUnit,
    channelNetMarginPct,
    moqChannelNetProfit,
    status,
    suggestedMinWholesale,
    suggestedKeystoneMsrp,
  };
}

export interface PortfolioSummary {
  totalActiveSkus: number;
  avgNetMarginPct: number | null;
  healthyCount: number;
  cautionCount: number;
  dangerCount: number;
  belowTargetCount: number;
  belowKeystoneCount: number;
}

export function computePortfolioSummary(
  skus: readonly InternalSku[],
  preset: ChannelPreset,
  guardrails: MarginGuardrailConfig
): PortfolioSummary {
  const active = skus.filter((s) => s.active);
  if (active.length === 0) {
    return {
      totalActiveSkus: 0,
      avgNetMarginPct: null,
      healthyCount: 0,
      cautionCount: 0,
      dangerCount: 0,
      belowTargetCount: 0,
      belowKeystoneCount: 0,
    };
  }

  let marginSum = 0;
  let marginCount = 0;
  let healthyCount = 0;
  let cautionCount = 0;
  let dangerCount = 0;
  let belowKeystoneCount = 0;

  for (const sku of active) {
    const m = computeSkuMetrics(sku, preset, guardrails);
    if (m.channelNetMarginPct !== null) {
      marginSum += m.channelNetMarginPct;
      marginCount += 1;
    }
    if (m.status === 'healthy') healthyCount += 1;
    else if (m.status === 'caution') cautionCount += 1;
    else dangerCount += 1;
    if (m.isBelowKeystone) belowKeystoneCount += 1;
  }

  return {
    totalActiveSkus: active.length,
    avgNetMarginPct: marginCount > 0 ? marginSum / marginCount : null,
    healthyCount,
    cautionCount,
    dangerCount,
    belowTargetCount: cautionCount + dangerCount,
    belowKeystoneCount,
  };
}

export function formatCurrency(value: number | null, symbol = '$'): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const neg = value < 0;
  const abs = Math.abs(value).toFixed(2);
  return `${neg ? '-' : ''}${symbol}${abs}`;
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1)}%`;
}

export function formatKeystone(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(2)}×`;
}
