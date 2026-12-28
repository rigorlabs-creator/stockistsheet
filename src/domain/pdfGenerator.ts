import { jsPDF } from 'jspdf';
import type { BuyerSafeCatalog, BuyerSafeSku, PaperSize, PdfThemeId } from './types';
import { ensurePdfCompatibleImage } from '../assets/sampleProductSvgs';

export interface PdfRenderOptions {
  theme: PdfThemeId;
  paperSize: PaperSize;
}

const PAGE_DIMS: Record<PaperSize, { width: number; height: number; format: [number, number] }> = {
  letter: { width: 215.9, height: 279.4, format: [215.9, 279.4] },
  a4: { width: 210, height: 297, format: [210, 297] },
};

const MARGIN_X = 14;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 16;

function fmtPrice(val: number, symbol: string): string {
  return `${symbol}${val.toFixed(2)}`;
}

function drawPlaceholderFrame(doc: jsPDF, x: number, y: number, w: number, h: number, sku: string) {
  doc.setFillColor(250, 248, 244);
  doc.setDrawColor(226, 219, 208);
  doc.setLineWidth(0.3);
  doc.rect(x, y, w, h, 'FD');
  doc.setTextColor(102, 94, 85);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  const label = (sku || 'SKU').slice(0, 12);
  doc.text(label, x + w / 2, y + h / 2 + 1, { align: 'center' });
}

function drawPageHeader(
  doc: jsPDF,
  catalog: BuyerSafeCatalog,
  pageNum: number,
  pageWidth: number,
  logoImg: { dataUrl: string; format: 'PNG' | 'JPEG' } | null,
  theme: PdfThemeId
): number {
  const contentW = pageWidth - MARGIN_X * 2;
  const issueDate = new Date(catalog.exportedAtIso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  if (pageNum === 1) {
    let leftBottom = MARGIN_TOP + 16;
    if (logoImg) {
      try {
        doc.addImage(logoImg.dataUrl, logoImg.format, MARGIN_X, MARGIN_TOP, 34, 11);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(102, 94, 85);
        doc.text(
          (catalog.brand.seasonLabel || 'WHOLESALE LINE SHEET').toUpperCase(),
          MARGIN_X,
          MARGIN_TOP + 15.5
        );
        leftBottom = MARGIN_TOP + 18;
      } catch {
        doc.setFont('times', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(30, 27, 24);
        doc.text(catalog.brand.brandName || 'Wholesale Catalog', MARGIN_X, MARGIN_TOP + 7);
      }
    } else {
      doc.setFont('times', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(30, 27, 24);
      doc.text(catalog.brand.brandName || 'Wholesale Catalog', MARGIN_X, MARGIN_TOP + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(102, 94, 85);
      doc.text(
        (catalog.brand.seasonLabel || 'WHOLESALE LINE SHEET').toUpperCase(),
        MARGIN_X,
        MARGIN_TOP + 13
      );
      if (catalog.brand.tagline) {
        doc.setFontSize(8);
        doc.setTextColor(82, 75, 68);
        const taglineLines = doc.splitTextToSize(catalog.brand.tagline, contentW * 0.62);
        doc.text(taglineLines.slice(0, 2), MARGIN_X, MARGIN_TOP + 17.5);
        leftBottom = MARGIN_TOP + 17.5 + Math.min(2, taglineLines.length) * 3.6;
      }
    }

    const rightX = pageWidth - MARGIN_X;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(61, 82, 69);
    doc.text('WHOLESALE LINE SHEET', rightX, MARGIN_TOP + 4.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 75, 68);
    if (catalog.brand.websiteOrPortalUrl) {
      doc.text(catalog.brand.websiteOrPortalUrl.slice(0, 46), rightX, MARGIN_TOP + 9.5, {
        align: 'right',
      });
    }
    doc.setTextColor(102, 94, 85);
    doc.text(`Issued ${issueDate} · ${catalog.brand.currencyCode}`, rightX, MARGIN_TOP + 14.5, {
      align: 'right',
    });

    const dividerY = Math.max(leftBottom + 2, MARGIN_TOP + 21);
    doc.setDrawColor(30, 27, 24);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, dividerY, pageWidth - MARGIN_X, dividerY);
    if (theme === 'boutique-grid') {
      doc.setDrawColor(199, 189, 176);
      doc.setLineWidth(0.25);
      doc.line(MARGIN_X, dividerY + 1.2, pageWidth - MARGIN_X, dividerY + 1.2);
      return dividerY + 6;
    }
    return dividerY + 5;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 27, 24);
  doc.text(catalog.brand.brandName || 'Wholesale Catalog', MARGIN_X, MARGIN_TOP + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(102, 94, 85);
  doc.text(
    `${catalog.brand.seasonLabel || 'Wholesale Line Sheet'} · ${catalog.brand.currencyCode}`,
    pageWidth - MARGIN_X,
    MARGIN_TOP + 4,
    { align: 'right' }
  );

  doc.setDrawColor(226, 219, 208);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, MARGIN_TOP + 7, pageWidth - MARGIN_X, MARGIN_TOP + 7);
  return MARGIN_TOP + 11;
}

function drawOrderingBox(
  doc: jsPDF,
  catalog: BuyerSafeCatalog,
  startY: number,
  pageWidth: number
): number {
  const fields: Array<{ label: string; value: string }> = [
    { label: 'OPENING ORDER MINIMUM', value: catalog.brand.openingOrderMinimum },
    { label: 'REORDER MINIMUM', value: catalog.brand.reorderMinimum },
    { label: 'LEAD TIME', value: catalog.brand.leadTime },
    { label: 'PAYMENT PREFERENCE', value: catalog.brand.paymentPreference },
    { label: 'SHIPPING / FREIGHT NOTE', value: catalog.brand.shippingFreightNote },
    { label: 'CONTACT / ORDERING INSTRUCTIONS', value: catalog.brand.contactOrderingInstructions },
  ].filter((f) => f.value.trim().length > 0);

  if (fields.length === 0) return startY;

  const contentW = pageWidth - MARGIN_X * 2;
  const colW = (contentW - 10) / 3;
  const rowCount = Math.ceil(fields.length / 3);
  const boxH = 12 + rowCount * 14.5;

  doc.setFillColor(250, 248, 244);
  doc.setDrawColor(226, 219, 208);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, startY, contentW, boxH, 1.2, 1.2, 'FD');

  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 27, 24);
  doc.text('Ordering & Wholesale Information', MARGIN_X + 4, startY + 6.5);

  doc.setDrawColor(226, 219, 208);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X + 4, startY + 8.8, pageWidth - MARGIN_X - 4, startY + 8.8);

  fields.forEach((f, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const fx = MARGIN_X + 4 + col * (colW + 3);
    const fy = startY + 13.5 + row * 14;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(102, 94, 85);
    doc.text(f.label, fx, fy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(30, 27, 24);
    const wrapped = doc.splitTextToSize(f.value, colW - 2);
    doc.text(wrapped.slice(0, 2), fx, fy + 3.6);
  });

  return startY + boxH;
}

function drawPageFooters(doc: jsPDF, catalog: BuyerSafeCatalog, pageWidth: number, pageHeight: number) {
  const totalPages = doc.getNumberOfPages();
  const footerY = pageHeight - 8;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 219, 208);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, footerY - 4, pageWidth - MARGIN_X, footerY - 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(102, 94, 85);

    if (catalog.attributionFooter) {
      doc.text(catalog.attributionFooter, MARGIN_X, footerY);
    } else {
      doc.text(catalog.brand.brandName || '', MARGIN_X, footerY);
    }

    doc.text(`Page ${p} of ${totalPages}`, pageWidth - MARGIN_X, footerY, { align: 'right' });
  }
}

export async function renderBuyerLineSheetPdf(
  catalog: BuyerSafeCatalog,
  options: PdfRenderOptions
): Promise<jsPDF> {
  const dims = PAGE_DIMS[options.paperSize];
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: dims.format,
    compress: false,
  });

  const rasterPhotos = new Map<string, { dataUrl: string; format: 'PNG' | 'JPEG' }>();
  for (const item of catalog.items) {
    if (item.photoDataUrl) {
      const converted = await ensurePdfCompatibleImage(item.photoDataUrl, 320);
      if (converted) rasterPhotos.set(item.id, converted);
    }
  }
  const logoImg = catalog.brand.logoDataUrl
    ? await ensurePdfCompatibleImage(catalog.brand.logoDataUrl, 360)
    : null;

  const contentW = dims.width - MARGIN_X * 2;
  const maxBodyY = dims.height - MARGIN_BOTTOM - 4;
  const sym = catalog.brand.currencySymbol || '$';

  let pageNum = 1;
  let cursorY = drawPageHeader(doc, catalog, pageNum, dims.width, logoImg, options.theme);

  const addNewPage = () => {
    doc.addPage(dims.format, 'portrait');
    pageNum += 1;
    cursorY = drawPageHeader(doc, catalog, pageNum, dims.width, logoImg, options.theme);
  };

  const renderMinimalEditorial = (items: readonly BuyerSafeSku[]) => {
    const colGap = 8;
    const rowGap = 6;
    const colW = (contentW - colGap) / 2;
    const cardH = 44;
    const imgSize = 36;

    for (let i = 0; i < items.length; i += 2) {
      if (cursorY + cardH > maxBodyY) {
        addNewPage();
      }
      const pair = [items[i], items[i + 1]].filter(Boolean) as BuyerSafeSku[];
      pair.forEach((item, colIdx) => {
        const x = MARGIN_X + colIdx * (colW + colGap);
        const y = cursorY;

        const img = rasterPhotos.get(item.id);
        if (img) {
          doc.setFillColor(250, 248, 244);
          doc.setDrawColor(226, 219, 208);
          doc.setLineWidth(0.25);
          doc.rect(x, y, imgSize, imgSize, 'FD');
          try {
            doc.addImage(img.dataUrl, img.format, x + 0.8, y + 0.8, imgSize - 1.6, imgSize - 1.6);
          } catch {
            drawPlaceholderFrame(doc, x, y, imgSize, imgSize, item.sku);
          }
        } else {
          drawPlaceholderFrame(doc, x, y, imgSize, imgSize, item.sku);
        }

        const tx = x + imgSize + 4;
        const tw = colW - imgSize - 4;

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(102, 94, 85);
        doc.text(item.sku || '—', tx, y + 4);

        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(30, 27, 24);
        const nameLines = doc.splitTextToSize(item.name || 'Untitled Item', tw);
        doc.text(nameLines.slice(0, 2), tx, y + 9.5);

        const variantY = y + 9.5 + Math.min(2, nameLines.length) * 4.2;
        if (item.variant) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(82, 75, 68);
          const vLines = doc.splitTextToSize(item.variant, tw);
          doc.text(vLines[0] ?? '', tx, variantY);
        }

        const priceLineY = y + imgSize - 9;
        doc.setDrawColor(226, 219, 208);
        doc.setLineWidth(0.25);
        doc.line(tx, priceLineY - 3, x + colW, priceLineY - 3);

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 27, 24);
        doc.text(`W ${fmtPrice(item.wholesalePrice, sym)}`, tx, priceLineY + 1.5);

        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(102, 94, 85);
        doc.text(`MSRP ${fmtPrice(item.msrp, sym)}`, x + colW, priceLineY + 1.5, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(82, 75, 68);
        doc.text(`Pack ${item.casePackQty} · MOQ ${item.moq}`, tx, priceLineY + 6.5);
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
      if (cursorY + cardH > maxBodyY) {
        addNewPage();
      }
      const trio = items.slice(i, i + 3);
      trio.forEach((item, colIdx) => {
        const x = MARGIN_X + colIdx * (colW + gap);
        const y = cursorY;

        doc.setFillColor(250, 248, 244);
        doc.setDrawColor(226, 219, 208);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, y, colW, cardH, 1, 1, 'FD');

        const pad = 3;
        const imgW = colW - pad * 2;
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(239, 234, 226);
        doc.rect(x + pad, y + pad, imgW, imgBoxH, 'FD');

        const img = rasterPhotos.get(item.id);
        if (img) {
          const drawSize = Math.min(imgW - 2, imgBoxH - 2);
          const ix = x + pad + (imgW - drawSize) / 2;
          const iy = y + pad + (imgBoxH - drawSize) / 2;
          try {
            doc.addImage(img.dataUrl, img.format, ix, iy, drawSize, drawSize);
          } catch {
            drawPlaceholderFrame(doc, x + pad, y + pad, imgW, imgBoxH, item.sku);
          }
        } else {
          drawPlaceholderFrame(doc, x + pad, y + pad, imgW, imgBoxH, item.sku);
        }

        const ty = y + pad + imgBoxH + 4;
        doc.setFont('courier', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(102, 94, 85);
        doc.text(item.sku || '—', x + pad, ty);

        doc.setFont('times', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(30, 27, 24);
        const nameLines = doc.splitTextToSize(item.name || 'Untitled', imgW);
        doc.text(nameLines.slice(0, 2), x + pad, ty + 4.2);

        if (item.variant) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.2);
          doc.setTextColor(82, 75, 68);
          doc.text(doc.splitTextToSize(item.variant, imgW)[0] ?? '', x + pad, ty + 11.8);
        }

        const bandH = 9.5;
        const bandY = y + cardH - bandH;
        doc.setFillColor(239, 234, 226);
        doc.setDrawColor(226, 219, 208);
        doc.rect(x, bandY, colW, bandH, 'FD');

        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 27, 24);
        doc.text(fmtPrice(item.wholesalePrice, sym), x + pad, bandY + 6);

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(82, 75, 68);
        doc.text(`R ${fmtPrice(item.msrp, sym)}`, x + colW / 2, bandY + 6, { align: 'center' });
        doc.text(`${item.casePackQty}/${item.moq}`, x + colW - pad, bandY + 6, { align: 'right' });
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
      doc.setFillColor(43, 37, 32);
      doc.rect(MARGIN_X, cursorY, contentW, 7.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(250, 248, 244);

      let cx = MARGIN_X;
      doc.text('PHOTO', cx + colWidths.photo / 2, cursorY + 5, { align: 'center' });
      cx += colWidths.photo;
      doc.text('SKU', cx + 1.5, cursorY + 5);
      cx += colWidths.sku;
      doc.text('PRODUCT & VARIANT', cx + 1.5, cursorY + 5);
      cx += colWidths.product;
      doc.text('WHOLESALE', cx + colWidths.wholesale - 1.5, cursorY + 5, { align: 'right' });
      cx += colWidths.wholesale;
      doc.text('MSRP', cx + colWidths.msrp - 1.5, cursorY + 5, { align: 'right' });
      cx += colWidths.msrp;
      doc.text('PACK/MOQ', cx + colWidths.packMoq / 2, cursorY + 5, { align: 'center' });
      cx += colWidths.packMoq;
      doc.text('ORDER QTY', cx + colWidths.orderQty / 2, cursorY + 5, { align: 'center' });

      cursorY += 7.5;
    };

    drawTableHeader();

    items.forEach((item, idx) => {
      if (cursorY + rowH > maxBodyY) {
        addNewPage();
        drawTableHeader();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(250, 248, 244);
        doc.rect(MARGIN_X, cursorY, contentW, rowH, 'F');
      }

      doc.setDrawColor(226, 219, 208);
      doc.setLineWidth(0.2);
      doc.line(MARGIN_X, cursorY + rowH, MARGIN_X + contentW, cursorY + rowH);

      let cx = MARGIN_X;
      const img = rasterPhotos.get(item.id);
      if (img) {
        try {
          doc.addImage(img.dataUrl, img.format, cx + 1.5, cursorY + 1.7, 11, 11);
        } catch {
          drawPlaceholderFrame(doc, cx + 1.5, cursorY + 1.7, 11, 11, item.sku);
        }
      } else {
        drawPlaceholderFrame(doc, cx + 1.5, cursorY + 1.7, 11, 11, item.sku);
      }
      cx += colWidths.photo;

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(82, 75, 68);
      doc.text((item.sku || '—').slice(0, 14), cx + 1.5, cursorY + 8);
      cx += colWidths.sku;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 27, 24);
      doc.text(doc.splitTextToSize(item.name || 'Untitled', colWidths.product - 3)[0] ?? '', cx + 1.5, cursorY + 6.2);
      if (item.variant) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(102, 94, 85);
        doc.text(doc.splitTextToSize(item.variant, colWidths.product - 3)[0] ?? '', cx + 1.5, cursorY + 10.8);
      }
      cx += colWidths.product;

      doc.setFont('courier', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(30, 27, 24);
      doc.text(fmtPrice(item.wholesalePrice, sym), cx + colWidths.wholesale - 1.5, cursorY + 8, {
        align: 'right',
      });
      cx += colWidths.wholesale;

      doc.setFont('courier', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(82, 75, 68);
      doc.text(fmtPrice(item.msrp, sym), cx + colWidths.msrp - 1.5, cursorY + 8, { align: 'right' });
      cx += colWidths.msrp;

      doc.text(`${item.casePackQty} / ${item.moq}`, cx + colWidths.packMoq / 2, cursorY + 8, {
        align: 'center',
      });
      cx += colWidths.packMoq;

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(148, 138, 126);
      doc.setLineWidth(0.3);
      doc.rect(cx + 3, cursorY + 4.2, 14, 6, 'FD');

      cursorY += rowH;
    });
  };

  if (catalog.items.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(102, 94, 85);
    doc.text('No active SKUs selected for this line sheet.', MARGIN_X, cursorY + 10);
    cursorY += 18;
  } else if (options.theme === 'boutique-grid') {
    renderBoutiqueGrid(catalog.items);
  } else if (options.theme === 'compact-table') {
    renderCompactTable(catalog.items);
  } else {
    renderMinimalEditorial(catalog.items);
  }

  const neededOrderingH = 44;
  if (cursorY + neededOrderingH > maxBodyY) {
    addNewPage();
  }
  drawOrderingBox(doc, catalog, cursorY + 2, dims.width);

  drawPageFooters(doc, catalog, dims.width, dims.height);

  return doc;
}

export async function generateBuyerPdfBytes(
  catalog: BuyerSafeCatalog,
  options: PdfRenderOptions
): Promise<Uint8Array> {
  const doc = await renderBuyerLineSheetPdf(catalog, options);
  const arrayBuf = doc.output('arraybuffer');
  return new Uint8Array(arrayBuf);
}
