import React from 'react';
import type { BuyerSafeCatalog, BuyerSafeSku, PaperSize, PdfThemeId } from '../domain/types';

interface BuyerLineSheetDocumentProps {
  catalog: BuyerSafeCatalog;
  theme: PdfThemeId;
  paperSize: PaperSize;
  proPreviewRibbon?: string | null;
  onUnlockPro?: () => void;
}

function fmtMoney(n: number, sym: string): string {
  return `${sym}${n.toFixed(2)}`;
}

function paginateItems(items: readonly BuyerSafeSku[], theme: PdfThemeId): BuyerSafeSku[][] {
  if (items.length === 0) return [[]];
  const firstCap = theme === 'compact-table' ? 10 : theme === 'boutique-grid' ? 6 : 6;
  const nextCap = theme === 'compact-table' ? 14 : theme === 'boutique-grid' ? 9 : 8;

  const pages: BuyerSafeSku[][] = [];
  pages.push(items.slice(0, firstCap));
  let idx = firstCap;
  while (idx < items.length) {
    pages.push(items.slice(idx, idx + nextCap));
    idx += nextCap;
  }
  return pages;
}

const OrderingInfoBox: React.FC<{ catalog: BuyerSafeCatalog }> = ({ catalog }) => {
  const fields = [
    { label: 'Opening Order Minimum', value: catalog.brand.openingOrderMinimum },
    { label: 'Reorder Minimum', value: catalog.brand.reorderMinimum },
    { label: 'Lead Time', value: catalog.brand.leadTime },
    { label: 'Payment Preference', value: catalog.brand.paymentPreference },
    { label: 'Shipping / Freight Note', value: catalog.brand.shippingFreightNote },
    { label: 'Contact / Ordering Instructions', value: catalog.brand.contactOrderingInstructions },
  ].filter((f) => f.value.trim().length > 0);

  if (fields.length === 0) return null;

  return (
    <section className="pdf-ordering-box mt-4 rounded-[3px] border border-[#E2DBD0] bg-[#FAF8F4] p-3">
      <h3 className="font-serif-editorial text-[12px] font-semibold text-[#1E1B18] border-b border-[#E2DBD0] pb-1.5 mb-2">
        Ordering &amp; Wholesale Information
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2">
        {fields.map((f) => (
          <div key={f.label}>
            <div className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#665E55]">
              {f.label}
            </div>
            <div className="text-[10px] leading-[1.35] text-[#1E1B18] mt-0.5">{f.value}</div>
          </div>
        ))}
      </div>
    </section>
  );
};

export const BuyerLineSheetDocument: React.FC<BuyerLineSheetDocumentProps> = ({
  catalog,
  theme,
  paperSize,
  proPreviewRibbon,
  onUnlockPro,
}) => {
  const pages = paginateItems(catalog.items, theme);
  const sym = catalog.brand.currencySymbol || '$';
  const paperLabel = paperSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)';
  const aspectClass = paperSize === 'a4' ? 'aspect-[210/297]' : 'aspect-[85/110]';
  const issueDate = new Date(catalog.exportedAtIso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-5">
      {proPreviewRibbon && (
        <div className="studio-chrome flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DFC89F] bg-[#FBF6EC] px-3 py-2 text-[12px] text-[#78501A]">
          <span>{proPreviewRibbon}</span>
          {onUnlockPro && (
            <button
              type="button"
              onClick={onUnlockPro}
              className="rounded px-2.5 py-1 text-[11.5px] font-semibold bg-[#2B2520] text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
            >
              Unlock Pro ($29)
            </button>
          )}
        </div>
      )}

      {pages.map((pageItems, pageIdx) => {
        const pageNum = pageIdx + 1;
        const isLastPage = pageNum === pages.length;

        return (
          <div key={pageNum}>
            <div className="studio-chrome mb-1.5 flex items-center justify-between text-[11px] text-[#665E55] font-mono-num">
              <span>
                Page {pageNum} of {pages.length} — {paperLabel}
              </span>
              <span>{catalog.items.length} Buyer SKUs</span>
            </div>

            <article
              className={`pdf-sheet paper-sheet-shadow relative flex flex-col justify-between rounded-[2px] border border-[#E2DBD0] bg-white px-5 py-5 sm:px-7 sm:py-6 text-[#1E1B18] ${aspectClass}`}
            >
              <div>
                {pageNum === 1 ? (
                  <header
                    className={`pb-3 mb-4 ${
                      theme === 'boutique-grid'
                        ? 'border-b-[3px] border-double border-[#1E1B18]'
                        : 'border-b border-[#1E1B18]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-[65%]">
                        {catalog.brand.logoDataUrl ? (
                          <img
                            src={catalog.brand.logoDataUrl}
                            alt={catalog.brand.brandName}
                            className="max-h-10 max-w-[160px] object-contain mb-1"
                          />
                        ) : (
                          <h2 className="font-serif-editorial text-[20px] sm:text-[22px] font-semibold leading-tight text-[#1E1B18]">
                            {catalog.brand.brandName || 'Wholesale Catalog'}
                          </h2>
                        )}
                        <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#665E55] mt-0.5">
                          {catalog.brand.seasonLabel || 'Wholesale Line Sheet'}
                        </p>
                        {catalog.brand.tagline && (
                          <p className="text-[10px] leading-[1.35] text-[#524B44] mt-1">
                            {catalog.brand.tagline}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-[#3D5245]">
                          Wholesale Line Sheet
                        </div>
                        {catalog.brand.websiteOrPortalUrl && (
                          <div className="text-[9.5px] text-[#524B44] mt-0.5 break-all">
                            {catalog.brand.websiteOrPortalUrl}
                          </div>
                        )}
                        <div className="text-[9px] text-[#665E55] mt-0.5">
                          Issued {issueDate} · {catalog.brand.currencyCode}
                        </div>
                      </div>
                    </div>
                  </header>
                ) : (
                  <header className="flex items-center justify-between border-b border-[#E2DBD0] pb-2 mb-3">
                    <span className="font-serif-editorial text-[12px] font-semibold text-[#1E1B18]">
                      {catalog.brand.brandName || 'Wholesale Catalog'}
                    </span>
                    <span className="text-[9px] text-[#665E55]">
                      {catalog.brand.seasonLabel || 'Wholesale Line Sheet'} · {catalog.brand.currencyCode}
                    </span>
                  </header>
                )}

                {pageItems.length === 0 ? (
                  <div className="rounded border border-dashed border-[#C7BDB0] bg-[#FAF8F4] px-4 py-10 text-center text-[12px] text-[#665E55]">
                    Your wholesale catalog is empty. Add a SKU or load the sample catalog to preview your
                    buyer-safe line sheet.
                  </div>
                ) : theme === 'minimal-editorial' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                    {pageItems.map((item) => (
                      <div
                        key={item.id}
                        className="pdf-sku-card flex gap-3 border-b border-[#EFEAE2] pb-3"
                      >
                        <div className="h-[74px] w-[74px] shrink-0 rounded-[2px] border border-[#E2DBD0] bg-[#FAF8F4] overflow-hidden flex items-center justify-center">
                          {item.photoDataUrl ? (
                            <img
                              src={item.photoDataUrl}
                              alt={item.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="font-mono-num text-[9px] text-[#665E55] px-1 text-center">
                              {item.sku || 'SKU'}
                            </span>
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="font-mono-num text-[9px] uppercase tracking-[0.06em] text-[#665E55]">
                              {item.sku || '—'}
                            </div>
                            <div className="font-serif-editorial text-[12.5px] font-semibold leading-[1.2] text-[#1E1B18] mt-0.5">
                              {item.name || 'Untitled Item'}
                            </div>
                            {item.variant && (
                              <div className="text-[10px] text-[#524B44] mt-0.5 truncate">
                                {item.variant}
                              </div>
                            )}
                          </div>
                          <div className="mt-2 border-t border-[#E2DBD0] pt-1.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-mono-num text-[11.5px] font-semibold text-[#1E1B18]">
                                W {fmtMoney(item.wholesalePrice, sym)}
                              </span>
                              <span className="font-mono-num text-[9.5px] text-[#665E55]">
                                MSRP {fmtMoney(item.msrp, sym)}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-[#524B44] mt-0.5">
                              Pack {item.casePackQty} · MOQ {item.moq}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : theme === 'boutique-grid' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {pageItems.map((item) => (
                      <div
                        key={item.id}
                        className="pdf-sku-card flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#E2DBD0] bg-[#FAF8F4]"
                      >
                        <div className="p-2">
                          <div className="aspect-square w-full rounded-[2px] border border-[#EFEAE2] bg-white flex items-center justify-center overflow-hidden">
                            {item.photoDataUrl ? (
                              <img
                                src={item.photoDataUrl}
                                alt={item.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span className="font-mono-num text-[9px] text-[#665E55]">
                                {item.sku || 'SKU'}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5">
                            <div className="font-mono-num text-[8.5px] text-[#665E55]">
                              {item.sku || '—'}
                            </div>
                            <div className="font-serif-editorial text-[11px] font-semibold leading-tight text-[#1E1B18] line-clamp-2 mt-0.5">
                              {item.name || 'Untitled Item'}
                            </div>
                            {item.variant && (
                              <div className="text-[9px] text-[#524B44] truncate mt-0.5">
                                {item.variant}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#E2DBD0] bg-[#EFEAE2] px-2 py-1.5 font-mono-num">
                          <span className="text-[10.5px] font-semibold text-[#1E1B18]">
                            {fmtMoney(item.wholesalePrice, sym)}
                          </span>
                          <span className="text-[8.5px] text-[#524B44]">
                            R {fmtMoney(item.msrp, sym)}
                          </span>
                          <span className="text-[8px] text-[#524B44]">
                            {item.casePackQty}/{item.moq}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="pdf-table w-full border-collapse text-left">
                      <thead>
                        <tr className="bg-[#2B2520] text-[#FAF8F4] text-[8px] uppercase tracking-[0.06em]">
                          <th className="py-1.5 px-1.5 text-center w-10">Photo</th>
                          <th className="py-1.5 px-1.5">SKU</th>
                          <th className="py-1.5 px-1.5">Product &amp; Variant</th>
                          <th className="py-1.5 px-1.5 text-right">Wholesale</th>
                          <th className="py-1.5 px-1.5 text-right">MSRP</th>
                          <th className="py-1.5 px-1.5 text-center">Pack/MOQ</th>
                          <th className="py-1.5 px-1.5 text-center">Order Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageItems.map((item, idx) => (
                          <tr
                            key={item.id}
                            className={`pdf-table-row border-b border-[#E2DBD0] ${
                              idx % 2 === 1 ? 'bg-[#FAF8F4]' : 'bg-white'
                            }`}
                          >
                            <td className="py-1.5 px-1.5 text-center">
                              <div className="mx-auto h-8 w-8 rounded-[2px] border border-[#E2DBD0] bg-white flex items-center justify-center overflow-hidden">
                                {item.photoDataUrl ? (
                                  <img
                                    src={item.photoDataUrl}
                                    alt={item.name}
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <span className="font-mono-num text-[7px] text-[#665E55]">—</span>
                                )}
                              </div>
                            </td>
                            <td className="py-1.5 px-1.5 font-mono-num text-[9px] text-[#524B44] whitespace-nowrap">
                              {item.sku || '—'}
                            </td>
                            <td className="py-1.5 px-1.5">
                              <div className="text-[10px] font-semibold text-[#1E1B18] leading-tight">
                                {item.name || 'Untitled Item'}
                              </div>
                              {item.variant && (
                                <div className="text-[8.5px] text-[#665E55]">{item.variant}</div>
                              )}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono-num text-[10px] font-semibold text-[#1E1B18]">
                              {fmtMoney(item.wholesalePrice, sym)}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono-num text-[9.5px] text-[#524B44]">
                              {fmtMoney(item.msrp, sym)}
                            </td>
                            <td className="py-1.5 px-1.5 text-center font-mono-num text-[9px] text-[#524B44]">
                              {item.casePackQty} / {item.moq}
                            </td>
                            <td className="py-1.5 px-1.5 text-center">
                              <span className="inline-block h-4 w-10 rounded-[2px] border border-[#948A7E] bg-white" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {isLastPage && <OrderingInfoBox catalog={catalog} />}
              </div>

              <footer className="mt-4 flex items-center justify-between border-t border-[#E2DBD0] pt-2 text-[9px] text-[#665E55]">
                <span>
                  {catalog.attributionFooter ? catalog.attributionFooter : catalog.brand.brandName}
                </span>
                <span className="font-mono-num">
                  Page {pageNum} of {pages.length}
                </span>
              </footer>
            </article>
          </div>
        );
      })}
    </div>
  );
};
