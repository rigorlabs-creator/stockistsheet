/**
 * RigorLabs `checkout-kit.ts` — Zero-Dependency Frontend Checkout & License Kit (MIT)
 *
 * Implements:
 * - Strict CHECKOUT_MODE = "waitlist" | "live" (default "waitlist")
 * - Runtime safeguard refusing sandbox.polar.sh on any *.rigorlabs.dev hostname
 * - Exact semantic DOM, .rl-ck-* classes, ARIA attributes, focus trap & restoration
 * - All 8 interactive/error states from checkout-kit-design-spec (RIG-40)
 * - Mandatory Counsel RIG-35 §3.3 pre-click disclosures adjacent to CTA
 * - Minimal localStorage entitlement cache (zero PII) + 24h silent re-validation
 * - Exported clearLicenseStorage() for "Clear Local Data" wiring
 */

export type CheckoutMode = "waitlist" | "live";

export type BillingType = "one_time" | "subscription";

export type CheckoutModalState =
  | "idle"
  | "validating"
  | "unlocked"
  | "error_invalid_key"
  | "error_product_mismatch"
  | "error_revoked_or_expired"
  | "error_checkout_not_configured"
  | "error_network_offline";

export interface StoredLicenseRecord {
  key: string;
  product_slug: string;
  benefit_id: string;
  activation_id?: string;
  last_validated_at: number;
}

export interface CheckoutKitConfig {
  productSlug: string;
  productName: string;
  subtitle?: string;
  priceUsd: number | string;
  billingType: BillingType;
  billingInterval?: "month" | "year";
  freeLimits: string[];
  proFeatures: string[];
  checkoutMode?: CheckoutMode;
  checkoutUrl?: string;
  supportEmail?: string;
  licenseWorkerUrl?: string;
  benefitId?: string;
  termsUrl?: string;
  privacyUrl?: string;
  onEntitlementChange?: (isPro: boolean, record: StoredLicenseRecord | null) => void;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
  fetchImpl?: typeof fetch;
  hostname?: string;
}

export interface CheckoutKitInstance {
  open: () => void;
  close: () => void;
  isPro: () => boolean;
  getState: () => CheckoutModalState;
  getStoredLicense: () => StoredLicenseRecord | null;
  validateKey: (rawKey: string) => Promise<boolean>;
  revalidateIfStale: () => Promise<boolean>;
  clearLicense: () => void;
  renderMarkup: () => string;
  destroy: () => void;
}

export const DEFAULT_LICENSE_WORKER_URL = "https://license.rigorlabs.dev";
export const DEFAULT_SUPPORT_EMAIL = "support@rigorlabs.dev";
export const STORAGE_KEY_PREFIX = "rl_ck_license_";
export const REVALIDATION_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

const PROD_RIGORLABS_HOST_RE = /(^|\.)rigorlabs\.dev$/i;
const SANDBOX_POLAR_HOST_RE = /(^|\.)sandbox(-api)?\.polar\.sh$/i;
const LIVE_POLAR_CHECKOUT_RE = /^https:\/\/buy\.polar\.sh\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+$/;

const HARD_LOCK_REASONS = new Set([
  "invalid_key",
  "revoked",
  "disabled",
  "expired",
  "product_mismatch",
  "org_mismatch",
]);

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeSafeLinkUrl(url: string | undefined, fallback: string): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return trimmed;
    }
  } catch {
    // Reject malformed URLs
  }
  return fallback;
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function getDefaultHostname(): string {
  try {
    return typeof globalThis.location !== "undefined" && globalThis.location?.hostname
      ? globalThis.location.hostname
      : "";
  } catch {
    return "";
  }
}

export function getLicenseStorageKey(productSlug: string): string {
  return `${STORAGE_KEY_PREFIX}${productSlug.trim().toLowerCase()}`;
}

export function assertSafeCheckoutUrl(
  checkoutUrl: string | undefined,
  checkoutMode: CheckoutMode,
  hostname: string = getDefaultHostname()
): string | null {
  const trimmed = typeof checkoutUrl === "string" ? checkoutUrl.trim() : "";

  if (trimmed) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error("checkout-kit: Invalid checkoutUrl.");
    }

    if (SANDBOX_POLAR_HOST_RE.test(parsed.hostname)) {
      if (PROD_RIGORLABS_HOST_RE.test(hostname) || checkoutMode === "live") {
        throw new Error(
          `checkout-kit: Refusing sandbox Polar URL (${parsed.hostname}) on production host "${hostname || "live"}".`
        );
      }
    }
  }

  if (checkoutMode === "live") {
    if (!trimmed || !LIVE_POLAR_CHECKOUT_RE.test(trimmed)) {
      throw new Error(
        'checkout-kit: CHECKOUT_MODE "live" requires a verified https://buy.polar.sh/... checkoutUrl.'
      );
    }
    return trimmed;
  }

  return null;
}

export function maskLicenseKey(key: string): string {
  const clean = String(key || "").trim();
  if (clean.length <= 4) return "••••";
  return `••••-••••-${clean.slice(-4)}`;
}

export function getStoredLicense(
  productSlug: string,
  storage: Pick<Storage, "getItem"> | null = getDefaultStorage()
): StoredLicenseRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(getLicenseStorageKey(productSlug));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.key !== "string" ||
      typeof parsed.product_slug !== "string" ||
      typeof parsed.last_validated_at !== "number"
    ) {
      return null;
    }
    const record: StoredLicenseRecord = {
      key: parsed.key,
      product_slug: parsed.product_slug,
      benefit_id: typeof parsed.benefit_id === "string" ? parsed.benefit_id : "",
      last_validated_at: parsed.last_validated_at,
    };
    if (typeof parsed.activation_id === "string" && parsed.activation_id) {
      record.activation_id = parsed.activation_id;
    }
    return record;
  } catch {
    return null;
  }
}

export function saveStoredLicense(
  record: StoredLicenseRecord,
  storage: Pick<Storage, "setItem"> | null = getDefaultStorage()
): void {
  if (!storage) return;
  const sanitized: StoredLicenseRecord = {
    key: record.key,
    product_slug: record.product_slug,
    benefit_id: record.benefit_id || "",
    last_validated_at: record.last_validated_at,
  };
  if (record.activation_id) {
    sanitized.activation_id = record.activation_id;
  }
  storage.setItem(getLicenseStorageKey(record.product_slug), JSON.stringify(sanitized));
}

export function clearLicenseStorage(
  productSlug?: string,
  storage: Pick<Storage, "removeItem" | "key" | "length"> | null = getDefaultStorage()
): void {
  if (!storage) return;
  if (productSlug) {
    storage.removeItem(getLicenseStorageKey(productSlug));
    return;
  }
  const keysToRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(STORAGE_KEY_PREFIX)) {
      keysToRemove.push(k);
    }
  }
  for (const k of keysToRemove) {
    storage.removeItem(k);
  }
}

export function formatBillingCopy(
  billingType: BillingType,
  billingInterval?: "month" | "year"
): { priceSuffix: string; billingLine: string } {
  if (billingType === "subscription") {
    const interval = billingInterval === "year" ? "year" : "month";
    return {
      priceSuffix: `/${interval}`,
      billingLine: `Recurring ${interval}ly subscription — Cancel anytime`,
    };
  }
  return {
    priceSuffix: "",
    billingLine: "One-time payment (no subscription)",
  };
}

export function buildCheckoutModalHtml(
  config: CheckoutKitConfig,
  options: {
    mode: CheckoutMode;
    verifiedLiveUrl: string | null;
    state: CheckoutModalState;
    stored: StoredLicenseRecord | null;
    statusMessage?: string;
    inputValue?: string;
  }
): string {
  const { mode, verifiedLiveUrl, state, stored, statusMessage, inputValue } = options;
  const productName = escapeHtml(config.productName);
  const subtitle = escapeHtml(
    config.subtitle || "Unlock full local exports and unlimited workspace capacity."
  );
  const supportEmail = escapeHtml(config.supportEmail || DEFAULT_SUPPORT_EMAIL);
  const termsUrl = escapeHtml(sanitizeSafeLinkUrl(config.termsUrl, "/terms"));
  const privacyUrl = escapeHtml(sanitizeSafeLinkUrl(config.privacyUrl, "/privacy"));
  const priceClean = String(config.priceUsd).trim().replace(/^\$/, "");
  const { priceSuffix, billingLine } = formatBillingCopy(
    config.billingType,
    config.billingInterval
  );

  const freeItems = config.freeLimits
    .map((item) => `<li>• ${escapeHtml(item)}</li>`)
    .join("");
  const proItems = config.proFeatures
    .map((item) => `<li>✓ ${escapeHtml(item)}</li>`)
    .join("");

  const mailtoSubject = encodeURIComponent(`Priority Checkout Access — ${config.productName} Pro`);
  const mailtoBody = encodeURIComponent(
    `Hi RigorLabs team, please notify me when self-serve checkout opens for ${config.productName} Pro ($${priceClean} one-time).`
  );
  const ctaHtml =
    mode === "live" && verifiedLiveUrl
      ? `<a class="rl-ck-btn rl-ck-btn--primary" href="${escapeHtml(verifiedLiveUrl)}" target="_blank" rel="noopener noreferrer">
          Unlock ${productName} Pro
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 3h7v7M13 3L6 10" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="rl-ck-sr-only">(opens Polar checkout in a new tab)</span>
        </a>`
      : `<a class="rl-ck-btn rl-ck-btn--primary" href="mailto:${supportEmail}?subject=${mailtoSubject}&amp;body=${mailtoBody}">
          Request Priority Checkout Access
        </a>
        <div class="rl-ck-webmail-row">
          <span>Using webmail? Email <strong>${supportEmail}</strong></span>
          <button type="button" class="rl-ck-copy-btn" data-rl-ck-copy-email="${supportEmail}">Copy email</button>
        </div>`;

  const badgeHtml =
    mode === "live"
      ? ""
      : `<span class="rl-ck-badge rl-ck-badge--waitlist">Self-serve checkout opening soon</span>`;

  let alertHtml = "";
  if (state === "error_invalid_key") {
    alertHtml = `<div class="rl-ck-alert rl-ck-alert--error" role="alert">License key not recognized. Check for typos or paste the full key from your Polar receipt email.</div>`;
  } else if (state === "error_product_mismatch") {
    alertHtml = `<div class="rl-ck-alert rl-ck-alert--error" role="alert">This license key belongs to a different RigorLabs product and cannot unlock ${productName} Pro.</div>`;
  } else if (state === "error_revoked_or_expired") {
    alertHtml = `<div class="rl-ck-alert rl-ck-alert--error" role="alert">This license key has been revoked or expired. Pro features have been locked. Contact ${supportEmail} if you believe this is an error.</div>`;
  } else if (state === "error_checkout_not_configured") {
    alertHtml = `<div class="rl-ck-alert rl-ck-alert--warn" role="status">Self-serve license verification is currently being provisioned. Your local workspace is safe — email ${supportEmail} for priority assistance.</div>`;
  } else if (state === "error_network_offline") {
    alertHtml = `<div class="rl-ck-alert rl-ck-alert--warn" role="alert">
      <span>Couldn't reach license.rigorlabs.dev. Check your internet connection and try again.</span>
      <button type="button" class="rl-ck-btn rl-ck-btn--secondary" data-rl-ck-retry>Retry Verification</button>
    </div>`;
  }

  const statusBannerHtml = statusMessage
    ? `<div class="rl-ck-alert rl-ck-alert--success" role="status" aria-live="polite">${escapeHtml(statusMessage)}</div>`
    : "";

  const isValidating = state === "validating";
  const drawerOpen = state.startsWith("error_") || isValidating ? " open" : "";

  const bodySection =
    state === "unlocked" && stored
      ? `<section class="rl-ck-unlocked" aria-label="Active Pro license">
          <div class="rl-ck-price-row">
            <span class="rl-ck-badge rl-ck-badge--pro">Pro Active</span>
            <span class="rl-ck-key-mask">${escapeHtml(maskLicenseKey(stored.key))}</span>
          </div>
          <p class="rl-ck-title">${productName} Pro is active on this browser.</p>
          <p class="rl-ck-helper">Stored locally in this browser only.</p>
          <button type="button" class="rl-ck-btn rl-ck-btn--danger" data-rl-ck-clear>Manage / Clear License</button>
        </section>`
      : `<div class="rl-ck-compare" aria-label="Free versus Pro plan comparison">
          <section class="rl-ck-tier">
            <h3 class="rl-ck-tier-label">Free</h3>
            <ul class="rl-ck-list">${freeItems}</ul>
          </section>
          <section class="rl-ck-tier rl-ck-tier--pro">
            <h3 class="rl-ck-tier-label">Pro</h3>
            <ul class="rl-ck-list">${proItems}</ul>
          </section>
        </div>

        <section class="rl-ck-offer" aria-label="Pro pricing and checkout">
          <div class="rl-ck-price-row">
            <div>
              <span class="rl-ck-price">$${escapeHtml(priceClean)} USD${escapeHtml(priceSuffix)}</span>
              <p class="rl-ck-billing">${escapeHtml(billingLine)}</p>
            </div>
            ${badgeHtml}
          </div>
          ${ctaHtml}
          <ul class="rl-ck-disclosures">
            <li>Applicable sales tax/VAT calculated at checkout by Polar (Merchant of Record).</li>
            <li>Instant license key delivered on screen &amp; by email via Polar.</li>
          </ul>
          <div class="rl-ck-links">
            <a href="${termsUrl}#refunds">14-day refund policy</a>
            <span aria-hidden="true">·</span>
            <a href="${termsUrl}">Terms</a>
            <span aria-hidden="true">·</span>
            <a href="${privacyUrl}">Privacy</a>
          </div>
        </section>

        <details class="rl-ck-details" data-rl-ck-drawer${drawerOpen}>
          <summary class="rl-ck-summary">
            <span>Already have a license key?</span>
            <svg class="rl-ck-chevron" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 8l5 5 5-5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </summary>
          <form class="rl-ck-form" data-rl-ck-form novalidate>
            <label class="rl-ck-label" for="rl-ck-key-input">License key</label>
            <input id="rl-ck-key-input" class="rl-ck-input" type="text" name="licenseKey" value="${escapeHtml(inputValue || "")}" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="rl-ck-key-help"${isValidating ? " readonly" : ""} required />
            <p id="rl-ck-key-help" class="rl-ck-helper">Find your license key in your Polar order confirmation email or Customer Portal.</p>
            <button type="submit" class="rl-ck-btn rl-ck-btn--secondary" data-rl-ck-submit${isValidating ? ' disabled aria-busy="true"' : ""}>
              ${isValidating ? '<span class="rl-ck-spinner" aria-hidden="true"></span> Verifying license key…' : "Activate License"}
            </button>
            <div data-rl-ck-status aria-live="polite">${alertHtml}</div>
          </form>
        </details>`;

  return `<div class="rl-ck-dialog" role="dialog" aria-modal="true" aria-labelledby="rl-ck-title" aria-describedby="rl-ck-subtitle" tabindex="-1">
    <div class="rl-ck-header">
      <div>
        <h2 id="rl-ck-title" class="rl-ck-title">${productName} Pro</h2>
        <p id="rl-ck-subtitle" class="rl-ck-subtitle">${subtitle}</p>
      </div>
      <button type="button" class="rl-ck-close" aria-label="Close upgrade dialog" data-rl-ck-close>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
    ${statusBannerHtml}
    ${bodySection}
  </div>`;
}

export function initCheckoutKit(
  config: CheckoutKitConfig,
  mountOptions: { pillContainer?: HTMLElement | null; modalContainer?: HTMLElement | null } = {}
): CheckoutKitInstance {
  const mode: CheckoutMode = config.checkoutMode || "waitlist";
  const hostname = config.hostname ?? getDefaultHostname();
  const verifiedLiveUrl = assertSafeCheckoutUrl(config.checkoutUrl, mode, hostname);
  const workerUrl = (config.licenseWorkerUrl || DEFAULT_LICENSE_WORKER_URL).replace(/\/+$/, "");
  const storage = config.storage !== undefined ? config.storage : getDefaultStorage();
  const fetchImpl = config.fetchImpl || globalThis.fetch.bind(globalThis);

  let stored: StoredLicenseRecord | null = getStoredLicense(config.productSlug, storage);
  let state: CheckoutModalState = stored ? "unlocked" : "idle";
  let statusMessage = "";
  let lastSubmittedKey = "";
  let lastTriggerEl: HTMLElement | null = null;
  let pillBtn: HTMLButtonElement | null = null;
  let backdropEl: HTMLDivElement | null = null;

  function notifyEntitlement() {
    config.onEntitlementChange?.(Boolean(stored), stored);
  }

  function updatePill() {
    if (!pillBtn) return;
    if (stored) {
      pillBtn.className = "rl-ck-pill rl-ck-pill--pro";
      pillBtn.innerHTML = `<span class="rl-ck-pill-dot" aria-hidden="true"></span><span>Pro Active</span>`;
    } else {
      pillBtn.className = "rl-ck-pill rl-ck-pill--free";
      pillBtn.textContent = mode === "live" ? "Upgrade to Pro" : "Pro Early Access";
    }
  }

  function renderMarkup(): string {
    return buildCheckoutModalHtml(config, {
      mode,
      verifiedLiveUrl,
      state,
      stored,
      statusMessage,
      inputValue: lastSubmittedKey,
    });
  }

  function renderDom() {
    updatePill();
    if (!backdropEl) return;
    backdropEl.innerHTML = renderMarkup();

    const closeBtn = backdropEl.querySelector<HTMLButtonElement>("[data-rl-ck-close]");
    closeBtn?.addEventListener("click", () => close());

    const form = backdropEl.querySelector<HTMLFormElement>("[data-rl-ck-form]");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = form.querySelector<HTMLInputElement>('input[name="licenseKey"]');
      const rawKey = (input?.value || "").trim();
      if (!rawKey) {
        lastSubmittedKey = "";
        state = "error_invalid_key";
        renderDom();
        return;
      }
      await validateKey(rawKey);
    });

    const retryBtn = backdropEl.querySelector<HTMLButtonElement>("[data-rl-ck-retry]");
    retryBtn?.addEventListener("click", async () => {
      if (lastSubmittedKey) {
        await validateKey(lastSubmittedKey);
      }
    });

    const clearBtn = backdropEl.querySelector<HTMLButtonElement>("[data-rl-ck-clear]");
    clearBtn?.addEventListener("click", () => {
      clearLicense();
      statusMessage = "Pro license removed from this browser.";
      renderDom();
    });

    const copyEmailBtn = backdropEl.querySelector<HTMLButtonElement>("[data-rl-ck-copy-email]");
    copyEmailBtn?.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.rlCkCopyEmail || DEFAULT_SUPPORT_EMAIL;
      let copied = false;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(email);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied && typeof document !== "undefined") {
        try {
          const ta = document.createElement("textarea");
          ta.value = email;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand("copy");
          ta.remove();
        } catch {
          copied = false;
        }
      }
      copyEmailBtn.textContent = copied ? "Copied" : email;
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          copyEmailBtn.textContent = "Copy email";
        }, 2400);
      }
    });

    if (!backdropEl.hidden && typeof document !== "undefined") {
      const dialog = backdropEl.querySelector<HTMLElement>(".rl-ck-dialog");
      if (
        state === "error_invalid_key" ||
        state === "error_product_mismatch" ||
        state === "error_revoked_or_expired"
      ) {
        const input = backdropEl.querySelector<HTMLInputElement>("#rl-ck-key-input");
        (input || dialog)?.focus();
      } else if (state === "error_network_offline") {
        const retry = backdropEl.querySelector<HTMLButtonElement>("[data-rl-ck-retry]");
        (retry || dialog)?.focus();
      } else if (!backdropEl.contains(document.activeElement)) {
        dialog?.focus();
      }
    }
  }

  async function validateKey(rawKey: string): Promise<boolean> {
    const trimmedKey = String(rawKey || "").trim();
    if (!trimmedKey) {
      state = "error_invalid_key";
      renderDom();
      return false;
    }

    lastSubmittedKey = trimmedKey;
    state = "validating";
    statusMessage = "";
    renderDom();

    try {
      const res = await fetchImpl(`${workerUrl}/v1/license/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_slug: config.productSlug,
          key: trimmedKey,
        }),
      });

      if (res.status === 503) {
        state = "error_checkout_not_configured";
        renderDom();
        return false;
      }

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.ok && data?.valid === true) {
        const record: StoredLicenseRecord = {
          key: trimmedKey,
          product_slug: config.productSlug,
          benefit_id: config.benefitId || "",
          last_validated_at: Date.now(),
        };
        if (typeof data.activation_id === "string" && data.activation_id) {
          record.activation_id = data.activation_id;
        }
        stored = record;
        saveStoredLicense(record, storage);
        lastSubmittedKey = "";
        state = "unlocked";
        renderDom();
        notifyEntitlement();
        return true;
      }

      const reason = typeof data?.reason === "string" ? data.reason : "";
      if (reason === "product_mismatch" || reason === "org_mismatch") {
        state = "error_product_mismatch";
      } else if (reason === "revoked" || reason === "disabled" || reason === "expired") {
        clearLicenseStorage(config.productSlug, storage);
        stored = null;
        state = "error_revoked_or_expired";
        notifyEntitlement();
      } else if (res.status === 404 || reason === "invalid_key") {
        state = "error_invalid_key";
      } else {
        state = "error_invalid_key";
      }

      renderDom();
      return false;
    } catch {
      state = "error_network_offline";
      renderDom();
      return false;
    }
  }

  async function revalidateIfStale(): Promise<boolean> {
    if (!stored) return false;
    const ageMs = Date.now() - stored.last_validated_at;
    if (ageMs < REVALIDATION_INTERVAL_MS) {
      return true;
    }

    try {
      const res = await fetchImpl(`${workerUrl}/v1/license/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_slug: config.productSlug,
          key: stored.key,
          ...(stored.activation_id ? { activation_id: stored.activation_id } : {}),
        }),
      });

      if (res.status === 503 || res.status >= 500) {
        return true;
      }

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.ok && data?.valid === true) {
        stored = { ...stored, last_validated_at: Date.now() };
        saveStoredLicense(stored, storage);
        return true;
      }

      const reason = typeof data?.reason === "string" ? data.reason : "";
      if (res.status === 404 || HARD_LOCK_REASONS.has(reason)) {
        clearLicenseStorage(config.productSlug, storage);
        stored = null;
        state = "error_revoked_or_expired";
        renderDom();
        notifyEntitlement();
        return false;
      }

      return true;
    } catch {
      return true;
    }
  }

  function clearLicense() {
    clearLicenseStorage(config.productSlug, storage);
    stored = null;
    lastSubmittedKey = "";
    state = "idle";
    renderDom();
    notifyEntitlement();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!backdropEl || backdropEl.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Tab") {
      const dialog = backdropEl.querySelector<HTMLElement>(".rl-ck-dialog");
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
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
  }

  function open() {
    if (!backdropEl || typeof document === "undefined") return;
    lastTriggerEl = document.activeElement as HTMLElement | null;
    backdropEl.hidden = false;
    document.body.style.overflow = "hidden";
    pillBtn?.setAttribute("aria-expanded", "true");
    renderDom();
    const dialog = backdropEl.querySelector<HTMLElement>(".rl-ck-dialog");
    dialog?.focus();
    document.addEventListener("keydown", handleKeydown);
  }

  function close() {
    if (!backdropEl || typeof document === "undefined") return;
    statusMessage = "";
    backdropEl.hidden = true;
    document.body.style.overflow = "";
    pillBtn?.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", handleKeydown);
    lastTriggerEl?.focus();
  }

  if (typeof document !== "undefined") {
    if (mountOptions.pillContainer) {
      pillBtn = document.createElement("button");
      pillBtn.type = "button";
      pillBtn.setAttribute("aria-haspopup", "dialog");
      pillBtn.setAttribute("aria-expanded", "false");
      pillBtn.addEventListener("click", () => open());
      mountOptions.pillContainer.appendChild(pillBtn);
      updatePill();
    }

    const modalParent = mountOptions.modalContainer || document.body;
    if (modalParent) {
      backdropEl = document.createElement("div");
      backdropEl.className = "rl-ck-root rl-ck-backdrop";
      backdropEl.setAttribute("data-rl-ck-backdrop", "");
      backdropEl.hidden = true;
      backdropEl.addEventListener("click", (e) => {
        if (e.target === backdropEl) close();
      });
      modalParent.appendChild(backdropEl);
      renderDom();
    }
  }

  return {
    open,
    close,
    isPro: () => Boolean(stored),
    getState: () => state,
    getStoredLicense: () => stored,
    validateKey,
    revalidateIfStale,
    clearLicense,
    renderMarkup,
    destroy: () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("keydown", handleKeydown);
        document.body.style.overflow = "";
      }
      pillBtn?.remove();
      backdropEl?.remove();
    },
  };
}
