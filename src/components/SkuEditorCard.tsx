import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Lock,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { InternalSku, MarginGuardrailConfig, SkuMarginMetrics } from '../domain/types';
import { formatCurrency, formatKeystone, formatPercent, round2 } from '../domain/marginEngine';

interface SkuEditorCardProps {
  sku: InternalSku;
  index: number;
  totalCount: number;
  activePosition: number;
  metrics: SkuMarginMetrics;
  guardrails: MarginGuardrailConfig;
  currencySymbol: string;
  isPro: boolean;
  photoDataUrl: string | null;
  onChange: (updated: InternalSku) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onUploadPhoto: (skuId: string, file: File) => Promise<void>;
  onRemovePhoto: (skuId: string) => void;
}

export const SkuEditorCard: React.FC<SkuEditorCardProps> = ({
  sku,
  index,
  totalCount,
  activePosition,
  metrics,
  guardrails,
  currencySymbol,
  isPro,
  photoDataUrl,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  onUploadPhoto,
  onRemovePhoto,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [syncMsrpOnMinW, setSyncMsrpOnMinW] = useState(false);

  const statusStyles =
    metrics.status === 'healthy'
      ? 'bg-[#EAF3EC] border-[#B7D5BF] text-[#1F5132]'
      : metrics.status === 'caution'
        ? 'bg-[#FDF4E3] border-[#E5C58A] text-[#7A4E0D]'
        : 'bg-[#FBECEB] border-[#DF9D98] text-[#8A1F21]';

  const statusLabel =
    metrics.status === 'healthy'
      ? 'Healthy'
      : metrics.status === 'caution'
        ? 'Caution'
        : 'Danger';

  const isExcludedFreePdf = !isPro && sku.active && activePosition > 6;
  const wholesaleInvalid = sku.wholesalePrice <= 0;
  const wholesaleExceedsMsrp = sku.msrp > 0 && sku.wholesalePrice > sku.msrp;
  const moqPackHint =
    sku.moq < sku.casePackQty || (sku.casePackQty > 0 && sku.moq % sku.casePackQty !== 0);

  const handleNumber = (raw: string): number => {
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const handleInt = (raw: string): number => {
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      await onUploadPhoto(sku.id, file);
    } finally {
      setUploading(false);
    }
  };

  const handleCogsModeToggle = (mode: 'flat' | 'breakdown') => {
    if (mode === sku.cogsMode) return;
    if (mode === 'breakdown') {
      const hasExisting =
        sku.cogsBreakdown.materials + sku.cogsBreakdown.packaging + sku.cogsBreakdown.labor > 0;
      const breakdown = hasExisting
        ? sku.cogsBreakdown
        : {
            materials: round2(sku.unitCogs * 0.5),
            packaging: round2(sku.unitCogs * 0.25),
            labor: round2(sku.unitCogs - round2(sku.unitCogs * 0.5) - round2(sku.unitCogs * 0.25)),
          };
      onChange({
        ...sku,
        cogsMode: 'breakdown',
        cogsBreakdown: breakdown,
        unitCogs: round2(breakdown.materials + breakdown.packaging + breakdown.labor),
      });
    } else {
      onChange({
        ...sku,
        cogsMode: 'flat',
        unitCogs: metrics.effectiveUnitCogs,
      });
    }
  };

  const handleBreakdownField = (field: 'materials' | 'packaging' | 'labor', val: number) => {
    const nextBreakdown = { ...sku.cogsBreakdown, [field]: val };
    onChange({
      ...sku,
      cogsBreakdown: nextBreakdown,
      unitCogs: round2(nextBreakdown.materials + nextBreakdown.packaging + nextBreakdown.labor),
    });
  };

  const handleApplySuggestedMinW = () => {
    if (metrics.suggestedMinWholesale === null) return;
    const nextW = metrics.suggestedMinWholesale;
    onChange({
      ...sku,
      wholesalePrice: nextW,
      msrp: syncMsrpOnMinW ? round2(nextW * 2) : sku.msrp,
    });
  };

  return (
    <article
      className={`rounded-[10px] border bg-white p-3.5 shadow-[0_1px_2px_rgba(30,27,24,0.05)] transition-colors ${
        sku.active ? 'border-[#E2DBD0]' : 'border-[#E2DBD0] opacity-70'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          className={`group relative h-16 w-16 shrink-0 rounded-md border overflow-hidden flex items-center justify-center bg-[#EFEAE2] ${
            isDragging ? 'border-[#3D5245] ring-2 ring-[#3D5245]/30' : 'border-[#E2DBD0]'
          }`}
        >
          {uploading ? (
            <div className="h-full w-full animate-pulse bg-[#E2DBD0]" aria-label="Processing image" />
          ) : photoDataUrl ? (
            <img src={photoDataUrl} alt={sku.name || 'Product'} className="h-full w-full object-contain" />
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center text-[10px] text-[#665E55] px-1 text-center cursor-pointer"
              aria-label={`Upload local photo for ${sku.name || sku.sku}`}
            >
              <ImagePlus className="h-4 w-4 mb-0.5 text-[#524B44]" />
              <span>Photo</span>
            </button>
          )}

          <div className="absolute inset-0 bg-[#1E1B18]/65 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded bg-white/95 p-1 text-[#1E1B18] hover:bg-white cursor-pointer"
              title="Replace local photo (stored in IndexedDB)"
              aria-label={`Replace photo for ${sku.name || sku.sku}`}
            >
              <ImagePlus className="h-3.5 w-3.5" />
            </button>
            {photoDataUrl && (
              <button
                type="button"
                onClick={() => onRemovePhoto(sku.id)}
                className="rounded bg-white/95 p-1 text-[#8A1F21] hover:bg-white cursor-pointer"
                title="Remove photo"
                aria-label={`Remove photo for ${sku.name || sku.sku}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={sku.sku}
                onChange={(e) => onChange({ ...sku, sku: e.target.value.slice(0, 40) })}
                placeholder="SKU-001"
                aria-label="SKU Code"
                className="w-28 rounded-md border border-[#948A7E] bg-white px-2 py-1 font-mono-num text-[12px] font-medium text-[#1E1B18]"
              />
              <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#524B44] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sku.active}
                  onChange={(e) => onChange({ ...sku, active: e.target.checked })}
                  className="accent-[#3D5245] rounded"
                />
                <span>Active</span>
              </label>
              {isExcludedFreePdf && (
                <span className="rounded-full border border-[#DFC89F] bg-[#FBF6EC] px-2 py-0.5 text-[10.5px] font-medium text-[#78501A]">
                  Simulator Only (Free PDF includes top 6)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMove(index, -1)}
                aria-label={`Move ${sku.name || sku.sku} up`}
                className="rounded p-1 text-[#524B44] hover:bg-[#EFEAE2] disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={index === totalCount - 1}
                onClick={() => onMove(index, 1)}
                aria-label={`Move ${sku.name || sku.sku} down`}
                className="rounded p-1 text-[#524B44] hover:bg-[#EFEAE2] disabled:opacity-35 cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicate(index)}
                aria-label={`Duplicate ${sku.name || sku.sku}`}
                className="rounded p-1 text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(index)}
                aria-label={`Delete ${sku.name || sku.sku}`}
                className="rounded p-1 text-[#524B44] hover:bg-[#FBECEB] hover:text-[#8A1F21] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={sku.name}
              onChange={(e) => onChange({ ...sku, name: e.target.value.slice(0, 120) })}
              placeholder="Product Name"
              aria-label="Product Name"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13.5px] font-semibold text-[#1E1B18]"
            />
            <input
              type="text"
              value={sku.variant}
              onChange={(e) => onChange({ ...sku, variant: e.target.value.slice(0, 80) })}
              placeholder="Variant / Size (e.g., 8 oz Amber Glass)"
              aria-label="Variant or Size"
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[13px] text-[#524B44]"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="col-span-2 sm:col-span-1 rounded-md border border-[#E7CECC] bg-[#FAF5F5] p-1.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#8A1F21]"
              title="Private — automatically stripped from Buyer PDF and Buyer Order Form CSV"
            >
              <Lock className="h-3 w-3" /> COGS ({currencySymbol})
            </span>
            <button
              type="button"
              onClick={() => handleCogsModeToggle(sku.cogsMode === 'flat' ? 'breakdown' : 'flat')}
              className="text-[10px] font-semibold underline text-[#78501A] hover:text-[#1E1B18] cursor-pointer"
              title="Switch between Flat COGS and Materials + Packaging + Labor breakdown"
            >
              {sku.cogsMode === 'flat' ? 'Split' : 'Flat'}
            </button>
          </div>
          <input
            type="number"
            min="0"
            step="0.05"
            value={sku.cogsMode === 'breakdown' ? metrics.effectiveUnitCogs : sku.unitCogs}
            disabled={sku.cogsMode === 'breakdown'}
            onChange={(e) => onChange({ ...sku, unitCogs: handleNumber(e.target.value) })}
            aria-label={`Private Unit COGS for ${sku.name || sku.sku}`}
            className="w-full rounded border border-[#DF9D98] bg-white px-2 py-1 font-mono-num text-[13px] font-medium text-[#1E1B18] disabled:bg-[#F6EFEF] disabled:text-[#524B44]"
          />
        </div>

        <div className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-1.5">
          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1">
            Wholesale ({currencySymbol})
          </label>
          <input
            type="number"
            min="0"
            step="0.25"
            value={sku.wholesalePrice}
            onChange={(e) => onChange({ ...sku, wholesalePrice: handleNumber(e.target.value) })}
            aria-label={`Wholesale price for ${sku.name || sku.sku}`}
            className={`w-full rounded border bg-white px-2 py-1 font-mono-num text-[13px] font-medium text-[#1E1B18] ${
              wholesaleInvalid ? 'border-[#9E2A2B]' : 'border-[#948A7E]'
            }`}
          />
        </div>

        <div className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-1.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44]">
              MSRP ({currencySymbol})
            </label>
            {sku.wholesalePrice > 0 && Math.abs(sku.msrp - sku.wholesalePrice * 2) > 0.01 && (
              <button
                type="button"
                onClick={() => onChange({ ...sku, msrp: round2(sku.wholesalePrice * 2) })}
                className="text-[10px] font-mono-num font-semibold text-[#3D5245] hover:underline cursor-pointer"
                title="Snap MSRP to 2.00x Keystone"
              >
                2×
              </button>
            )}
          </div>
          <input
            type="number"
            min="0"
            step="0.50"
            value={sku.msrp}
            onChange={(e) => onChange({ ...sku, msrp: handleNumber(e.target.value) })}
            aria-label={`MSRP for ${sku.name || sku.sku}`}
            className="w-full rounded border border-[#948A7E] bg-white px-2 py-1 font-mono-num text-[13px] font-medium text-[#1E1B18]"
          />
        </div>

        <div className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-1.5">
          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1">
            Case Pack
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={sku.casePackQty}
            onChange={(e) => onChange({ ...sku, casePackQty: handleInt(e.target.value) })}
            aria-label={`Case pack quantity for ${sku.name || sku.sku}`}
            className="w-full rounded border border-[#948A7E] bg-white px-2 py-1 font-mono-num text-[13px] font-medium text-[#1E1B18]"
          />
        </div>

        <div className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-1.5">
          <label className="block text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1">
            MOQ (Units)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={sku.moq}
            onChange={(e) => onChange({ ...sku, moq: handleInt(e.target.value) })}
            aria-label={`MOQ for ${sku.name || sku.sku}`}
            className="w-full rounded border border-[#948A7E] bg-white px-2 py-1 font-mono-num text-[13px] font-medium text-[#1E1B18]"
          />
        </div>
      </div>

      {sku.cogsMode === 'breakdown' && (
        <div className="mt-2 grid grid-cols-3 gap-2 rounded-md border border-[#E7CECC] bg-[#FAF5F5] p-2">
          <div>
            <label className="block text-[10px] font-semibold uppercase text-[#8A1F21] mb-0.5">
              Materials ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="0.05"
              value={sku.cogsBreakdown.materials}
              onChange={(e) => handleBreakdownField('materials', handleNumber(e.target.value))}
              aria-label={`Materials cost for ${sku.name || sku.sku}`}
              className="w-full rounded border border-[#DF9D98] bg-white px-2 py-1 font-mono-num text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-[#8A1F21] mb-0.5">
              Packaging ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="0.05"
              value={sku.cogsBreakdown.packaging}
              onChange={(e) => handleBreakdownField('packaging', handleNumber(e.target.value))}
              aria-label={`Packaging cost for ${sku.name || sku.sku}`}
              className="w-full rounded border border-[#DF9D98] bg-white px-2 py-1 font-mono-num text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-[#8A1F21] mb-0.5">
              Labor ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="0.05"
              value={sku.cogsBreakdown.labor}
              onChange={(e) => handleBreakdownField('labor', handleNumber(e.target.value))}
              aria-label={`Labor cost for ${sku.name || sku.sku}`}
              className="w-full rounded border border-[#DF9D98] bg-white px-2 py-1 font-mono-num text-[12px]"
            />
          </div>
        </div>
      )}

      {(wholesaleInvalid || wholesaleExceedsMsrp || moqPackHint) && (
        <div className="mt-2 space-y-1 text-[11.5px]">
          {wholesaleInvalid && (
            <p className="text-[#8A1F21] font-medium">Enter a wholesale price greater than $0.</p>
          )}
          {wholesaleExceedsMsrp && (
            <p className="text-[#7A4E0D]">Wholesale exceeds MSRP — check keystone pricing.</p>
          )}
          {moqPackHint && (
            <p className="text-[#665E55]">
              Note: MOQ ({sku.moq}) is not a multiple of Case Pack ({sku.casePackQty}).
            </p>
          )}
        </div>
      )}

      <div className="mt-3 rounded-md border border-[#EFEAE2] bg-[#FAF8F4] px-2.5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-num text-[11.5px] font-semibold ${statusStyles}`}
            >
              <span>● {statusLabel}</span>
              <span>{formatPercent(metrics.channelNetMarginPct)}</span>
              <span>({formatCurrency(metrics.channelNetProfitPerUnit, currencySymbol)}/u)</span>
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-num text-[11px] font-medium ${
                metrics.isBelowKeystone
                  ? 'border-[#E5C58A] bg-[#FDF4E3] text-[#7A4E0D]'
                  : 'border-[#E2DBD0] bg-white text-[#524B44]'
              }`}
              title="Descriptive retail math: MSRP ÷ Wholesale (2.00x = 50% retailer margin)"
            >
              Retail {formatPercent(metrics.retailerMarginPct)} ({formatKeystone(metrics.keystoneRatio)})
              {metrics.isBelowKeystone ? ' ⚠ <2×' : ''}
            </span>

            <span className="font-mono-num text-[11px] text-[#524B44]">
              Direct {formatPercent(metrics.directMakerMarginPct)} · Fee{' '}
              {formatCurrency(metrics.totalChannelFeePerUnit, currencySymbol)}/u
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[10.5px] text-[#665E55]">
            <Lock className="h-3 w-3" /> Private Simulation Only
          </span>
        </div>

        {metrics.channelNetMarginPct !== null &&
          metrics.channelNetMarginPct < guardrails.targetNetMarginPct - 1e-9 &&
          metrics.suggestedMinWholesale !== null && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DBD0] pt-2">
              <div className="text-[11.5px] text-[#524B44]">
                To hit{' '}
                <strong className="font-mono-num text-[#1E1B18]">
                  {guardrails.targetNetMarginPct.toFixed(0)}%
                </strong>{' '}
                target net margin on this channel, min wholesale is{' '}
                <strong className="font-mono-num text-[#1E1B18]">
                  {formatCurrency(metrics.suggestedMinWholesale, currencySymbol)}
                </strong>
                .
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1 text-[11px] text-[#524B44] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncMsrpOnMinW}
                    onChange={(e) => setSyncMsrpOnMinW(e.target.checked)}
                    className="accent-[#3D5245]"
                  />
                  <span>Also set MSRP to 2× ({formatCurrency(metrics.suggestedKeystoneMsrp, currencySymbol)})</span>
                </label>
                <button
                  type="button"
                  onClick={handleApplySuggestedMinW}
                  className="inline-flex items-center gap-1 rounded-md bg-[#3D5245] px-2.5 py-1 text-[11.5px] font-semibold text-[#FAF8F4] hover:bg-[#2E3F35] cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" />
                  Apply {formatCurrency(metrics.suggestedMinWholesale, currencySymbol)}
                </button>
              </div>
            </div>
          )}
      </div>
    </article>
  );
};
