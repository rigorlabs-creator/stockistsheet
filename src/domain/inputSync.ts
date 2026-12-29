import type { WorkspaceState } from './types';
import { round2 } from './marginEngine';

export interface NumericInputLike {
  value: string;
  dataset: Record<string, string | undefined>;
}

/**
 * Applies clamped numeric state updates and optionally writes the canonical clamped value
 * back to the input's `.value` property (used on `blur` and `change` to eliminate DOM/state desync).
 */
export function applyClampedNumericInput(
  el: NumericInputLike,
  state: WorkspaceState,
  syncDomValue: boolean
): boolean {
  if (el.dataset.skuField) {
    const idx = Number(el.dataset.idx);
    const field = el.dataset.skuField;
    const sku = state.skus[idx];
    if (!sku) return false;

    let clamped: number | null = null;
    if (field === 'unitCogs') {
      clamped = Math.max(0, parseFloat(el.value) || 0);
      sku.unitCogs = clamped;
    } else if (field === 'wholesalePrice') {
      clamped = Math.max(0, parseFloat(el.value) || 0);
      sku.wholesalePrice = clamped;
    } else if (field === 'msrp') {
      clamped = Math.max(0, parseFloat(el.value) || 0);
      sku.msrp = clamped;
    } else if (field === 'casePackQty') {
      clamped = Math.max(1, parseInt(el.value, 10) || 1);
      sku.casePackQty = clamped;
    } else if (field === 'moq') {
      clamped = Math.max(1, parseInt(el.value, 10) || 1);
      sku.moq = clamped;
    }

    if (clamped !== null) {
      if (syncDomValue && el.value !== String(clamped)) {
        el.value = String(clamped);
      }
      return true;
    }
    return false;
  }

  if (el.dataset.skuBreakdown) {
    const idx = Number(el.dataset.idx);
    const part = el.dataset.skuBreakdown as 'materials' | 'packaging' | 'labor';
    const sku = state.skus[idx];
    if (!sku) return false;
    const clamped = Math.max(0, parseFloat(el.value) || 0);
    sku.cogsBreakdown[part] = clamped;
    sku.unitCogs = round2(
      sku.cogsBreakdown.materials + sku.cogsBreakdown.packaging + sku.cogsBreakdown.labor
    );
    if (syncDomValue && el.value !== String(clamped)) {
      el.value = String(clamped);
    }
    return true;
  }

  if (el.dataset.feeField) {
    const field = el.dataset.feeField as
      | 'commissionPct'
      | 'orderFlatFee'
      | 'payoutPct'
      | 'payoutFlatFee';
    const max = field === 'commissionPct' ? 80 : field === 'payoutPct' ? 30 : 1000;
    const clamped = Math.min(max, Math.max(0, parseFloat(el.value) || 0));
    state.channelPresets[state.activeChannelId][field] = clamped;
    if (syncDomValue && el.value !== String(clamped)) {
      el.value = String(clamped);
    }
    return true;
  }

  if (el.dataset.guardrail) {
    const field = el.dataset.guardrail;
    if (field === 'targetNetMarginPct') {
      const clamped = Math.min(85, Math.max(5, parseFloat(el.value) || 40));
      state.guardrails.targetNetMarginPct = clamped;
      state.guardrails.cautionFloorMarginPct = Math.min(
        state.guardrails.cautionFloorMarginPct,
        clamped - 1
      );
      if (syncDomValue && el.value !== String(clamped)) {
        el.value = String(clamped);
      }
      return true;
    }
    if (field === 'cautionFloorMarginPct') {
      const max = Math.max(0, state.guardrails.targetNetMarginPct - 1);
      const clamped = Math.min(max, Math.max(0, parseFloat(el.value) || 0));
      state.guardrails.cautionFloorMarginPct = clamped;
      if (syncDomValue && el.value !== String(clamped)) {
        el.value = String(clamped);
      }
      return true;
    }
    if (field === 'assumedOpeningOrderUnits') {
      const clamped = Math.min(10000, Math.max(1, parseInt(el.value, 10) || 1));
      state.guardrails.assumedOpeningOrderUnits = clamped;
      if (syncDomValue && el.value !== String(clamped)) {
        el.value = String(clamped);
      }
      return true;
    }
  }

  return false;
}
