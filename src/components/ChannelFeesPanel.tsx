import React from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  MarginGuardrailConfig,
} from '../domain/types';
import {
  CHANNEL_ORDER,
  computeSkuMetrics,
  formatCurrency,
  formatPercent,
} from '../domain/marginEngine';
import {
  NOTICE_1_ESTIMATES_NON_ADVICE,
  NOTICE_1_INDEPENDENT_TOOL,
} from '../domain/complianceCopy';

interface ChannelFeesPanelProps {
  presets: Record<ChannelPresetId, ChannelPreset>;
  activeChannelId: ChannelPresetId;
  guardrails: MarginGuardrailConfig;
  skus: readonly InternalSku[];
  currencySymbol: string;
  onSelectChannel: (id: ChannelPresetId) => void;
  onUpdatePreset: (id: ChannelPresetId, patch: Partial<ChannelPreset>) => void;
  onResetPresets: () => void;
  onUpdateGuardrails: (patch: Partial<MarginGuardrailConfig>) => void;
}

export const ChannelFeesPanel: React.FC<ChannelFeesPanelProps> = ({
  presets,
  activeChannelId,
  guardrails,
  skus,
  currencySymbol,
  onSelectChannel,
  onUpdatePreset,
  onResetPresets,
  onUpdateGuardrails,
}) => {
  const activePreset = presets[activeChannelId];
  const directPreset = presets.direct_invoice;

  const parseNum = (raw: string, max = 99999): number => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(max, n);
  };

  const sampleOrderSkus = skus.filter((s) => s.active).slice(0, 4);
  const sampleOrderGross = sampleOrderSkus.reduce(
    (sum, s) => sum + s.wholesalePrice * s.casePackQty,
    0
  );
  const sampleDirectProfit = sampleOrderSkus.reduce(
    (sum, s) => sum + computeSkuMetrics(s, directPreset, guardrails).channelNetProfitPerUnit * s.casePackQty,
    0
  );
  const sampleActiveProfit = sampleOrderSkus.reduce(
    (sum, s) => sum + computeSkuMetrics(s, activePreset, guardrails).channelNetProfitPerUnit * s.casePackQty,
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
            Channel Fee Presets (Editable Estimates)
          </h2>
          <p className="text-[12.5px] text-[#524B44]">
            Plain-text illustrative presets. Edit any commission, order fee, or payout rate below.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetPresets}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Presets to Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {CHANNEL_ORDER.map((id) => {
          const p = presets[id];
          const isSelected = id === activeChannelId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectChannel(id)}
              className={`rounded-[10px] border p-3 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#3D5245] bg-[#EAF3EC]/55 ring-1 ring-[#3D5245]'
                  : 'border-[#E2DBD0] bg-white hover:bg-[#FAF8F4]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-[#1E1B18]">{p.label}</span>
                {isSelected && (
                  <span className="shrink-0 rounded-full bg-[#3D5245] px-2 py-0.5 text-[10px] font-semibold text-[#FAF8F4]">
                    Active
                  </span>
                )}
              </div>
              <div className="mt-1.5 font-mono-num text-[11.5px] text-[#524B44]">
                {p.commissionPct.toFixed(1)}% comm · {formatCurrency(p.orderFlatFee, currencySymbol)}{' '}
                order fee · {p.payoutPct.toFixed(1)}% + {formatCurrency(p.payoutFlatFee, currencySymbol)}{' '}
                payout
              </div>
              <p className="mt-1 text-[11px] text-[#665E55]">{p.description}</p>
            </button>
          );
        })}
      </div>

      <section className="rounded-[10px] border border-[#E2DBD0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#1E1B18]">
            Edit Rates: {activePreset.shortLabel}
          </h3>
          <span className="rounded-full border border-[#E2DBD0] bg-[#FAF8F4] px-2.5 py-0.5 text-[11px] font-medium text-[#524B44]">
            User-Editable Estimate
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="fee-comm-pct"
              className="block text-[11px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Commission (%)
            </label>
            <input
              id="fee-comm-pct"
              type="number"
              min="0"
              max="80"
              step="0.5"
              value={activePreset.commissionPct}
              onChange={(e) =>
                onUpdatePreset(activeChannelId, { commissionPct: parseNum(e.target.value, 80) })
              }
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 font-mono-num text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="fee-order-flat"
              className="block text-[11px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Order Flat Fee ({currencySymbol})
            </label>
            <input
              id="fee-order-flat"
              type="number"
              min="0"
              step="0.5"
              value={activePreset.orderFlatFee}
              onChange={(e) =>
                onUpdatePreset(activeChannelId, { orderFlatFee: parseNum(e.target.value, 1000) })
              }
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 font-mono-num text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="fee-payout-pct"
              className="block text-[11px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Payout Fee (%)
            </label>
            <input
              id="fee-payout-pct"
              type="number"
              min="0"
              max="30"
              step="0.1"
              value={activePreset.payoutPct}
              onChange={(e) =>
                onUpdatePreset(activeChannelId, { payoutPct: parseNum(e.target.value, 30) })
              }
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 font-mono-num text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="fee-payout-flat"
              className="block text-[11px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1"
            >
              Payout Flat ({currencySymbol})
            </label>
            <input
              id="fee-payout-flat"
              type="number"
              min="0"
              step="0.05"
              value={activePreset.payoutFlatFee}
              onChange={(e) =>
                onUpdatePreset(activeChannelId, { payoutFlatFee: parseNum(e.target.value, 100) })
              }
              className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1.5 font-mono-num text-[13px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#EFEAE2] pt-3">
          <div className="space-y-2">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44]">
              Flat-Fee Amortization Basis
            </div>
            <div className="flex flex-col gap-1.5 text-[12.5px] text-[#1E1B18]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="amortization-mode"
                  checked={guardrails.flatFeeAmortizationMode === 'sku_moq'}
                  onChange={() => onUpdateGuardrails({ flatFeeAmortizationMode: 'sku_moq' })}
                  className="accent-[#3D5245]"
                />
                <span>Per-SKU MOQ (conservative single-SKU order)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="amortization-mode"
                  checked={guardrails.flatFeeAmortizationMode === 'assumed_order_units'}
                  onChange={() =>
                    onUpdateGuardrails({ flatFeeAmortizationMode: 'assumed_order_units' })
                  }
                  className="accent-[#3D5245]"
                />
                <span>Multi-SKU Assumed Order Size:</span>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={guardrails.assumedOpeningOrderUnits}
                  onChange={(e) =>
                    onUpdateGuardrails({
                      assumedOpeningOrderUnits: Math.max(1, parseInt(e.target.value, 10) || 1),
                    })
                  }
                  aria-label="Assumed opening order units"
                  className="w-16 rounded border border-[#948A7E] bg-white px-2 py-0.5 font-mono-num text-[12px]"
                />
                <span className="text-[11.5px] text-[#665E55]">units</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[#524B44]">
              Margin Health Guardrails
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="target-margin" className="block text-[11px] text-[#524B44] mb-1">
                  Target Healthy (%)
                </label>
                <input
                  id="target-margin"
                  type="number"
                  min="5"
                  max="85"
                  step="1"
                  value={guardrails.targetNetMarginPct}
                  onChange={(e) => {
                    const nextTarget = Math.min(85, Math.max(5, parseNum(e.target.value, 85)));
                    onUpdateGuardrails({
                      targetNetMarginPct: nextTarget,
                      cautionFloorMarginPct: Math.min(guardrails.cautionFloorMarginPct, nextTarget - 1),
                    });
                  }}
                  className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1 font-mono-num text-[13px]"
                />
              </div>
              <div>
                <label htmlFor="caution-margin" className="block text-[11px] text-[#524B44] mb-1">
                  Caution Floor (%)
                </label>
                <input
                  id="caution-margin"
                  type="number"
                  min="0"
                  max={Math.max(0, guardrails.targetNetMarginPct - 1)}
                  step="1"
                  value={guardrails.cautionFloorMarginPct}
                  onChange={(e) => {
                    const maxFloor = Math.max(0, guardrails.targetNetMarginPct - 1);
                    onUpdateGuardrails({
                      cautionFloorMarginPct: Math.min(maxFloor, parseNum(e.target.value, maxFloor)),
                    });
                  }}
                  className="w-full rounded-md border border-[#948A7E] bg-white px-2.5 py-1 font-mono-num text-[13px]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {sampleOrderSkus.length > 0 && (
        <section className="rounded-[10px] border border-[#E2DBD0] bg-[#FAF8F4] p-3.5">
          <div className="text-[12px] font-semibold text-[#1E1B18] mb-2">
            Illustrative Multi-SKU Opening Order Impact (First {sampleOrderSkus.length} SKUs × 1 Case Pack ={' '}
            <span className="font-mono-num">{formatCurrency(sampleOrderGross, currencySymbol)}</span> Gross)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
            <div className="rounded-md border border-[#E2DBD0] bg-white px-3 py-2">
              <div className="text-[#665E55]">Direct Boutique Net</div>
              <div className="font-mono-num text-[15px] font-semibold text-[#1F5132]">
                {formatCurrency(sampleDirectProfit, currencySymbol)}{' '}
                <span className="text-[11px] font-normal">
                  ({formatPercent(sampleOrderGross > 0 ? (sampleDirectProfit / sampleOrderGross) * 100 : null)})
                </span>
              </div>
            </div>
            <div className="rounded-md border border-[#E2DBD0] bg-white px-3 py-2">
              <div className="text-[#665E55]">{activePreset.shortLabel} Net</div>
              <div className="font-mono-num text-[15px] font-semibold text-[#1E1B18]">
                {formatCurrency(sampleActiveProfit, currencySymbol)}{' '}
                <span className="text-[11px] font-normal">
                  ({formatPercent(sampleOrderGross > 0 ? (sampleActiveProfit / sampleOrderGross) * 100 : null)})
                </span>
              </div>
            </div>
            <div className="rounded-md border border-[#E2DBD0] bg-white px-3 py-2">
              <div className="text-[#665E55]">Estimated Fee Delta</div>
              <div className="font-mono-num text-[15px] font-semibold text-[#8A1F21]">
                {formatCurrency(sampleActiveProfit - sampleDirectProfit, currencySymbol)}
              </div>
            </div>
          </div>
        </section>
      )}

      <aside
        aria-label="Independent Tool Notice and Estimates Disclaimer"
        className="rounded-md border border-[#E2DBD0] border-l-[3px] border-l-[#665E55] bg-[#FAF8F4] p-3.5 text-[12px] leading-[1.55] text-[#524B44] space-y-2"
      >
        <p>
          <strong className="text-[#1E1B18]">Independent Tool Notice:</strong>{' '}
          {NOTICE_1_INDEPENDENT_TOOL}
        </p>
        <p>
          <strong className="text-[#1E1B18]">Estimates &amp; Non-Advice Disclaimer:</strong>{' '}
          {NOTICE_1_ESTIMATES_NON_ADVICE}
        </p>
      </aside>
    </div>
  );
};
