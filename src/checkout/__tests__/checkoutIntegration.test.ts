import { describe, expect, it } from 'vitest';
import {
  assertSafeCheckoutUrl,
  clearLicenseStorage,
  getLicenseStorageKey,
  getStoredLicense,
  initCheckoutKit,
  REVALIDATION_INTERVAL_MS,
} from '../checkout-kit';
import {
  CHECKOUT_MODE,
  createStockistSheetCheckoutConfig,
  POLAR_CHECKOUT_URL,
  STOCKISTSHEET_PRODUCT_SLUG,
} from '../config';
import {
  clearAllLocalData,
  LEGACY_PRO_LICENSE_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
} from '../../storage/workspaceStorage';
import {
  renderLicensesPageHtml,
  renderPrivacyPageHtml,
  renderTermsPageHtml,
} from '../../ui/legalPages';

interface NodeFsLike {
  existsSync(p: string): boolean;
  readdirSync(p: string, opts: { withFileTypes: true }): Array<{ name: string; isDirectory(): boolean }>;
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

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function mockJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function collectFilesRecursive(fs: NodeFsLike, path: NodePathLike, dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fs, path, full));
    } else {
      results.push(full);
    }
  }
  return results;
}

describe('StockistSheet Shared checkout-kit Integration (RIG-35 / RIG-52)', () => {
  it('stays strictly in CHECKOUT_MODE = "waitlist" with empty POLAR_CHECKOUT_URL in production config', () => {
    expect(CHECKOUT_MODE).toBe('waitlist');
    expect(POLAR_CHECKOUT_URL).toBe('');
  });

  it('unlocks Pro with a valid stockistsheet license key in both waitlist and live modes (zero PII stored)', async () => {
    for (const mode of ['waitlist', 'live'] as const) {
      const storage = createMemoryStorage();
      let capturedUrl = '';
      let capturedBody: Record<string, unknown> | null = null;
      const events: boolean[] = [];

      const fetchImpl: typeof fetch = async (input, init) => {
        capturedUrl = String(input);
        capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return mockJsonResponse(200, {
          valid: true,
          status: 'granted',
          product_slug: 'stockistsheet',
          benefit_id: 'ben_stockistsheet_pro_29',
          activation_id: 'act_001',
          // Even if an upstream response included customer fields, checkout-kit must never persist PII
          customer_email: 'buyer@example.com',
          customer_name: 'Jane Maker',
        });
      };

      const kit = initCheckoutKit(
        createStockistSheetCheckoutConfig({
          checkoutMode: mode,
          checkoutUrl: mode === 'live' ? 'https://buy.polar.sh/polar_cl_stockistsheet_live' : '',
          hostname: 'stockistsheet.rigorlabs.dev',
          storage,
          fetchImpl,
          onEntitlementChange: (unlocked) => events.push(unlocked),
        })
      );

      expect(kit.isPro()).toBe(false);
      const ok = await kit.validateKey('STKS-VALID-KEY-1234');
      expect(ok).toBe(true);
      expect(kit.isPro()).toBe(true);
      expect(kit.getState()).toBe('unlocked');
      expect(events).toEqual([true]);
      expect(capturedUrl).toBe('https://license.rigorlabs.dev/v1/license/validate');
      expect(capturedBody).toEqual({
        product_slug: 'stockistsheet',
        key: 'STKS-VALID-KEY-1234',
      });

      const rawDump = JSON.stringify(storage.dump());
      expect(rawDump).not.toContain('buyer@example.com');
      expect(rawDump).not.toContain('Jane Maker');
      const stored = getStoredLicense(STOCKISTSHEET_PRODUCT_SLUG, storage);
      expect(stored?.product_slug).toBe('stockistsheet');
      expect(stored?.key).toBe('STKS-VALID-KEY-1234');
      expect(stored?.activation_id).toBe('act_001');
    }
  });

  it('rejects cross-product dimfleet license keys (product_mismatch / org_mismatch) and keeps Pro locked', async () => {
    const storage = createMemoryStorage();
    const fetchImpl: typeof fetch = async () =>
      mockJsonResponse(403, {
        valid: false,
        reason: 'product_mismatch',
        product_slug: 'dimfleet',
        benefit_id: 'ben_dimfleet_pro',
      });

    const kit = initCheckoutKit(
      createStockistSheetCheckoutConfig({
        hostname: 'stockistsheet.rigorlabs.dev',
        storage,
        fetchImpl,
      })
    );

    const ok = await kit.validateKey('DIMF-OTHER-PRODUCT-9999');
    expect(ok).toBe(false);
    expect(kit.isPro()).toBe(false);
    expect(kit.getState()).toBe('error_product_mismatch');
    expect(getStoredLicense(STOCKISTSHEET_PRODUCT_SLUG, storage)).toBeNull();
    expect(kit.renderMarkup()).toContain('different RigorLabs product');

    // Also verify org_mismatch is rejected cleanly
    const orgMismatchKit = initCheckoutKit(
      createStockistSheetCheckoutConfig({
        hostname: 'stockistsheet.rigorlabs.dev',
        storage,
        fetchImpl: async () =>
          mockJsonResponse(403, {
            valid: false,
            reason: 'org_mismatch',
          }),
      })
    );
    const ok2 = await orgMismatchKit.validateKey('OTHER-ORG-KEY-0001');
    expect(ok2).toBe(false);
    expect(orgMismatchKit.isPro()).toBe(false);
    expect(orgMismatchKit.getState()).toBe('error_product_mismatch');
  });

  it('immediately locks Pro and wipes license storage on revoked or expired keys (including stale revalidation)', async () => {
    const storage = createMemoryStorage();
    const storageKey = getLicenseStorageKey(STOCKISTSHEET_PRODUCT_SLUG);

    // Seed a stale cached Pro license (> 24h old)
    storage.setItem(
      storageKey,
      JSON.stringify({
        key: 'STKS-REVOKED-KEY-0001',
        product_slug: 'stockistsheet',
        benefit_id: 'ben_stockistsheet_pro_29',
        last_validated_at: Date.now() - REVALIDATION_INTERVAL_MS - 60_000,
      })
    );

    const kit = initCheckoutKit(
      createStockistSheetCheckoutConfig({
        hostname: 'stockistsheet.rigorlabs.dev',
        storage,
        fetchImpl: async () =>
          mockJsonResponse(200, {
            valid: false,
            reason: 'revoked',
          }),
      })
    );

    expect(kit.isPro()).toBe(true);
    const stillValid = await kit.revalidateIfStale();
    expect(stillValid).toBe(false);
    expect(kit.isPro()).toBe(false);
    expect(kit.getState()).toBe('error_revoked_or_expired');
    expect(storage.getItem(storageKey)).toBeNull();
  });

  it('renders Polar Hosted Checkout Link + all Counsel RIG-35 §3.3 pre-click disclosures in live mode', () => {
    const liveUrl = 'https://buy.polar.sh/polar_cl_stockistsheet_prod';
    const kit = initCheckoutKit(
      createStockistSheetCheckoutConfig({
        checkoutMode: 'live',
        checkoutUrl: liveUrl,
        hostname: 'stockistsheet.rigorlabs.dev',
        storage: createMemoryStorage(),
      })
    );

    const html = kit.renderMarkup();
    expect(html).toContain(`href="${liveUrl}"`);
    expect(html).toContain('$29 USD');
    expect(html).toContain('One-time payment');
    expect(html).toContain('no subscription');
    expect(html).toContain('Polar (Merchant of Record)');
    expect(html).toContain('Instant license key delivered on screen &amp; by email via Polar.');
    expect(html).toContain('href="/terms#refunds">14-day refund policy</a>');
    expect(html).toContain('href="/terms">Terms</a>');
    expect(html).toContain('href="/privacy">Privacy</a>');
    // Accurate StockistSheet Free vs. Pro boundaries (pre-effort disclosure)
    expect(html).toContain('up to 6 SKUs');
    expect(html).toContain('All 3 editorial PDF themes');
    expect(html).toContain('Unbranded PDF exports');
    expect(html).not.toMatch(/sandbox\.polar\.sh/i);
  });

  it('refuses sandbox.polar.sh URLs on stockistsheet.rigorlabs.dev', () => {
    expect(() =>
      assertSafeCheckoutUrl(
        'https://sandbox.polar.sh/polar_cl_test_123',
        'live',
        'stockistsheet.rigorlabs.dev'
      )
    ).toThrow(/Refusing sandbox Polar URL.*sandbox\.polar\.sh/);

    expect(() =>
      initCheckoutKit(
        createStockistSheetCheckoutConfig({
          checkoutMode: 'live',
          checkoutUrl: 'https://sandbox.polar.sh/polar_cl_test_123',
          hostname: 'stockistsheet.rigorlabs.dev',
          storage: createMemoryStorage(),
        })
      )
    ).toThrow(/Refusing sandbox Polar URL.*sandbox\.polar\.sh/);
  });

  it('Clear Local Data wipes checkout-kit license storage, legacy license key, and workspace data (zero PII)', async () => {
    const storage = createMemoryStorage();
    const ckKey = getLicenseStorageKey(STOCKISTSHEET_PRODUCT_SLUG);
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify({ version: 1, skus: [] }));
    storage.setItem(LEGACY_PRO_LICENSE_STORAGE_KEY, JSON.stringify({ key: 'STKS-PRO1-OLD' }));
    storage.setItem(
      ckKey,
      JSON.stringify({
        key: 'STKS-ACTIVE-KEY-9999',
        product_slug: 'stockistsheet',
        benefit_id: 'ben_stockistsheet_pro_29',
        last_validated_at: Date.now(),
      })
    );

    await clearAllLocalData(storage);

    expect(storage.getItem(WORKSPACE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_PRO_LICENSE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(ckKey)).toBeNull();

    // Direct clearLicenseStorage helper check
    storage.setItem(ckKey, '{"key":"test"}');
    clearLicenseStorage(STOCKISTSHEET_PRODUCT_SLUG, storage);
    expect(storage.getItem(ckKey)).toBeNull();
  });

  it('renders verbatim Counsel RIG-35 §3.1/§3.2 Polar MoR clauses on /terms and /privacy with #refunds anchor and C2-C9 analytics disclosure', () => {
    const termsHtml = renderTermsPageHtml();
    const privacyHtml = renderPrivacyPageHtml(false);
    const licensesHtml = renderLicensesPageHtml();

    // /terms checks
    expect(termsHtml).toContain('Polar Software, Inc.');
    expect(termsHtml).toContain('RigorLabs (operated by Itamar Shubin)');
    expect(termsHtml).toContain('$29 USD');
    expect(termsHtml).toContain('3 active browsers/devices');
    expect(termsHtml).toContain('id="refunds"');
    expect(termsHtml).not.toContain('{#refunds}');
    expect(termsHtml).toContain('<h3 id="refunds">4. 14-Day Refund &amp; Statutory Cancellation Policy</h3>');
    expect(termsHtml).toContain('14 calendar days');
    expect(termsHtml).toContain('support@rigorlabs.dev');
    expect(termsHtml).not.toMatch(/\[[^\]]+\]/);
    expect(termsHtml).not.toMatch(/lemon\s*squeezy|keystonesheet/i);

    // /privacy checks
    expect(privacyHtml).toContain('Polar Software, Inc.');
    expect(privacyHtml).toContain('RigorLabs (operated by Itamar Shubin)');
    expect(privacyHtml).toContain('buy.polar.sh');
    expect(privacyHtml).toContain('https://license.rigorlabs.dev');
    expect(privacyHtml).toContain('Clear Local Data');
    expect(privacyHtml).toContain('static.cloudflareinsights.com/beacon.min.js');
    expect(privacyHtml).toContain('Cloudflare Web Analytics');
    expect(privacyHtml).not.toMatch(/\[[^\]]+\]/);
    expect(privacyHtml).not.toMatch(/lemon\s*squeezy|keystonesheet/i);

    // /licenses checks
    expect(licensesHtml).toContain('rigorlabs/checkout-kit');
    expect(licensesHtml).toContain('MIT');
    expect(licensesHtml).toContain('Apache-2.0');
  });

  it('audits dist/ build output for zero secrets, zero sandbox.polar.sh, zero Lemon Squeezy, zero KeystoneSheet, and valid static routes', async () => {
    const { fs, path, cwd } = await loadNodeModules();
    const distDir = path.resolve(cwd, 'dist');
    expect(fs.existsSync(distDir)).toBe(true);

    for (const requiredFile of [
      'index.html',
      'terms.html',
      'privacy.html',
      'licenses.html',
      'health.json',
    ]) {
      expect(fs.existsSync(path.join(distDir, requiredFile))).toBe(true);
    }

    const files = collectFilesRecursive(fs, path, distDir);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/polar_oat_|polar_whs_/i);
      expect(content).not.toMatch(/sandbox\.polar\.sh/i);
      expect(content).not.toMatch(/lemon\s*squeezy/i);
      expect(content).not.toMatch(/keystonesheet/i);
    }

    const distTerms = fs.readFileSync(path.join(distDir, 'terms.html'), 'utf8');
    expect(distTerms).toContain('Polar Software, Inc.');
    expect(distTerms).toContain('id="refunds"');
    expect(distTerms).not.toContain('{#refunds}');
    expect(distTerms).toContain('<h3 id="refunds">4. 14-Day Refund &amp; Statutory Cancellation Policy</h3>');
    expect(distTerms).toContain('RigorLabs (operated by Itamar Shubin)');
    expect(distTerms).not.toMatch(/\[[A-Z0-9 _-]{3,}\]/);

    const distPrivacy = fs.readFileSync(path.join(distDir, 'privacy.html'), 'utf8');
    expect(distPrivacy).toContain('Polar Software, Inc.');
    expect(distPrivacy).toContain('https://license.rigorlabs.dev');
    expect(distPrivacy).toContain('static.cloudflareinsights.com/beacon.min.js');
    expect(distPrivacy).not.toMatch(/\[[A-Z0-9 _-]{3,}\]/);

    const distHealth = JSON.parse(fs.readFileSync(path.join(distDir, 'health.json'), 'utf8'));
    expect(distHealth.status).toBe('ok');
    expect(distHealth.monthly_cost_usd).toBe(0);
  });
});
