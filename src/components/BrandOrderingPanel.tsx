import React, { useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { BrandOperationalInfo } from '../domain/types';
import { NOTICE_2_OPERATIONAL_SUMMARY } from '../domain/complianceCopy';

interface BrandOrderingPanelProps {
  brand: BrandOperationalInfo;
  logoDataUrl: string | null;
  onChange: (patch: Partial<BrandOperationalInfo>) => void;
  onUploadLogo: (file: File) => Promise<void>;
  onRemoveLogo: () => void;
}

const CURRENCIES: Array<{ code: string; symbol: string; label: string }> = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
];

export const BrandOrderingPanel: React.FC<BrandOrderingPanelProps> = ({
  brand,
  logoDataUrl,
  onChange,
  onUploadLogo,
  onRemoveLogo,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-4">
      <section className="rounded-[10px] border border-[#E2DBD0] bg-white p-4 space-y-3">
        <div>
          <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
            Brand Header &amp; Local Logo
          </h2>
          <p className="text-[12.5px] text-[#524B44]">
            Appears on your buyer-facing line sheet header. Uploaded logos stay strictly in your
            browser&apos;s IndexedDB.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="brand-name"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Brand / Studio Name
            </label>
            <input
              id="brand-name"
              type="text"
              value={brand.brandName}
              onChange={(e) => onChange({ brandName: e.target.value.slice(0, 100) })}
              placeholder="Artisan Candle & Apothecary Co."
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13.5px]"
            />
          </div>

          <div>
            <label
              htmlFor="season-label"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Season / Catalog Label
            </label>
            <input
              id="season-label"
              type="text"
              value={brand.seasonLabel}
              onChange={(e) => onChange({ seasonLabel: e.target.value.slice(0, 80) })}
              placeholder="2027 Wholesale Line Sheet"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13.5px]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="brand-tagline"
            className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
          >
            Short Brand Positioning (1–2 sentences)
          </label>
          <input
            id="brand-tagline"
            type="text"
            value={brand.tagline}
            onChange={(e) => onChange({ tagline: e.target.value.slice(0, 200) })}
            placeholder="Small-batch botanical soy candles and apothecary goods hand-poured in Portland, OR."
            className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="brand-website"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Website / Ordering URL
            </label>
            <input
              id="brand-website"
              type="text"
              value={brand.websiteOrPortalUrl}
              onChange={(e) => onChange({ websiteOrPortalUrl: e.target.value.slice(0, 140) })}
              placeholder="https://artisancandle.example"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="brand-currency"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Display Currency
            </label>
            <select
              id="brand-currency"
              value={brand.currencyCode}
              onChange={(e) => {
                const chosen = CURRENCIES.find((c) => c.code === e.target.value) ?? CURRENCIES[0];
                onChange({ currencyCode: chosen.code, currencySymbol: chosen.symbol });
              }}
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-3">
          <div className="flex items-center gap-3">
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Uploaded brand logo"
                className="h-10 max-w-[140px] rounded border border-[#E2DBD0] bg-white object-contain p-1"
              />
            ) : (
              <div className="h-10 w-24 rounded border border-dashed border-[#948A7E] bg-white flex items-center justify-center text-[11px] text-[#665E55]">
                No Logo
              </div>
            )}
            <div className="text-[12px] text-[#524B44]">
              <div className="font-semibold text-[#1E1B18]">Local Brand Logo (Optional)</div>
              <div className="text-[11px] text-[#665E55]">
                PNG, JPG, or WebP resized locally (max 480×160 px). Falls back to editorial serif
                wordmark.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {logoDataUrl ? 'Replace Logo' : 'Upload Logo'}
            </button>
            {logoDataUrl && (
              <button
                type="button"
                onClick={onRemoveLogo}
                aria-label="Remove brand logo"
                className="inline-flex items-center gap-1 rounded-md border border-[#DF9D98] bg-[#FBECEB] px-2 py-1.5 text-[12px] font-medium text-[#8A1F21] hover:bg-[#f7dcda] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Remove
              </button>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onUploadLogo(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </section>

      <section className="rounded-[10px] border border-[#E2DBD0] bg-white p-4 space-y-3">
        <div>
          <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
            Ordering &amp; Wholesale Information
          </h2>
          <p className="text-[12.5px] text-[#524B44]">
            6 concise user-authored operational fields rendered under{' '}
            <strong>Ordering &amp; Wholesale Information</strong> on your line sheet.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ord-opening"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              1. Opening Order Minimum
            </label>
            <input
              id="ord-opening"
              type="text"
              value={brand.openingOrderMinimum}
              onChange={(e) => onChange({ openingOrderMinimum: e.target.value.slice(0, 240) })}
              placeholder="$250 USD"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ord-reorder"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              2. Reorder Minimum
            </label>
            <input
              id="ord-reorder"
              type="text"
              value={brand.reorderMinimum}
              onChange={(e) => onChange({ reorderMinimum: e.target.value.slice(0, 240) })}
              placeholder="$150 USD"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ord-leadtime"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              3. Lead Time
            </label>
            <input
              id="ord-leadtime"
              type="text"
              value={brand.leadTime}
              onChange={(e) => onChange({ leadTime: e.target.value.slice(0, 240) })}
              placeholder="5–7 business days from order confirmation"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ord-payment"
              className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              4. Payment Preference
            </label>
            <input
              id="ord-payment"
              type="text"
              value={brand.paymentPreference}
              onChange={(e) => onChange({ paymentPreference: e.target.value.slice(0, 240) })}
              placeholder="Prepay via invoice or card; Net-30 available for returning stockists upon review"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="ord-shipping"
            className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
          >
            5. Shipping / Freight Note
          </label>
          <input
            id="ord-shipping"
            type="text"
            value={brand.shippingFreightNote}
            onChange={(e) => onChange({ shippingFreightNote: e.target.value.slice(0, 240) })}
            placeholder="Ships from Portland, OR via ground carrier; freight billed at actual shipping cost"
            className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
          />
        </div>

        <div>
          <label
            htmlFor="ord-contact"
            className="block text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
          >
            6. Contact / Ordering Instructions
          </label>
          <textarea
            id="ord-contact"
            rows={2}
            value={brand.contactOrderingInstructions}
            onChange={(e) =>
              onChange({ contactOrderingInstructions: e.target.value.slice(0, 240) })
            }
            placeholder="Email wholesale@artisancandle.example with SKU codes and desired case pack quantities"
            className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px]"
          />
        </div>

        <aside
          aria-label="Operational Summary Notice"
          className="rounded-md border border-[#DFC89F] bg-[#FBF6EC] p-3 text-[12px] leading-[1.5] text-[#524B44]"
        >
          <strong className="text-[#1E1B18]">Operational Summary Only (Not a Legal Contract):</strong>{' '}
          {NOTICE_2_OPERATIONAL_SUMMARY}
        </aside>
      </section>
    </div>
  );
};
