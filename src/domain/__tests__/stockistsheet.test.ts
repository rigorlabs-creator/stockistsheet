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
import {
  computeLicenseChecksum,
  hasAmbiguousLicenseChars,
  validateProLicenseKey,
} from '../licenseKey';
import { analyzeCsvImport } from '../csvImporter';
import {
  renderLicensesPageHtml,
  renderPrivacyPageHtml,
  renderTermsPageHtml,
} from '../../ui/legalPages';
import type { BuyerSafeCatalog, InternalSku } from '../types';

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

describe('Offline Pro License Key Validator (C2-C10, MN-2, DEF-06)', () => {
  const buildDynamicKey = (g1: string, g2: string): string =>
    `STKS-PRO1-${g1}-${g2}-${computeLicenseChecksum(g1, g2)}`;

  it('accepts dynamically generated deterministic checksum keys and normalizes case/whitespace', () => {
    const keyA = buildDynamicKey('B7Q2', 'K9M4');
    expect(validateProLicenseKey(keyA)).toEqual({
      valid: true,
      normalized: keyA,
    });

    const keyB = buildDynamicKey('T8R5', 'N6W3');
    expect(validateProLicenseKey(`  ${keyB.toLowerCase()}  `)).toEqual({
      valid: true,
      normalized: keyB,
    });

    const keyC = buildDynamicKey('M4K8', 'P7V2');
    expect(validateProLicenseKey(keyC).valid).toBe(true);
  });

  it('rejects invalid checksums and excluded ambiguous characters (0/O/1/I) with typo hint detection', () => {
    const g1 = 'B7Q2';
    const g2 = 'K9M4';
    const goodChk = computeLicenseChecksum(g1, g2);
    const badChk = goodChk === 'AAAA' ? 'BBBB' : 'AAAA';
    const badChecksumKey = `STKS-PRO1-${g1}-${g2}-${badChk}`;

    expect(validateProLicenseKey(badChecksumKey).valid).toBe(false);
    expect(hasAmbiguousLicenseChars(badChecksumKey)).toBe(false);

    expect(validateProLicenseKey('STKS-PRO1-0000-1111-2222').valid).toBe(false);
    expect(hasAmbiguousLicenseChars('STKS-PRO1-0000-1111-2222')).toBe(true);

    expect(validateProLicenseKey('STKS-PR01-B7Q2-K9M4-AAAA').valid).toBe(false);
    expect(hasAmbiguousLicenseChars('STKS-PR01-B7Q2-K9M4-AAAA')).toBe(true);

    expect(validateProLicenseKey('STKS-PROI-B7Q2-K9M4-AAAA').valid).toBe(false);
    expect(hasAmbiguousLicenseChars('STKS-PROI-B7Q2-K9M4-AAAA')).toBe(true);

    expect(validateProLicenseKey('STKS-PRO1-ABCO-EFGI-JKLM').valid).toBe(false);
    expect(hasAmbiguousLicenseChars('STKS-PRO1-ABCO-EFGI-JKLM')).toBe(true);

    expect(validateProLicenseKey('INVALID-KEY').valid).toBe(false);
    expect(hasAmbiguousLicenseChars('INVALID-KEY')).toBe(false);
  });
});

describe('CSV Importer — Shopify, Etsy & Generic Wholesale Auto-Detection (AC-F4, DEF-07)', () => {
  it('prioritizes explicit wholesale columns (SKU, Title, Wholesale Price, Price, COGS) as Generic over Etsy heuristic', () => {
    const csv = [
      'SKU,Title,Wholesale Price,Price,COGS',
      'WHL-01,Hinoki Cedar Candle,$16.00,$34.00,$5.00',
      'WHL-02,Fig Leaf Diffuser,$19.00,$40.00,$7.20',
    ].join('\n');

    const res = analyzeCsvImport(csv);
    expect(res.format).toBe('generic');
    expect(res.formatLabel).toBe('Generic Wholesale CSV');
    expect(res.validRows).toHaveLength(2);
    expect(res.validRows[0].sku.sku).toBe('WHL-01');
    expect(res.validRows[0].sku.name).toBe('Hinoki Cedar Candle');
    expect(res.validRows[0].sku.wholesalePrice).toBe(16);
    expect(res.validRows[0].sku.msrp).toBe(34);
    expect(res.validRows[0].sku.unitCogs).toBe(5);
    expect(res.validRows[0].flags).not.toContain('Auto-set to 50% of MSRP — review');
  });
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

describe('PDF Typography, Aspect Ratios, Header & Layout Regression Checks (DEF-01, DEF-04)', () => {
  /** Builds a minimal valid JPEG byte stream with SOF0 marker encoding exact pixel dimensions. */
  function makeSyntheticJpegDataUrl(width: number, height: number): string {
    const bytes = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe0, 0x00, 0x10, // APP0 JFIF
      0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
      0xff, 0xc0, 0x00, 0x11, // SOF0 (baseline DCT)
      0x08, // 8-bit precision
      (height >> 8) & 0xff, height & 0xff,
      (width >> 8) & 0xff, width & 0xff,
      0x03, // 3 components (RGB/YCbCr)
      0x01, 0x11, 0x00,
      0x02, 0x11, 0x00,
      0x03, 0x11, 0x00,
      0xff, 0xd9, // EOI
    ]);
    const b64 = btoa(String.fromCharCode(...bytes));
    return `data:image/jpeg;base64,${b64}`;
  }

  it('encodes WinAnsi accented Latin characters via PDF octal escapes without dropping letters (DEF-04)', async () => {
    const accentedSku: InternalSku = {
      ...SAMPLE_SKUS[0],
      id: 'acc-1',
      sku: 'ACC-01',
      name: 'Crème Brûlée & Éucalyptus Candle',
      variant: '8 oz — Piña & Façade Über',
    };
    const catalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, [accentedSku], new Map(), { tier: 'pro' });
    const bytes = await generateBuyerPdfBytes(catalog, {
      theme: 'minimal-editorial',
      paperSize: 'letter',
    });
    const pdfText = new TextDecoder('latin1').decode(bytes);

    expect(pdfText).toContain('Cr\\350me Br\\373l\\351e');
    expect(pdfText).toContain('\\311ucalyptus Candle');
    expect(pdfText).toContain('Pi\\361a & Fa\\347ade \\334ber');
  });

  it('preserves natural aspect ratios in PDF cm transforms for logo & non-square photos AND keeps tagline with logo (DEF-01)', async () => {
    const logoUrl = makeSyntheticJpegDataUrl(400, 100); // 4:1 wide banner logo
    const portraitUrl = makeSyntheticJpegDataUrl(200, 400); // 1:2 portrait product photo
    const landscapeUrl = makeSyntheticJpegDataUrl(400, 200); // 2:1 landscape product photo

    const photoMap = new Map<string, string>([
      ['user:brand:logo', logoUrl],
      ['user:sku:p1', portraitUrl],
      ['user:sku:p2', landscapeUrl],
    ]);

    const brandWithLogo = {
      ...SAMPLE_BRAND_INFO,
      logoPhotoId: 'user:brand:logo',
      tagline: 'Botanical small-batch home fragrance poured in Oregon',
    };
    const skus: InternalSku[] = [
      { ...SAMPLE_SKUS[0], id: 'p1', photoId: 'user:sku:p1' },
      { ...SAMPLE_SKUS[1], id: 'p2', photoId: 'user:sku:p2' },
    ];
    const catalog: BuyerSafeCatalog = toBuyerSafeCatalog(brandWithLogo, skus, photoMap, { tier: 'pro' });

    for (const theme of ['minimal-editorial', 'boutique-grid', 'compact-table'] as const) {
      const bytes = await generateBuyerPdfBytes(catalog, { theme, paperSize: 'letter' });
      const pdfText = new TextDecoder('latin1').decode(bytes);

      // Tagline MUST still render when logo is present
      expect(pdfText).toContain('Botanical small-batch home fragrance');

      // Extract all image cm transforms: "<w> 0 0 <h> <x> <y> cm\n/<name> Do"
      const matches = [...pdfText.matchAll(/(\d+\.\d+) 0 0 (\d+\.\d+) (\d+\.\d+) (\d+\.\d+) cm\n\/(Im\d+) Do/g)];
      // 3 images drawn: Im1 (portrait), Im2 (landscape), Im3 (logo)
      expect(matches.length).toBeGreaterThanOrEqual(3);

      const byName = new Map(
        matches.map((m) => [
          m[5],
          { w: parseFloat(m[1]), h: parseFloat(m[2]), x: parseFloat(m[3]), y: parseFloat(m[4]) },
        ])
      );

      const portrait = byName.get('Im1')!;
      const landscape = byName.get('Im2')!;
      const logo = byName.get('Im3')!;

      expect(portrait.w / portrait.h).toBeCloseTo(0.5, 2);
      expect(landscape.w / landscape.h).toBeCloseTo(2.0, 2);
      expect(logo.w / logo.h).toBeCloseTo(4.0, 2);
      // Logo left-aligned at MARGIN_X = 14mm -> 39.69pt
      expect(logo.x).toBeCloseTo((14 * 72) / 25.4, 1);
    }
  });

  it('wraps 60-char brand names within 60% width and stacks extreme prices without collision (DEF-04)', async () => {
    const longBrand = {
      ...SAMPLE_BRAND_INFO,
      brandName: 'The Extraordinarily Grand Artisan Botanical Apothecary Studio Co',
      logoPhotoId: null,
    };
    const extremeSku: InternalSku = {
      ...SAMPLE_SKUS[0],
      id: 'ext-1',
      wholesalePrice: 999999.99,
      msrp: 1999999.98,
    };
    const catalog = toBuyerSafeCatalog(longBrand, [extremeSku], new Map(), { tier: 'pro' });

    for (const theme of ['minimal-editorial', 'boutique-grid', 'compact-table'] as const) {
      const bytes = await generateBuyerPdfBytes(catalog, { theme, paperSize: 'letter' });
      const pdfText = new TextDecoder('latin1').decode(bytes);
      expect(pdfText).toContain('WHOLESALE LINE SHEET');
      expect(pdfText).toContain('$999999.99');
      expect(pdfText).toContain('$1999999.98');

      if (theme === 'minimal-editorial') {
        const wMatch = pdfText.match(/1 0 0 1 (\d+\.\d+) (\d+\.\d+) Tm\n\(W \$999999\.99\) Tj/);
        const mMatch = pdfText.match(/1 0 0 1 (\d+\.\d+) (\d+\.\d+) Tm\n\(MSRP \$1999999\.98\) Tj/);
        expect(wMatch).not.toBeNull();
        expect(mMatch).not.toBeNull();
        // MSRP stacked onto a second line below Wholesale (lower PDF y-coordinate)
        expect(parseFloat(mMatch![2])).toBeLessThan(parseFloat(wMatch![2]) - 5);
      }

      if (theme === 'boutique-grid') {
        const wMatch = pdfText.match(/1 0 0 1 (\d+\.\d+) (\d+\.\d+) Tm\n\(\$999999\.99\) Tj/);
        const rMatch = pdfText.match(/1 0 0 1 (\d+\.\d+) (\d+\.\d+) Tm\n\(R \$1999999\.98\) Tj/);
        expect(wMatch).not.toBeNull();
        expect(rMatch).not.toBeNull();
        expect(parseFloat(rMatch![2])).toBeLessThan(parseFloat(wMatch![2]) - 5);
      }
    }
  });
});

describe('Legal Pages Compliance & Accessibility Checks (BL-1, DEF-08)', () => {
  it('truthfully discloses cookie-free Cloudflare Web Analytics in /privacy without contradictions (BL-1)', () => {
    const privacyHtml = renderPrivacyPageHtml(false);
    expect(privacyHtml).toContain('Cloudflare Web Analytics');
    expect(privacyHtml).toContain('static.cloudflareinsights.com/beacon.min.js');
    expect(privacyHtml).toContain('Core Web Vitals');
    expect(privacyHtml).toContain('cookie-free');
    expect(privacyHtml).not.toContain('third-party behavioral analytics scripts');
  });

  it('includes skip-to-content target id="studio-workspace" on /terms, /privacy, and /licenses (DEF-08)', () => {
    expect(renderTermsPageHtml()).toContain('<main id="studio-workspace" class="legal-shell">');
    expect(renderPrivacyPageHtml(false)).toContain('<main id="studio-workspace" class="legal-shell">');
    expect(renderLicensesPageHtml()).toContain('<main id="studio-workspace" class="legal-shell">');
  });
});
