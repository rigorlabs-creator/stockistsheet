import type {
  BrandOperationalInfo,
  BuyerSafeCatalog,
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  MarginGuardrailConfig,
} from './types';
import { computeSkuMetrics, getEffectiveUnitCogs } from './marginEngine';

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]|^[ \t\r]+[=+\-@]/;
const PURE_NUMERIC_RE = /^-?\d+(\.\d+)?$/;

export const INTERNAL_AUDIT_ROW1_BANNER =
  'INTERNAL ONLY — CONTAINS PRIVATE COGS & MARGIN DATA — DO NOT SEND TO BUYERS';

export function sanitizeCsvTextCell(raw: string): string {
  if (FORMULA_TRIGGER_RE.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

export function encodeCsvField(
  value: string | number | null | undefined,
  kind: 'text' | 'number' = 'text'
): string {
  if (value === null || value === undefined) return '';
  let cell: string;
  if (kind === 'number') {
    if (typeof value === 'number') {
      cell = Number.isFinite(value) ? String(value) : '';
    } else {
      const trimmed = String(value).trim();
      cell = PURE_NUMERIC_RE.test(trimmed) ? trimmed : sanitizeCsvTextCell(trimmed);
    }
  } else {
    cell = sanitizeCsvTextCell(String(value));
  }
  if (/[",\r\n]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

function toCsvLine(fields: Array<{ value: string | number | null | undefined; kind?: 'text' | 'number' }>): string {
  return fields.map((f) => encodeCsvField(f.value, f.kind ?? 'text')).join(',');
}

/**
 * BUYER-SAFE ORDER FORM CSV EXPORTER (C2-C5, C2-C6).
 * Strictly accepts ONLY BuyerSafeCatalog. Contains exact 9 buyer-facing columns and ZERO formulas.
 */
export function exportBuyerOrderFormCsv(catalog: BuyerSafeCatalog): string {
  const headers = [
    'SKU',
    'Product Name',
    'Variant / Size',
    'Wholesale Price',
    'MSRP',
    'Case Pack Qty',
    'MOQ (Units)',
    'Order Qty (Units)',
    'Ext. Line Total',
  ];

  const lines: string[] = [toCsvLine(headers.map((h) => ({ value: h })))];

  for (const item of catalog.items) {
    lines.push(
      toCsvLine([
        { value: item.sku, kind: 'text' },
        { value: item.name, kind: 'text' },
        { value: item.variant, kind: 'text' },
        { value: item.wholesalePrice.toFixed(2), kind: 'number' },
        { value: item.msrp.toFixed(2), kind: 'number' },
        { value: item.casePackQty, kind: 'number' },
        { value: item.moq, kind: 'number' },
        { value: '', kind: 'text' },
        { value: '', kind: 'text' },
      ])
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/**
 * PRIVATE INTERNAL COGS & MARGIN AUDIT CSV EXPORTER (C2-C6).
 * Always includes Row-1 INTERNAL ONLY warning banner and neutralizes formula characters on every cell.
 */
export function exportInternalMarginAuditCsv(
  _brand: BrandOperationalInfo,
  skus: readonly InternalSku[],
  presets: Record<ChannelPresetId, ChannelPreset>,
  activeChannelId: ChannelPresetId,
  guardrails: MarginGuardrailConfig
): string {
  const row1 = toCsvLine([{ value: INTERNAL_AUDIT_ROW1_BANNER, kind: 'text' }]);

  const headers = [
    'SKU',
    'Product Name',
    'Variant / Size',
    'COGS Mode',
    'Materials Cost',
    'Packaging Cost',
    'Labor Cost',
    'Unit COGS',
    'Wholesale Price',
    'MSRP',
    'Case Pack Qty',
    'MOQ',
    'Retailer Margin %',
    'Keystone Ratio',
    'Direct Net Profit',
    'Direct Net Margin %',
    'Marketplace First-Order Fee',
    'Marketplace First-Order Net Profit',
    'Marketplace First-Order Net Margin %',
    'Marketplace Reorder Net Profit',
    'Marketplace Reorder Net Margin %',
    'Direct Referral Net Profit',
    'Direct Referral Net Margin %',
    'Active Channel Status',
    'Suggested Min Wholesale (Active Channel)',
  ];

  const lines: string[] = [row1, toCsvLine(headers.map((h) => ({ value: h })))];

  for (const sku of skus) {
    const unitCogs = getEffectiveUnitCogs(sku);
    const direct = computeSkuMetrics(sku, presets.direct_invoice, guardrails);
    const mktFirst = computeSkuMetrics(sku, presets.marketplace_first, guardrails);
    const mktReorder = computeSkuMetrics(sku, presets.marketplace_reorder, guardrails);
    const referral = computeSkuMetrics(sku, presets.direct_referral, guardrails);
    const active = computeSkuMetrics(sku, presets[activeChannelId], guardrails);

    const fmtNum2 = (n: number | null) => (n === null ? '' : n.toFixed(2));
    const fmtPct1 = (n: number | null) => (n === null ? '' : n.toFixed(1));

    lines.push(
      toCsvLine([
        { value: sku.sku, kind: 'text' },
        { value: sku.name, kind: 'text' },
        { value: sku.variant, kind: 'text' },
        { value: sku.cogsMode, kind: 'text' },
        { value: sku.cogsMode === 'breakdown' ? sku.cogsBreakdown.materials.toFixed(2) : '', kind: 'number' },
        { value: sku.cogsMode === 'breakdown' ? sku.cogsBreakdown.packaging.toFixed(2) : '', kind: 'number' },
        { value: sku.cogsMode === 'breakdown' ? sku.cogsBreakdown.labor.toFixed(2) : '', kind: 'number' },
        { value: unitCogs.toFixed(2), kind: 'number' },
        { value: sku.wholesalePrice.toFixed(2), kind: 'number' },
        { value: sku.msrp.toFixed(2), kind: 'number' },
        { value: sku.casePackQty, kind: 'number' },
        { value: sku.moq, kind: 'number' },
        { value: fmtPct1(direct.retailerMarginPct), kind: 'number' },
        { value: fmtNum2(direct.keystoneRatio), kind: 'number' },
        { value: fmtNum2(direct.channelNetProfitPerUnit), kind: 'number' },
        { value: fmtPct1(direct.channelNetMarginPct), kind: 'number' },
        { value: fmtNum2(mktFirst.totalChannelFeePerUnit), kind: 'number' },
        { value: fmtNum2(mktFirst.channelNetProfitPerUnit), kind: 'number' },
        { value: fmtPct1(mktFirst.channelNetMarginPct), kind: 'number' },
        { value: fmtNum2(mktReorder.channelNetProfitPerUnit), kind: 'number' },
        { value: fmtPct1(mktReorder.channelNetMarginPct), kind: 'number' },
        { value: fmtNum2(referral.channelNetProfitPerUnit), kind: 'number' },
        { value: fmtPct1(referral.channelNetMarginPct), kind: 'number' },
        { value: active.status.toUpperCase(), kind: 'text' },
        { value: fmtNum2(active.suggestedMinWholesale), kind: 'number' },
      ])
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
