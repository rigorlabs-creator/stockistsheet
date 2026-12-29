import type { BuyerSafeCatalog, BuyerSafeSku, PaperSize, PdfThemeId } from '../domain/types';

/**
 * STRICT BUYER-SAFE PREVIEW RENDERER (C2-C5).
 * Accepts ONLY BuyerSafeCatalog. NEVER imports InternalSku, COGS, fees, or margins.
 */

export function escHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtMoney(n: number, sym: string): string {
  return `${sym}${n.toFixed(2)}`;
}

function paginateItems(items: readonly BuyerSafeSku[], theme: PdfThemeId): BuyerSafeSku[][] {
  if (items.length === 0) return [[]];
  const firstCap = theme === 'compact-table' ? 10 : 6;
  const nextCap = theme === 'compact-table' ? 14 : theme === 'boutique-grid' ? 9 : 8;
  const pages: BuyerSafeSku[][] = [items.slice(0, firstCap)];
  let idx = firstCap;
  while (idx < items.length) {
    pages.push(items.slice(idx, idx + nextCap));
    idx += nextCap;
  }
  return pages;
}

function renderOrderingBox(catalog: BuyerSafeCatalog): string {
  const fields = [
    { label: 'Opening Order Minimum', value: catalog.brand.openingOrderMinimum },
    { label: 'Reorder Minimum', value: catalog.brand.reorderMinimum },
    { label: 'Lead Time', value: catalog.brand.leadTime },
    { label: 'Payment Preference', value: catalog.brand.paymentPreference },
    { label: 'Shipping / Freight Note', value: catalog.brand.shippingFreightNote },
    { label: 'Contact / Ordering Instructions', value: catalog.brand.contactOrderingInstructions },
  ].filter((f) => f.value.trim().length > 0);

  if (fields.length === 0) return '';

  return `<section class="pdf-ordering-box">
    <h3>Ordering &amp; Wholesale Information</h3>
    <div class="pdf-ordering-grid">
      ${fields
        .map(
          (f) => `<div>
            <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#665E55;">${escHtml(f.label)}</div>
            <div style="font-size:10px;line-height:1.35;color:#1E1B18;margin-top:2px;">${escHtml(f.value)}</div>
          </div>`
        )
        .join('')}
    </div>
  </section>`;
}

export function renderBuyerLineSheetHtml(
  catalog: BuyerSafeCatalog,
  theme: PdfThemeId,
  paperSize: PaperSize,
  proPreviewRibbon: string | null
): string {
  const pages = paginateItems(catalog.items, theme);
  const sym = catalog.brand.currencySymbol || '$';
  const paperLabel = paperSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)';
  const issueDate = new Date(catalog.exportedAtIso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const ribbonHtml = proPreviewRibbon
    ? `<div class="pro-preview-ribbon notice-brass row-between" style="margin-bottom:12px;">
        <span class="pro-preview-screen-msg">${escHtml(proPreviewRibbon)}</span>
        <span class="pro-preview-print-msg">PRO PREVIEW — UPGRADE TO EXPORT UNBRANDED</span>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-pro-modal">Unlock Pro ($29)</button>
      </div>`
    : '';

  const pagesHtml = pages
    .map((pageItems, idx) => {
      const pageNum = idx + 1;
      const isLast = pageNum === pages.length;

      const headerHtml =
        pageNum === 1
          ? `<header class="pdf-header ${theme === 'boutique-grid' ? 'double-rule' : ''}">
              <div style="max-width:65%;">
                ${
                  catalog.brand.logoDataUrl
                    ? `<img src="${escHtml(catalog.brand.logoDataUrl)}" alt="${escHtml(catalog.brand.brandName)}" style="max-height:40px;max-width:160px;object-fit:contain;margin-bottom:4px;" />`
                    : `<h2 class="font-serif" style="margin:0;font-size:20px;font-weight:600;line-height:1.15;">${escHtml(catalog.brand.brandName || 'Wholesale Catalog')}</h2>`
                }
                <div style="font-size:9.5px;text-transform:uppercase;letter-spacing:0.1em;color:#665E55;margin-top:3px;">${escHtml(catalog.brand.seasonLabel || 'Wholesale Line Sheet')}</div>
                ${
                  catalog.brand.tagline
                    ? `<p style="margin:4px 0 0;font-size:10px;line-height:1.35;color:#524B44;">${escHtml(catalog.brand.tagline)}</p>`
                    : ''
                }
              </div>
              <div style="text-align:right;">
                <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#3D5245;">Wholesale Line Sheet</div>
                ${
                  catalog.brand.websiteOrPortalUrl
                    ? `<div style="font-size:9.5px;color:#524B44;margin-top:2px;word-break:break-all;">${escHtml(catalog.brand.websiteOrPortalUrl)}</div>`
                    : ''
                }
                <div style="font-size:9px;color:#665E55;margin-top:2px;">Issued ${escHtml(issueDate)} · ${escHtml(catalog.brand.currencyCode)}</div>
              </div>
            </header>`
          : `<header style="display:flex;justify-content:space-between;border-bottom:1px solid #E2DBD0;padding-bottom:6px;margin-bottom:12px;">
              <span class="font-serif" style="font-size:12px;font-weight:600;">${escHtml(catalog.brand.brandName || 'Wholesale Catalog')}</span>
              <span style="font-size:9px;color:#665E55;">${escHtml(catalog.brand.seasonLabel || 'Wholesale Line Sheet')} · ${escHtml(catalog.brand.currencyCode)}</span>
            </header>`;

      let bodyHtml = '';
      if (pageItems.length === 0) {
        bodyHtml = `<div style="border:1px dashed #C7BDB0;background:#FAF8F4;border-radius:6px;padding:36px 16px;text-align:center;font-size:12px;color:#665E55;">
          Your wholesale catalog is empty. Add a SKU or load the sample catalog to preview your buyer-safe line sheet.
        </div>`;
      } else if (theme === 'minimal-editorial') {
        bodyHtml = `<div class="pdf-grid-minimal">
          ${pageItems
            .map(
              (item) => `<div class="pdf-card-minimal">
                <div class="pdf-thumb">
                  ${
                    item.photoDataUrl
                      ? `<img src="${escHtml(item.photoDataUrl)}" alt="${escHtml(item.name)}" />`
                      : `<span class="font-mono" style="font-size:9px;color:#665E55;padding:4px;text-align:center;">${escHtml(item.sku || 'SKU')}</span>`
                  }
                </div>
                <div style="min-width:0;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div class="font-mono" style="font-size:9px;letter-spacing:0.06em;color:#665E55;text-transform:uppercase;">${escHtml(item.sku || '—')}</div>
                    <div class="font-serif" style="font-size:12.5px;font-weight:600;line-height:1.2;margin-top:2px;">${escHtml(item.name || 'Untitled Item')}</div>
                    ${item.variant ? `<div style="font-size:10px;color:#524B44;margin-top:2px;">${escHtml(item.variant)}</div>` : ''}
                  </div>
                  <div style="margin-top:7px;padding-top:5px;border-top:1px solid #E2DBD0;">
                    <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">
                      <span class="font-mono" style="font-size:11.5px;font-weight:600;">W ${escHtml(fmtMoney(item.wholesalePrice, sym))}</span>
                      <span class="font-mono" style="font-size:9.5px;color:#665E55;">MSRP ${escHtml(fmtMoney(item.msrp, sym))}</span>
                    </div>
                    <div style="font-size:9.5px;color:#524B44;margin-top:2px;">Pack ${item.casePackQty} · MOQ ${item.moq}</div>
                  </div>
                </div>
              </div>`
            )
            .join('')}
        </div>`;
      } else if (theme === 'boutique-grid') {
        bodyHtml = `<div class="pdf-grid-boutique">
          ${pageItems
            .map(
              (item) => `<div class="pdf-card-boutique">
                <div style="padding:8px;">
                  <div class="pdf-card-boutique-img">
                    ${
                      item.photoDataUrl
                        ? `<img src="${escHtml(item.photoDataUrl)}" alt="${escHtml(item.name)}" />`
                        : `<span class="font-mono" style="font-size:9px;color:#665E55;">${escHtml(item.sku || 'SKU')}</span>`
                    }
                  </div>
                  <div style="margin-top:6px;">
                    <div class="font-mono" style="font-size:8.5px;color:#665E55;">${escHtml(item.sku || '—')}</div>
                    <div class="font-serif" style="font-size:11px;font-weight:600;line-height:1.2;margin-top:2px;">${escHtml(item.name || 'Untitled Item')}</div>
                    ${item.variant ? `<div style="font-size:9px;color:#524B44;margin-top:2px;">${escHtml(item.variant)}</div>` : ''}
                  </div>
                </div>
                <div class="pdf-card-boutique-bar">
                  <strong style="color:#1E1B18;">${escHtml(fmtMoney(item.wholesalePrice, sym))}</strong>
                  <span style="color:#524B44;">R ${escHtml(fmtMoney(item.msrp, sym))}</span>
                  <span style="color:#524B44;">${item.casePackQty}/${item.moq}</span>
                </div>
              </div>`
            )
            .join('')}
        </div>`;
      } else {
        bodyHtml = `<div style="overflow-x:auto;">
          <table class="pdf-table">
            <thead>
              <tr>
                <th style="text-align:center;width:36px;">Photo</th>
                <th>SKU</th>
                <th>Product &amp; Variant</th>
                <th style="text-align:right;">Wholesale</th>
                <th style="text-align:right;">MSRP</th>
                <th style="text-align:center;">Pack/MOQ</th>
                <th style="text-align:center;">Order Qty</th>
              </tr>
            </thead>
            <tbody>
              ${pageItems
                .map(
                  (item) => `<tr>
                    <td style="text-align:center;">
                      <div style="width:28px;height:28px;margin:0 auto;border:1px solid #E2DBD0;background:#fff;border-radius:2px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
                        ${
                          item.photoDataUrl
                            ? `<img src="${escHtml(item.photoDataUrl)}" alt="${escHtml(item.name)}" style="width:100%;height:100%;object-fit:contain;" />`
                            : '<span style="font-size:8px;color:#665E55;">—</span>'
                        }
                      </div>
                    </td>
                    <td class="font-mono" style="white-space:nowrap;color:#524B44;">${escHtml(item.sku || '—')}</td>
                    <td>
                      <div style="font-weight:600;color:#1E1B18;">${escHtml(item.name || 'Untitled Item')}</div>
                      ${item.variant ? `<div style="font-size:8.5px;color:#665E55;">${escHtml(item.variant)}</div>` : ''}
                    </td>
                    <td class="font-mono" style="text-align:right;font-weight:600;">${escHtml(fmtMoney(item.wholesalePrice, sym))}</td>
                    <td class="font-mono" style="text-align:right;color:#524B44;">${escHtml(fmtMoney(item.msrp, sym))}</td>
                    <td class="font-mono" style="text-align:center;color:#524B44;">${item.casePackQty} / ${item.moq}</td>
                    <td style="text-align:center;"><span class="write-in-box"></span></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`;
      }

      return `<div style="margin-bottom:18px;">
        <div class="page-meta-bar row-between font-mono" style="font-size:11px;color:#665E55;margin-bottom:6px;">
          <span>Page ${pageNum} of ${pages.length} — ${escHtml(paperLabel)}</span>
          <span>${catalog.items.length} Buyer SKUs</span>
        </div>
        <article class="pdf-sheet">
          <div>
            ${headerHtml}
            ${bodyHtml}
            ${isLast ? renderOrderingBox(catalog) : ''}
          </div>
          <footer class="pdf-footer">
            <span>${escHtml(catalog.attributionFooter ? catalog.attributionFooter : catalog.brand.brandName)}</span>
            <span class="font-mono">Page ${pageNum} of ${pages.length}</span>
          </footer>
        </article>
      </div>`;
    })
    .join('');

  return `<div class="buyer-preview-root" data-unpaid-pro-preview="${proPreviewRibbon ? 'true' : 'false'}">${ribbonHtml}${pagesHtml}</div>`;
}
