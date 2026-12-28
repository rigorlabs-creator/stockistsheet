import type { BuyerSafeCatalog, BuyerSafeSku, PaperSize, PdfThemeId } from './types';
import { ensurePdfCompatibleImage } from '../assets/sampleProductSvgs';

export interface PdfRenderOptions {
  theme: PdfThemeId;
  paperSize: PaperSize;
}

const MM_TO_PT = 72 / 25.4;

const PAGE_DIMS: Record<PaperSize, { widthMm: number; heightMm: number }> = {
  letter: { widthMm: 215.9, heightMm: 279.4 },
  a4: { widthMm: 210, heightMm: 297 },
};

const MARGIN_X = 14;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 16;

type FontAlias = 'F1' | 'F2' | 'F3' | 'F4' | 'F5';
// F1: Helvetica, F2: Helvetica-Bold, F3: Times-Bold, F4: Courier, F5: Courier-Bold

interface JpegAsset {
  name: string;
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

const WIN_ANSI_SPECIAL: Record<string, string> = {
  '\u20AC': '\\200', // Euro
  '\u201A': '\\202',
  '\u0192': '\\203',
  '\u201E': '\\204',
  '\u2026': '\\205',
  '\u2020': '\\206',
  '\u2021': '\\207',
  '\u02C6': '\\210',
  '\u2030': '\\211',
  '\u0160': '\\212',
  '\u2039': '\\213',
  '\u0152': '\\214',
  '\u017D': '\\216',
  '\u2018': '\\221',
  '\u2019': '\\222',
  '\u201C': '\\223',
  '\u201D': '\\224',
  '\u2022': '\\225',
  '\u2013': '\\226', // WinAnsi en-dash
  '\u2014': '\\227', // WinAnsi em-dash
  '\u02DC': '\\230',
  '\u2122': '\\231',
  '\u0161': '\\232',
  '\u203A': '\\233',
  '\u0153': '\\234',
  '\u017E': '\\236',
  '\u0178': '\\237',
};

function isWinAnsiChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return Object.prototype.hasOwnProperty.call(WIN_ANSI_SPECIAL, ch);
}

function toWinAnsiSafe(text: string): string {
  const normalized = text
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-');
  let out = '';
  for (const ch of normalized) {
    if (isWinAnsiChar(ch)) {
      out += ch;
    } else {
      const stripped = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      for (const sCh of stripped) {
        if (isWinAnsiChar(sCh)) out += sCh;
      }
    }
  }
  return out;
}

function pdfEscape(text: string): string {
  let out = '';
  for (const ch of toWinAnsiSafe(text)) {
    const code = ch.charCodeAt(0);
    if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else if (code >= 0xa0 && code <= 0xff) out += `\\${code.toString(8).padStart(3, '0')}`;
    else if (WIN_ANSI_SPECIAL[ch]) out += WIN_ANSI_SPECIAL[ch];
    else out += ch;
  }
  return out;
}

function fmtPrice(val: number, symbol: string): string {
  return `${symbol}${val.toFixed(2)}`;
}

function charWidthFactor(font: FontAlias): number {
  if (font === 'F4' || font === 'F5') return 0.6;
  if (font === 'F2' || font === 'F3') return 0.54;
  return 0.5;
}

function estimateTextWidthMm(text: string, sizePt: number, font: FontAlias = 'F1'): number {
  const clean = toWinAnsiSafe(text);
  return (clean.length * sizePt * charWidthFactor(font)) / MM_TO_PT;
}

function fitFontSize(
  text: string,
  maxWidthMm: number,
  preferredPt: number,
  minPt: number,
  font: FontAlias = 'F1'
): number {
  const est = estimateTextWidthMm(text, preferredPt, font);
  if (est <= maxWidthMm || est <= 0) return preferredPt;
  const scaled = preferredPt * (maxWidthMm / est);
  return Math.max(minPt, Number(scaled.toFixed(1)));
}

function wrapText(
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  mono = false,
  font?: FontAlias
): string[] {
  const clean = toWinAnsiSafe(text).trim();
  if (!clean) return [];
  const factor = font ? charWidthFactor(font) : mono ? 0.6 : 0.5;
  const avgCharMm = (fontSizePt * factor) / MM_TO_PT;
  const maxChars = Math.max(8, Math.floor(maxWidthMm / avgCharMm));
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      if (w.length > maxChars) {
        let rest = w;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        cur = rest;
      } else {
        cur = w;
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function parseJpegDataUrl(dataUrl: string): { bytes: Uint8Array; width: number; height: number } | null {
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) return null;
  const b64 = dataUrl.slice('data:image/jpeg;base64,'.length);
  let binary: string;
  if (typeof atob === 'function') {
    binary = atob(b64);
  } else {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  // Scan JPEG SOF0/SOF1/SOF2 markers for pixel dimensions
  let width = 320;
  let height = 320;
  let offset = 2;
  while (offset + 8 < bytes.length) {
    while (offset < bytes.length && bytes[offset] !== 0xff) offset++;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;
    const marker = bytes[offset];
    offset++;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      continue;
    }
    if (offset + 1 >= bytes.length) break;
    const len = (bytes[offset] << 8) | bytes[offset + 1];
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && offset + 6 < bytes.length) {
      height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      break;
    }
    if (len < 2) break;
    offset += len;
  }
  return { bytes, width, height };
}

class PurePdfBuilder {
  private readonly pageW: number;
  private readonly pageH: number;
  private readonly pages: string[][] = [];
  private readonly images: JpegAsset[] = [];
  private readonly imageByName = new Map<string, JpegAsset>();
  private currentPageIdx = -1;

  constructor(widthMm: number, heightMm: number) {
    this.pageW = widthMm;
    this.pageH = heightMm;
    this.addPage();
  }

  addPage(): number {
    this.pages.push([]);
    this.currentPageIdx = this.pages.length - 1;
    return this.pages.length;
  }

  setPage(oneBased: number) {
    this.currentPageIdx = Math.max(0, Math.min(this.pages.length - 1, oneBased - 1));
  }

  get pageCount(): number {
    return this.pages.length;
  }

  registerJpeg(dataUrl: string): { name: string; widthPx: number; heightPx: number } | null {
    const parsed = parseJpegDataUrl(dataUrl);
    if (!parsed) return null;
    const name = `Im${this.images.length + 1}`;
    const asset: JpegAsset = {
      name,
      bytes: parsed.bytes,
      widthPx: parsed.width,
      heightPx: parsed.height,
    };
    this.images.push(asset);
    this.imageByName.set(name, asset);
    return { name, widthPx: parsed.width, heightPx: parsed.height };
  }

  private push(cmd: string) {
    this.pages[this.currentPageIdx].push(cmd);
  }

  private xPt(mm: number): string {
    return (mm * MM_TO_PT).toFixed(2);
  }

  private yPt(mmFromTop: number): string {
    return ((this.pageH - mmFromTop) * MM_TO_PT).toFixed(2);
  }

  private rgb(r: number, g: number, b: number): string {
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  }

  drawRect(
    xMm: number,
    yMm: number,
    wMm: number,
    hMm: number,
    opts: {
      fill?: [number, number, number];
      stroke?: [number, number, number];
      lineWidthMm?: number;
    }
  ) {
    const cmds: string[] = ['q'];
    if (opts.fill) cmds.push(`${this.rgb(...opts.fill)} rg`);
    if (opts.stroke) {
      cmds.push(`${this.rgb(...opts.stroke)} RG`);
      cmds.push(`${((opts.lineWidthMm ?? 0.3) * MM_TO_PT).toFixed(2)} w`);
    }
    const x = this.xPt(xMm);
    const y = ((this.pageH - yMm - hMm) * MM_TO_PT).toFixed(2);
    const w = (wMm * MM_TO_PT).toFixed(2);
    const h = (hMm * MM_TO_PT).toFixed(2);
    const op = opts.fill && opts.stroke ? 'B' : opts.fill ? 'f' : 'S';
    cmds.push(`${x} ${y} ${w} ${h} re ${op}`, 'Q');
    this.push(cmds.join('\n'));
  }

  drawLine(
    x1Mm: number,
    y1Mm: number,
    x2Mm: number,
    y2Mm: number,
    stroke: [number, number, number],
    lineWidthMm = 0.3
  ) {
    this.push(
      `q\n${this.rgb(...stroke)} RG\n${(lineWidthMm * MM_TO_PT).toFixed(2)} w\n${this.xPt(x1Mm)} ${this.yPt(y1Mm)} m ${this.xPt(x2Mm)} ${this.yPt(y2Mm)} l S\nQ`
    );
  }

  drawText(
    text: string,
    xMm: number,
    yMm: number,
    opts: {
      font?: FontAlias;
      sizePt?: number;
      color?: [number, number, number];
      align?: 'left' | 'right' | 'center';
    } = {}
  ) {
    const clean = toWinAnsiSafe(text);
    if (!clean) return;
    const font = opts.font ?? 'F1';
    const sizePt = opts.sizePt ?? 9;
    const color = opts.color ?? [30, 27, 24];
    const align = opts.align ?? 'left';

    let xDrawMm = xMm;
    if (align !== 'left') {
      const charFactor = font === 'F4' || font === 'F5' ? 0.6 : 0.48;
      const estWidthMm = (clean.length * sizePt * charFactor) / MM_TO_PT;
      if (align === 'right') xDrawMm = xMm - estWidthMm;
      else if (align === 'center') xDrawMm = xMm - estWidthMm / 2;
    }

    this.push(
      `q\nBT\n/${font} ${sizePt.toFixed(1)} Tf\n${this.rgb(...color)} rg\n1 0 0 1 ${this.xPt(xDrawMm)} ${this.yPt(yMm)} Tm\n(${pdfEscape(clean)}) Tj\nET\nQ`
    );
  }

  drawImage(imgName: string, xMm: number, yMm: number, wMm: number, hMm: number) {
    const wPt = (wMm * MM_TO_PT).toFixed(2);
    const hPt = (hMm * MM_TO_PT).toFixed(2);
    const xPt = this.xPt(xMm);
    const yPt = ((this.pageH - yMm - hMm) * MM_TO_PT).toFixed(2);
    this.push(`q\n${wPt} 0 0 ${hPt} ${xPt} ${yPt} cm\n/${imgName} Do\nQ`);
  }

  drawImageContained(
    imgName: string,
    boxX: number,
    boxY: number,
    boxW: number,
    boxH: number,
    align: 'left' | 'center' = 'center'
  ) {
    const asset = this.imageByName.get(imgName);
    if (!asset || asset.widthPx <= 0 || asset.heightPx <= 0) {
      this.drawImage(imgName, boxX, boxY, boxW, boxH);
      return;
    }
    const scale = Math.min(boxW / asset.widthPx, boxH / asset.heightPx);
    const drawW = asset.widthPx * scale;
    const drawH = asset.heightPx * scale;
    const drawX = align === 'left' ? boxX : boxX + (boxW - drawW) / 2;
    const drawY = boxY + (boxH - drawH) / 2;
    this.drawImage(imgName, drawX, drawY, drawW, drawH);
  }

  buildBytes(): Uint8Array {
    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let byteLen = 0;

    const pushBytes = (b: Uint8Array) => {
      chunks.push(b);
      byteLen += b.length;
    };
    const pushStr = (s: string) => pushBytes(encoder.encode(s));

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    // Object numbering:
    // 1: Catalog, 2: Pages, 3..7: Fonts (F1..F5)
    // 8..(8+images-1): Image XObjects
    // Next: per page (Page obj + Content stream obj)
    const fontBaseId = 3;
    const imgBaseId = fontBaseId + 5;
    const pageBaseId = imgBaseId + this.images.length;

    const startObj = (id: number) => {
      offsets[id] = byteLen;
      pushStr(`${id} 0 obj\n`);
    };
    const endObj = () => pushStr('\nendobj\n');

    // 1: Catalog
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>');
    endObj();

    // 2: Pages
    const pageObjIds = this.pages.map((_, idx) => pageBaseId + idx * 2);
    startObj(2);
    pushStr(
      `<< /Type /Pages /Count ${this.pages.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] >>`
    );
    endObj();

    // 3..7: Standard-14 Fonts
    const fontNames = ['Helvetica', 'Helvetica-Bold', 'Times-Bold', 'Courier', 'Courier-Bold'];
    fontNames.forEach((baseFont, i) => {
      startObj(fontBaseId + i);
      pushStr(`<< /Type /Font /Subtype /Type1 /BaseFont /${baseFont} /Encoding /WinAnsiEncoding >>`);
      endObj();
    });

    // Image XObjects
    this.images.forEach((img, idx) => {
      const id = imgBaseId + idx;
      startObj(id);
      pushStr(
        `<< /Type /XObject /Subtype /Image /Width ${img.widthPx} /Height ${img.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
      );
      pushBytes(img.bytes);
      pushStr('\nendstream');
      endObj();
    });

    const fontDict = `/Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 7 0 R >>`;
    const xobjDict =
      this.images.length > 0
        ? ` /XObject << ${this.images.map((im, i) => `/${im.name} ${imgBaseId + i} 0 R`).join(' ')} >>`
        : '';

    const wPt = (this.pageW * MM_TO_PT).toFixed(2);
    const hPt = (this.pageH * MM_TO_PT).toFixed(2);

    this.pages.forEach((cmds, idx) => {
      const pageId = pageBaseId + idx * 2;
      const contentId = pageId + 1;
      const streamBytes = encoder.encode(cmds.join('\n'));

      startObj(pageId);
      pushStr(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << ${fontDict}${xobjDict} >> /Contents ${contentId} 0 R >>`
      );
      endObj();

      startObj(contentId);
      pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
      pushBytes(streamBytes);
      pushStr('\nendstream');
      endObj();
    });

    const totalObjs = pageBaseId + this.pages.length * 2;
    const xrefOffset = byteLen;
    pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let id = 1; id < totalObjs; id++) {
      const off = String(offsets[id] ?? 0).padStart(10, '0');
      pushStr(`${off} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    const total = new Uint8Array(byteLen);
    let pos = 0;
    for (const c of chunks) {
      total.set(c, pos);
      pos += c.length;
    }
    return total;
  }
}

function drawPlaceholderFrame(pdf: PurePdfBuilder, x: number, y: number, w: number, h: number, sku: string) {
  pdf.drawRect(x, y, w, h, { fill: [250, 248, 244], stroke: [226, 219, 208], lineWidthMm: 0.3 });
  pdf.drawText((sku || 'SKU').slice(0, 12), x + w / 2, y + h / 2 + 1, {
    font: 'F4',
    sizePt: 7,
    color: [102, 94, 85],
    align: 'center',
  });
}

function drawPageHeader(
  pdf: PurePdfBuilder,
  catalog: BuyerSafeCatalog,
  pageNum: number,
  pageW: number,
  logoImgName: string | null,
  theme: PdfThemeId
): number {
  const contentW = pageW - MARGIN_X * 2;
  const issueDate = new Date(catalog.exportedAtIso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  if (pageNum === 1) {
    const maxLeftW = contentW * 0.6;
    let leftBottom = MARGIN_TOP + 16;
    let seasonY = MARGIN_TOP + 12.5;

    if (logoImgName) {
      pdf.drawImageContained(logoImgName, MARGIN_X, MARGIN_TOP, 36, 11, 'left');
      seasonY = MARGIN_TOP + 15.5;
    } else {
      const rawBrand = catalog.brand.brandName || 'Wholesale Catalog';
      if (estimateTextWidthMm(rawBrand, 18, 'F3') <= maxLeftW) {
        pdf.drawText(rawBrand, MARGIN_X, MARGIN_TOP + 7, {
          font: 'F3',
          sizePt: 18,
          color: [30, 27, 24],
        });
        seasonY = MARGIN_TOP + 12.5;
      } else if (estimateTextWidthMm(rawBrand, 14, 'F3') <= maxLeftW) {
        pdf.drawText(rawBrand, MARGIN_X, MARGIN_TOP + 6.5, {
          font: 'F3',
          sizePt: 14,
          color: [30, 27, 24],
        });
        seasonY = MARGIN_TOP + 12;
      } else {
        const brandLines = wrapText(rawBrand, maxLeftW, 13, false, 'F3').slice(0, 2);
        brandLines.forEach((ln, idx) => {
          pdf.drawText(ln, MARGIN_X, MARGIN_TOP + 5.5 + idx * 5.2, {
            font: 'F3',
            sizePt: 13,
            color: [30, 27, 24],
          });
        });
        seasonY = MARGIN_TOP + 5.5 + Math.max(1, brandLines.length) * 5.2 + 0.5;
      }
    }

    const seasonText = (catalog.brand.seasonLabel || 'WHOLESALE LINE SHEET').toUpperCase();
    const seasonLine = wrapText(seasonText, maxLeftW, 8.5, false, 'F1')[0] ?? seasonText;
    pdf.drawText(seasonLine, MARGIN_X, seasonY, {
      font: 'F1',
      sizePt: 8.5,
      color: [102, 94, 85],
    });
    leftBottom = seasonY + 2.5;

    if (catalog.brand.tagline) {
      const lines = wrapText(catalog.brand.tagline, maxLeftW, 8, false, 'F1');
      lines.slice(0, 2).forEach((ln, idx) => {
        pdf.drawText(ln, MARGIN_X, seasonY + 4.5 + idx * 3.6, {
          font: 'F1',
          sizePt: 8,
          color: [82, 75, 68],
        });
      });
      leftBottom = seasonY + 4.5 + Math.min(2, lines.length) * 3.6;
    }

    const rightX = pageW - MARGIN_X;
    pdf.drawText('WHOLESALE LINE SHEET', rightX, MARGIN_TOP + 4.5, {
      font: 'F2',
      sizePt: 7.5,
      color: [61, 82, 69],
      align: 'right',
    });
    if (catalog.brand.websiteOrPortalUrl) {
      pdf.drawText(catalog.brand.websiteOrPortalUrl.slice(0, 46), rightX, MARGIN_TOP + 9.5, {
        font: 'F1',
        sizePt: 8.5,
        color: [82, 75, 68],
        align: 'right',
      });
    }
    pdf.drawText(`Issued ${issueDate} | ${catalog.brand.currencyCode}`, rightX, MARGIN_TOP + 14.5, {
      font: 'F1',
      sizePt: 8,
      color: [102, 94, 85],
      align: 'right',
    });

    const dividerY = Math.max(leftBottom + 2, MARGIN_TOP + 21);
    pdf.drawLine(MARGIN_X, dividerY, pageW - MARGIN_X, dividerY, [30, 27, 24], 0.5);
    if (theme === 'boutique-grid') {
      pdf.drawLine(MARGIN_X, dividerY + 1.2, pageW - MARGIN_X, dividerY + 1.2, [199, 189, 176], 0.25);
      return dividerY + 6;
    }
    return dividerY + 5;
  }

  const contBrand = wrapText(catalog.brand.brandName || 'Wholesale Catalog', contentW * 0.58, 11, false, 'F3')[0] ?? 'Wholesale Catalog';
  pdf.drawText(contBrand, MARGIN_X, MARGIN_TOP + 4, {
    font: 'F3',
    sizePt: 11,
    color: [30, 27, 24],
  });
  pdf.drawText(
    `${catalog.brand.seasonLabel || 'Wholesale Line Sheet'} | ${catalog.brand.currencyCode}`,
    pageW - MARGIN_X,
    MARGIN_TOP + 4,
    { font: 'F1', sizePt: 8, color: [102, 94, 85], align: 'right' }
  );
  pdf.drawLine(MARGIN_X, MARGIN_TOP + 7, pageW - MARGIN_X, MARGIN_TOP + 7, [226, 219, 208], 0.35);
  return MARGIN_TOP + 11;
}

function drawOrderingBox(
  pdf: PurePdfBuilder,
  catalog: BuyerSafeCatalog,
  startY: number,
  pageW: number
): number {
  const fields = [
    { label: 'OPENING ORDER MINIMUM', value: catalog.brand.openingOrderMinimum },
    { label: 'REORDER MINIMUM', value: catalog.brand.reorderMinimum },
    { label: 'LEAD TIME', value: catalog.brand.leadTime },
    { label: 'PAYMENT PREFERENCE', value: catalog.brand.paymentPreference },
    { label: 'SHIPPING / FREIGHT NOTE', value: catalog.brand.shippingFreightNote },
    { label: 'CONTACT / ORDERING INSTRUCTIONS', value: catalog.brand.contactOrderingInstructions },
  ].filter((f) => f.value.trim().length > 0);

  if (fields.length === 0) return startY;

  const contentW = pageW - MARGIN_X * 2;
  const colW = (contentW - 10) / 3;
  const rowCount = Math.ceil(fields.length / 3);
  const boxH = 12 + rowCount * 14.5;

  pdf.drawRect(MARGIN_X, startY, contentW, boxH, {
    fill: [250, 248, 244],
    stroke: [226, 219, 208],
    lineWidthMm: 0.35,
  });

  // Neutral heading strictly required by Counsel C2-C4
  pdf.drawText('Ordering & Wholesale Information', MARGIN_X + 4, startY + 6.5, {
    font: 'F3',
    sizePt: 10.5,
    color: [30, 27, 24],
  });
  pdf.drawLine(MARGIN_X + 4, startY + 8.8, pageW - MARGIN_X - 4, startY + 8.8, [226, 219, 208], 0.25);

  fields.forEach((f, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const fx = MARGIN_X + 4 + col * (colW + 3);
    const fy = startY + 13.5 + row * 14;

    pdf.drawText(f.label, fx, fy, { font: 'F2', sizePt: 6.5, color: [102, 94, 85] });
    const lines = wrapText(f.value, colW - 2, 7.6);
    lines.slice(0, 2).forEach((ln, lIdx) => {
      pdf.drawText(ln, fx, fy + 3.6 + lIdx * 3.4, { font: 'F1', sizePt: 7.6, color: [30, 27, 24] });
    });
  });

  return startY + boxH;
}

/**
 * STRICT BUYER-SAFE PDF LINE SHEET GENERATOR (C2-C5, C2-C10).
 * Accepts ONLY BuyerSafeCatalog — private COGS, margins, and fees cannot enter this renderer.
 * Zero external runtime dependencies.
 */
export async function generateBuyerPdfBytes(
  catalog: BuyerSafeCatalog,
  options: PdfRenderOptions
): Promise<Uint8Array> {
  const dims = PAGE_DIMS[options.paperSize];
  const pdf = new PurePdfBuilder(dims.widthMm, dims.heightMm);

  const imgNames = new Map<string, string>();
  for (const item of catalog.items) {
    if (item.photoDataUrl) {
      const converted = await ensurePdfCompatibleImage(item.photoDataUrl, 320);
      if (converted) {
        const reg = pdf.registerJpeg(converted.dataUrl);
        if (reg) imgNames.set(item.id, reg.name);
      }
    }
  }
  let logoImgName: string | null = null;
  if (catalog.brand.logoDataUrl) {
    const converted = await ensurePdfCompatibleImage(catalog.brand.logoDataUrl, 360);
    if (converted) logoImgName = pdf.registerJpeg(converted.dataUrl)?.name ?? null;
  }

  const contentW = dims.widthMm - MARGIN_X * 2;
  const maxBodyY = dims.heightMm - MARGIN_BOTTOM - 4;
  const sym = catalog.brand.currencySymbol || '$';

  let pageNum = 1;
  let cursorY = drawPageHeader(pdf, catalog, pageNum, dims.widthMm, logoImgName, options.theme);

  const addNewPage = () => {
    pageNum = pdf.addPage();
    cursorY = drawPageHeader(pdf, catalog, pageNum, dims.widthMm, logoImgName, options.theme);
  };

  const renderMinimalEditorial = (items: readonly BuyerSafeSku[]) => {
    const colGap = 8;
    const rowGap = 6;
    const colW = (contentW - colGap) / 2;
    const cardH = 44;
    const imgSize = 36;

    for (let i = 0; i < items.length; i += 2) {
      if (cursorY + cardH > maxBodyY) addNewPage();
      const pair = [items[i], items[i + 1]].filter(Boolean) as BuyerSafeSku[];
      pair.forEach((item, colIdx) => {
        const x = MARGIN_X + colIdx * (colW + colGap);
        const y = cursorY;

        const im = imgNames.get(item.id);
        if (im) {
          pdf.drawRect(x, y, imgSize, imgSize, {
            fill: [250, 248, 244],
            stroke: [226, 219, 208],
            lineWidthMm: 0.25,
          });
          pdf.drawImageContained(im, x + 0.8, y + 0.8, imgSize - 1.6, imgSize - 1.6, 'center');
        } else {
          drawPlaceholderFrame(pdf, x, y, imgSize, imgSize, item.sku);
        }

        const tx = x + imgSize + 4;
        const tw = colW - imgSize - 4;

        pdf.drawText(item.sku || '-', tx, y + 4, { font: 'F4', sizePt: 7.5, color: [102, 94, 85] });
        const nameLines = wrapText(item.name || 'Untitled Item', tw, 10.5, false, 'F3');
        nameLines.slice(0, 2).forEach((ln, idx) => {
          pdf.drawText(ln, tx, y + 9.5 + idx * 4.2, { font: 'F3', sizePt: 10.5, color: [30, 27, 24] });
        });

        const variantY = y + 9.5 + Math.min(2, nameLines.length) * 4.2;
        if (item.variant) {
          const vLine = wrapText(item.variant, tw, 8, false, 'F1')[0] ?? '';
          pdf.drawText(vLine, tx, variantY, { font: 'F1', sizePt: 8, color: [82, 75, 68] });
        }

        const priceLineY = y + imgSize - 9;
        pdf.drawLine(tx, priceLineY - 3, x + colW, priceLineY - 3, [226, 219, 208], 0.25);

        const wText = `W ${fmtPrice(item.wholesalePrice, sym)}`;
        const msrpText = `MSRP ${fmtPrice(item.msrp, sym)}`;
        const wWidthMm = estimateTextWidthMm(wText, 9.5, 'F5');
        const msrpWidthMm = estimateTextWidthMm(msrpText, 8, 'F4');

        if (wWidthMm + msrpWidthMm + 2.5 <= tw) {
          pdf.drawText(wText, tx, priceLineY + 1.5, {
            font: 'F5',
            sizePt: 9.5,
            color: [30, 27, 24],
          });
          pdf.drawText(msrpText, x + colW, priceLineY + 1.5, {
            font: 'F4',
            sizePt: 8,
            color: [102, 94, 85],
            align: 'right',
          });
          pdf.drawText(`Pack ${item.casePackQty} | MOQ ${item.moq}`, tx, priceLineY + 6.5, {
            font: 'F1',
            sizePt: 7.8,
            color: [82, 75, 68],
          });
        } else {
          const wSize = fitFontSize(wText, tw, 9.0, 6.4, 'F5');
          const mSize = fitFontSize(msrpText, tw, 7.8, 6.0, 'F4');
          pdf.drawText(wText, tx, priceLineY + 0.8, {
            font: 'F5',
            sizePt: wSize,
            color: [30, 27, 24],
          });
          pdf.drawText(msrpText, tx, priceLineY + 4.4, {
            font: 'F4',
            sizePt: mSize,
            color: [102, 94, 85],
          });
          pdf.drawText(`Pack ${item.casePackQty} | MOQ ${item.moq}`, tx, priceLineY + 8.0, {
            font: 'F1',
            sizePt: 7.5,
            color: [82, 75, 68],
          });
        }
      });
      cursorY += cardH + rowGap;
    }
  };

  const renderBoutiqueGrid = (items: readonly BuyerSafeSku[]) => {
    const gap = 5;
    const colW = (contentW - gap * 2) / 3;
    const cardH = 62;
    const imgBoxH = 31;

    for (let i = 0; i < items.length; i += 3) {
      if (cursorY + cardH > maxBodyY) addNewPage();
      const trio = items.slice(i, i + 3);
      trio.forEach((item, colIdx) => {
        const x = MARGIN_X + colIdx * (colW + gap);
        const y = cursorY;

        pdf.drawRect(x, y, colW, cardH, {
          fill: [250, 248, 244],
          stroke: [226, 219, 208],
          lineWidthMm: 0.3,
        });

        const pad = 3;
        const imgW = colW - pad * 2;
        pdf.drawRect(x + pad, y + pad, imgW, imgBoxH, {
          fill: [255, 255, 255],
          stroke: [239, 234, 226],
          lineWidthMm: 0.25,
        });

        const im = imgNames.get(item.id);
        if (im) {
          pdf.drawImageContained(im, x + pad + 1, y + pad + 1, imgW - 2, imgBoxH - 2, 'center');
        } else {
          drawPlaceholderFrame(pdf, x + pad, y + pad, imgW, imgBoxH, item.sku);
        }

        const ty = y + pad + imgBoxH + 4;
        pdf.drawText(item.sku || '-', x + pad, ty, { font: 'F4', sizePt: 6.8, color: [102, 94, 85] });
        const nameLines = wrapText(item.name || 'Untitled', imgW, 9, false, 'F3');
        nameLines.slice(0, 2).forEach((ln, idx) => {
          pdf.drawText(ln, x + pad, ty + 4 + idx * 3.6, { font: 'F3', sizePt: 9, color: [30, 27, 24] });
        });
        if (item.variant) {
          pdf.drawText(wrapText(item.variant, imgW, 7.2, false, 'F1')[0] ?? '', x + pad, ty + 11.2, {
            font: 'F1',
            sizePt: 7.2,
            color: [82, 75, 68],
          });
        }

        const wText = fmtPrice(item.wholesalePrice, sym);
        const rText = `R ${fmtPrice(item.msrp, sym)}`;
        const pmText = `${item.casePackQty}/${item.moq}`;
        const innerW = colW - pad * 2;
        const wWidth = estimateTextWidthMm(wText, 8.5, 'F5');
        const rWidth = estimateTextWidthMm(rText, 7.2, 'F4');
        const pmWidth = estimateTextWidthMm(pmText, 7.2, 'F4');
        const fitsSingleRow =
          pad + wWidth + 2 <= colW / 2 - rWidth / 2 &&
          colW / 2 + rWidth / 2 <= colW - pad - pmWidth - 2;

        if (fitsSingleRow) {
          const bandH = 9.5;
          const bandY = y + cardH - bandH;
          pdf.drawRect(x, bandY, colW, bandH, {
            fill: [239, 234, 226],
            stroke: [226, 219, 208],
            lineWidthMm: 0.25,
          });
          pdf.drawText(wText, x + pad, bandY + 6, {
            font: 'F5',
            sizePt: 8.5,
            color: [30, 27, 24],
          });
          pdf.drawText(rText, x + colW / 2, bandY + 6, {
            font: 'F4',
            sizePt: 7.2,
            color: [82, 75, 68],
            align: 'center',
          });
          pdf.drawText(pmText, x + colW - pad, bandY + 6, {
            font: 'F4',
            sizePt: 7.2,
            color: [82, 75, 68],
            align: 'right',
          });
        } else {
          const bandH = 12;
          const bandY = y + cardH - bandH;
          pdf.drawRect(x, bandY, colW, bandH, {
            fill: [239, 234, 226],
            stroke: [226, 219, 208],
            lineWidthMm: 0.25,
          });
          const pmWidth = estimateTextWidthMm(pmText, 6.8, 'F4');
          const wSize = fitFontSize(wText, Math.max(18, innerW - pmWidth - 2), 8.0, 6.2, 'F5');
          const rSize = fitFontSize(rText, innerW, 7.0, 5.8, 'F4');
          pdf.drawText(wText, x + pad, bandY + 4.8, {
            font: 'F5',
            sizePt: wSize,
            color: [30, 27, 24],
          });
          pdf.drawText(pmText, x + colW - pad, bandY + 4.8, {
            font: 'F4',
            sizePt: 6.8,
            color: [82, 75, 68],
            align: 'right',
          });
          pdf.drawText(rText, x + pad, bandY + 9.6, {
            font: 'F4',
            sizePt: rSize,
            color: [82, 75, 68],
          });
        }
      });
      cursorY += cardH + gap;
    }
  };

  const renderCompactTable = (items: readonly BuyerSafeSku[]) => {
    const colWidths = {
      photo: 14,
      sku: 25,
      product: contentW - (14 + 25 + 22 + 19 + 20 + 20),
      wholesale: 22,
      msrp: 19,
      packMoq: 20,
      orderQty: 20,
    };
    const rowH = 14.5;

    const drawTableHeader = () => {
      pdf.drawRect(MARGIN_X, cursorY, contentW, 7.5, { fill: [43, 37, 32] });
      let cx = MARGIN_X;
      pdf.drawText('PHOTO', cx + colWidths.photo / 2, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
        align: 'center',
      });
      cx += colWidths.photo;
      pdf.drawText('SKU', cx + 1.5, cursorY + 5, { font: 'F2', sizePt: 7, color: [250, 248, 244] });
      cx += colWidths.sku;
      pdf.drawText('PRODUCT & VARIANT', cx + 1.5, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
      });
      cx += colWidths.product;
      pdf.drawText('WHOLESALE', cx + colWidths.wholesale - 1.5, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
        align: 'right',
      });
      cx += colWidths.wholesale;
      pdf.drawText('MSRP', cx + colWidths.msrp - 1.5, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
        align: 'right',
      });
      cx += colWidths.msrp;
      pdf.drawText('PACK/MOQ', cx + colWidths.packMoq / 2, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
        align: 'center',
      });
      cx += colWidths.packMoq;
      pdf.drawText('ORDER QTY', cx + colWidths.orderQty / 2, cursorY + 5, {
        font: 'F2',
        sizePt: 7,
        color: [250, 248, 244],
        align: 'center',
      });
      cursorY += 7.5;
    };

    drawTableHeader();

    items.forEach((item, idx) => {
      if (cursorY + rowH > maxBodyY) {
        addNewPage();
        drawTableHeader();
      }
      if (idx % 2 === 1) {
        pdf.drawRect(MARGIN_X, cursorY, contentW, rowH, { fill: [250, 248, 244] });
      }
      pdf.drawLine(MARGIN_X, cursorY + rowH, MARGIN_X + contentW, cursorY + rowH, [226, 219, 208], 0.2);

      let cx = MARGIN_X;
      const im = imgNames.get(item.id);
      if (im) {
        pdf.drawImageContained(im, cx + 1.5, cursorY + 1.7, 11, 11, 'center');
      } else {
        drawPlaceholderFrame(pdf, cx + 1.5, cursorY + 1.7, 11, 11, item.sku);
      }
      cx += colWidths.photo;

      pdf.drawText((item.sku || '-').slice(0, 14), cx + 1.5, cursorY + 8, {
        font: 'F4',
        sizePt: 7.5,
        color: [82, 75, 68],
      });
      cx += colWidths.sku;

      pdf.drawText(wrapText(item.name || 'Untitled', colWidths.product - 3, 8.5)[0] ?? '', cx + 1.5, cursorY + 6.2, {
        font: 'F2',
        sizePt: 8.5,
        color: [30, 27, 24],
      });
      if (item.variant) {
        pdf.drawText(wrapText(item.variant, colWidths.product - 3, 7.2)[0] ?? '', cx + 1.5, cursorY + 10.8, {
          font: 'F1',
          sizePt: 7.2,
          color: [102, 94, 85],
        });
      }
      cx += colWidths.product;

      const tblW = fmtPrice(item.wholesalePrice, sym);
      pdf.drawText(tblW, cx + colWidths.wholesale - 1.5, cursorY + 8, {
        font: 'F5',
        sizePt: fitFontSize(tblW, colWidths.wholesale - 2.5, 8.8, 5.8, 'F5'),
        color: [30, 27, 24],
        align: 'right',
      });
      cx += colWidths.wholesale;

      const tblMsrp = fmtPrice(item.msrp, sym);
      pdf.drawText(tblMsrp, cx + colWidths.msrp - 1.5, cursorY + 8, {
        font: 'F4',
        sizePt: fitFontSize(tblMsrp, colWidths.msrp - 2.5, 8, 5.5, 'F4'),
        color: [82, 75, 68],
        align: 'right',
      });
      cx += colWidths.msrp;

      pdf.drawText(`${item.casePackQty} / ${item.moq}`, cx + colWidths.packMoq / 2, cursorY + 8, {
        font: 'F4',
        sizePt: 8,
        color: [82, 75, 68],
        align: 'center',
      });
      cx += colWidths.packMoq;

      pdf.drawRect(cx + 3, cursorY + 4.2, 14, 6, {
        fill: [255, 255, 255],
        stroke: [148, 138, 126],
        lineWidthMm: 0.3,
      });

      cursorY += rowH;
    });
  };

  if (catalog.items.length === 0) {
    pdf.drawText('No active SKUs selected for this line sheet.', MARGIN_X, cursorY + 10, {
      font: 'F1',
      sizePt: 10,
      color: [102, 94, 85],
    });
    cursorY += 18;
  } else if (options.theme === 'boutique-grid') {
    renderBoutiqueGrid(catalog.items);
  } else if (options.theme === 'compact-table') {
    renderCompactTable(catalog.items);
  } else {
    renderMinimalEditorial(catalog.items);
  }

  if (cursorY + 44 > maxBodyY) {
    addNewPage();
  }
  drawOrderingBox(pdf, catalog, cursorY + 2, dims.widthMm);

  // Page footers on every page
  const totalPages = pdf.pageCount;
  const footerY = dims.heightMm - 8;
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.drawLine(MARGIN_X, footerY - 4, dims.widthMm - MARGIN_X, footerY - 4, [226, 219, 208], 0.25);
    pdf.drawText(
      catalog.attributionFooter ? catalog.attributionFooter : catalog.brand.brandName || '',
      MARGIN_X,
      footerY,
      { font: 'F1', sizePt: 7.5, color: [102, 94, 85] }
    );
    pdf.drawText(`Page ${p} of ${totalPages}`, dims.widthMm - MARGIN_X, footerY, {
      font: 'F1',
      sizePt: 7.5,
      color: [102, 94, 85],
      align: 'right',
    });
  }

  return pdf.buildBytes();
}

export async function renderBuyerLineSheetPdf(
  catalog: BuyerSafeCatalog,
  options: PdfRenderOptions
): Promise<{ save: (filename: string) => void; bytes: Uint8Array }> {
  const bytes = await generateBuyerPdfBytes(catalog, options);
  return {
    bytes,
    save: (filename: string) => {
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
}
