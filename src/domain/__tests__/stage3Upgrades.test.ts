import { afterEach, describe, expect, it } from 'vitest';
import {
  compressLocalImageFile,
  IMAGE_MIME_ERROR_MESSAGE,
  parseSvgIntrinsicDimensions,
  prepareSvgDataUrlWithDimensions,
} from '../../storage/localMediaStore';
import { parseAndNormalizeWorkspaceBackup } from '../../storage/workspaceStorage';
import { createInitialWorkspaceState, SAMPLE_BRAND_INFO, SAMPLE_SKUS } from '../sampleCatalog';
import { computeSkuMetrics, createDefaultChannelPresets, DEFAULT_GUARDRAILS } from '../marginEngine';
import { applyClampedNumericInput } from '../inputSync';
import { toBuyerSafeCatalog } from '../buyerSafeSerializer';
import { renderBuyerLineSheetHtml } from '../../ui/buyerPreview';
import { initCheckoutKit } from '../../checkout/checkout-kit';
import { createStockistSheetCheckoutConfig } from '../../checkout/config';

interface NodeFsLike {
  readFileSync(p: string): Uint8Array;
  readFileSync(p: string, enc: 'utf8'): string;
}

interface NodePathLike {
  join(...parts: string[]): string;
  resolve(...parts: string[]): string;
}

async function loadNodeModules(): Promise<{ fs: NodeFsLike; path: NodePathLike; cwd: string }> {
  const fsId = 'node:fs';
  const pathId = 'node:path';
  const fs = (await import(/* @vite-ignore */ fsId)) as NodeFsLike;
  const path = (await import(/* @vite-ignore */ pathId)) as NodePathLike;
  const proc = (globalThis as unknown as { process: { cwd: () => string } }).process;
  return { fs, path, cwd: proc.cwd() };
}

const origImage = globalThis.Image;
const origDocument = globalThis.document;

afterEach(() => {
  globalThis.Image = origImage;
  globalThis.document = origDocument;
});

describe('Stage 3 Bug Fix #1 — viewBox-only SVG upload & transparency preservation', () => {
  it('parses viewBox-only SVG (0 0 200 60) and injects explicit proportional width/height', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60" fill="#3D5245"/></svg>';
    expect(parseSvgIntrinsicDimensions(svg)).toEqual({ width: 200, height: 60 });

    const prepared = prepareSvgDataUrlWithDimensions(svg, 480, 160);
    expect(prepared).not.toBeNull();
    expect(prepared!.width).toBe(200);
    expect(prepared!.height).toBe(60);
    expect(prepared!.width / prepared!.height).toBeCloseTo(200 / 60, 2);
    expect(decodeURIComponent(prepared!.dataUrl)).toContain('width="200" height="60"');
  });

  it('rasterizes viewBox-only SVG to proportional non-1x1 image/png without white fill', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60" fill="#3D5245"/></svg>';
    const file = new File([svg], 'logo.svg', { type: 'image/svg+xml' });

    let capturedCanvasW = 0;
    let capturedCanvasH = 0;
    let fillRectCalled = false;
    let encodedMime = '';

    class MockImage {
      naturalWidth = 0; // Simulates browser returning 0 for viewBox-only SVG
      naturalHeight = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }

    globalThis.Image = MockImage as unknown as typeof Image;
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          clearRect: () => {},
          fillRect: () => {
            fillRectCalled = true;
          },
          drawImage: (_img: unknown, _x: number, _y: number, w: number, h: number) => {
            capturedCanvasW = w;
            capturedCanvasH = h;
          },
        }),
        toDataURL: (mime: string) => {
          encodedMime = mime;
          return `data:${mime};base64,iVBORw0KGgo=`;
        },
      }),
    } as unknown as Document;

    const result = await compressLocalImageFile(file, 480, 160, { preserveTransparency: true });
    expect(capturedCanvasW).toBe(200);
    expect(capturedCanvasH).toBe(60);
    expect(capturedCanvasW / capturedCanvasH).toBeCloseTo(3.33, 2);
    expect(fillRectCalled).toBe(false);
    expect(encodedMime).toBe('image/png');
    expect(result.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('rejects unsupported MIME types with an error message mentioning SVG', async () => {
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await expect(compressLocalImageFile(badFile)).rejects.toThrow(/SVG/);
    expect(IMAGE_MIME_ERROR_MESSAGE).toContain('SVG');
  });
});

describe('Stage 3 Bug Fix #2 — Strict JSON backup schema normalizer & validator', () => {
  it('normalizes partial SKU missing cogsBreakdown to { materials: 0, packaging: 0, labor: 0 } without throwing', () => {
    const raw = JSON.stringify({ brand: {}, skus: [{ id: '1', cogsMode: 'breakdown' }] });
    const res = parseAndNormalizeWorkspaceBackup(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.skus).toHaveLength(1);
    expect(res.state.skus[0].cogsBreakdown).toEqual({ materials: 0, packaging: 0, labor: 0 });
    expect(res.state.skus[0].cogsMode).toBe('breakdown');

    // Verify margin computation succeeds with zero thrown errors
    const metrics = computeSkuMetrics(
      res.state.skus[0],
      createDefaultChannelPresets().marketplace_first,
      DEFAULT_GUARDRAILS
    );
    expect(metrics.effectiveUnitCogs).toBe(0);
  });

  it('rejects malformed JSON and non-array skus cleanly', () => {
    expect(parseAndNormalizeWorkspaceBackup('{not-json').ok).toBe(false);
    expect(parseAndNormalizeWorkspaceBackup(JSON.stringify({ brand: {}, skus: 'bad' })).ok).toBe(false);
    expect(parseAndNormalizeWorkspaceBackup(JSON.stringify({ skus: [] })).ok).toBe(false);
    expect(parseAndNormalizeWorkspaceBackup('[]').ok).toBe(false);
  });
});

describe('Stage 3 Bug Fix #3 — Clamped numeric input DOM value sync on blur', () => {
  it('syncs clamped values (-50 COGS -> "0", 95% Commission -> "80", 0 Case Pack/MOQ -> "1") back to input.value', () => {
    const state = createInitialWorkspaceState();

    const cogsInput = { value: '-50', dataset: { skuField: 'unitCogs', idx: '0' } };
    expect(applyClampedNumericInput(cogsInput, state, true)).toBe(true);
    expect(state.skus[0].unitCogs).toBe(0);
    expect(cogsInput.value).toBe('0');

    const commInput = { value: '95', dataset: { feeField: 'commissionPct' } };
    expect(applyClampedNumericInput(commInput, state, true)).toBe(true);
    expect(state.channelPresets[state.activeChannelId].commissionPct).toBe(80);
    expect(commInput.value).toBe('80');

    const packInput = { value: '0', dataset: { skuField: 'casePackQty', idx: '0' } };
    expect(applyClampedNumericInput(packInput, state, true)).toBe(true);
    expect(state.skus[0].casePackQty).toBe(1);
    expect(packInput.value).toBe('1');

    const moqInput = { value: '0', dataset: { skuField: 'moq', idx: '0' } };
    expect(applyClampedNumericInput(moqInput, state, true)).toBe(true);
    expect(state.skus[0].moq).toBe(1);
    expect(moqInput.value).toBe('1');
  });
});

describe('Stage 3 Bug Fix #4 — Print preview preserves unpaid Pro theme watermark', () => {
  it('marks unpaid Pro preview with data-unpaid-pro-preview="true" and preserves watermark in @media print', async () => {
    const catalog = toBuyerSafeCatalog(SAMPLE_BRAND_INFO, SAMPLE_SKUS, new Map(), { tier: 'free' });
    const html = renderBuyerLineSheetHtml(
      catalog,
      'boutique-grid',
      'letter',
      'Previewing Boutique Grid (Pro Theme) — Upgrade once for $29 to export this theme'
    );
    expect(html).toContain('data-unpaid-pro-preview="true"');
    expect(html).toContain('PRO PREVIEW — UPGRADE TO EXPORT UNBRANDED');
    expect(html).toContain('Unlock Pro ($29)');

    const { fs, path, cwd } = await loadNodeModules();
    const css = fs.readFileSync(path.resolve(cwd, 'public/atelier.css'), 'utf8');
    const printBlock = css.slice(css.indexOf('@media print'));
    expect(printBlock).toContain('[data-unpaid-pro-preview="true"] .pro-preview-ribbon');
    expect(printBlock).toContain('display: block !important');
    expect(printBlock).toContain('.rl-ck-backdrop');
  });
});

describe('Stage 3 Upgrade 2 — Waitlist mailto recovery, raster OG PNG, subpage meta, SEO shell & security headers', () => {
  it('includes pre-filled &body= on waitlist mailto CTA and webmail Copy email fallback above Polar disclosures', () => {
    const kit = initCheckoutKit(createStockistSheetCheckoutConfig({ hostname: 'stockistsheet.rigorlabs.dev' }));
    const html = kit.renderMarkup();
    expect(html).toContain('mailto:support@rigorlabs.dev?subject=');
    expect(html).toContain('&amp;body=');
    expect(html).toContain('Using webmail? Email');
    expect(html).toContain('data-rl-ck-copy-email="support@rigorlabs.dev"');
    expect(html.indexOf('Copy email')).toBeLessThan(html.indexOf('Polar (Merchant of Record)'));
  });

  it('produces valid 1200x630 dist/og-image.png, subpage twitter meta, noscript SEO shell, sitemap 2026-12-29, and HSTS/CSP headers', async () => {
    const { fs, path, cwd } = await loadNodeModules();
    const distDir = path.resolve(cwd, 'dist');

    // 1. Valid 1200x630 PNG
    const pngBytes = fs.readFileSync(path.join(distDir, 'og-image.png'));
    const sig = [137, 80, 78, 71, 13, 10, 26, 10];
    for (let i = 0; i < sig.length; i++) {
      expect(pngBytes[i]).toBe(sig[i]);
    }
    const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
    expect(view.getUint32(16, false)).toBe(1200);
    expect(view.getUint32(20, false)).toBe(630);

    // 2. index.html og:image.png + noscript SEO shell
    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    expect(indexHtml).toContain('https://stockistsheet.rigorlabs.dev/og-image.png');
    expect(indexHtml).toContain('property="og:image:type" content="image/png"');
    expect(indexHtml).toContain('<noscript>');
    expect(indexHtml).toContain('<h1>Wholesale Margin Simulator &amp; Instant Boutique PDF Line Sheet Studio</h1>');
    expect(indexHtml).toContain('wholesale price calculator');
    expect(indexHtml).toContain('wholesale line sheet maker');
    expect(indexHtml).toContain('Faire fee calculator');

    // 3. Subpage twitter:title & twitter:description synced with og:title/og:description
    for (const [slug, expectedTitle] of [
      ['terms', 'Terms of Service — StockistSheet'],
      ['privacy', 'Privacy Policy — StockistSheet'],
      ['licenses', 'Open-Source Licenses — StockistSheet'],
    ] as const) {
      const html = fs.readFileSync(path.join(distDir, `${slug}.html`), 'utf8');
      expect(html).toContain(`<meta property="og:title" content="${expectedTitle}" />`);
      expect(html).toContain(`<meta name="twitter:title" content="${expectedTitle}" />`);
      expect(html).toContain('https://stockistsheet.rigorlabs.dev/og-image.png');
    }

    // 4. Sitemap lastmod updated
    const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<lastmod>2026-12-29</lastmod>');
    expect(sitemap).not.toContain('<lastmod>2026-12-28</lastmod>');

    // 5. Security headers HSTS + CSP
    const headers = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
    expect(headers).toContain('Strict-Transport-Security: max-age=31536000; includeSubDomains');
    expect(headers).toContain("Content-Security-Policy: default-src 'self'");
    expect(headers).toContain('https://static.cloudflareinsights.com');
    expect(headers).toContain('https://license.rigorlabs.dev');
  });
});
