import type { InternalSku } from './types';
import { round2 } from './marginEngine';

export type CsvImportFormat = 'shopify' | 'etsy' | 'generic' | 'custom';

export interface CsvColumnMapping {
  sku: string;
  name: string;
  variant: string;
  unitCogs: string;
  materials: string;
  packaging: string;
  labor: string;
  wholesalePrice: string;
  msrp: string;
  casePackQty: string;
  moq: string;
}

export interface ParsedCsvRowPreview {
  sku: InternalSku;
  flags: string[];
}

export interface SkippedCsvRow {
  rowNumber: number;
  reason: string;
}

export interface CsvImportAnalysis {
  format: CsvImportFormat;
  formatLabel: string;
  headers: string[];
  rawRows: Record<string, string>[];
  mapping: CsvColumnMapping;
  validRows: ParsedCsvRowPreview[];
  skippedRows: SkippedCsvRow[];
  largeCatalogWarning: boolean;
}

/** Pure TypeScript RFC-4180 CSV parser (zero external dependencies, handles BOM, CRLF/LF, escaped quotes). */
export function parseRfc4180Csv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function normHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s\-/]+/g, '_');
}

function findHeader(headers: string[], candidates: string[]): string {
  const byNorm = new Map<string, string>();
  for (const h of headers) {
    byNorm.set(normHeader(h), h);
    byNorm.set(h.trim().toLowerCase(), h);
  }
  for (const c of candidates) {
    const exact = byNorm.get(c.toLowerCase()) ?? byNorm.get(normHeader(c));
    if (exact) return exact;
  }
  return '';
}

export function detectCsvFormat(headers: string[]): CsvImportFormat {
  const lower = new Set(headers.map((h) => h.trim().toLowerCase()));
  if (lower.has('handle') && (lower.has('title') || lower.has('variant sku')) && lower.has('variant price')) {
    return 'shopify';
  }
  const hasExplicitWholesale = Boolean(
    findHeader(headers, [
      'wholesale_price',
      'wholesale',
      'wsp',
      'trade_price',
      'wholesale price',
      'unit_cogs',
      'cogs',
      'unit_cost',
      'landed_cost',
      'case_pack',
      'case_pack_qty',
      'pack_size',
      'case_qty',
      'moq',
      'min_order_qty',
      'minimum_order',
      'min_qty',
    ])
  );
  const hasName = Boolean(findHeader(headers, ['name', 'product_name', 'title', 'product', 'item', 'product name']));
  const hasSku = Boolean(findHeader(headers, ['sku', 'item_code', 'product_code', 'style', 'code']));
  if (hasExplicitWholesale && (hasName || hasSku)) {
    return 'generic';
  }
  if (
    lower.has('title') &&
    lower.has('price') &&
    (lower.has('sku') || lower.has('variation 1 values') || lower.has('quantity'))
  ) {
    return 'etsy';
  }
  if (hasSku && hasName) {
    return 'generic';
  }
  return 'custom';
}

export function getFormatLabel(format: CsvImportFormat): string {
  switch (format) {
    case 'shopify':
      return 'Shopify Product CSV';
    case 'etsy':
      return 'Etsy Listings CSV';
    case 'generic':
      return 'Generic Wholesale CSV';
    default:
      return 'Custom CSV — Map Columns';
  }
}

export function buildDefaultMapping(headers: string[], format: CsvImportFormat): CsvColumnMapping {
  if (format === 'shopify') {
    return {
      sku: findHeader(headers, ['Variant SKU', 'SKU']),
      name: findHeader(headers, ['Title']),
      variant: findHeader(headers, ['Option1 Value']),
      unitCogs: findHeader(headers, ['Cost per item']),
      materials: '',
      packaging: '',
      labor: '',
      wholesalePrice: findHeader(headers, ['Wholesale Price', 'Wholesale']),
      msrp: findHeader(headers, ['Variant Price']),
      casePackQty: findHeader(headers, ['Case Pack', 'Case Pack Qty']),
      moq: findHeader(headers, ['MOQ']),
    };
  }

  if (format === 'etsy') {
    return {
      sku: findHeader(headers, ['SKU']),
      name: findHeader(headers, ['TITLE']),
      variant: findHeader(headers, ['VARIATION 1 VALUES']),
      unitCogs: findHeader(headers, ['Unit COGS', 'COGS', 'Cost']),
      materials: '',
      packaging: '',
      labor: '',
      wholesalePrice: findHeader(headers, ['Wholesale Price', 'Wholesale']),
      msrp: findHeader(headers, ['PRICE']),
      casePackQty: findHeader(headers, ['Case Pack', 'Case Pack Qty']),
      moq: findHeader(headers, ['MOQ']),
    };
  }

  return {
    sku: findHeader(headers, ['sku', 'item_code', 'product_code', 'style', 'code']),
    name: findHeader(headers, ['name', 'product_name', 'title', 'product', 'item', 'product name']),
    variant: findHeader(headers, ['variant', 'size', 'option', 'variant_size', 'variant / size']),
    unitCogs: findHeader(headers, ['unit_cogs', 'cogs', 'cost', 'unit_cost', 'landed_cost']),
    materials: findHeader(headers, ['materials', 'materials_cost']),
    packaging: findHeader(headers, ['packaging', 'packaging_cost']),
    labor: findHeader(headers, ['labor', 'labor_cost']),
    wholesalePrice: findHeader(headers, ['wholesale_price', 'wholesale', 'wsp', 'trade_price']),
    msrp: findHeader(headers, ['msrp', 'retail_price', 'retail', 'rrp', 'price']),
    casePackQty: findHeader(headers, ['case_pack', 'case_pack_qty', 'pack_size', 'case_qty']),
    moq: findHeader(headers, ['moq', 'min_order_qty', 'minimum_order', 'min_qty']),
  };
}

function parseMoney(raw: string | undefined): { value: number; valid: boolean; empty: boolean } {
  const str = (raw ?? '').trim();
  if (!str) return { value: 0, valid: true, empty: true };
  const cleaned = str.replace(/[$€£,\s]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return { value: 0, valid: false, empty: false };
  }
  return { value: round2(num), valid: true, empty: false };
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const str = (raw ?? '').trim();
  if (!str) return fallback;
  const num = Number(str.replace(/[,\s]/g, ''));
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.max(1, Math.floor(num));
}

export function mapRowsWithMapping(
  headers: string[],
  rawRows: Record<string, string>[],
  format: CsvImportFormat,
  mapping: CsvColumnMapping
): { validRows: ParsedCsvRowPreview[]; skippedRows: SkippedCsvRow[] } {
  const validRows: ParsedCsvRowPreview[] = [];
  const skippedRows: SkippedCsvRow[] = [];

  const handleCol = findHeader(headers, ['Handle']);
  const opt1Col = findHeader(headers, ['Option1 Value']);
  const opt2Col = findHeader(headers, ['Option2 Value']);
  const opt3Col = findHeader(headers, ['Option3 Value']);

  const handleTitleMap = new Map<string, string>();

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const flags: string[] = [];

    const handle = handleCol ? (row[handleCol] ?? '').trim() : '';
    let name = mapping.name ? (row[mapping.name] ?? '').trim() : '';
    const skuRaw = mapping.sku ? (row[mapping.sku] ?? '').trim() : '';
    const msrpRaw = mapping.msrp ? (row[mapping.msrp] ?? '').trim() : '';

    if (format === 'shopify') {
      const opt1 = opt1Col ? (row[opt1Col] ?? '').trim() : '';
      // Skip Shopify extra image-only rows where Title, Variant SKU, Option1 Value, and Variant Price are all empty
      if (!name && !skuRaw && !opt1 && !msrpRaw) {
        skippedRows.push({ rowNumber, reason: 'Shopify image-only row' });
        return;
      }
      if (name && handle) {
        handleTitleMap.set(handle, name);
      } else if (!name && handle && handleTitleMap.has(handle)) {
        name = handleTitleMap.get(handle) ?? '';
      }
    }

    if (!name) {
      skippedRows.push({ rowNumber, reason: 'Missing Product Name' });
      return;
    }

    let variant = '';
    if (format === 'shopify') {
      const opts = [opt1Col, opt2Col, opt3Col]
        .map((c) => (c ? (row[c] ?? '').trim() : ''))
        .filter((v) => v && v.toLowerCase() !== 'default title');
      variant = opts.join(' / ');
    } else if (mapping.variant) {
      variant = (row[mapping.variant] ?? '').trim();
    }

    const skuCode =
      skuRaw ||
      (format === 'shopify' && handle
        ? `${handle}-${index + 1}`
        : format === 'etsy'
          ? `ETSY-${index + 1}`
          : `SKU-${index + 1}`);

    const msrpParsed = parseMoney(mapping.msrp ? row[mapping.msrp] : '');
    if (!msrpParsed.valid) flags.push('Review price/COGS');

    const wholesaleParsed = parseMoney(mapping.wholesalePrice ? row[mapping.wholesalePrice] : '');
    if (!wholesaleParsed.valid) flags.push('Review price/COGS');

    let wholesalePrice = wholesaleParsed.value;
    if (wholesaleParsed.empty && msrpParsed.value > 0) {
      wholesalePrice = round2(msrpParsed.value * 0.5);
      flags.push('Auto-set to 50% of MSRP — review');
    }

    const matParsed = parseMoney(mapping.materials ? row[mapping.materials] : '');
    const pkgParsed = parseMoney(mapping.packaging ? row[mapping.packaging] : '');
    const labParsed = parseMoney(mapping.labor ? row[mapping.labor] : '');
    const hasBreakdown =
      Boolean(mapping.materials || mapping.packaging || mapping.labor) &&
      (!matParsed.empty || !pkgParsed.empty || !labParsed.empty);

    const flatCogsParsed = parseMoney(mapping.unitCogs ? row[mapping.unitCogs] : '');
    if (!flatCogsParsed.valid || !matParsed.valid || !pkgParsed.valid || !labParsed.valid) {
      flags.push('Review price/COGS');
    }

    const unitCogs = hasBreakdown
      ? round2(matParsed.value + pkgParsed.value + labParsed.value)
      : flatCogsParsed.value;

    if (unitCogs === 0 && flatCogsParsed.empty && !hasBreakdown) {
      flags.push('Enter COGS');
    }

    const casePackQty = parsePositiveInt(mapping.casePackQty ? row[mapping.casePackQty] : '', 6);
    const moq = parsePositiveInt(mapping.moq ? row[mapping.moq] : '', casePackQty);

    const sku: InternalSku = {
      id: `imp-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      sku: skuCode.slice(0, 40),
      name: name.slice(0, 120),
      variant: variant.slice(0, 80),
      photoId: null, // Never hotlink remote Image Src URLs (C2-C7)
      cogsMode: hasBreakdown ? 'breakdown' : 'flat',
      cogsBreakdown: {
        materials: matParsed.value,
        packaging: pkgParsed.value,
        labor: labParsed.value,
      },
      unitCogs,
      wholesalePrice,
      msrp: msrpParsed.value,
      casePackQty,
      moq,
      active: true,
      internalNotes: '',
    };

    validRows.push({ sku, flags });
  });

  return { validRows, skippedRows };
}

export function analyzeCsvImport(csvText: string): CsvImportAnalysis {
  const matrix = parseRfc4180Csv(csvText);
  if (matrix.length === 0) {
    const emptyMapping = buildDefaultMapping([], 'custom');
    return {
      format: 'custom',
      formatLabel: getFormatLabel('custom'),
      headers: [],
      rawRows: [],
      mapping: emptyMapping,
      validRows: [],
      skippedRows: [],
      largeCatalogWarning: false,
    };
  }

  const headers = matrix[0].map((h) => h.trim());
  const rawRows = matrix.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cols[i] ?? '';
    });
    return obj;
  });

  const format = detectCsvFormat(headers);
  const mapping = buildDefaultMapping(headers, format);
  const { validRows, skippedRows } = mapRowsWithMapping(headers, rawRows, format, mapping);

  return {
    format,
    formatLabel: getFormatLabel(format),
    headers,
    rawRows,
    mapping,
    validRows,
    skippedRows,
    largeCatalogWarning: rawRows.length > 500,
  };
}
