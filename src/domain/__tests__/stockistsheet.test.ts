import { describe, expect, it } from 'vitest';
import {
  computeSkuMetrics,
  createDefaultChannelPresets,
  DEFAULT_GUARDRAILS,
  formatCurrency,
  formatKeystone,
  formatPercent,
} from '../marginEngine';
import { SAMPLE_BRAND_INFO, SAMPLE_SKUS } from '../sampleCatalog';
import {
  FREE_TIER_ATTRIBUTION_FOOTER,
  toBrandSlug,
  toBuyerSafeCatalog,
} from '../buyerSafeSerializer';
import {
  exportBuyerOrderFormCsv,
  exportInternalMarginAuditCsv,
  INTERNAL_AUDIT_ROW1_BANNER,
  sanitizeCsvTextCell,
} from '../csvSanitizer';
import { generateBuyerPdfBytes } from '../pdfGenerator';
import { validateProLicenseKey } from '../licenseKey';
import { analyzeCsvImport } from '../csvImporter';
import type { InternalSku } from '../types';

describe('Margin Engine — 8 Reconciled SKUs × 4 Channels & Guardrails (AC-F1, AC-F2)', () => {
  const presets = createDefaultChannelPresets();

  const expectedMktFirst: Record<
    string,
    {
      cogs: number;
      retMargin: number;
      keystone: number;
      directMargin: number;
      fee: number;
      netProfit: number;
      netMargin: number;
      status: 'healthy' | 'caution' | 'danger';
      minW: number;
    }
  > = {
    'ACA-CND-01': {
      cogs: 5.0,
      retMargin: 52.9,
      keystone: 2.13,
      directMargin: 68.8,
      fee: 3.64,
      netProfit: 7.36,
      netMargin: 46.0,
      status: 'healthy',
      minW: 13.76,
    },
    'ACA-DIF-02': {
      cogs: 7.2,
      retMargin: 52.5,
      keystone: 2.11,
      directMargin: 62.1,
      fee: 5.02,
      netProfit: 6.78,
      netMargin: 35.7,
      status: 'caution',
      minW: 20.94,
    },
    'ACA-SPR-03': {
      cogs: 4.95,
      retMargin: 50.0,
      keystone: 2.0,
      directMargin: 55.0,
      fee: 2.77,
      netProfit: 3.28,
      netMargin: 29.8,
      status: 'caution',
      minW: 13.64,
    },
    'ACA-SOP-04': {
      cogs: 2.3,
      retMargin: 50.0,
      keystone: 2.0,
      directMargin: 58.2,
      fee: 1.39,
      netProfit: 1.81,
      netMargin: 33.0,
      status: 'caution',
      minW: 6.41,
    },
    'ACA-BTH-05': {
      cogs: 7.8,
      retMargin: 54.2,
      keystone: 2.18,
      directMargin: 64.5,
      fee: 5.12,
      netProfit: 9.08,
      netMargin: 41.3,
      status: 'healthy',
      minW: 21.34,
    },
    'ACA-BAL-06': {
      cogs: 4.6,
      retMargin: 44.4,
      keystone: 1.8,
      directMargin: 54.0,
      fee: 3.46,
      netProfit: 1.94,
      netMargin: 19.4,
      status: 'danger',
      minW: 14.83,
    },
    'ACA-ACC-07': {
      cogs: 2.75,
      retMargin: 50.0,
      keystone: 2.0,
      directMargin: 69.4,
      fee: 2.42,
      netProfit: 3.83,
      netMargin: 42.5,
      status: 'healthy',
      minW: 8.48,
    },
    'ACA-INC-08': {
      cogs: 15.5,
      retMargin: 48.1,
      keystone: 1.93,
      directMargin: 44.6,
      fee: 7.45,
      netProfit: 5.05,
      netMargin: 18.0,
      status: 'danger',
      minW: 42.43,
    },
  };

  it('matches RIG-15 §5.2 truth table for all 8 sample SKUs on marketplace_first', () => {
    expect(SAMPLE_SKUS).toHaveLength(8);
    for (const sku of SAMPLE_SKUS) {
      const exp = expectedMktFirst[sku.sku];
      expect(exp).toBeDefined();
      const m = computeSkuMetrics(sku, presets.marketplace_first, DEFAULT_GUARDRAILS);

      expect(m.effectiveUnitCogs).toBeCloseTo(exp.cogs, 2);
      expect(m.retailerMarginPct!).toBeCloseTo(exp.retMargin, 1);
      expect(m.keystoneRatio!).toBeCloseTo(exp.keystone, 2);
      expect(m.directMakerMarginPct!).toBeCloseTo(exp.directMargin, 1);
      expect(m.totalChannelFeePerUnit).toBeCloseTo(exp.fee, 2);
      expect(m.channelNetProfitPerUnit).toBeCloseTo(exp.netProfit, 2);
      expect(m.channelNetMarginPct!).toBeCloseTo(exp.netMargin, 1);
      expect(m.status).toBe(exp.status);
      expect(m.suggestedMinWholesale).toBe(exp.minW);
    }
  });

  it('cross-checks all 4 channels accurately (direct, mkt_first, mkt_reorder, direct_referral)', () => {
    const cnd = SAMPLE_SKUS.find((s) => s.sku === 'ACA-CND-01')!;
    const bal = SAMPLE_SKUS.find((s) => s.sku === 'ACA-BAL-06')!;
    const inc = SAMPLE_SKUS.find((s) => s.sku === 'ACA-INC-08')!;

    // Direct Invoice: all 8 SKUs are Healthy (>= 40%)
    for (const sku of SAMPLE_SKUS) {
      const dm = computeSkuMetrics(sku, presets.direct_invoice, DEFAULT_GUARDRAILS);
      expect(dm.status).toBe('healthy');
    }

    // Reorder & Referral cross-checks from RIG-15 §5.2
    const cndReorder = computeSkuMetrics(cnd, presets.marketplace_reorder, DEFAULT_GUARDRAILS);
    expect(cndReorder.channelNetProfitPerUnit).toBeCloseTo(8.19, 2);
    expect(cndReorder.channelNetMarginPct!).toBeCloseTo(51.2, 1);
    expect(cndReorder.status).toBe('healthy');

    const cndRef = computeSkuMetrics(cnd, presets.direct_referral, DEFAULT_GUARDRAILS);
    expect(cndRef.channelNetProfitPerUnit).toBeCloseTo(10.59, 2);
    expect(cndRef.channelNetMarginPct!).toBeCloseTo(66.2, 1);

    const balReorder = computeSkuMetrics(bal, presets.marketplace_reorder, DEFAULT_GUARDRAILS);
    expect(balReorder.channelNetProfitPerUnit).toBeCloseTo(3.61, 2);
    expect(balReorder.channelNetMarginPct!).toBeCloseTo(36.1, 1);
    expect(balReorder.status).toBe('caution');

    const balRef = computeSkuMetrics(bal, presets.direct_referral, DEFAULT_GUARDRAILS);
    expect(balRef.channelNetProfitPerUnit).toBeCloseTo(5.11, 2);
    expect(balRef.channelNetMarginPct!).toBeCloseTo(51.1, 1);
    expect(balRef.status).toBe('healthy');

    const incReorder = computeSkuMetrics(inc, presets.marketplace_reorder, DEFAULT_GUARDRAILS);
    expect(incReorder.channelNetProfitPerUnit).toBeCloseTo(7.55, 2);
    expect(incReorder.channelNetMarginPct!).toBeCloseTo(27.0, 1);
    expect(incReorder.status).toBe('caution');

    const incRef = computeSkuMetrics(inc, presets.direct_referral, DEFAULT_GUARDRAILS);
    expect(incRef.channelNetProfitPerUnit).toBeCloseTo(11.75, 2);
    expect(incRef.channelNetMarginPct!).toBeCloseTo(42.0, 1);
    expect(incRef.status).toBe('healthy');
  });

  it('supports assumed_order_units amortization mode cleanly', () => {
    const bal = SAMPLE_SKUS.find((s) => s.sku === 'ACA-BAL-06')!;
    const m = computeSkuMetrics(bal, presets.marketplace_first, {
      ...DEFAULT_GUARDRAILS,
      flatFeeAmortizationMode: 'assumed_order_units',
      assumedOpeningOrderUnits: 24,
    });
    expect(m.amortizationUnits).toBe(24);
    expect(m.amortizedFlatFeePerUnit).toBeCloseTo(10.3 / 24, 4);
  });

  it('1-click Apply Min W ($14.83) elevates ACA-BAL-06 to >= 40.0% Healthy (AC-F2)', () => {
    const bal = SAMPLE_SKUS.find((s) => s.sku === 'ACA-BAL-06')!;
    const before = computeSkuMetrics(bal, presets.marketplace_first, DEFAULT_GUARDRAILS);
    expect(before.status).toBe('danger');
    expect(before.suggestedMinWholesale).toBe(14.83);

    const updated: InternalSku = { ...bal, wholesalePrice: before.suggestedMinWholesale! };
    const after = computeSkuMetrics(updated, presets.marketplace_first, DEFAULT_GUARDRAILS);
    expect(after.channelNetMarginPct!).toBeGreaterThanOrEqual(40.0);
    expect(after.status).toBe('healthy');
  });

  it('guards division-by-zero cleanly when W = 0 or R = 0 (zero NaN/Infinity)', () => {
    const zeroSku: InternalSku = {
      ...SAMPLE_SKUS[0],
      wholesalePrice: 0,
      msrp: 0,
    };
    const m = computeSkuMetrics(zeroSku, presets.marketplace_first, DEFAULT_GUARDRAILS);
    expect(m.retailerMarginPct).toBeNull();
    expect(m.keystoneRatio).toBeNull();
    expect(m.directMakerMarginPct).toBeNull();
    expect(m.channelNetMarginPct).toBeNull();
    expect(formatPercent(m.channelNetMarginPct)).toBe('—');
    expect(formatKeystone(m.keystoneRatio)).toBe('—');
    expect(formatCurrency(m.directMakerProfit)).toBe('-$5.00');
  });
});

describe('HARD COGS-STRIPPING DATA ISOLATION (C2-C5, C2-C10)', () => {
  const sentinelSku: InternalSku = {
    id: 'sentinel-1',
    sku: 'SENT-001',
    name: 'Botanical Room Spray',
    variant: '4 oz Glass',
    photoId: null,
    cogsMode: 'breakdown',
    cogsBreakdown: { materials: 19.43, packaging: 11.27, labor: 7.21 },
    unitCogs: 99.87,
    wholesalePrice: 14.0,
    msrp: 28.0,
    casePackQty: 6,
    moq: 12,
    active: true,
    internalNotes: 'SECRET_COGS_TOKEN_9981',
  };

  const sentinels = ['99.87', '37.91', '19.43', '11.27', '7.21', 'SECRET_COGS_TOKEN_9981'];

  it('strips all sentinel COGS & private keys from toBuyerSafeCatalog()', () => {
    const catalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, [sentinelSku], new Map(), {
      tier: 'pro',
    });
    const serialized = JSON.stringify(catalog);

    for (const token of sentinels) {
      expect(serialized).not.toContain(token);
    }
    expect(serialized).not.toContain('unitCogs');
    expect(serialized).not.toContain('cogsMode');
    expect(serialized).not.toContain('cogsBreakdown');
    expect(serialized).not.toContain('internalNotes');
    expect(catalog.items[0].wholesalePrice).toBe(14.0);
    expect(catalog.items[0].msrp).toBe(28.0);
  });

  it('strips all sentinel COGS from Buyer Order Form CSV and contains zero formulas', () => {
    const catalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, [sentinelSku], new Map(), {
      tier: 'pro',
    });
    const csv = exportBuyerOrderFormCsv(catalog);

    for (const token of sentinels) {
      expect(csv).not.toContain(token);
    }
    const lines = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lines[0]).toBe(
      'SKU,Product Name,Variant / Size,Wholesale Price,MSRP,Case Pack Qty,MOQ (Units),Order Qty (Units),Ext. Line Total'
    );
    expect(lines[1]).toBe('SENT-001,Botanical Room Spray,4 oz Glass,14.00,28.00,6,12,,');
    expect(csv).not.toContain('=');
  });

  it('strips all sentinel COGS from generated Buyer PDF text/bytes across all 3 themes & paper sizes', async () => {
    const catalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, [sentinelSku], new Map(), {
      tier: 'pro',
    });

    for (const theme of ['minimal-editorial', 'boutique-grid', 'compact-table'] as const) {
      for (const paperSize of ['letter', 'a4'] as const) {
        const bytes = await generateBuyerPdfBytes(catalog, { theme, paperSize });
        const pdfText = new TextDecoder('latin1').decode(bytes);

        expect(pdfText.startsWith('%PDF-')).toBe(true);
        expect(pdfText).toContain('SENT-001');
        expect(pdfText).toContain('Ordering & Wholesale Information');
        // Pro PDF omits StockistSheet attribution footer
        expect(pdfText).not.toContain(FREE_TIER_ATTRIBUTION_FOOTER);

        for (const token of sentinels) {
          expect(pdfText).not.toContain(token);
        }
      }
    }
  });

  it('enforces Free 6-SKU cap & neutral footer vs Pro unlimited unbranded export (AC-F3)', async () => {
    expect(toBrandSlug(SAMPLE_BRAND_INFO.brandName)).toBe('artisan-candle-apothecary-co');

    const freeCatalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, SAMPLE_SKUS, new Map(), {
      tier: 'free',
    });
    expect(freeCatalog.items).toHaveLength(6);
    expect(freeCatalog.attributionFooter).toBe(FREE_TIER_ATTRIBUTION_FOOTER);

    const freePdfBytes = await generateBuyerPdfBytes(freeCatalog, {
      theme: 'minimal-editorial',
      paperSize: 'letter',
    });
    const freePdfText = new TextDecoder('latin1').decode(freePdfBytes);
    expect(freePdfText).toContain('Formatted with StockistSheet \\227 stockistsheet.rigorlabs.dev');
    expect(freePdfText).toContain('ACA-BAL-06');
    expect(freePdfText).not.toContain('ACA-ACC-07');
    expect(freePdfText).not.toContain('ACA-INC-08');

    const proCatalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, SAMPLE_SKUS, new Map(), {
      tier: 'pro',
    });
    expect(proCatalog.items).toHaveLength(8);
    expect(proCatalog.attributionFooter).toBeNull();

    const proPdfBytes = await generateBuyerPdfBytes(proCatalog, {
      theme: 'boutique-grid',
      paperSize: 'a4',
    });
    const proPdfText = new TextDecoder('latin1').decode(proPdfBytes);
    expect(proPdfText).not.toContain('Formatted with StockistSheet');
    expect(proPdfText).not.toContain('stockistsheet.rigorlabs.dev');
    expect(proPdfText).toContain('ACA-ACC-07');
    expect(proPdfText).toContain('ACA-INC-08');
  });
});

describe('CSV Formula-Injection Neutralization & Internal Audit Banner (C2-C6)', () => {
  const vectors: Array<[string, string]> = [
    ['=SUM(A1:A2)', "'=SUM(A1:A2)"],
    ['+1+1', "'+1+1"],
    ['-2+3', "'-2+3"],
    ['@SUM(1+1)', "'@SUM(1+1)"],
    ["\t=cmd|' /C calc'!A0", "'\t=cmd|' /C calc'!A0"],
    ['\r=1+1', "'\r=1+1"],
    ['  =1+1', "'  =1+1"],
  ];

  it('neutralizes all 7 formula-injection test vectors with leading apostrophe', () => {
    for (const [input, expected] of vectors) {
      expect(sanitizeCsvTextCell(input)).toBe(expected);
    }
  });

  it('sanitizes malicious SKU text in BOTH Buyer Order Form CSV and Internal Audit CSV', () => {
    const evilSku: InternalSku = {
      ...SAMPLE_SKUS[0],
      sku: '=HYPERLINK("http://evil.test","click")',
      name: '  +2+3',
      variant: '@SUM(A1:A9)',
    };
    const buyerCat = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, [evilSku], new Map(), { tier: 'pro' });
    const buyerCsv = exportBuyerOrderFormCsv(buyerCat);
    expect(buyerCsv).toContain("'=HYPERLINK");
    expect(buyerCsv).toContain("'+2+3");
    expect(buyerCsv).toContain("'@SUM(A1:A9)");

    const internalCsv = exportInternalMarginAuditCsv(
      SAMPLE_BRAND_INFO,
      [evilSku],
      createDefaultChannelPresets(),
      'marketplace_first',
      DEFAULT_GUARDRAILS
    );
    const lines = internalCsv.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe(INTERNAL_AUDIT_ROW1_BANNER);
    expect(internalCsv).toContain("'=HYPERLINK");
    expect(internalCsv).toContain("'  +2+3");
    expect(internalCsv).toContain("'@SUM(A1:A9)");
  });
});

describe('Offline Pro License Key Validator (C2-C10)', () => {
  it('accepts valid deterministic checksum keys and normalizes case/whitespace', () => {
    expect(validateProLicenseKey('STKS-PRO1-BETA-QA26-3VM9')).toEqual({
      valid: true,
      normalized: 'STKS-PRO1-BETA-QA26-3VM9',
    });
    expect(validateProLicenseKey('  stks-pro1-test-9x4k-evy5  ')).toEqual({
      valid: true,
      normalized: 'STKS-PRO1-TEST-9X4K-EVY5',
    });
    expect(validateProLicenseKey('STKS-PRO1-MAKR-2826-YP3K').valid).toBe(true);
  });

  it('rejects invalid checksums and excluded characters (0/O/1/I)', () => {
    expect(validateProLicenseKey('STKS-PRO1-BETA-QA26-AAAA').valid).toBe(false);
    expect(validateProLicenseKey('STKS-PRO1-0000-1111-2222').valid).toBe(false);
    expect(validateProLicenseKey('INVALID-KEY').valid).toBe(false);
  });
});

describe('CSV Importer — Shopify, Etsy & Generic Wholesale Auto-Detection (AC-F4)', () => {
  it('imports Shopify Product CSV, carries forward Title by Handle, skips image-only rows, and ignores Image Src', () => {
    const shopifyCsv = [
      'Handle,Title,Option1 Value,Option2 Value,Variant SKU,Variant Price,Cost per item,Image Src',
      'cedar-candle,Cedar Candle,8 oz,Amber,SHP-01,$36.00,$6.50,https://cdn.example.com/1.jpg',
      'cedar-candle,,16 oz,Clear,SHP-02,48.00,9.00,https://cdn.example.com/2.jpg',
      'cedar-candle,,,,,,,https://cdn.example.com/extra-image-only.jpg',
    ].join('\r\n');

    const res = analyzeCsvImport(shopifyCsv);
    expect(res.format).toBe('shopify');
    expect(res.validRows).toHaveLength(2);
    expect(res.skippedRows).toHaveLength(1);
    expect(res.skippedRows[0].reason).toBe('Shopify image-only row');

    expect(res.validRows[0].sku.sku).toBe('SHP-01');
    expect(res.validRows[0].sku.name).toBe('Cedar Candle');
    expect(res.validRows[0].sku.variant).toBe('8 oz / Amber');
    expect(res.validRows[0].sku.msrp).toBe(36);
    expect(res.validRows[0].sku.wholesalePrice).toBe(18);
    expect(res.validRows[0].sku.unitCogs).toBe(6.5);
    expect(res.validRows[0].sku.photoId).toBeNull();

    // Carried forward Title on second variant row
    expect(res.validRows[1].sku.name).toBe('Cedar Candle');
    expect(res.validRows[1].sku.variant).toBe('16 oz / Clear');
    expect(res.validRows[1].sku.wholesalePrice).toBe(24);
  });

  it('imports Etsy Listings CSV accurately', () => {
    const etsyCsv = [
      'TITLE,PRICE,QUANTITY,SKU,VARIATION 1 VALUES',
      '"Pressed Botanical Card Set","$24.00",50,ETS-101,"Set of 6"',
      '"Linen Ribbon Spool","18.50",20,,"Sage"',
    ].join('\n');

    const res = analyzeCsvImport(etsyCsv);
    expect(res.format).toBe('etsy');
    expect(res.validRows).toHaveLength(2);
    expect(res.validRows[0].sku.sku).toBe('ETS-101');
    expect(res.validRows[0].sku.msrp).toBe(24);
    expect(res.validRows[0].sku.wholesalePrice).toBe(12);
    expect(res.validRows[0].flags).toContain('Enter COGS');
    expect(res.validRows[1].sku.sku).toBe('ETSY-2');
    expect(res.validRows[1].sku.wholesalePrice).toBe(9.25);
  });

  it('imports Generic Wholesale CSV with breakdown COGS and safely coerces invalid numerics', () => {
    const genericCsv = [
      'sku,product_name,variant,materials,packaging,labor,wholesale_price,msrp,case_pack,moq',
      'GEN-01,Ceramic Mug,12 oz Speckled,2.50,1.20,1.80,14.00,28.00,6,12',
      'GEN-02,Stoneware Pitcher,32 oz,4.00,1.50,2.50,TBD,54.00,4,4',
    ].join('\n');

    const res = analyzeCsvImport(genericCsv);
    expect(res.format).toBe('generic');
    expect(res.validRows).toHaveLength(2);
    expect(res.validRows[0].sku.cogsMode).toBe('breakdown');
    expect(res.validRows[0].sku.unitCogs).toBe(5.5);
    expect(res.validRows[0].sku.wholesalePrice).toBe(14);
    expect(res.validRows[0].sku.casePackQty).toBe(6);
    expect(res.validRows[0].sku.moq).toBe(12);

    // Invalid "TBD" coerced safely to 0 with flag, no NaN
    expect(res.validRows[1].sku.wholesalePrice).toBe(0);
    expect(res.validRows[1].flags).toContain('Review price/COGS');
  });
});
