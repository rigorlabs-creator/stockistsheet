import './checkout/checkout-kit.css';
import './checkout/theme.css';
import type {
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  PaperSize,
  PdfThemeId,
  WorkspaceState,
} from './domain/types';
import {
  CHANNEL_ORDER,
  computePortfolioSummary,
  computeSkuMetrics,
  createDefaultChannelPresets,
  formatCurrency,
  formatKeystone,
  formatPercent,
  round2,
} from './domain/marginEngine';
import {
  FREE_TIER_MAX_SKUS,
  toBrandSlug,
  toBuyerSafeCatalog,
} from './domain/buyerSafeSerializer';
import {
  exportBuyerOrderFormCsv,
  exportInternalMarginAuditCsv,
} from './domain/csvSanitizer';
import { renderBuyerLineSheetPdf } from './domain/pdfGenerator';
import {
  analyzeCsvImport,
  mapRowsWithMapping,
  type CsvColumnMapping,
  type CsvImportAnalysis,
} from './domain/csvImporter';
import {
  cloneSampleBrand,
  cloneSampleSkus,
  createInitialWorkspaceState,
} from './domain/sampleCatalog';
import { buildSamplePhotoMap } from './assets/sampleProductSvgs';
import {
  NOTICE_1_ESTIMATES_NON_ADVICE,
  NOTICE_1_INDEPENDENT_TOOL,
  NOTICE_2_OPERATIONAL_SUMMARY,
  NOTICE_3_INTERNAL_ONLY,
  NOTICE_4_FREE_FOOTER_DISCLOSURE,
  SEO_FAQS,
} from './domain/complianceCopy';
import { applyClampedNumericInput } from './domain/inputSync';
import {
  compressLocalImageFile,
  deleteLocalMedia,
  loadAllLocalMedia,
  putLocalMedia,
} from './storage/localMediaStore';
import {
  clearAllLocalData,
  loadWorkspaceState,
  parseAndNormalizeWorkspaceBackup,
  saveWorkspaceState,
} from './storage/workspaceStorage';
import { initCheckoutKit, type CheckoutKitInstance } from './checkout/checkout-kit';
import { createStockistSheetCheckoutConfig } from './checkout/config';
import { escHtml, renderBuyerLineSheetHtml } from './ui/buyerPreview';
import {
  ICON_ALERT,
  ICON_ARROW_DOWN,
  ICON_ARROW_UP,
  ICON_CHECK,
  ICON_CHEVRON_DOWN,
  ICON_CHEVRON_UP,
  ICON_CLOSE,
  ICON_COPY,
  ICON_DOT,
  ICON_DOWNLOAD,
  ICON_EYE,
  ICON_LOCK,
  ICON_PLUS,
  ICON_PRINTER,
  ICON_REFRESH,
  ICON_STAR,
} from './ui/icons';
import {
  BRAND_MARK_SVG,
  renderGlobalFooterHtml,
  renderLicensesPageHtml,
  renderPrivacyPageHtml,
  renderTermsPageHtml,
} from './ui/legalPages';

type AppRoute = '/' | '/terms' | '/privacy' | '/licenses';
type StudioTab = 'catalog' | 'fees' | 'brand';
type MobilePane = 'studio' | 'preview';
type SkuFilter = 'all' | 'below-target';

type UndoPayload =
  | { kind: 'sku'; sku: InternalSku; index: number }
  | { kind: 'blank'; skus: InternalSku[] };

const ROUTE_META: Record<AppRoute, { title: string; canonical: string }> = {
  '/': {
    title: 'StockistSheet — Wholesale Margin & PDF Line Sheet Studio',
    canonical: 'https://stockistsheet.rigorlabs.dev/',
  },
  '/terms': {
    title: 'Terms of Service — StockistSheet',
    canonical: 'https://stockistsheet.rigorlabs.dev/terms',
  },
  '/privacy': {
    title: 'Privacy Policy — StockistSheet',
    canonical: 'https://stockistsheet.rigorlabs.dev/privacy',
  },
  '/licenses': {
    title: 'Open-Source Licenses — StockistSheet',
    canonical: 'https://stockistsheet.rigorlabs.dev/licenses',
  },
};

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/terms') return '/terms';
  if (clean === '/privacy') return '/privacy';
  if (clean === '/licenses') return '/licenses';
  return '/';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// === App State ===
let route: AppRoute = normalizeRoute(window.location.pathname);
let state: WorkspaceState = loadWorkspaceState();
const samplePhotoMap = buildSamplePhotoMap();
let userMediaMap = new Map<string, string>();
let activeTab: StudioTab = 'catalog';
let mobilePane: MobilePane = 'studio';
let skuFilter: SkuFilter = 'all';
let expandedSkuIds = new Set<string>(state.skus[0] ? [state.skus[0].id] : []);
let expandedCogsSkuIds = new Set<string>();
let dataMenuOpen = false;
let csvModalOpen = false;
let csvAnalysis: CsvImportAnalysis | null = null;
let csvMapping: CsvColumnMapping | null = null;
let csvFileName = '';
let csvError: string | null = null;
let csvImportMode: 'replace' | 'append' = 'replace';
let clearModalOpen = false;
let privacyJustCleared = false;
let isExportingPdf = false;
let lastModalTriggerEl: HTMLElement | null = null;
let toast: {
  message: string;
  tone: 'ok' | 'warn' | 'error';
  undo?: UndoPayload;
} | null = null;
let toastTimer: number | null = null;

let checkout: CheckoutKitInstance | null = null;

function isPro(): boolean {
  return checkout?.isPro() ?? false;
}

function isUnpaidProThemePreview(): boolean {
  return !isPro() && state.selectedTheme !== 'minimal-editorial';
}

function getProPreviewRibbonText(): string | null {
  if (!isUnpaidProThemePreview()) return null;
  const label = state.selectedTheme === 'boutique-grid' ? 'Boutique Grid' : 'Compact Table';
  return `Previewing ${label} (Pro Theme) — Upgrade once for $29 to export this theme`;
}

function getCombinedPhotoMap(): Map<string, string> {
  const merged = new Map<string, string>(samplePhotoMap);
  for (const [k, v] of userMediaMap.entries()) merged.set(k, v);
  return merged;
}

function getBuyerCatalog() {
  return toBuyerSafeCatalog(state.brand, state.skus, getCombinedPhotoMap(), {
    tier: isPro() ? 'pro' : 'free',
    maxFreeSkus: FREE_TIER_MAX_SKUS,
  });
}

function showToast(
  message: string,
  tone: 'ok' | 'warn' | 'error' = 'ok',
  undo?: UndoPayload
) {
  if (toastTimer) window.clearTimeout(toastTimer);
  toast = { message, tone, undo };
  renderToast();
  toastTimer = window.setTimeout(() => {
    toast = null;
    renderToast();
  }, undo ? 6500 : 4200);
}

function syncHeadMeta() {
  const meta = ROUTE_META[route];
  document.title = meta.title;
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (link) link.href = meta.canonical;
}

function closeModals(restoreFocus = true) {
  const wasOpen = csvModalOpen || clearModalOpen;
  csvModalOpen = false;
  clearModalOpen = false;
  if (wasOpen) {
    renderAll();
    if (restoreFocus && lastModalTriggerEl && document.contains(lastModalTriggerEl)) {
      lastModalTriggerEl.focus();
    }
    lastModalTriggerEl = null;
  }
}

function focusActiveModal() {
  const modalCard = document.querySelector<HTMLElement>('.modal-backdrop .modal-card');
  if (!modalCard) return;
  const firstFocusable = modalCard.querySelector<HTMLElement>(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  (firstFocusable || modalCard).focus();
}

function navigate(next: AppRoute) {
  if (next !== route) {
    window.history.pushState({}, '', next);
    route = next;
  }
  dataMenuOpen = false;
  privacyJustCleared = false;
  syncHeadMeta();
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function persistAndRefreshDynamic() {
  saveWorkspaceState(state);
  refreshLiveRegions();
}

function isSkuBelowTarget(sku: InternalSku, preset = state.channelPresets[state.activeChannelId]): boolean {
  const m = computeSkuMetrics(sku, preset, state.guardrails);
  return (
    m.channelNetMarginPct === null ||
    m.channelNetMarginPct < state.guardrails.targetNetMarginPct - 1e-9
  );
}

function refreshLiveRegions() {
  const kpiEl = document.getElementById('kpi-ribbon-slot');
  if (kpiEl) kpiEl.innerHTML = renderKpiRibbonInner();

  const previewEl = document.getElementById('buyer-preview-slot');
  if (previewEl) {
    const unpaid = isUnpaidProThemePreview();
    previewEl.setAttribute('data-unpaid-pro-preview', unpaid ? 'true' : 'false');
    previewEl.innerHTML = renderBuyerLineSheetHtml(
      getBuyerCatalog(),
      state.selectedTheme,
      state.paperSize,
      getProPreviewRibbonText()
    );
  }

  const preset = state.channelPresets[state.activeChannelId];
  const sym = state.brand.currencySymbol || '$';

  const feesTabLabel = document.getElementById('fees-tab-label');
  if (feesTabLabel) {
    feesTabLabel.textContent = `Channel Fees (${preset.commissionPct.toFixed(0)}%)`;
  }

  const presetSummaryEl = document.getElementById(`preset-summary-${state.activeChannelId}`);
  if (presetSummaryEl) {
    presetSummaryEl.innerHTML = renderPresetSummaryInner(preset, sym);
  }

  const feesImpactEl = document.getElementById('fees-impact-slot');
  if (feesImpactEl) {
    feesImpactEl.innerHTML = renderFeesImpactInner();
  }

  const belowTargetCount = state.skus.filter((s) => isSkuBelowTarget(s, preset)).length;
  const belowBtn = document.getElementById('filter-below-target-label');
  if (belowBtn) {
    belowBtn.textContent = `Below Target (${belowTargetCount})`;
  }

  state.skus.forEach((sku, idx) => {
    const stripEl = document.getElementById(`sku-margin-strip-${sku.id}`);
    if (stripEl) {
      stripEl.innerHTML = renderSkuMarginStripInner(sku, idx, preset);
    }
    const valEl = document.getElementById(`sku-validation-${sku.id}`);
    if (valEl) {
      valEl.innerHTML = renderSkuValidationInner(sku);
    }
    const wInp = document.querySelector<HTMLInputElement>(`[data-sku-wholesale-input="${sku.id}"]`);
    if (wInp) {
      wInp.classList.toggle('input-invalid', sku.wholesalePrice <= 0);
    }
    if (sku.cogsMode === 'breakdown') {
      const cogsInp = document.querySelector<HTMLInputElement>(`[data-sku-cogs-display="${sku.id}"]`);
      if (cogsInp) cogsInp.value = String(computeSkuMetrics(sku, preset, state.guardrails).effectiveUnitCogs);
    }
  });
}

function renderSkuValidationInner(sku: InternalSku): string {
  const wInvalid = sku.wholesalePrice <= 0;
  const wExceedsR = sku.msrp > 0 && sku.wholesalePrice > sku.msrp;
  let html = '';
  if (wInvalid) {
    html += `<div style="margin-top:6px;font-size:12px;color:#8A1F21;font-weight:600;">Enter a wholesale price greater than $0.</div>`;
  }
  if (wExceedsR) {
    html += `<div style="margin-top:4px;font-size:12px;color:#7A4E0D;">Wholesale exceeds MSRP — check keystone pricing.</div>`;
  }
  return html;
}

function renderPresetSummaryInner(p: ChannelPreset, sym: string): string {
  return `${p.commissionPct.toFixed(1)}% comm · ${escHtml(formatCurrency(p.orderFlatFee, sym))} order fee · ${p.payoutPct.toFixed(1)}% + ${escHtml(formatCurrency(p.payoutFlatFee, sym))} payout`;
}

function renderFeesImpactInner(): string {
  const active = state.channelPresets[state.activeChannelId];
  const direct = state.channelPresets.direct_invoice;
  const sym = state.brand.currencySymbol || '$';

  const orderSkus = state.skus.filter((s) => s.active).slice(0, 4);
  if (orderSkus.length === 0) return '';

  const gross = orderSkus.reduce((sum, s) => sum + s.wholesalePrice * s.casePackQty, 0);
  const directNet = orderSkus.reduce(
    (sum, s) => sum + computeSkuMetrics(s, direct, state.guardrails).channelNetProfitPerUnit * s.casePackQty,
    0
  );
  const activeNet = orderSkus.reduce(
    (sum, s) => sum + computeSkuMetrics(s, active, state.guardrails).channelNetProfitPerUnit * s.casePackQty,
    0
  );

  return `<section class="card" style="background:#FAF8F4;">
    <div style="font-size:12.5px;font-weight:700;margin-bottom:8px;">Illustrative Multi-SKU Opening Order Impact (First ${orderSkus.length} SKUs × 1 Case Pack = <span class="font-mono">${escHtml(formatCurrency(gross, sym))}</span> Gross)</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">
      <div class="card" style="padding:8px 10px;"><div style="color:#665E55;">Direct Net</div><div class="font-mono" style="font-size:14px;font-weight:700;color:#1F5132;">${escHtml(formatCurrency(directNet, sym))}</div></div>
      <div class="card" style="padding:8px 10px;"><div style="color:#665E55;">${escHtml(active.shortLabel)}</div><div class="font-mono" style="font-size:14px;font-weight:700;">${escHtml(formatCurrency(activeNet, sym))}</div></div>
      <div class="card" style="padding:8px 10px;"><div style="color:#665E55;">Fee Delta</div><div class="font-mono" style="font-size:14px;font-weight:700;color:#8A1F21;">${escHtml(formatCurrency(activeNet - directNet, sym))}</div></div>
    </div>
  </section>`;
}

function renderKpiRibbonInner(): string {
  const preset = state.channelPresets[state.activeChannelId];
  const p = computePortfolioSummary(state.skus, preset, state.guardrails);
  const toneClass =
    p.avgNetMarginPct === null
      ? ''
      : p.avgNetMarginPct >= state.guardrails.targetNetMarginPct
        ? 'pill-healthy'
        : p.avgNetMarginPct >= state.guardrails.cautionFloorMarginPct
          ? 'pill-caution'
          : 'pill-danger';

  return `
    <button type="button" class="kpi-chip kpi-chip-interactive" data-action="jump-fees">
      <div class="kpi-chip-label">Active Channel</div>
      <div class="kpi-chip-val">${escHtml(preset.shortLabel)}</div>
    </button>
    <div class="kpi-chip ${toneClass}">
      <div class="kpi-chip-label">Avg Net Margin</div>
      <div class="kpi-chip-val font-mono">${escHtml(formatPercent(p.avgNetMarginPct))}</div>
    </div>
    <button type="button" class="kpi-chip kpi-chip-interactive ${skuFilter === 'below-target' ? 'kpi-chip-active' : ''}" data-action="filter-below-target" title="Click to filter SKUs below target margin">
      <div class="kpi-chip-label">Below ${state.guardrails.targetNetMarginPct.toFixed(0)}% Target</div>
      <div class="kpi-chip-val font-mono" style="color:#8A1F21;">${p.belowTargetCount} of ${p.totalActiveSkus}</div>
    </button>
  `;
}

function renderSkuMarginStripInner(sku: InternalSku, idx: number, preset = state.channelPresets[state.activeChannelId]): string {
  const m = computeSkuMetrics(sku, preset, state.guardrails);
  const sym = state.brand.currencySymbol || '$';
  const pillClass = m.status === 'healthy' ? 'pill-healthy' : m.status === 'caution' ? 'pill-caution' : 'pill-danger';
  const statusText = m.status === 'healthy' ? 'Healthy' : m.status === 'caution' ? 'Caution' : 'Danger';

  const belowTarget =
    m.channelNetMarginPct !== null &&
    m.channelNetMarginPct < state.guardrails.targetNetMarginPct - 1e-9 &&
    m.suggestedMinWholesale !== null;

  return `
    <div class="row-between">
      <div class="row-wrap" style="gap:6px;">
        <span class="pill font-mono ${pillClass}">${ICON_DOT} ${statusText} ${escHtml(formatPercent(m.channelNetMarginPct))} (${escHtml(formatCurrency(m.channelNetProfitPerUnit, sym))}/u)</span>
        <span class="pill font-mono ${m.isBelowKeystone ? 'pill-caution' : 'pill-neutral'}" title="Descriptive retail math: MSRP / Wholesale (2.00x = 50% retailer margin)">
          Retail ${escHtml(formatPercent(m.retailerMarginPct))} (${escHtml(formatKeystone(m.keystoneRatio))})${m.isBelowKeystone ? ` ${ICON_ALERT} &lt;2×` : ''}
        </span>
        <span class="font-mono" style="font-size:11.5px;color:#524B44;">Direct ${escHtml(formatPercent(m.directMakerMarginPct))} · Fee ${escHtml(formatCurrency(m.totalChannelFeePerUnit, sym))}/u</span>
      </div>
      <span class="inline-meta">${ICON_LOCK} Private Simulation Only</span>
    </div>
    ${
      belowTarget
        ? `<div class="min-w-bar">
            <span style="color:#524B44;">To hit <strong class="font-mono" style="color:#1E1B18;">${state.guardrails.targetNetMarginPct.toFixed(0)}%</strong> target net margin, min wholesale is <strong class="font-mono" style="color:#1E1B18;">${escHtml(formatCurrency(m.suggestedMinWholesale, sym))}</strong>.</span>
            <div class="row-wrap" style="gap:6px;">
              <button type="button" class="btn btn-editorial btn-sm" data-action="apply-min-w" data-idx="${idx}" data-sync-msrp="0">Apply ${escHtml(formatCurrency(m.suggestedMinWholesale, sym))}</button>
              <button type="button" class="btn btn-outline btn-sm" data-action="apply-min-w" data-idx="${idx}" data-sync-msrp="1">Apply + 2× MSRP (${escHtml(formatCurrency(m.suggestedKeystoneMsrp, sym))})</button>
            </div>
          </div>`
        : ''
    }
  `;
}

function renderCatalogTabHtml(): string {
  const photos = getCombinedPhotoMap();
  const preset = state.channelPresets[state.activeChannelId];
  const sym = state.brand.currencySymbol || '$';

  const belowTargetCount = state.skus.filter((s) => isSkuBelowTarget(s, preset)).length;
  const indexedSkus = state.skus.map((sku, idx) => ({ sku, idx }));
  const visibleEntries =
    skuFilter === 'below-target'
      ? indexedSkus.filter(({ sku }) => isSkuBelowTarget(sku, preset))
      : indexedSkus;

  const allVisibleExpanded =
    visibleEntries.length > 0 && visibleEntries.every(({ sku }) => expandedSkuIds.has(sku.id));

  let activePos = 0;
  const activePositions = new Map<string, number>();
  for (const sku of state.skus) {
    if (sku.active) {
      activePos += 1;
      activePositions.set(sku.id, activePos);
    }
  }

  const skuCardsHtml = visibleEntries
    .map(({ sku, idx }) => {
      const pos = activePositions.get(sku.id) ?? 0;
      const excludedFree = !isPro() && sku.active && pos > FREE_TIER_MAX_SKUS;
      const photoUrl = sku.photoId ? (photos.get(sku.photoId) ?? null) : null;
      const m = computeSkuMetrics(sku, preset, state.guardrails);
      const wInvalid = sku.wholesalePrice <= 0;
      const isExpanded = expandedSkuIds.has(sku.id);
      const pillClass = m.status === 'healthy' ? 'pill-healthy' : m.status === 'caution' ? 'pill-caution' : 'pill-danger';
      const statusText = m.status === 'healthy' ? 'Healthy' : m.status === 'caution' ? 'Caution' : 'Danger';

      if (!isExpanded) {
        return `<article class="card sku-summary-row" data-sku-row="${escHtml(sku.id)}" style="${sku.active ? '' : 'opacity:0.65;'}">
          <button type="button" class="sku-summary-trigger" data-action="toggle-sku-expand" data-sku-id="${escHtml(sku.id)}" aria-expanded="false">
            <div class="sku-summary-thumb">
              ${
                photoUrl
                  ? `<img src="${escHtml(photoUrl)}" alt="${escHtml(sku.name || 'Product')}" />`
                  : `<span class="font-mono" style="font-size:9px;color:#665E55;">IMG</span>`
              }
            </div>
            <div class="sku-summary-ident">
              <div class="sku-summary-name">
                <span class="font-mono sku-summary-code">${escHtml(sku.sku || 'SKU')}</span>
                <strong>${escHtml(sku.name || 'Untitled Product')}</strong>
                ${excludedFree ? `<span class="pill pill-brass" style="padding:1px 6px;font-size:10px;">Sim Only</span>` : ''}
              </div>
              ${sku.variant ? `<div class="sku-summary-variant">${escHtml(sku.variant)}</div>` : ''}
            </div>
            <div class="sku-summary-prices font-mono">
              <span>${escHtml(formatCurrency(sku.wholesalePrice, sym))}</span>
              <span class="sku-summary-sep">/</span>
              <span class="sku-summary-msrp">${escHtml(formatCurrency(sku.msrp, sym))}</span>
            </div>
            <span class="pill font-mono ${pillClass} sku-summary-pill">${ICON_DOT} ${statusText} ${escHtml(formatPercent(m.channelNetMarginPct))}</span>
            <span class="sku-summary-edit">Edit ${ICON_CHEVRON_DOWN}</span>
          </button>
        </article>`;
      }

      const showCogsBreakdown = sku.cogsMode === 'breakdown' && expandedCogsSkuIds.has(sku.id);

      return `<article class="card sku-card-expanded" data-sku-row="${escHtml(sku.id)}" style="${sku.active ? '' : 'opacity:0.7;'}">
        <div class="sku-top">
          <div class="photo-slot" data-drop-sku="${escHtml(sku.id)}">
            ${
              photoUrl
                ? `<img src="${escHtml(photoUrl)}" alt="${escHtml(sku.name || 'Product')}" />`
                : `<button type="button" data-action="pick-sku-photo" data-sku-id="${escHtml(sku.id)}" style="border:0;background:transparent;font-size:10.5px;color:#524B44;padding:4px;">+ Photo</button>`
            }
            <div class="photo-slot-actions">
              <button type="button" data-action="pick-sku-photo" data-sku-id="${escHtml(sku.id)}" aria-label="Replace photo for ${escHtml(sku.name || sku.sku)}">Edit</button>
              ${
                photoUrl
                  ? `<button type="button" data-action="remove-sku-photo" data-sku-id="${escHtml(sku.id)}" aria-label="Remove photo for ${escHtml(sku.name || sku.sku)}" style="color:#8A1F21;">${ICON_CLOSE}</button>`
                  : ''
              }
            </div>
            <button type="button" class="photo-touch-badge" data-action="pick-sku-photo" data-sku-id="${escHtml(sku.id)}" aria-label="Edit photo for ${escHtml(sku.name || sku.sku)}">Edit</button>
          </div>

          <div style="min-width:0;flex:1;" class="stack">
            <div class="row-between">
              <div class="row-wrap">
                <input type="text" class="font-mono" value="${escHtml(sku.sku)}" data-sku-field="sku" data-idx="${idx}" aria-label="SKU Code" style="width:124px;padding:4px 8px;font-size:12.5px;" />
                <label class="row-wrap" style="font-size:12px;color:#524B44;gap:5px;cursor:pointer;">
                  <input type="checkbox" ${sku.active ? 'checked' : ''} data-sku-field="active" data-idx="${idx}" style="width:auto;" /> Active
                </label>
                ${
                  excludedFree
                    ? `<span class="pill pill-brass" style="font-size:10.5px;">Simulator Only (Free PDF includes top 6)</span>`
                    : ''
                }
              </div>
              <div class="sku-card-actions">
                <button type="button" class="btn-icon" ${idx === 0 ? 'disabled' : ''} data-action="move-sku" data-idx="${idx}" data-dir="-1" aria-label="Move SKU up">${ICON_ARROW_UP}</button>
                <button type="button" class="btn-icon" ${idx === state.skus.length - 1 ? 'disabled' : ''} data-action="move-sku" data-idx="${idx}" data-dir="1" aria-label="Move SKU down">${ICON_ARROW_DOWN}</button>
                <button type="button" class="btn-icon" data-action="dup-sku" data-idx="${idx}" aria-label="Duplicate SKU">${ICON_COPY}</button>
                <button type="button" class="btn-icon btn-icon-danger" data-action="del-sku" data-idx="${idx}" aria-label="Delete SKU">${ICON_CLOSE}</button>
                <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-sku-expand" data-sku-id="${escHtml(sku.id)}" aria-expanded="true" aria-label="Collapse SKU row">Done ${ICON_CHEVRON_UP}</button>
              </div>
            </div>

            <div class="grid-2">
              <input type="text" value="${escHtml(sku.name)}" placeholder="Product Name" data-sku-field="name" data-sku-name-input="${escHtml(sku.id)}" data-idx="${idx}" aria-label="Product Name" style="font-weight:600;" />
              <input type="text" value="${escHtml(sku.variant)}" placeholder="Variant / Size" data-sku-field="variant" data-idx="${idx}" aria-label="Variant or Size" />
            </div>
          </div>
        </div>

        <div class="sku-num-grid">
          <div class="field-box field-box-private">
            <div class="row-between" style="margin-bottom:4px;">
              <label style="margin:0;display:inline-flex;align-items:center;gap:4px;">${ICON_LOCK} COGS (${escHtml(sym)})</label>
              <div class="row-wrap" style="gap:6px;">
                ${
                  sku.cogsMode === 'breakdown'
                    ? `<button type="button" data-action="toggle-cogs-panel" data-sku-id="${escHtml(sku.id)}" style="border:0;background:transparent;padding:0;font-size:10.5px;font-weight:700;text-decoration:underline;color:#78501A;">${showCogsBreakdown ? 'Hide Split' : 'Edit Split'}</button>
                       <button type="button" data-action="toggle-cogs-mode" data-idx="${idx}" style="border:0;background:transparent;padding:0;font-size:10.5px;font-weight:600;color:#665E55;">Flat</button>`
                    : `<button type="button" data-action="toggle-cogs-mode" data-idx="${idx}" style="border:0;background:transparent;padding:0;font-size:10.5px;font-weight:700;text-decoration:underline;color:#78501A;">Split</button>`
                }
              </div>
            </div>
            <input type="number" min="0" step="0.05" value="${sku.cogsMode === 'breakdown' ? m.effectiveUnitCogs : sku.unitCogs}" ${sku.cogsMode === 'breakdown' ? 'disabled' : ''} data-sku-field="unitCogs" data-idx="${idx}" data-sku-cogs-display="${escHtml(sku.id)}" aria-label="Private Unit COGS" />
          </div>

          <div class="field-box">
            <label>Wholesale (${escHtml(sym)})</label>
            <input type="number" min="0" step="0.25" value="${sku.wholesalePrice}" class="${wInvalid ? 'input-invalid' : ''}" data-sku-field="wholesalePrice" data-sku-wholesale-input="${escHtml(sku.id)}" data-idx="${idx}" aria-label="Wholesale price" />
          </div>

          <div class="field-box">
            <div class="row-between" style="margin-bottom:4px;">
              <label style="margin:0;">MSRP (${escHtml(sym)})</label>
              <button type="button" data-action="snap-keystone" data-idx="${idx}" title="Snap MSRP to 2.00x Keystone" style="border:0;background:transparent;padding:0;font-size:10.5px;font-weight:700;color:#3D5245;">2×</button>
            </div>
            <input type="number" min="0" step="0.5" value="${sku.msrp}" data-sku-field="msrp" data-idx="${idx}" aria-label="MSRP" />
          </div>

          <div class="field-box">
            <label>Case Pack</label>
            <input type="number" min="1" step="1" value="${sku.casePackQty}" data-sku-field="casePackQty" data-idx="${idx}" aria-label="Case Pack" />
          </div>

          <div class="field-box">
            <label>MOQ (Units)</label>
            <input type="number" min="1" step="1" value="${sku.moq}" data-sku-field="moq" data-idx="${idx}" aria-label="MOQ" />
          </div>
        </div>

        ${
          showCogsBreakdown
            ? `<div class="cogs-breakdown-grid">
                <div class="cogs-bd-item">
                  <label class="field-label" style="color:#8A1F21;">Materials (${escHtml(sym)})</label>
                  <input type="number" min="0" step="0.05" class="font-mono" value="${sku.cogsBreakdown.materials}" data-sku-breakdown="materials" data-idx="${idx}" />
                </div>
                <div class="cogs-bd-item">
                  <label class="field-label" style="color:#8A1F21;">Packaging (${escHtml(sym)})</label>
                  <input type="number" min="0" step="0.05" class="font-mono" value="${sku.cogsBreakdown.packaging}" data-sku-breakdown="packaging" data-idx="${idx}" />
                </div>
                <div class="cogs-bd-item">
                  <label class="field-label" style="color:#8A1F21;">Labor (${escHtml(sym)})</label>
                  <input type="number" min="0" step="0.05" class="font-mono" value="${sku.cogsBreakdown.labor}" data-sku-breakdown="labor" data-idx="${idx}" />
                </div>
              </div>`
            : ''
        }

        <div id="sku-validation-${escHtml(sku.id)}" aria-live="polite">${renderSkuValidationInner(sku)}</div>

        <div id="sku-margin-strip-${escHtml(sku.id)}" class="margin-strip">
          ${renderSkuMarginStripInner(sku, idx, preset)}
        </div>
      </article>`;
    })
    .join('');

  return `<div class="stack" id="sku-ledger-list">
    <div class="ledger-utility-bar">
      <div class="row-wrap" style="gap:8px;">
        <button type="button" class="btn btn-primary" data-action="add-sku">${ICON_PLUS} Add SKU</button>
        <button type="button" class="btn btn-outline" data-action="open-csv-import">Import CSV ${!isPro() ? '<span class="pill pill-brass" style="padding:1px 6px;font-size:9.5px;">PRO</span>' : ''}</button>
      </div>
      <div class="row-wrap" style="gap:8px;">
        <div class="filter-segmented" role="group" aria-label="Filter SKUs by margin health">
          <button type="button" class="${skuFilter === 'all' ? 'active' : ''}" data-action="set-sku-filter" data-filter="all">All (${state.skus.length})</button>
          <button type="button" class="${skuFilter === 'below-target' ? 'active' : ''}" data-action="set-sku-filter" data-filter="below-target"><span id="filter-below-target-label">Below Target (${belowTargetCount})</span></button>
        </div>
        ${
          visibleEntries.length > 0
            ? `<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-expand-all">${allVisibleExpanded ? 'Collapse All' : 'Expand All'}</button>`
            : ''
        }
      </div>
    </div>

    <div class="card row-between" style="background:#FAF8F4;padding:8px 12px;">
      <div class="row-wrap" style="gap:6px;">
        <span style="font-size:12px;font-weight:700;color:#524B44;">Channel:</span>
        ${CHANNEL_ORDER.map((cid) => {
          const p = state.channelPresets[cid];
          const active = cid === state.activeChannelId;
          return `<button type="button" data-action="select-channel" data-channel="${cid}" class="pill channel-pill" style="cursor:pointer;${
            active
              ? 'background:#3D5245;border-color:#3D5245;color:#FAF8F4;'
              : 'background:#fff;color:#524B44;'
          }">${escHtml(p.shortLabel)}</button>`;
        }).join('')}
      </div>
      <button type="button" data-action="jump-fees" style="border:0;background:transparent;font-size:12px;font-weight:700;color:#3D5245;text-decoration:underline;">Edit Rates</button>
    </div>

    ${
      state.skus.length === 0
        ? `<div class="card" style="text-align:center;padding:34px 20px;border-style:dashed;border-color:#C7BDB0;">
            <h2 class="font-serif" style="margin:0;font-size:19px;">Your wholesale catalog is empty</h2>
            <p style="margin:8px auto 14px;max-width:420px;font-size:13.5px;color:#524B44;">Add your first product row manually, import a Shopify/Etsy CSV (Pro), or load the sample Artisan Candle &amp; Apothecary Co. catalog.</p>
            <div class="row-wrap" style="justify-content:center;">
              <button type="button" class="btn btn-primary" data-action="add-sku">${ICON_PLUS} Add First SKU</button>
              <button type="button" class="btn btn-outline" data-action="load-sample">Load Sample Apothecary Catalog</button>
            </div>
          </div>`
        : visibleEntries.length === 0
          ? `<div class="card" style="text-align:center;padding:28px 20px;">
              <p style="margin:0 0 12px;font-size:14px;color:#1F5132;font-weight:600;">All ${state.skus.length} SKUs meet your ${state.guardrails.targetNetMarginPct.toFixed(0)}% net margin target on ${escHtml(preset.shortLabel)}.</p>
              <button type="button" class="btn btn-outline btn-sm" data-action="set-sku-filter" data-filter="all">Show All SKUs</button>
            </div>`
          : skuCardsHtml
    }
  </div>`;
}

function renderFeesTabHtml(): string {
  const active = state.channelPresets[state.activeChannelId];
  const sym = state.brand.currencySymbol || '$';

  return `<div class="stack">
    <div class="row-between">
      <div>
        <h2 class="font-serif" style="margin:0;font-size:19px;">Channel Fee Presets (Editable Estimates)</h2>
        <p style="margin:2px 0 0;font-size:13px;color:#524B44;">Plain-text illustrative presets. Edit any commission, order fee, or payout rate below.</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" data-action="reset-presets">${ICON_REFRESH} Reset Defaults</button>
    </div>

    <div class="preset-grid">
      ${CHANNEL_ORDER.map((cid) => {
        const p = state.channelPresets[cid];
        const sel = cid === state.activeChannelId;
        return `<button type="button" class="preset-card ${sel ? 'selected' : ''}" data-action="select-channel" data-channel="${cid}">
          <div class="row-between">
            <strong style="font-size:13.5px;">${escHtml(p.label)}</strong>
            ${sel ? `<span class="pill" style="background:#3D5245;border-color:#3D5245;color:#FAF8F4;font-size:10px;">Active</span>` : ''}
          </div>
          <div id="preset-summary-${cid}" class="font-mono" style="margin-top:6px;font-size:11.5px;color:#524B44;">${renderPresetSummaryInner(p, sym)}</div>
          <div style="margin-top:4px;font-size:11.5px;color:#665E55;">${escHtml(p.description)}</div>
        </button>`;
      }).join('')}
    </div>

    <section class="card stack">
      <div class="row-between">
        <strong style="font-size:14.5px;">Edit Rates: ${escHtml(active.shortLabel)}</strong>
        <span class="pill pill-neutral">User-Editable Estimate</span>
      </div>
      <div class="grid-4">
        <div>
          <label class="field-label" for="fee-comm">Commission (%)</label>
          <input id="fee-comm" type="number" min="0" max="80" step="0.5" class="font-mono" value="${active.commissionPct}" data-fee-field="commissionPct" />
        </div>
        <div>
          <label class="field-label" for="fee-order">Order Flat (${escHtml(sym)})</label>
          <input id="fee-order" type="number" min="0" step="0.5" class="font-mono" value="${active.orderFlatFee}" data-fee-field="orderFlatFee" />
        </div>
        <div>
          <label class="field-label" for="fee-pay-pct">Payout (%)</label>
          <input id="fee-pay-pct" type="number" min="0" max="30" step="0.1" class="font-mono" value="${active.payoutPct}" data-fee-field="payoutPct" />
        </div>
        <div>
          <label class="field-label" for="fee-pay-flat">Payout Flat (${escHtml(sym)})</label>
          <input id="fee-pay-flat" type="number" min="0" step="0.05" class="font-mono" value="${active.payoutFlatFee}" data-fee-field="payoutFlatFee" />
        </div>
      </div>

      <div class="grid-2" style="border-top:1px solid #EFEAE2;padding-top:12px;">
        <div class="stack" style="gap:6px;">
          <div class="field-label" style="margin:0;">Flat-Fee Amortization Basis</div>
          <label class="row-wrap" style="font-size:13px;cursor:pointer;">
            <input type="radio" name="amort-mode" value="sku_moq" ${state.guardrails.flatFeeAmortizationMode === 'sku_moq' ? 'checked' : ''} data-guardrail="flatFeeAmortizationMode" style="width:auto;" />
            <span>Per-SKU MOQ (conservative)</span>
          </label>
          <label class="row-wrap" style="font-size:13px;cursor:pointer;">
            <input type="radio" name="amort-mode" value="assumed_order_units" ${state.guardrails.flatFeeAmortizationMode === 'assumed_order_units' ? 'checked' : ''} data-guardrail="flatFeeAmortizationMode" style="width:auto;" />
            <span>Assumed Order:</span>
            <input type="number" min="1" max="10000" class="font-mono" value="${state.guardrails.assumedOpeningOrderUnits}" data-guardrail="assumedOpeningOrderUnits" style="width:74px;padding:4px 6px;" />
            <span style="font-size:12px;color:#665E55;">units</span>
          </label>
        </div>
        <div class="grid-2">
          <div>
            <label class="field-label" for="guard-target">Target Healthy (%)</label>
            <input id="guard-target" type="number" min="5" max="85" step="1" class="font-mono" value="${state.guardrails.targetNetMarginPct}" data-guardrail="targetNetMarginPct" />
          </div>
          <div>
            <label class="field-label" for="guard-caution">Caution Floor (%)</label>
            <input id="guard-caution" type="number" min="0" max="84" step="1" class="font-mono" value="${state.guardrails.cautionFloorMarginPct}" data-guardrail="cautionFloorMarginPct" />
          </div>
        </div>
      </div>
    </section>

    <div id="fees-impact-slot" aria-live="polite">${renderFeesImpactInner()}</div>

    <aside class="notice-neutral" aria-label="Independent Tool Notice and Estimates Disclaimer">
      <p style="margin:0 0 8px;"><strong style="color:#1E1B18;">Independent Tool Notice:</strong> ${escHtml(NOTICE_1_INDEPENDENT_TOOL)}</p>
      <p style="margin:0;"><strong style="color:#1E1B18;">Estimates &amp; Non-Advice Disclaimer:</strong> ${escHtml(NOTICE_1_ESTIMATES_NON_ADVICE)}</p>
    </aside>
  </div>`;
}

function renderBrandTabHtml(): string {
  const b = state.brand;
  const photos = getCombinedPhotoMap();
  const logoUrl = b.logoPhotoId ? (photos.get(b.logoPhotoId) ?? null) : null;

  return `<div class="stack">
    <section class="card stack">
      <div>
        <h2 class="font-serif" style="margin:0;font-size:19px;">Brand Header &amp; Local Logo</h2>
        <p style="margin:2px 0 0;font-size:13px;color:#524B44;">Appears on your buyer-facing line sheet. Uploaded logos stay strictly in your browser&apos;s IndexedDB.</p>
      </div>
      <div class="grid-2">
        <div>
          <label class="field-label" for="brand-name">Brand / Studio Name</label>
          <input id="brand-name" type="text" value="${escHtml(b.brandName)}" data-brand-field="brandName" />
        </div>
        <div>
          <label class="field-label" for="brand-season">Season / Catalog Label</label>
          <input id="brand-season" type="text" value="${escHtml(b.seasonLabel)}" data-brand-field="seasonLabel" />
        </div>
      </div>
      <div>
        <label class="field-label" for="brand-tagline">Short Brand Positioning</label>
        <input id="brand-tagline" type="text" value="${escHtml(b.tagline)}" data-brand-field="tagline" />
      </div>
      <div class="grid-2">
        <div>
          <label class="field-label" for="brand-url">Website / Ordering URL</label>
          <input id="brand-url" type="text" value="${escHtml(b.websiteOrPortalUrl)}" data-brand-field="websiteOrPortalUrl" />
        </div>
        <div>
          <label class="field-label" for="brand-curr">Display Currency</label>
          <select id="brand-curr" data-brand-field="currencyCode">
            ${[
              ['USD', '$', 'USD ($)'],
              ['CAD', 'CA$', 'CAD (CA$)'],
              ['EUR', '€', 'EUR (€)'],
              ['GBP', '£', 'GBP (£)'],
              ['AUD', 'A$', 'AUD (A$)'],
            ]
              .map(([code, _s, lbl]) => `<option value="${code}" ${b.currencyCode === code ? 'selected' : ''}>${lbl}</option>`)
              .join('')}
          </select>
        </div>
      </div>
      <div class="row-between" style="border:1px solid #E2DBD0;background:#FAF8F4;border-radius:6px;padding:10px;">
        <div class="row-wrap">
          ${
            logoUrl
              ? `<img src="${escHtml(logoUrl)}" alt="Brand logo" style="height:38px;max-width:130px;object-fit:contain;background:#fff;border:1px solid #E2DBD0;border-radius:4px;padding:3px;" />`
              : `<div style="height:38px;width:88px;border:1px dashed #948A7E;background:#fff;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#665E55;">No Logo</div>`
          }
          <div style="font-size:12.5px;"><strong style="display:block;">Local Brand Logo (Optional)</strong><span style="font-size:11.5px;color:#665E55;">PNG, JPG, WebP, or SVG (max 480×160 px, transparency preserved).</span></div>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-outline btn-sm" data-action="pick-brand-logo">${logoUrl ? 'Replace Logo' : 'Upload Logo'}</button>
          ${logoUrl ? `<button type="button" class="btn btn-danger-outline btn-sm" data-action="remove-brand-logo">Remove</button>` : ''}
        </div>
      </div>
    </section>

    <section class="card stack">
      <div>
        <h2 class="font-serif" style="margin:0;font-size:19px;">Ordering &amp; Wholesale Information</h2>
        <p style="margin:2px 0 0;font-size:13px;color:#524B44;">Strictly 6 concise operational fields rendered under <strong>Ordering &amp; Wholesale Information</strong> on your line sheet.</p>
      </div>
      <div class="grid-2">
        <div>
          <label class="field-label" for="ord-1">1. Opening Order Minimum</label>
          <input id="ord-1" type="text" value="${escHtml(b.openingOrderMinimum)}" data-brand-field="openingOrderMinimum" />
        </div>
        <div>
          <label class="field-label" for="ord-2">2. Reorder Minimum</label>
          <input id="ord-2" type="text" value="${escHtml(b.reorderMinimum)}" data-brand-field="reorderMinimum" />
        </div>
        <div>
          <label class="field-label" for="ord-3">3. Lead Time</label>
          <input id="ord-3" type="text" value="${escHtml(b.leadTime)}" data-brand-field="leadTime" />
        </div>
        <div>
          <label class="field-label" for="ord-4">4. Payment Preference</label>
          <input id="ord-4" type="text" value="${escHtml(b.paymentPreference)}" data-brand-field="paymentPreference" />
        </div>
      </div>
      <div>
        <label class="field-label" for="ord-5">5. Shipping / Freight Note</label>
        <input id="ord-5" type="text" value="${escHtml(b.shippingFreightNote)}" data-brand-field="shippingFreightNote" />
      </div>
      <div>
        <label class="field-label" for="ord-6">6. Contact / Ordering Instructions</label>
        <textarea id="ord-6" rows="2" data-brand-field="contactOrderingInstructions">${escHtml(b.contactOrderingInstructions)}</textarea>
      </div>
      <aside class="notice-brass" aria-label="Operational Summary Notice">
        <strong style="color:#1E1B18;">Operational Summary Only (Not a Legal Contract):</strong> ${escHtml(NOTICE_2_OPERATIONAL_SUMMARY)}
      </aside>
    </section>
  </div>`;
}

function renderCsvModalHtml(): string {
  if (!csvModalOpen) return '';
  const sym = state.brand.currencySymbol || '$';
  const mapped =
    csvAnalysis && csvMapping
      ? mapRowsWithMapping(csvAnalysis.headers, csvAnalysis.rawRows, csvAnalysis.format, csvMapping)
      : null;

  const fields: Array<[keyof CsvColumnMapping, string]> = [
    ['sku', 'SKU'],
    ['name', 'Product Name'],
    ['variant', 'Variant / Size'],
    ['unitCogs', 'Unit COGS'],
    ['wholesalePrice', 'Wholesale Price'],
    ['msrp', 'MSRP / Retail'],
    ['casePackQty', 'Case Pack'],
    ['moq', 'MOQ'],
  ];

  return `<div class="modal-backdrop" data-modal-backdrop="csv" role="dialog" aria-modal="true" aria-labelledby="csv-modal-title">
    <div class="modal-card modal-card-lg stack" tabindex="-1">
      <div class="row-between">
        <div>
          <h2 id="csv-modal-title" class="font-serif" style="margin:0;font-size:20px;">Import Shopify, Etsy, or Generic Product CSV</h2>
          <p style="margin:2px 0 0;font-size:13px;color:#524B44;">Parsed 100% locally in your browser. Zero server uploads; remote image URLs are ignored.</p>
        </div>
        <button type="button" class="btn-icon modal-close-btn" data-action="close-modals" aria-label="Close CSV dialog">${ICON_CLOSE}</button>
      </div>
      ${
        !csvAnalysis || !csvMapping || !mapped
          ? `<div style="border:2px dashed #C7BDB0;background:#FAF8F4;border-radius:10px;padding:34px 18px;text-align:center;">
              <p style="margin:0;font-weight:700;">Choose a Shopify, Etsy, or Generic Wholesale CSV file</p>
              <p style="margin:6px auto 14px;max-width:440px;font-size:12.5px;color:#665E55;">Auto-detects format and provides an interactive column mapper and 5-row preview before import.</p>
              <button type="button" class="btn btn-primary" data-action="pick-csv-file">Choose CSV File</button>
              ${csvError ? `<p role="alert" style="margin-top:10px;color:#8A1F21;font-size:12.5px;font-weight:600;">${escHtml(csvError)}</p>` : ''}
            </div>`
          : `<div class="stack">
              <div class="row-between" style="border:1px solid #E2DBD0;background:#FAF8F4;border-radius:6px;padding:8px 12px;">
                <div class="row-wrap">
                  <span class="pill pill-healthy">${escHtml(csvAnalysis.formatLabel)}</span>
                  <span class="font-mono" style="font-size:12px;color:#524B44;">${escHtml(csvFileName)}</span>
                </div>
                <button type="button" data-action="reset-csv-import" style="border:0;background:transparent;text-decoration:underline;font-size:12px;color:#524B44;">Choose another file</button>
              </div>
              <div class="grid-4">
                ${fields
                  .map(
                    ([key, lbl]) => `<div>
                      <label class="field-label">${escHtml(lbl)}</label>
                      <select data-csv-map="${key}">
                        <option value="">— None —</option>
                        ${csvAnalysis!.headers
                          .map(
                            (h) => `<option value="${escHtml(h)}" ${csvMapping![key] === h ? 'selected' : ''}>${escHtml(h)}</option>`
                          )
                          .join('')}
                      </select>
                    </div>`
                  )
                  .join('')}
              </div>
              <div class="row-between" style="font-size:12.5px;">
                <div>
                  <strong style="color:#1F5132;">${mapped.validRows.length} valid rows ready</strong>
                  ${mapped.skippedRows.length > 0 ? `<span style="color:#7A4E0D;"> · ${mapped.skippedRows.length} skipped</span>` : ''}
                </div>
                <div class="row-wrap" style="font-size:12.5px;">
                  <label class="row-wrap" style="gap:4px;cursor:pointer;"><input type="radio" name="csv-mode" value="replace" ${csvImportMode === 'replace' ? 'checked' : ''} data-csv-mode="replace" style="width:auto;" /> Replace Catalog</label>
                  <label class="row-wrap" style="gap:4px;cursor:pointer;"><input type="radio" name="csv-mode" value="append" ${csvImportMode === 'append' ? 'checked' : ''} data-csv-mode="append" style="width:auto;" /> Append</label>
                </div>
              </div>
              <div class="data-table-wrap">
                <table class="data-table">
                  <thead><tr><th>SKU</th><th>Product</th><th style="text-align:right;">COGS</th><th style="text-align:right;">Wholesale</th><th style="text-align:right;">MSRP</th><th>Flags</th></tr></thead>
                  <tbody>
                    ${mapped.validRows
                      .slice(0, 5)
                      .map(
                        ({ sku, flags }) => `<tr>
                          <td class="font-mono">${escHtml(sku.sku)}</td>
                          <td><strong>${escHtml(sku.name)}</strong>${sku.variant ? `<div style="font-size:11px;color:#665E55;">${escHtml(sku.variant)}</div>` : ''}</td>
                          <td class="font-mono" style="text-align:right;">${escHtml(formatCurrency(sku.unitCogs, sym))}</td>
                          <td class="font-mono" style="text-align:right;">${escHtml(formatCurrency(sku.wholesalePrice, sym))}</td>
                          <td class="font-mono" style="text-align:right;">${escHtml(formatCurrency(sku.msrp, sym))}</td>
                          <td style="font-size:11px;color:#7A4E0D;">${escHtml(flags.join('; ') || 'Ready')}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
              <div class="row-wrap" style="justify-content:flex-end;">
                <button type="button" class="btn btn-outline" data-action="close-modals">Cancel</button>
                <button type="button" class="btn btn-primary" ${mapped.validRows.length === 0 ? 'disabled' : ''} data-action="confirm-csv-import">Import ${mapped.validRows.length} SKUs</button>
              </div>
            </div>`
      }
    </div>
  </div>`;
}

function renderClearModalHtml(): string {
  if (!clearModalOpen) return '';
  return `<div class="modal-backdrop" data-modal-backdrop="clear" role="dialog" aria-modal="true" aria-labelledby="clear-title">
    <div class="modal-card stack" style="max-width:460px;border-color:#DF9D98;" tabindex="-1">
      <div class="row-between">
        <h2 id="clear-title" class="font-serif" style="margin:0;font-size:19px;color:#8A1F21;">Clear all local StockistSheet data?</h2>
        <button type="button" class="btn-icon modal-close-btn" data-action="close-modals" aria-label="Close confirmation">${ICON_CLOSE}</button>
      </div>
      <p style="margin:0;font-size:14px;color:#524B44;line-height:1.55;">This permanently deletes your saved SKU catalog, pricing presets, brand ordering info, license key (<code>localStorage</code>), and all locally stored product photos and logos (<code>IndexedDB</code>) on this browser. Export a JSON backup first if you want to keep a copy.</p>
      <div class="row-wrap" style="justify-content:flex-end;">
        <button type="button" class="btn btn-outline" data-action="close-modals">Cancel</button>
        <button type="button" class="btn btn-danger-solid" data-action="confirm-clear-data">Yes, Permanently Clear Local Data</button>
      </div>
    </div>
  </div>`;
}

function renderToast() {
  const slot = document.getElementById('toast-slot');
  if (!slot) return;
  if (!toast) {
    slot.innerHTML = '';
    return;
  }
  const style =
    toast.tone === 'error'
      ? 'background:#FBECEB;border-color:#DF9D98;color:#8A1F21;'
      : toast.tone === 'warn'
        ? 'background:#FDF4E3;border-color:#E5C58A;color:#7A4E0D;'
        : 'background:#EAF3EC;border-color:#B7D5BF;color:#1F5132;';

  slot.innerHTML = `<div class="toast" role="status" aria-live="polite" style="${style}">
    <span>${escHtml(toast.message)}</span>
    ${toast.undo ? `<button type="button" class="btn btn-primary btn-sm" data-action="undo-delete">Undo</button>` : ''}
  </div>`;
}

function renderStudioMainHtml(): string {
  const activeCount = state.skus.filter((s) => s.active).length;
  const preset = state.channelPresets[state.activeChannelId];
  const unpaidProPreview = isUnpaidProThemePreview();
  const ribbon = getProPreviewRibbonText();

  return `<main id="studio-workspace" class="container">
    <section class="studio-chrome value-strip">
      <div class="value-strip-copy">
        <div class="value-strip-eyebrow-row">
          <div class="eyebrow">100% Browser-Local · Zero Login · Private COGS Stay on Your Device</div>
          <nav class="value-jump-links" aria-label="Page sections">
            <a href="#pricing">Pricing</a>
            <span aria-hidden="true">·</span>
            <a href="#faq">FAQ</a>
          </nav>
        </div>
        <h1>Wholesale Margin Simulator &amp; Instant Boutique PDF Line Sheet Studio</h1>
        <p class="value-strip-subtitle">Audit landed COGS against 50% keystone margins and editable marketplace fees—then export a buyer-safe PDF line sheet with private costs automatically stripped.</p>
      </div>
      <div id="kpi-ribbon-slot" class="kpi-ribbon" aria-live="polite">${renderKpiRibbonInner()}</div>
    </section>

    <div class="mobile-switcher">
      <div class="segmented">
        <button type="button" class="${mobilePane === 'studio' ? 'active' : ''}" data-action="mobile-pane" data-pane="studio">Catalog &amp; Margins (${state.skus.length})</button>
        <button type="button" class="${mobilePane === 'preview' ? 'active' : ''}" data-action="mobile-pane" data-pane="preview">Live PDF Preview &amp; Export</button>
      </div>
    </div>

    <div class="studio-grid">
      <section class="editor-pane stack ${mobilePane === 'preview' ? 'pane-hidden-mobile' : ''}">
        <div class="tabs-bar" role="tablist" aria-label="Studio workspace sections">
          <button type="button" role="tab" aria-selected="${activeTab === 'catalog'}" class="${activeTab === 'catalog' ? 'active' : ''}" data-action="studio-tab" data-tab="catalog">Catalog &amp; Margins (${state.skus.length})</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'fees'}" class="${activeTab === 'fees' ? 'active' : ''}" data-action="studio-tab" data-tab="fees"><span id="fees-tab-label">Channel Fees (${preset.commissionPct.toFixed(0)}%)</span></button>
          <button type="button" role="tab" aria-selected="${activeTab === 'brand'}" class="${activeTab === 'brand' ? 'active' : ''}" data-action="studio-tab" data-tab="brand">Brand &amp; Ordering</button>
        </div>
        ${activeTab === 'catalog' ? renderCatalogTabHtml() : activeTab === 'fees' ? renderFeesTabHtml() : renderBrandTabHtml()}
      </section>

      <section class="preview-sticky ${mobilePane === 'studio' ? 'pane-hidden-mobile' : ''}">
        <div class="preview-frame">
          <div class="preview-toolbar">
            <div class="row-between">
              <span class="pill pill-healthy">${ICON_EYE} Buyer View · COGS Stripped</span>
              <div class="row-wrap" style="background:#fff;border:1px solid #C7BDB0;border-radius:6px;padding:2px;gap:2px;">
                <button type="button" class="btn btn-sm ${state.paperSize === 'letter' ? 'btn-primary' : 'btn-ghost'}" data-action="paper-size" data-size="letter">US Letter</button>
                <button type="button" class="btn btn-sm ${state.paperSize === 'a4' ? 'btn-primary' : 'btn-ghost'}" data-action="paper-size" data-size="a4">A4</button>
              </div>
            </div>
            <div class="theme-grid">
              ${(
                [
                  ['minimal-editorial', 'Minimal Editorial', false],
                  ['boutique-grid', 'Boutique Grid', true],
                  ['compact-table', 'Compact Table', true],
                ] as Array<[PdfThemeId, string, boolean]>
              )
                .map(
                  ([tid, label, proOnly]) => `<button type="button" class="theme-chip ${state.selectedTheme === tid ? 'active' : ''}" data-action="select-theme" data-theme="${tid}">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</span>
                    ${proOnly && !isPro() ? `<span class="pill pill-brass" style="padding:0 5px;font-size:9px;">PRO</span>` : ''}
                  </button>`
                )
                .join('')}
            </div>
          </div>

          ${
            !isPro()
              ? `<div class="free-disclosure-banner notice-brass">
                  <div class="free-disclosure-row">
                    <span>${escHtml(NOTICE_4_FREE_FOOTER_DISCLOSURE)}${
                      activeCount > FREE_TIER_MAX_SKUS
                        ? ` <strong>(${FREE_TIER_MAX_SKUS} of ${activeCount} active SKUs in Free PDF)</strong>`
                        : ''
                    }</span>
                    <button type="button" class="free-disclosure-cta" data-action="open-pro-modal">Unlock Pro ($29)</button>
                  </div>
                </div>`
              : ''
          }

          <div id="buyer-preview-slot" class="paper-tray" data-unpaid-pro-preview="${unpaidProPreview ? 'true' : 'false'}">
            ${renderBuyerLineSheetHtml(getBuyerCatalog(), state.selectedTheme, state.paperSize, ribbon)}
          </div>

          <div class="buyer-export-dock export-bar">
            <div class="row-between" style="margin-bottom:6px;">
              <div class="row-wrap" style="gap:8px;">
                <strong style="font-size:13.5px;">Buyer-Safe Exports</strong>
                <span class="pill pill-healthy">${ICON_CHECK} Zero COGS / Margin Data</span>
              </div>
              <span class="buyer-export-note">Private COGS and maker margins are automatically stripped before export. Always review your file before sending.</span>
            </div>
            <div class="row-wrap" style="gap:8px;">
              <button type="button" class="btn btn-primary" ${isExportingPdf ? 'disabled aria-busy="true"' : ''} data-action="export-buyer-pdf">${ICON_DOWNLOAD} ${isExportingPdf ? 'Generating Buyer PDF…' : 'Download Buyer PDF'}</button>
              <button type="button" class="btn btn-outline" data-action="print-pdf">${ICON_PRINTER} Print / Save PDF</button>
              <button type="button" class="btn ${isPro() ? 'btn-outline' : 'btn-brass'}" data-action="export-buyer-csv">Buyer CSV ${!isPro() ? '<strong>PRO</strong>' : ''}</button>
            </div>
          </div>
        </div>

        <section class="quarantine-card export-bar" aria-label="Private Internal Margin Audit Export">
          <div class="quarantine-row">
            <div class="quarantine-copy">
              <span class="pill pill-crimson-solid">${ICON_ALERT} INTERNAL ONLY — DO NOT SEND TO BUYERS</span>
              <p class="quarantine-text"><strong>${escHtml(NOTICE_3_INTERNAL_ONLY.slice(0, 76))}</strong>${escHtml(NOTICE_3_INTERNAL_ONLY.slice(76))}</p>
            </div>
            <button type="button" class="btn btn-danger-outline btn-sm quarantine-btn" data-action="export-internal-csv">${ICON_LOCK} Internal Margin CSV</button>
          </div>
        </section>
      </section>
    </div>

    <section id="pricing" class="pricing-compare-section card" style="margin-top:42px;padding:24px;">
      <div class="row-between" style="margin-bottom:16px;align-items:flex-start;">
        <div>
          <h2 class="font-serif" style="margin:0;font-size:22px;">Simple, Honest Pricing — Free Core Studio, $29 One-Time Pro</h2>
          <p style="margin:4px 0 0;font-size:14px;color:#524B44;">Know exactly what is included before you build your catalog. No subscriptions, no account lock-in.</p>
        </div>
        <div class="pricing-cta-wrap">
          <button type="button" class="btn btn-primary" data-action="open-pro-modal">${isPro() ? 'View Pro License Details' : 'Unlock Pro Studio — $29 One-Time'}</button>
          <p class="pricing-micro-reassurance">One-time payment · 14-day refund policy · Checkout &amp; tax handled by Polar (Merchant of Record).</p>
        </div>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Feature</th><th>Free Tier ($0)</th><th style="color:#78501A;">Pro Studio ($29 One-Time)</th></tr></thead>
          <tbody>
            <tr><td><strong>Wholesale Margin &amp; Keystone Simulator</strong></td><td>Unlimited SKUs</td><td style="color:#1E1B18;font-weight:600;">Unlimited SKUs</td></tr>
            <tr><td><strong>Editable Channel Fee Presets</strong></td><td>Included</td><td style="color:#1E1B18;font-weight:600;">Included</td></tr>
            <tr><td><strong>Private Internal Margin Audit CSV</strong></td><td>Included</td><td style="color:#1E1B18;font-weight:600;">Included</td></tr>
            <tr><td><strong>Buyer PDF Line Sheet (US Letter &amp; A4, COGS Stripped)</strong></td><td>Up to 6 SKUs</td><td style="color:#1F5132;font-weight:700;">Unlimited SKUs</td></tr>
            <tr><td><strong>Editorial PDF Themes</strong></td><td>Minimal Editorial (1 theme)</td><td style="color:#1F5132;font-weight:700;">All 3 Themes (Minimal Editorial, Boutique Grid, Compact Table)</td></tr>
            <tr><td><strong>PDF Attribution Footer</strong></td><td>Subtle footer (Formatted with StockistSheet — stockistsheet.rigorlabs.dev)</td><td style="color:#1F5132;font-weight:700;">Unbranded (footer removed)</td></tr>
            <tr><td><strong>Shopify / Etsy / Generic CSV Catalog Import</strong></td><td>Sample + manual entry</td><td style="color:#1F5132;font-weight:700;">1-click local CSV import</td></tr>
            <tr><td><strong>Matching Buyer Order Form CSV (COGS Stripped)</strong></td><td>—</td><td style="color:#1F5132;font-weight:700;">Included</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="faq" class="seo-faq-section card" style="margin-top:28px;padding:24px;">
      <h2 class="font-serif" style="margin:0 0 12px;font-size:22px;">Wholesale Pricing, Marketplace Fees &amp; Line Sheet FAQ</h2>
      <div>
        ${SEO_FAQS.map(
          (f, idx) => `<details class="faq-item" ${idx === 0 ? 'open' : ''}>
            <summary>${escHtml(f.question)}</summary>
            <p>${escHtml(f.answer)}</p>
          </details>`
        ).join('')}
      </div>
    </section>
  </main>`;
}

function renderDataMenuPopoverHtml(): string {
  if (!dataMenuOpen) return '';
  return `<div id="data-menu-popover" class="data-menu-popover" role="menu" aria-label="Local catalog data actions">
    <button type="button" class="data-menu-item" role="menuitem" data-action="backup-json">
      <span class="data-menu-item-title">Backup JSON</span>
      <span class="data-menu-item-note">Exports catalog &amp; settings; local photos stay in browser IndexedDB.</span>
    </button>
    <button type="button" class="data-menu-item" role="menuitem" data-action="restore-json">
      <span class="data-menu-item-title">Restore Backup</span>
    </button>
    <button type="button" class="data-menu-item" role="menuitem" data-action="start-blank-catalog">
      <span class="data-menu-item-title">Start Blank Catalog</span>
      <span class="data-menu-item-note">Clears SKUs only; keeps Brand &amp; Ordering, Channel Fees, and Pro license.</span>
    </button>
    <button type="button" class="data-menu-item" role="menuitem" data-action="load-sample">
      <span class="data-menu-item-title">Load Sample Catalog</span>
    </button>
    <div class="data-menu-divider" role="separator"></div>
    <button type="button" class="data-menu-item data-menu-item-danger" role="menuitem" data-action="open-clear-modal">
      <span class="data-menu-item-title">Clear Local Data</span>
    </button>
  </div>`;
}

function renderAll() {
  const root = document.getElementById('root');
  if (!root) return;

  const mainHtml =
    route === '/terms'
      ? renderTermsPageHtml()
      : route === '/privacy'
        ? renderPrivacyPageHtml(privacyJustCleared)
        : route === '/licenses'
          ? renderLicensesPageHtml()
          : renderStudioMainHtml();

  root.innerHTML = `
    <a href="#studio-workspace" class="skip-link">Skip to Studio Workspace</a>
    <header class="top-header studio-chrome">
      <div class="top-header-inner">
        <div class="header-left">
          <a href="/" class="brand-link" data-nav="/">
            ${BRAND_MARK_SVG}
            <span class="brand-wordmark"><strong>Stockist</strong><em>Sheet</em></span>
          </a>
          <a href="/privacy" class="header-local-link" data-nav="/privacy" title="100% browser-local IndexedDB & localStorage — read Privacy Policy">
            ${ICON_LOCK}
            <span>Local-Only</span>
          </a>
        </div>
        <div class="header-right">
          <div class="data-menu-wrap">
            <button type="button" id="data-menu-trigger" class="btn btn-outline btn-sm data-menu-btn" data-action="toggle-data-menu" aria-haspopup="menu" aria-expanded="${dataMenuOpen ? 'true' : 'false'}" aria-controls="data-menu-popover">
              <span>Data</span>
              ${ICON_CHEVRON_DOWN}
            </button>
            ${renderDataMenuPopoverHtml()}
          </div>
          <button type="button" class="pill ${isPro() ? 'pill-healthy' : 'pill-brass'} header-pro-pill" data-action="open-pro-modal">
            ${isPro() ? `${ICON_CHECK} <span>Pro Active</span>` : `${ICON_STAR} <span>Pro Studio · $29</span>`}
          </button>
        </div>
      </div>
    </header>
    ${mainHtml}
    ${renderGlobalFooterHtml()}
    ${renderCsvModalHtml()}
    ${renderClearModalHtml()}
    <div id="toast-slot"></div>
    <input id="hidden-sku-photo-input" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none;" />
    <input id="hidden-logo-input" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none;" />
    <input id="hidden-csv-input" type="file" accept=".csv,text/csv" style="display:none;" />
    <input id="hidden-json-input" type="file" accept=".json,application/json" style="display:none;" />
  `;
  renderToast();
}

let pendingPhotoSkuId: string | null = null;

function setupEventDelegation() {
  const root = document.getElementById('root');
  if (!root) return;

  // Close Data menu on outside click
  document.addEventListener('click', (e) => {
    if (!dataMenuOpen) return;
    const target = e.target as HTMLElement;
    if (!target.closest('.data-menu-wrap')) {
      dataMenuOpen = false;
      renderAll();
    }
  });

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;

    // Backdrop click closes modals
    if (target.dataset.modalBackdrop) {
      closeModals(true);
      return;
    }

    const navEl = target.closest<HTMLElement>('[data-nav]');
    if (navEl) {
      e.preventDefault();
      checkout?.close();
      dataMenuOpen = false;
      closeModals(false);
      navigate(normalizeRoute(navEl.dataset.nav || '/'));
      return;
    }

    const actEl = target.closest<HTMLElement>('[data-action]');
    if (!actEl) return;
    const action = actEl.dataset.action;

    if (action === 'toggle-data-menu') {
      dataMenuOpen = !dataMenuOpen;
      renderAll();
      if (dataMenuOpen) {
        const firstItem = document.querySelector<HTMLElement>('#data-menu-popover [role="menuitem"]');
        firstItem?.focus();
      }
      return;
    }

    // Any menu item selection closes Data popover
    if (dataMenuOpen && actEl.closest('#data-menu-popover')) {
      dataMenuOpen = false;
    }

    if (action === 'close-modals') {
      closeModals(true);
    } else if (action === 'open-pro-modal') {
      checkout?.open();
    } else if (action === 'open-clear-modal') {
      lastModalTriggerEl = actEl;
      clearModalOpen = true;
      renderAll();
      focusActiveModal();
    } else if (action === 'studio-tab') {
      activeTab = (actEl.dataset.tab as StudioTab) || 'catalog';
      renderAll();
    } else if (action === 'jump-fees') {
      activeTab = 'fees';
      mobilePane = 'studio';
      renderAll();
    } else if (action === 'filter-below-target') {
      activeTab = 'catalog';
      mobilePane = 'studio';
      skuFilter = 'below-target';
      renderAll();
      document.getElementById('sku-ledger-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (action === 'set-sku-filter') {
      skuFilter = (actEl.dataset.filter as SkuFilter) || 'all';
      renderAll();
    } else if (action === 'toggle-sku-expand') {
      const skuId = actEl.dataset.skuId;
      if (skuId) {
        if (expandedSkuIds.has(skuId)) expandedSkuIds.delete(skuId);
        else expandedSkuIds.add(skuId);
        renderAll();
      }
    } else if (action === 'toggle-expand-all') {
      const preset = state.channelPresets[state.activeChannelId];
      const visible =
        skuFilter === 'below-target'
          ? state.skus.filter((s) => isSkuBelowTarget(s, preset))
          : state.skus;
      const allExpanded = visible.length > 0 && visible.every((s) => expandedSkuIds.has(s.id));
      if (allExpanded) {
        visible.forEach((s) => expandedSkuIds.delete(s.id));
      } else {
        visible.forEach((s) => expandedSkuIds.add(s.id));
      }
      renderAll();
    } else if (action === 'toggle-cogs-panel') {
      const skuId = actEl.dataset.skuId;
      if (skuId) {
        if (expandedCogsSkuIds.has(skuId)) expandedCogsSkuIds.delete(skuId);
        else expandedCogsSkuIds.add(skuId);
        renderAll();
      }
    } else if (action === 'mobile-pane') {
      mobilePane = (actEl.dataset.pane as MobilePane) || 'studio';
      renderAll();
    } else if (action === 'paper-size') {
      state.paperSize = (actEl.dataset.size as PaperSize) || 'letter';
      saveWorkspaceState(state);
      renderAll();
    } else if (action === 'select-theme') {
      state.selectedTheme = (actEl.dataset.theme as PdfThemeId) || 'minimal-editorial';
      saveWorkspaceState(state);
      renderAll();
    } else if (action === 'select-channel') {
      state.activeChannelId = (actEl.dataset.channel as ChannelPresetId) || 'marketplace_first';
      saveWorkspaceState(state);
      renderAll();
    } else if (action === 'reset-presets') {
      state.channelPresets = createDefaultChannelPresets();
      saveWorkspaceState(state);
      renderAll();
      showToast('Channel fee presets reset to illustrative defaults.');
    } else if (action === 'add-sku') {
      const nextNum = state.skus.length + 1;
      const newSku: InternalSku = {
        id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sku: `SKU-${String(nextNum).padStart(3, '0')}`,
        name: '',
        variant: '',
        photoId: null,
        cogsMode: 'flat',
        cogsBreakdown: { materials: 0, packaging: 0, labor: 0 },
        unitCogs: 4.0,
        wholesalePrice: 12.0,
        msrp: 24.0,
        casePackQty: 6,
        moq: 6,
        active: true,
        internalNotes: '',
      };
      state.skus.unshift(newSku);
      skuFilter = 'all';
      expandedSkuIds.add(newSku.id);
      saveWorkspaceState(state);
      renderAll();
      const nameInput = document.querySelector<HTMLInputElement>(`[data-sku-name-input="${newSku.id}"]`);
      nameInput?.focus();
      showToast(`Added ${newSku.sku} at the top of your catalog.`);
    } else if (action === 'start-blank-catalog') {
      const prevSkus = state.skus.map((s) => ({ ...s, cogsBreakdown: { ...s.cogsBreakdown } }));
      state.skus = [];
      expandedSkuIds.clear();
      expandedCogsSkuIds.clear();
      skuFilter = 'all';
      saveWorkspaceState(state);
      renderAll();
      showToast(
        'Started blank catalog (Brand & Ordering, Channel Fees, and Pro license preserved).',
        'ok',
        prevSkus.length > 0 ? { kind: 'blank', skus: prevSkus } : undefined
      );
    } else if (action === 'load-sample') {
      state.brand = cloneSampleBrand();
      state.skus = cloneSampleSkus();
      state.channelPresets = createDefaultChannelPresets();
      state.activeChannelId = 'marketplace_first';
      skuFilter = 'all';
      expandedSkuIds = new Set(state.skus[0] ? [state.skus[0].id] : []);
      expandedCogsSkuIds.clear();
      saveWorkspaceState(state);
      renderAll();
      showToast('Loaded Artisan Candle & Apothecary Co. 8-SKU sample catalog.');
    } else if (action === 'move-sku') {
      const idx = Number(actEl.dataset.idx);
      const dir = Number(actEl.dataset.dir);
      const targetIdx = idx + dir;
      if (targetIdx >= 0 && targetIdx < state.skus.length) {
        const [item] = state.skus.splice(idx, 1);
        state.skus.splice(targetIdx, 0, item);
        saveWorkspaceState(state);
        renderAll();
      }
    } else if (action === 'dup-sku') {
      const idx = Number(actEl.dataset.idx);
      const src = state.skus[idx];
      if (src) {
        const dup: InternalSku = {
          ...src,
          id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sku: `${src.sku}-COPY`.slice(0, 40),
          cogsBreakdown: { ...src.cogsBreakdown },
        };
        state.skus.splice(idx + 1, 0, dup);
        expandedSkuIds.add(dup.id);
        saveWorkspaceState(state);
        renderAll();
      }
    } else if (action === 'del-sku') {
      const idx = Number(actEl.dataset.idx);
      const removed = state.skus[idx];
      if (removed) {
        state.skus.splice(idx, 1);
        expandedSkuIds.delete(removed.id);
        expandedCogsSkuIds.delete(removed.id);
        saveWorkspaceState(state);
        renderAll();
        showToast(`Removed "${removed.name || removed.sku}"`, 'ok', {
          kind: 'sku',
          sku: removed,
          index: idx,
        });
      }
    } else if (action === 'undo-delete') {
      if (toast?.undo) {
        if (toast.undo.kind === 'sku') {
          state.skus.splice(Math.min(toast.undo.index, state.skus.length), 0, toast.undo.sku);
          expandedSkuIds.add(toast.undo.sku.id);
        } else if (toast.undo.kind === 'blank') {
          state.skus = toast.undo.skus;
          expandedSkuIds = new Set(state.skus[0] ? [state.skus[0].id] : []);
        }
        toast = null;
        saveWorkspaceState(state);
        renderAll();
      }
    } else if (action === 'toggle-cogs-mode') {
      const idx = Number(actEl.dataset.idx);
      const sku = state.skus[idx];
      if (sku) {
        if (sku.cogsMode === 'flat') {
          const sum = sku.cogsBreakdown.materials + sku.cogsBreakdown.packaging + sku.cogsBreakdown.labor;
          if (sum === 0 && sku.unitCogs > 0) {
            const m = round2(sku.unitCogs * 0.5);
            const p = round2(sku.unitCogs * 0.25);
            sku.cogsBreakdown = { materials: m, packaging: p, labor: round2(sku.unitCogs - m - p) };
          }
          sku.cogsMode = 'breakdown';
          sku.unitCogs = round2(sku.cogsBreakdown.materials + sku.cogsBreakdown.packaging + sku.cogsBreakdown.labor);
          expandedCogsSkuIds.add(sku.id);
        } else {
          sku.cogsMode = 'flat';
          expandedCogsSkuIds.delete(sku.id);
        }
        saveWorkspaceState(state);
        renderAll();
      }
    } else if (action === 'snap-keystone') {
      const idx = Number(actEl.dataset.idx);
      const sku = state.skus[idx];
      if (sku) {
        sku.msrp = round2(sku.wholesalePrice * 2);
        saveWorkspaceState(state);
        renderAll();
      }
    } else if (action === 'apply-min-w') {
      const idx = Number(actEl.dataset.idx);
      const syncMsrp = actEl.dataset.syncMsrp === '1';
      const sku = state.skus[idx];
      if (sku) {
        const m = computeSkuMetrics(sku, state.channelPresets[state.activeChannelId], state.guardrails);
        if (m.suggestedMinWholesale !== null) {
          sku.wholesalePrice = m.suggestedMinWholesale;
          if (syncMsrp) sku.msrp = round2(sku.wholesalePrice * 2);
          saveWorkspaceState(state);
          renderAll();
          showToast(`Updated ${sku.sku} wholesale to ${formatCurrency(sku.wholesalePrice, state.brand.currencySymbol)}`);
        }
      }
    } else if (action === 'pick-sku-photo') {
      pendingPhotoSkuId = actEl.dataset.skuId || null;
      document.getElementById('hidden-sku-photo-input')?.click();
    } else if (action === 'remove-sku-photo') {
      const skuId = actEl.dataset.skuId;
      const sku = state.skus.find((s) => s.id === skuId);
      if (sku) {
        const oldPhotoId = sku.photoId;
        sku.photoId = null;
        if (oldPhotoId?.startsWith('user:')) {
          const stillReferenced = state.skus.some((other) => other.photoId === oldPhotoId);
          if (!stillReferenced) {
            void deleteLocalMedia(oldPhotoId);
            userMediaMap.delete(oldPhotoId);
          }
        }
      }
      saveWorkspaceState(state);
      renderAll();
    } else if (action === 'pick-brand-logo') {
      document.getElementById('hidden-logo-input')?.click();
    } else if (action === 'remove-brand-logo') {
      if (state.brand.logoPhotoId?.startsWith('user:')) {
        void deleteLocalMedia(state.brand.logoPhotoId);
        userMediaMap.delete(state.brand.logoPhotoId);
      }
      state.brand.logoPhotoId = null;
      saveWorkspaceState(state);
      renderAll();
    } else if (action === 'open-csv-import') {
      if (!isPro()) {
        checkout?.open();
        return;
      } else {
        lastModalTriggerEl = actEl;
        csvImportMode = 'replace';
        csvError = null;
        csvModalOpen = true;
      }
      renderAll();
      focusActiveModal();
    } else if (action === 'pick-csv-file') {
      document.getElementById('hidden-csv-input')?.click();
    } else if (action === 'reset-csv-import') {
      csvAnalysis = null;
      csvMapping = null;
      csvError = null;
      csvFileName = '';
      renderAll();
    } else if (action === 'confirm-csv-import') {
      if (csvAnalysis && csvMapping) {
        const res = mapRowsWithMapping(csvAnalysis.headers, csvAnalysis.rawRows, csvAnalysis.format, csvMapping);
        const imported = res.validRows.map((r) => r.sku);
        state.skus = csvImportMode === 'replace' ? imported : [...state.skus, ...imported];
        expandedSkuIds = new Set(state.skus[0] ? [state.skus[0].id] : []);
        csvAnalysis = null;
        csvMapping = null;
        saveWorkspaceState(state);
        closeModals(true);
        showToast(`Imported ${imported.length} SKU${imported.length === 1 ? '' : 's'} locally.`);
      }
    } else if (action === 'export-buyer-pdf') {
      if (!isPro() && state.selectedTheme !== 'minimal-editorial') {
        checkout?.open();
        return;
      }
      isExportingPdf = true;
      renderAll();
      const effectiveTheme: PdfThemeId = isPro() ? state.selectedTheme : 'minimal-editorial';
      void renderBuyerLineSheetPdf(getBuyerCatalog(), {
        theme: effectiveTheme,
        paperSize: state.paperSize,
      })
        .then((pdf) => {
          const filename = `BUYER-LINE-SHEET-${toBrandSlug(state.brand.brandName)}.pdf`;
          pdf.save(filename);
          showToast(`Downloaded ${filename} — COGS excluded.`);
        })
        .catch(() => {
          showToast('Could not generate Buyer PDF. Please try Print / Save PDF.', 'error');
        })
        .finally(() => {
          isExportingPdf = false;
          renderAll();
        });
    } else if (action === 'print-pdf') {
      if (!isPro() && state.selectedTheme !== 'minimal-editorial') {
        checkout?.open();
        return;
      }
      window.print();
    } else if (action === 'export-buyer-csv') {
      if (!isPro()) {
        checkout?.open();
        return;
      }
      const csv = exportBuyerOrderFormCsv(getBuyerCatalog());
      const filename = `BUYER-ORDER-FORM-${toBrandSlug(state.brand.brandName)}.csv`;
      triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
      showToast(`Downloaded ${filename} — COGS excluded.`);
    } else if (action === 'export-internal-csv') {
      const csv = exportInternalMarginAuditCsv(
        state.brand,
        state.skus,
        state.channelPresets,
        state.activeChannelId,
        state.guardrails
      );
      const filename = `INTERNAL-COGS-MARGIN-AUDIT-${toBrandSlug(state.brand.brandName)}.csv`;
      triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
      showToast(`Downloaded ${filename} (INTERNAL ONLY — do not send to buyers)`, 'warn');
    } else if (action === 'backup-json') {
      const slug = toBrandSlug(state.brand.brandName);
      triggerDownload(
        new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' }),
        `stockistsheet-backup-${slug}.json`
      );
      renderAll();
      showToast('Downloaded JSON backup (catalog & settings; local photos stay in browser IndexedDB).');
    } else if (action === 'restore-json') {
      renderAll();
      document.getElementById('hidden-json-input')?.click();
    } else if (action === 'confirm-clear-data' || action === 'privacy-clear-now') {
      checkout?.clearLicense();
      void clearAllLocalData().then(() => {
        userMediaMap = new Map();
        state = { ...createInitialWorkspaceState(), skus: [] };
        expandedSkuIds.clear();
        expandedCogsSkuIds.clear();
        clearModalOpen = false;
        if (action === 'privacy-clear-now') privacyJustCleared = true;
        renderAll();
        showToast('All local StockistSheet data and images have been removed from this browser.');
      });
    }
  });

  // Live Input Delegation (updates state + live KPIs/preview without losing focus)
  root.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

    if (el.dataset.skuField) {
      const idx = Number(el.dataset.idx);
      const field = el.dataset.skuField;
      const sku = state.skus[idx];
      if (!sku) return;
      if (field === 'sku') sku.sku = el.value.slice(0, 40);
      else if (field === 'name') sku.name = el.value.slice(0, 120);
      else if (field === 'variant') sku.variant = el.value.slice(0, 80);
      else applyClampedNumericInput(el, state, false);
      persistAndRefreshDynamic();
      return;
    }

    if (el.dataset.skuBreakdown || el.dataset.feeField || el.dataset.guardrail) {
      if (applyClampedNumericInput(el, state, false)) {
        persistAndRefreshDynamic();
      }
      return;
    }

    if (el.dataset.brandField) {
      const field = el.dataset.brandField;
      if (field === 'currencyCode') {
        const map: Record<string, string> = { USD: '$', CAD: 'CA$', EUR: '€', GBP: '£', AUD: 'A$' };
        state.brand.currencyCode = el.value;
        state.brand.currencySymbol = map[el.value] ?? '$';
      } else {
        (state.brand as unknown as Record<string, string>)[field] = el.value.slice(0, 240);
      }
      persistAndRefreshDynamic();
    }
  });

  // Blur capture handler syncs clamped numeric state back to <input> DOM values (Bug #3)
  root.addEventListener(
    'blur',
    (e) => {
      const el = e.target as HTMLInputElement;
      if (!el || el.tagName !== 'INPUT') return;
      if (el.dataset.skuField || el.dataset.skuBreakdown || el.dataset.feeField || el.dataset.guardrail) {
        if (applyClampedNumericInput(el, state, true)) {
          persistAndRefreshDynamic();
        }
      }
    },
    true
  );

  // Change events (checkboxes, radios, selects, file inputs, numeric clamp sync)
  root.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;

    if (el.dataset.skuField === 'active') {
      const idx = Number(el.dataset.idx);
      if (state.skus[idx]) {
        state.skus[idx].active = (el as HTMLInputElement).checked;
        saveWorkspaceState(state);
        renderAll();
      }
      return;
    }

    if (el.dataset.guardrail === 'flatFeeAmortizationMode') {
      state.guardrails.flatFeeAmortizationMode = el.value as 'sku_moq' | 'assumed_order_units';
      saveWorkspaceState(state);
      renderAll();
      return;
    }

    if (
      el.tagName === 'INPUT' &&
      (el.dataset.skuField || el.dataset.skuBreakdown || el.dataset.feeField || el.dataset.guardrail)
    ) {
      if (applyClampedNumericInput(el as HTMLInputElement, state, true)) {
        persistAndRefreshDynamic();
      }
      return;
    }

    if (el.dataset.csvMap && csvMapping) {
      csvMapping[el.dataset.csvMap as keyof CsvColumnMapping] = el.value;
      renderAll();
      return;
    }

    if (el.dataset.csvMode) {
      csvImportMode = el.value as 'replace' | 'append';
      return;
    }

    if (el.id === 'hidden-sku-photo-input') {
      const file = (el as HTMLInputElement).files?.[0];
      const skuId = pendingPhotoSkuId;
      (el as HTMLInputElement).value = '';
      if (file && skuId) {
        void compressLocalImageFile(file, 800, 800)
          .then(async (compressed) => {
            const key = `user:sku:${skuId}`;
            await putLocalMedia(key, compressed);
            userMediaMap.set(key, compressed);
            const sku = state.skus.find((s) => s.id === skuId);
            if (sku) sku.photoId = key;
            saveWorkspaceState(state);
            renderAll();
            showToast('Photo saved locally in IndexedDB.');
          })
          .catch((err) => showToast(err instanceof Error ? err.message : 'Could not load image.', 'error'));
      }
    } else if (el.id === 'hidden-logo-input') {
      const file = (el as HTMLInputElement).files?.[0];
      (el as HTMLInputElement).value = '';
      if (file) {
        void compressLocalImageFile(file, 480, 160, { preserveTransparency: true })
          .then(async (compressed) => {
            const key = 'user:brand:logo';
            await putLocalMedia(key, compressed);
            userMediaMap.set(key, compressed);
            state.brand.logoPhotoId = key;
            saveWorkspaceState(state);
            renderAll();
            showToast('Brand logo saved locally in IndexedDB.');
          })
          .catch((err) => showToast(err instanceof Error ? err.message : 'Could not load logo.', 'error'));
      }
    } else if (el.id === 'hidden-csv-input') {
      const file = (el as HTMLInputElement).files?.[0];
      (el as HTMLInputElement).value = '';
      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          csvError = 'CSV file exceeds the 5 MB local browser limit.';
          renderAll();
          return;
        }
        void file.text().then((txt) => {
          const res = analyzeCsvImport(txt);
          if (res.headers.length === 0) {
            csvError = 'Could not detect CSV headers.';
          } else {
            csvAnalysis = res;
            csvMapping = { ...res.mapping };
            csvFileName = file.name;
            csvError = null;
          }
          renderAll();
        });
      }
    } else if (el.id === 'hidden-json-input') {
      const file = (el as HTMLInputElement).files?.[0];
      (el as HTMLInputElement).value = '';
      if (file) {
        void file
          .text()
          .then((txt) => {
            const result = parseAndNormalizeWorkspaceBackup(txt);
            if (!result.ok) {
              showToast(result.error, 'error');
              return;
            }
            state = result.state;
            expandedSkuIds = new Set(state.skus[0] ? [state.skus[0].id] : []);
            expandedCogsSkuIds.clear();
            skuFilter = 'all';
            saveWorkspaceState(state);
            renderAll();
            showToast('Restored workspace from local JSON backup.');
          })
          .catch(() => showToast('Could not restore JSON backup — invalid file format.', 'error'));
      }
    }
  });

  // Drag-and-drop local photo directly onto SKU photo slots
  root.addEventListener('dragover', (e) => {
    if ((e.target as HTMLElement).closest('[data-drop-sku]')) e.preventDefault();
  });
  root.addEventListener('drop', (e) => {
    const slot = (e.target as HTMLElement).closest<HTMLElement>('[data-drop-sku]');
    if (!slot) return;
    e.preventDefault();
    const skuId = slot.dataset.dropSku;
    const file = e.dataTransfer?.files?.[0];
    if (skuId && file) {
      void compressLocalImageFile(file, 800, 800)
        .then(async (compressed) => {
          const key = `user:sku:${skuId}`;
          await putLocalMedia(key, compressed);
          userMediaMap.set(key, compressed);
          const sku = state.skus.find((s) => s.id === skuId);
          if (sku) sku.photoId = key;
          saveWorkspaceState(state);
          renderAll();
          showToast('Photo saved locally in IndexedDB.');
        })
        .catch((err) => showToast(err instanceof Error ? err.message : 'Could not load image.', 'error'));
    }
  });

  // Keyboard handling: Escape for Data menu & modals + Tab/Shift+Tab focus trap for Clear/CSV modals
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dataMenuOpen) {
        dataMenuOpen = false;
        renderAll();
        document.getElementById('data-menu-trigger')?.focus();
        return;
      }
      if (csvModalOpen || clearModalOpen) {
        e.preventDefault();
        closeModals(true);
        return;
      }
    }

    if (e.key === 'Tab' && (csvModalOpen || clearModalOpen)) {
      const dialog = document.querySelector<HTMLElement>('.modal-backdrop .modal-card');
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          document.activeElement === dialog ||
          !dialog.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !dialog.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('popstate', () => {
    route = normalizeRoute(window.location.pathname);
    syncHeadMeta();
    renderAll();
  });
}

// Boot
checkout = initCheckoutKit(
  createStockistSheetCheckoutConfig({
    onEntitlementChange: (unlocked) => {
      renderAll();
      if (unlocked) {
        showToast('StockistSheet Pro Studio unlocked on this browser.');
      }
    },
  })
);
void checkout.revalidateIfStale();
syncHeadMeta();
setupEventDelegation();
renderAll();
if (window.location.hash) {
  const hashTarget = document.getElementById(window.location.hash.slice(1));
  hashTarget?.scrollIntoView();
}
void loadAllLocalMedia().then((loaded) => {
  if (loaded.size > 0) {
    userMediaMap = loaded;
    renderAll();
  }
});
