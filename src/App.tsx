import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Crown,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileUp,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import { BuyerLineSheetDocument } from './components/BuyerLineSheetDocument';
import { SkuEditorCard } from './components/SkuEditorCard';
import { ChannelFeesPanel } from './components/ChannelFeesPanel';
import { BrandOrderingPanel } from './components/BrandOrderingPanel';
import { ProStudioModal } from './components/ProStudioModal';
import { CsvImportModal } from './components/CsvImportModal';
import { ClearDataModal } from './components/ClearDataModal';
import {
  GlobalFooter,
  LicensesPage,
  PrivacyPage,
  TermsPage,
  type AppRoute,
} from './components/LegalPages';
import type {
  BrandOperationalInfo,
  ChannelPreset,
  ChannelPresetId,
  InternalSku,
  MarginGuardrailConfig,
  PaperSize,
  PdfThemeId,
  ProLicenseRecord,
  WorkspaceState,
} from './domain/types';
import {
  computePortfolioSummary,
  computeSkuMetrics,
  createDefaultChannelPresets,
  formatPercent,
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
  cloneSampleBrand,
  cloneSampleSkus,
  createInitialWorkspaceState,
} from './domain/sampleCatalog';
import { buildSamplePhotoMap } from './assets/sampleProductSvgs';
import {
  NOTICE_3_INTERNAL_ONLY,
  NOTICE_4_FREE_FOOTER_DISCLOSURE,
  SEO_FAQS,
} from './domain/complianceCopy';
import {
  compressLocalImageFile,
  deleteLocalMedia,
  loadAllLocalMedia,
  putLocalMedia,
} from './storage/localMediaStore';
import {
  clearAllLocalData,
  loadProLicense,
  loadWorkspaceState,
  saveProLicense,
  saveWorkspaceState,
} from './storage/workspaceStorage';

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/terms') return '/terms';
  if (clean === '/privacy') return '/privacy';
  if (clean === '/licenses') return '/licenses';
  return '/';
}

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

type StudioTab = 'catalog' | 'fees' | 'brand';
type MobilePane = 'studio' | 'preview';

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizeRoute(window.location.pathname) : '/'
  );
  const [state, setState] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [proLicense, setProLicense] = useState<ProLicenseRecord | null>(() => loadProLicense());
  const [userMediaMap, setUserMediaMap] = useState<Map<string, string>>(() => new Map());
  const [activeTab, setActiveTab] = useState<StudioTab>('catalog');
  const [mobilePane, setMobilePane] = useState<MobilePane>('studio');

  const [proModalOpen, setProModalOpen] = useState(false);
  const [proTriggerHint, setProTriggerHint] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'ok' | 'warn' | 'error';
    undoSku?: { sku: InternalSku; index: number };
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const jsonRestoreInputRef = useRef<HTMLInputElement | null>(null);

  const isPro = proLicense !== null;

  const showToast = (
    message: string,
    tone: 'ok' | 'warn' | 'error' = 'ok',
    undoSku?: { sku: InternalSku; index: number }
  ) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, tone, undoSku });
    toastTimerRef.current = window.setTimeout(() => setToast(null), undoSku ? 6000 : 4000);
  };

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const meta = ROUTE_META[route];
    document.title = meta.title;
    const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (link) link.href = meta.canonical;
  }, [route]);

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  useEffect(() => {
    let active = true;
    void loadAllLocalMedia().then((loaded) => {
      if (active) setUserMediaMap(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const navigate = (next: AppRoute) => {
    if (next !== route) {
      window.history.pushState({}, '', next);
      setRoute(next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const samplePhotoMap = useMemo(() => buildSamplePhotoMap(), []);
  const combinedPhotoMap = useMemo(() => {
    const merged = new Map<string, string>(samplePhotoMap);
    for (const [k, v] of userMediaMap.entries()) {
      merged.set(k, v);
    }
    return merged;
  }, [samplePhotoMap, userMediaMap]);

  const activePreset = state.channelPresets[state.activeChannelId];
  const portfolio = useMemo(
    () => computePortfolioSummary(state.skus, activePreset, state.guardrails),
    [state.skus, activePreset, state.guardrails]
  );

  const buyerSafeCatalog = useMemo(
    () =>
      toBuyerSafeCatalog(state.brand, state.skus, combinedPhotoMap, {
        tier: isPro ? 'pro' : 'free',
        maxFreeSkus: FREE_TIER_MAX_SKUS,
      }),
    [state.brand, state.skus, combinedPhotoMap, isPro]
  );

  const activeSkuCount = useMemo(() => state.skus.filter((s) => s.active).length, [state.skus]);
  const brandSlug = useMemo(() => toBrandSlug(state.brand.brandName), [state.brand.brandName]);

  const openProModal = (hint?: string) => {
    setProTriggerHint(hint ?? null);
    setProModalOpen(true);
  };

  const handleAddSku = () => {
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
    setState((prev) => ({ ...prev, skus: [...prev.skus, newSku] }));
    if (!isPro && activeSkuCount === FREE_TIER_MAX_SKUS) {
      showToast(
        'Added SKU #7. Simulate unlimited SKUs free; Free PDF exports include top 6 SKUs.',
        'warn'
      );
    }
  };

  const handleUpdateSku = (idx: number, updated: InternalSku) => {
    setState((prev) => {
      const next = [...prev.skus];
      next[idx] = updated;
      return { ...prev, skus: next };
    });
  };

  const handleMoveSku = (idx: number, dir: -1 | 1) => {
    setState((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.skus.length) return prev;
      const next = [...prev.skus];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, skus: next };
    });
  };

  const handleDuplicateSku = (idx: number) => {
    setState((prev) => {
      const src = prev.skus[idx];
      if (!src) return prev;
      const copy: InternalSku = {
        ...src,
        id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sku: `${src.sku}-COPY`.slice(0, 40),
        cogsBreakdown: { ...src.cogsBreakdown },
      };
      const next = [...prev.skus];
      next.splice(idx + 1, 0, copy);
      return { ...prev, skus: next };
    });
  };

  const handleDeleteSku = (idx: number) => {
    const removed = state.skus[idx];
    if (!removed) return;
    setState((prev) => ({
      ...prev,
      skus: prev.skus.filter((_, i) => i !== idx),
    }));
    showToast(`Removed "${removed.name || removed.sku}"`, 'ok', { sku: removed, index: idx });
  };

  const handleUndoDelete = () => {
    if (!toast?.undoSku) return;
    const { sku, index } = toast.undoSku;
    setState((prev) => {
      const next = [...prev.skus];
      next.splice(Math.min(index, next.length), 0, sku);
      return { ...prev, skus: next };
    });
    setToast(null);
  };

  const handleUploadSkuPhoto = async (skuId: string, file: File) => {
    try {
      const compressed = await compressLocalImageFile(file, 800, 800);
      const mediaKey = `user:sku:${skuId}`;
      await putLocalMedia(mediaKey, compressed);
      setUserMediaMap((prev) => new Map(prev).set(mediaKey, compressed));
      setState((prev) => ({
        ...prev,
        skus: prev.skus.map((s) => (s.id === skuId ? { ...s, photoId: mediaKey } : s)),
      }));
      showToast('Photo compressed & saved locally in IndexedDB.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load image.', 'error');
    }
  };

  const handleRemoveSkuPhoto = (skuId: string) => {
    const sku = state.skus.find((s) => s.id === skuId);
    if (sku?.photoId?.startsWith('user:')) {
      void deleteLocalMedia(sku.photoId);
      setUserMediaMap((prev) => {
        const next = new Map(prev);
        next.delete(sku.photoId!);
        return next;
      });
    }
    setState((prev) => ({
      ...prev,
      skus: prev.skus.map((s) => (s.id === skuId ? { ...s, photoId: null } : s)),
    }));
  };

  const handleUploadLogo = async (file: File) => {
    try {
      const compressed = await compressLocalImageFile(file, 480, 160);
      const mediaKey = 'user:brand:logo';
      await putLocalMedia(mediaKey, compressed);
      setUserMediaMap((prev) => new Map(prev).set(mediaKey, compressed));
      setState((prev) => ({ ...prev, brand: { ...prev.brand, logoPhotoId: mediaKey } }));
      showToast('Brand logo saved locally in IndexedDB.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load logo.', 'error');
    }
  };

  const handleRemoveLogo = () => {
    if (state.brand.logoPhotoId?.startsWith('user:')) {
      void deleteLocalMedia(state.brand.logoPhotoId);
      setUserMediaMap((prev) => {
        const next = new Map(prev);
        next.delete(state.brand.logoPhotoId!);
        return next;
      });
    }
    setState((prev) => ({ ...prev, brand: { ...prev.brand, logoPhotoId: null } }));
  };

  const handleLoadSampleCatalog = () => {
    setState((prev) => ({
      ...prev,
      brand: cloneSampleBrand(),
      skus: cloneSampleSkus(),
      channelPresets: createDefaultChannelPresets(),
      activeChannelId: 'marketplace_first',
    }));
    showToast('Loaded Artisan Candle & Apothecary Co. 8-SKU sample catalog.');
  };

  const handleDownloadBuyerPdf = async () => {
    if (!isPro && state.selectedTheme !== 'minimal-editorial') {
      openProModal(
        'Previewing a Pro editorial theme. Upgrade once for $29 to export unbranded PDFs across all 3 boutique themes—no monthly subscription.'
      );
      return;
    }

    setIsExportingPdf(true);
    try {
      const effectiveTheme: PdfThemeId = isPro ? state.selectedTheme : 'minimal-editorial';
      const doc = await renderBuyerLineSheetPdf(buyerSafeCatalog, {
        theme: effectiveTheme,
        paperSize: state.paperSize,
      });
      const filename = `BUYER-LINE-SHEET-${brandSlug}.pdf`;
      doc.save(filename);
      showToast(`Downloaded ${filename} — COGS excluded ✓`);
    } catch {
      showToast('Could not generate Buyer PDF. Please try Print / Save PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintPdf = () => {
    if (!isPro && state.selectedTheme !== 'minimal-editorial') {
      openProModal(
        'Switch to Minimal Editorial for Free print/export, or unlock Pro Studio ($29 one-time) to export all 3 editorial themes.'
      );
      return;
    }
    window.print();
  };

  const handleExportBuyerOrderCsv = () => {
    if (!isPro) {
      openProModal(
        'Save hours of manual formatting. StockistSheet Pro Studio ($29 one-time) unlocks local Shopify/Etsy CSV import and matching COGS-free Buyer Order Form CSV exports.'
      );
      return;
    }
    const csv = exportBuyerOrderFormCsv(buyerSafeCatalog);
    const filename = `BUYER-ORDER-FORM-${brandSlug}.csv`;
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
    showToast(`Downloaded ${filename} — COGS excluded ✓`);
  };

  const handleExportInternalAuditCsv = () => {
    const csv = exportInternalMarginAuditCsv(
      state.brand,
      state.skus,
      state.channelPresets,
      state.activeChannelId,
      state.guardrails
    );
    const filename = `INTERNAL-COGS-MARGIN-AUDIT-${brandSlug}.csv`;
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
    showToast(`Downloaded ${filename} (INTERNAL ONLY — do not send to buyers)`, 'warn');
  };

  const handleBackupJson = () => {
    const payload = JSON.stringify(state, null, 2);
    triggerDownload(
      new Blob([payload], { type: 'application/json;charset=utf-8' }),
      `stockistsheet-backup-${brandSlug}.json`
    );
    showToast('Downloaded local JSON workspace backup.');
  };

  const handleRestoreJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<WorkspaceState>;
      if (!Array.isArray(parsed.skus) || !parsed.brand) {
        throw new Error('Invalid backup format');
      }
      const defaults = createInitialWorkspaceState();
      setState({
        version: 1,
        brand: { ...defaults.brand, ...parsed.brand },
        skus: parsed.skus,
        channelPresets: { ...createDefaultChannelPresets(), ...(parsed.channelPresets ?? {}) },
        activeChannelId: parsed.activeChannelId ?? 'marketplace_first',
        guardrails: { ...defaults.guardrails, ...(parsed.guardrails ?? {}) },
        selectedTheme: parsed.selectedTheme ?? 'minimal-editorial',
        paperSize: parsed.paperSize ?? 'letter',
      });
      showToast('Restored workspace from local JSON backup.');
    } catch {
      showToast('Could not restore JSON backup — invalid file format.', 'error');
    }
  };

  const handleClearAllLocalData = async () => {
    await clearAllLocalData();
    setUserMediaMap(new Map());
    setProLicense(null);
    setState({
      ...createInitialWorkspaceState(),
      skus: [],
    });
    setClearModalOpen(false);
    showToast('All local StockistSheet data and images have been wiped from this browser.');
  };

  const handleActivateLicense = (record: ProLicenseRecord) => {
    saveProLicense(record);
    setProLicense(record);
    showToast('StockistSheet Pro Studio unlocked on this browser ✓');
  };

  const handleDeactivateLicense = () => {
    saveProLicense(null);
    setProLicense(null);
    showToast('Pro license removed from this browser.');
  };

  const activePositionById = useMemo(() => {
    const map = new Map<string, number>();
    let pos = 0;
    for (const s of state.skus) {
      if (s.active) {
        pos += 1;
        map.set(s.id, pos);
      } else {
        map.set(s.id, 0);
      }
    }
    return map;
  }, [state.skus]);

  const previewThemeRibbon =
    !isPro && state.selectedTheme !== 'minimal-editorial'
      ? `Previewing ${
          state.selectedTheme === 'boutique-grid' ? 'Boutique Grid' : 'Compact Table'
        } (Pro Theme) — Upgrade once for $29 to export this theme`
      : null;

  const avgMarginTone =
    portfolio.avgNetMarginPct === null
      ? 'border-[#E2DBD0] bg-white text-[#524B44]'
      : portfolio.avgNetMarginPct >= state.guardrails.targetNetMarginPct
        ? 'border-[#B7D5BF] bg-[#EAF3EC] text-[#1F5132]'
        : portfolio.avgNetMarginPct >= state.guardrails.cautionFloorMarginPct
          ? 'border-[#E5C58A] bg-[#FDF4E3] text-[#7A4E0D]'
          : 'border-[#DF9D98] bg-[#FBECEB] text-[#8A1F21]';

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#1E1B18]">
      <a href="#studio-workspace" className="skip-link">
        Skip to Studio Workspace
      </a>

      <header className="studio-chrome sticky top-0 z-40 border-b border-[#E2DBD0] bg-[#FAF8F4]/95 backdrop-blur">
        <div className="mx-auto flex h-[58px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="hover:opacity-90"
            >
              <BrandMark size={30} />
            </a>

            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#B7D5BF] bg-[#EAF3EC] px-2.5 py-1 text-[11.5px] font-medium text-[#1F5132] hover:bg-[#dfeee3] cursor-pointer"
              title="100% browser-local IndexedDB & localStorage — click for Privacy Policy"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Local-Only · Zero Uploads</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBackupJson}
              className="hidden lg:inline-flex items-center gap-1 rounded-md border border-[#E2DBD0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
              title="Export local JSON catalog backup"
            >
              <FileDown className="h-3.5 w-3.5" />
              Backup JSON
            </button>
            <button
              type="button"
              onClick={() => jsonRestoreInputRef.current?.click()}
              className="hidden lg:inline-flex items-center gap-1 rounded-md border border-[#E2DBD0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
              title="Restore local JSON catalog backup"
            >
              <FileUp className="h-3.5 w-3.5" />
              Restore
            </button>
            <input
              ref={jsonRestoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                void handleRestoreJson(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#524B44] hover:bg-[#FBECEB] hover:text-[#8A1F21] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear Local Data</span>
            </button>

            <button
              type="button"
              onClick={() => openProModal()}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                isPro
                  ? 'border-[#B7D5BF] bg-[#EAF3EC] text-[#1F5132]'
                  : 'border-[#DFC89F] bg-[#FBF6EC] text-[#78501A] hover:bg-[#f6ecd7]'
              }`}
            >
              {isPro ? <Check className="h-3.5 w-3.5" /> : <Crown className="h-3.5 w-3.5" />}
              <span>{isPro ? 'Pro Studio Active ✓' : 'Pro Studio · $29'}</span>
            </button>
          </div>
        </div>
      </header>

      {route === '/terms' ? (
        <TermsPage onBack={() => navigate('/')} />
      ) : route === '/privacy' ? (
        <PrivacyPage onBack={() => navigate('/')} onClearLocalData={handleClearAllLocalData} />
      ) : route === '/licenses' ? (
        <LicensesPage onBack={() => navigate('/')} />
      ) : (
        <main id="studio-workspace" className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <section className="studio-chrome flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between border-b border-[#E2DBD0]">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#3D5245]">
                <span>100% Browser-Local • Zero Login • Private COGS Stay on Your Device</span>
              </div>
              <h1 className="mt-1 font-serif-editorial text-[22px] sm:text-[25px] font-semibold leading-[1.2] tracking-[-0.015em] text-[#1E1B18]">
                Wholesale Margin Simulator &amp; Instant Boutique PDF Line Sheet Studio
              </h1>
              <p className="mt-1 text-[13.5px] leading-[1.45] text-[#524B44]">
                Audit your landed COGS against 50% retailer keystone margins and editable marketplace
                commissions—then export a clean, buyer-safe PDF line sheet with your private cost
                data automatically stripped.
              </p>
            </div>

            <div
              aria-live="polite"
              className="flex flex-wrap items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTab('fees');
                  setMobilePane('studio');
                }}
                className="rounded-md border border-[#E2DBD0] bg-white px-3 py-1.5 text-left hover:bg-[#FAF8F4] cursor-pointer"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#665E55]">
                  Active Channel
                </div>
                <div className="text-[12.5px] font-semibold text-[#1E1B18]">
                  {activePreset.shortLabel}
                </div>
              </button>

              <div className={`rounded-md border px-3 py-1.5 ${avgMarginTone}`}>
                <div className="text-[10px] font-semibold uppercase tracking-[0.05em] opacity-80">
                  Avg Net Margin
                </div>
                <div className="font-mono-num text-[14px] font-semibold">
                  {formatPercent(portfolio.avgNetMarginPct)}
                </div>
              </div>

              <div className="rounded-md border border-[#E2DBD0] bg-white px-3 py-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#665E55]">
                  Below {state.guardrails.targetNetMarginPct.toFixed(0)}% Target
                </div>
                <div className="font-mono-num text-[14px] font-semibold text-[#8A1F21]">
                  {portfolio.belowTargetCount} of {portfolio.totalActiveSkus}
                </div>
              </div>
            </div>
          </section>

          <div className="studio-chrome sticky top-[58px] z-30 -mx-4 flex border-b border-[#E2DBD0] bg-[#FAF8F4] px-4 py-2 lg:hidden">
            <div className="grid w-full grid-cols-2 rounded-md border border-[#C7BDB0] bg-[#EFEAE2] p-0.5 text-[12.5px] font-semibold">
              <button
                type="button"
                onClick={() => setMobilePane('studio')}
                className={`rounded py-1.5 cursor-pointer ${
                  mobilePane === 'studio'
                    ? 'bg-white text-[#1E1B18] shadow-xs'
                    : 'text-[#524B44]'
                }`}
              >
                Catalog &amp; Margins ({state.skus.length})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                className={`rounded py-1.5 cursor-pointer ${
                  mobilePane === 'preview'
                    ? 'bg-white text-[#1E1B18] shadow-xs'
                    : 'text-[#524B44]'
                }`}
              >
                Live PDF Preview &amp; Export
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section
              className={`editor-pane lg:col-span-6 space-y-4 ${
                mobilePane === 'preview' ? 'hidden lg:block' : 'block'
              }`}
            >
              <div
                role="tablist"
                aria-label="Studio workspace sections"
                className="flex flex-wrap gap-1.5 rounded-[10px] border border-[#E2DBD0] bg-[#EFEAE2] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'catalog'}
                  onClick={() => setActiveTab('catalog')}
                  className={`flex-1 rounded-md px-3 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                    activeTab === 'catalog'
                      ? 'bg-white text-[#1E1B18] shadow-xs'
                      : 'text-[#524B44] hover:text-[#1E1B18]'
                  }`}
                >
                  Catalog &amp; Margins ({state.skus.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'fees'}
                  onClick={() => setActiveTab('fees')}
                  className={`flex-1 rounded-md px-3 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                    activeTab === 'fees'
                      ? 'bg-white text-[#1E1B18] shadow-xs'
                      : 'text-[#524B44] hover:text-[#1E1B18]'
                  }`}
                >
                  Channel Fees ({activePreset.commissionPct.toFixed(0)}%)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'brand'}
                  onClick={() => setActiveTab('brand')}
                  className={`flex-1 rounded-md px-3 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                    activeTab === 'brand'
                      ? 'bg-white text-[#1E1B18] shadow-xs'
                      : 'text-[#524B44] hover:text-[#1E1B18]'
                  }`}
                >
                  Brand &amp; Ordering (6)
                </button>
              </div>

              {activeTab === 'catalog' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddSku}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#2B2520] px-3 py-1.5 text-[12.5px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add SKU
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isPro) {
                            openProModal(
                              'Save hours of manual formatting. StockistSheet Pro Studio ($29 one-time) unlocks local Shopify/Etsy CSV import and matching COGS-free Buyer Order Form CSV exports.'
                            );
                          } else {
                            setCsvModalOpen(true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#948A7E] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        Import CSV
                        {!isPro && (
                          <span className="rounded bg-[#FBF6EC] border border-[#DFC89F] px-1.5 py-0.2 text-[10px] font-semibold text-[#78501A]">
                            PRO
                          </span>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleLoadSampleCatalog}
                      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Load Sample Catalog
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-[12px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#524B44]">Channel:</span>
                      {(
                        [
                          'marketplace_first',
                          'direct_invoice',
                          'marketplace_reorder',
                          'direct_referral',
                        ] as ChannelPresetId[]
                      ).map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => setState((prev) => ({ ...prev, activeChannelId: cid }))}
                          className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                            state.activeChannelId === cid
                              ? 'bg-[#3D5245] text-[#FAF8F4]'
                              : 'bg-white border border-[#E2DBD0] text-[#524B44] hover:bg-[#EFEAE2]'
                          }`}
                        >
                          {state.channelPresets[cid].shortLabel}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('fees')}
                      className="text-[11.5px] font-semibold text-[#3D5245] underline cursor-pointer"
                    >
                      Edit Rates
                    </button>
                  </div>

                  {state.skus.length === 0 ? (
                    <div className="rounded-[10px] border border-dashed border-[#C7BDB0] bg-white px-6 py-10 text-center space-y-3">
                      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
                        Your wholesale catalog is empty
                      </h2>
                      <p className="mx-auto max-w-md text-[13px] text-[#524B44]">
                        Add your first product row manually, import a Shopify/Etsy CSV (Pro), or load
                        the sample Artisan Candle &amp; Apothecary Co. catalog to explore the
                        simulator.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleAddSku}
                          className="rounded-md bg-[#2B2520] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
                        >
                          + Add First SKU
                        </button>
                        <button
                          type="button"
                          onClick={handleLoadSampleCatalog}
                          className="rounded-md border border-[#948A7E] bg-white px-4 py-2 text-[13px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
                        >
                          Load Sample Apothecary Catalog
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {state.skus.map((sku, idx) => (
                        <SkuEditorCard
                          key={sku.id}
                          sku={sku}
                          index={idx}
                          totalCount={state.skus.length}
                          activePosition={activePositionById.get(sku.id) ?? 0}
                          metrics={computeSkuMetrics(sku, activePreset, state.guardrails)}
                          guardrails={state.guardrails}
                          currencySymbol={state.brand.currencySymbol}
                          isPro={isPro}
                          photoDataUrl={
                            sku.photoId ? (combinedPhotoMap.get(sku.photoId) ?? null) : null
                          }
                          onChange={(u) => handleUpdateSku(idx, u)}
                          onMove={handleMoveSku}
                          onDuplicate={handleDuplicateSku}
                          onDelete={handleDeleteSku}
                          onUploadPhoto={handleUploadSkuPhoto}
                          onRemovePhoto={handleRemoveSkuPhoto}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'fees' && (
                <ChannelFeesPanel
                  presets={state.channelPresets}
                  activeChannelId={state.activeChannelId}
                  guardrails={state.guardrails}
                  skus={state.skus}
                  currencySymbol={state.brand.currencySymbol}
                  onSelectChannel={(cid) =>
                    setState((prev) => ({ ...prev, activeChannelId: cid }))
                  }
                  onUpdatePreset={(cid, patch: Partial<ChannelPreset>) =>
                    setState((prev) => ({
                      ...prev,
                      channelPresets: {
                        ...prev.channelPresets,
                        [cid]: { ...prev.channelPresets[cid], ...patch },
                      },
                    }))
                  }
                  onResetPresets={() => {
                    setState((prev) => ({
                      ...prev,
                      channelPresets: createDefaultChannelPresets(),
                    }));
                    showToast('Channel fee presets reset to illustrative defaults.');
                  }}
                  onUpdateGuardrails={(patch: Partial<MarginGuardrailConfig>) =>
                    setState((prev) => ({
                      ...prev,
                      guardrails: { ...prev.guardrails, ...patch },
                    }))
                  }
                />
              )}

              {activeTab === 'brand' && (
                <BrandOrderingPanel
                  brand={state.brand}
                  logoDataUrl={
                    state.brand.logoPhotoId
                      ? (combinedPhotoMap.get(state.brand.logoPhotoId) ?? null)
                      : null
                  }
                  onChange={(patch: Partial<BrandOperationalInfo>) =>
                    setState((prev) => ({ ...prev, brand: { ...prev.brand, ...patch } }))
                  }
                  onUploadLogo={handleUploadLogo}
                  onRemoveLogo={handleRemoveLogo}
                />
              )}
            </section>

            <section
              className={`lg:col-span-6 lg:sticky lg:top-[72px] space-y-4 ${
                mobilePane === 'studio' ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="preview-toolbar rounded-t-[10px] border border-[#E2DBD0] bg-[#EFEAE2] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#B7D5BF] bg-[#EAF3EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F5132]">
                      <Eye className="h-3 w-3" />
                      Buyer View · COGS Stripped
                    </span>
                  </div>

                  <div className="inline-flex rounded-md border border-[#C7BDB0] bg-white p-0.5 text-[11.5px] font-medium">
                    {(
                      [
                        { id: 'letter', label: 'US Letter' },
                        { id: 'a4', label: 'A4' },
                      ] as Array<{ id: PaperSize; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, paperSize: opt.id }))}
                        className={`rounded px-2.5 py-1 cursor-pointer ${
                          state.paperSize === opt.id
                            ? 'bg-[#2B2520] text-[#FAF8F4]'
                            : 'text-[#524B44] hover:text-[#1E1B18]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'minimal-editorial', label: 'Minimal Editorial', proOnly: false },
                      { id: 'boutique-grid', label: 'Boutique Grid', proOnly: true },
                      { id: 'compact-table', label: 'Compact Table', proOnly: true },
                    ] as Array<{ id: PdfThemeId; label: string; proOnly: boolean }>
                  ).map((t) => {
                    const selected = state.selectedTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, selectedTheme: t.id }))}
                        className={`flex items-center justify-between gap-1 rounded-md border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#3D5245] bg-white text-[#1E1B18] ring-1 ring-[#3D5245]'
                            : 'border-[#E2DBD0] bg-[#FAF8F4] text-[#524B44] hover:bg-white'
                        }`}
                      >
                        <span className="truncate">{t.label}</span>
                        {t.proOnly && !isPro && (
                          <span className="shrink-0 rounded bg-[#FBF6EC] border border-[#DFC89F] px-1 text-[9.5px] font-bold text-[#78501A]">
                            PRO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!isPro && (
                <div className="free-disclosure-banner rounded-md border border-[#DFC89F] bg-[#FBF6EC] px-3.5 py-2.5 text-[12px] leading-[1.5] text-[#524B44] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p>{NOTICE_4_FREE_FOOTER_DISCLOSURE}</p>
                    <button
                      type="button"
                      onClick={() =>
                        openProModal(
                          'Free PDFs carry a subtle neutral footer (Formatted with StockistSheet — stockistsheet.rigorlabs.dev). Unlock Pro Studio ($29 one-time) for clean, unbranded line sheets.'
                        )
                      }
                      className="shrink-0 font-semibold text-[#78501A] underline hover:text-[#1E1B18] cursor-pointer"
                    >
                      Unlock Pro ($29)
                    </button>
                  </div>
                  {activeSkuCount > FREE_TIER_MAX_SKUS && (
                    <p className="font-medium text-[#78501A]">
                      Free PDF exports include your first {FREE_TIER_MAX_SKUS} active SKUs (
                      {activeSkuCount - FREE_TIER_MAX_SKUS} additional SKU
                      {activeSkuCount - FREE_TIER_MAX_SKUS === 1 ? '' : 's'} excluded). Unlock Pro
                      ($29 one-time) to export all {activeSkuCount} SKUs.
                    </p>
                  )}
                </div>
              )}

              <div className="print-only-container rounded-b-[10px] border border-[#E2DBD0] bg-[#EAE4DA] p-4 sm:p-5 lg:max-h-[58vh] lg:overflow-y-auto">
                <BuyerLineSheetDocument
                  catalog={buyerSafeCatalog}
                  theme={state.selectedTheme}
                  paperSize={state.paperSize}
                  proPreviewRibbon={previewThemeRibbon}
                  onUnlockPro={() => openProModal(previewThemeRibbon ?? undefined)}
                />
              </div>

              <div className="export-bar space-y-4">
                <section className="rounded-[10px] border border-[#C7BDB0] bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[#1E1B18]">
                      Buyer-Safe Exports
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#B7D5BF] bg-[#EAF3EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F5132]">
                      <ShieldCheck className="h-3 w-3" />
                      Zero COGS / Margin Data
                    </span>
                  </div>
                  <p className="text-[12px] text-[#524B44]">
                    Generated strictly from buyer-facing fields via{' '}
                    <code className="font-mono-num">toBuyerSafeCatalog()</code>. Always review your
                    file before sending.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isExportingPdf}
                      aria-busy={isExportingPdf}
                      onClick={() => void handleDownloadBuyerPdf()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#2B2520] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      {isExportingPdf ? 'Generating Buyer PDF…' : 'Download Buyer PDF'}
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintPdf}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#948A7E] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print / Save PDF
                    </button>

                    <button
                      type="button"
                      onClick={handleExportBuyerOrderCsv}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer ${
                        isPro
                          ? 'border-[#3D5245] bg-white text-[#3D5245] hover:bg-[#EAF3EC]'
                          : 'border-[#DFC89F] bg-[#FBF6EC] text-[#78501A] hover:bg-[#f6ecd7]'
                      }`}
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Buyer Order Form CSV
                      {!isPro && (
                        <span className="rounded bg-white/80 px-1 text-[10px] font-bold">PRO</span>
                      )}
                    </button>
                  </div>
                </section>

                <section
                  aria-label="Private Internal Margin Audit Export"
                  className="rounded-[8px] border-2 border-dashed border-[#9E2A2B] bg-[#FBECEB] p-4 space-y-2.5"
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#9E2A2B] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#FAF8F4]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>INTERNAL ONLY — DO NOT SEND TO BUYERS</span>
                  </div>

                  <p className="text-[12.5px] leading-[1.5] text-[#8A1F21]">
                    <strong>{NOTICE_3_INTERNAL_ONLY.slice(0, 76)}</strong>
                    {NOTICE_3_INTERNAL_ONLY.slice(76)}
                  </p>

                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={handleExportInternalAuditCsv}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#9E2A2B] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#8A1F21] hover:bg-[#9E2A2B] hover:text-[#FAF8F4] transition-colors cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Download Internal Margin Audit CSV
                    </button>
                  </div>
                </section>
              </div>
            </section>
          </div>

          <section className="pricing-compare-section mt-14 rounded-[10px] border border-[#E2DBD0] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <h2 className="font-serif-editorial text-[22px] font-semibold text-[#1E1B18]">
                  Simple, Honest Pricing — Free Core Studio, $29 One-Time Pro
                </h2>
                <p className="text-[13.5px] text-[#524B44] mt-1">
                  Know exactly what is included before you build your catalog. No subscriptions, no
                  account lock-in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openProModal()}
                className="rounded-md bg-[#2B2520] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
              >
                {isPro ? 'View Pro License Details' : 'Unlock Pro Studio — $29 One-Time'}
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-[#E2DBD0]">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#EFEAE2] text-[#1E1B18]">
                    <th className="py-2.5 px-4 font-semibold">Feature</th>
                    <th className="py-2.5 px-4 font-semibold">Free Tier ($0)</th>
                    <th className="py-2.5 px-4 font-semibold text-[#78501A]">
                      Pro Studio ($29 One-Time)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DBD0] text-[#524B44]">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Wholesale Margin &amp; Keystone Simulator
                    </td>
                    <td className="py-2.5 px-4">Unlimited SKUs</td>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">Unlimited SKUs</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Editable Channel Fee Presets (Direct, Marketplace, Referral)
                    </td>
                    <td className="py-2.5 px-4">Included</td>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">Included</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Private Internal Margin Audit CSV
                    </td>
                    <td className="py-2.5 px-4">Included</td>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">Included</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Print-Ready Buyer PDF Line Sheet (US Letter &amp; A4, COGS Stripped)
                    </td>
                    <td className="py-2.5 px-4">Up to 6 SKUs</td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F5132]">Unlimited SKUs</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">Editorial PDF Themes</td>
                    <td className="py-2.5 px-4">Minimal Editorial (1 theme)</td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F5132]">
                      All 3 Themes (Minimal Editorial, Boutique Grid, Compact Table)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">PDF Attribution Footer</td>
                    <td className="py-2.5 px-4">
                      Includes subtle footer (Formatted with StockistSheet —
                      stockistsheet.rigorlabs.dev)
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F5132]">
                      Unbranded (footer removed)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Shopify / Etsy / Generic CSV Catalog Import
                    </td>
                    <td className="py-2.5 px-4">Sample + manual entry</td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F5132]">
                      1-click local CSV import
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#1E1B18]">
                      Matching Buyer Order Form CSV (COGS Stripped)
                    </td>
                    <td className="py-2.5 px-4">—</td>
                    <td className="py-2.5 px-4 font-semibold text-[#1F5132]">Included</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="seo-faq-section mt-10 rounded-[10px] border border-[#E2DBD0] bg-white p-5 sm:p-7">
            <h2 className="font-serif-editorial text-[22px] font-semibold text-[#1E1B18]">
              Wholesale Pricing, Marketplace Fees &amp; Line Sheet FAQ
            </h2>
            <div className="mt-4 divide-y divide-[#E2DBD0]">
              {SEO_FAQS.map((faq, idx) => (
                <details key={faq.question} open={idx === 0} className="group py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-[14.5px] text-[#1E1B18]">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#665E55] transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-[13.5px] leading-[1.6] text-[#524B44]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
      )}

      <GlobalFooter
        onNavigate={navigate}
        onRequestClearData={() => setClearModalOpen(true)}
      />

      <ProStudioModal
        isOpen={proModalOpen}
        proLicense={proLicense}
        triggerHint={proTriggerHint}
        onClose={() => setProModalOpen(false)}
        onActivateLicense={handleActivateLicense}
        onDeactivateLicense={handleDeactivateLicense}
        onNavigatePrivacy={() => navigate('/privacy')}
      />

      <CsvImportModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onConfirmImport={(importedSkus, mode) => {
          setState((prev) => ({
            ...prev,
            skus: mode === 'replace' ? importedSkus : [...prev.skus, ...importedSkus],
          }));
          showToast(
            `Imported ${importedSkus.length} SKU${importedSkus.length === 1 ? '' : 's'} locally.`
          );
        }}
      />

      <ClearDataModal
        isOpen={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        onConfirmClear={handleClearAllLocalData}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`studio-chrome fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-50 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-[12.5px] shadow-lg ${
            toast.tone === 'error'
              ? 'border-[#DF9D98] bg-[#FBECEB] text-[#8A1F21]'
              : toast.tone === 'warn'
                ? 'border-[#E5C58A] bg-[#FDF4E3] text-[#7A4E0D]'
                : 'border-[#B7D5BF] bg-[#EAF3EC] text-[#1F5132]'
          }`}
        >
          <span>{toast.message}</span>
          {toast.undoSku && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="inline-flex items-center gap-1 rounded bg-[#2B2520] px-2.5 py-1 text-[11.5px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
