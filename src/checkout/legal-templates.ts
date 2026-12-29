/**
 * RigorLabs Legal Templates — Verbatim Counsel-Approved Polar.sh Clauses (MIT)
 *
 * Source: RIG-35 (mor-legal-analysis) + RIG-34 Itamar Policy Approval (2026-12-28)
 * - Primary MoR: Polar Software, Inc. ("Polar", https://polar.sh)
 * - Refund Policy: Uniform 14-day refund policy across all RigorLabs projects
 * - Support Email: support@rigorlabs.dev
 * - Legal Operator Name: RigorLabs (operated by Itamar Shubin)
 *   (rendered directly — NEVER double-wrapped as "RigorLabs (RigorLabs (...))")
 */

export const DEFAULT_SUPPORT_EMAIL = "support@rigorlabs.dev";
export const DEFAULT_LEGAL_OPERATOR_NAME = "RigorLabs (operated by Itamar Shubin)";

export interface PolarTermsConfig {
  productName: string;
  priceUsd: number | string;
  billingType: "one_time" | "subscription";
  billingInterval?: "month" | "year";
  activationLimit?: string;
  supportEmail?: string;
  operatorName?: string;
}

export interface PolarPrivacyConfig {
  productName: string;
  subdomain: string;
  supportEmail?: string;
  operatorName?: string;
}

const UNRESOLVED_BRACKET_RE = /\[[^\]]+\]/;

function assertRequiredString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`legal-templates: "${fieldName}" must be a non-empty string.`);
  }
  return value.trim();
}

function assertNoUnresolvedPlaceholders(rendered: string, templateName: string): void {
  const match = rendered.match(UNRESOLVED_BRACKET_RE);
  if (match) {
    throw new Error(
      `legal-templates: Unresolved placeholder "${match[0]}" found in ${templateName}.`
    );
  }
}

export function renderPolarTermsSection(config: PolarTermsConfig): string {
  const productName = assertRequiredString(config.productName, "productName");
  const priceStr =
    typeof config.priceUsd === "number"
      ? Number.isFinite(config.priceUsd) && config.priceUsd > 0
        ? String(config.priceUsd)
        : ""
      : typeof config.priceUsd === "string"
        ? config.priceUsd.trim().replace(/^\$/, "")
        : "";
  if (!priceStr) {
    throw new Error('legal-templates: "priceUsd" must be a positive number or non-empty price string.');
  }

  const supportEmail = assertRequiredString(
    config.supportEmail ?? DEFAULT_SUPPORT_EMAIL,
    "supportEmail"
  );
  const operatorName = assertRequiredString(
    config.operatorName ?? DEFAULT_LEGAL_OPERATOR_NAME,
    "operatorName"
  );
  const activationLimit = assertRequiredString(
    config.activationLimit ?? "3 active browsers/devices",
    "activationLimit"
  );

  let pricingBullet: string;
  if (config.billingType === "one_time") {
    pricingBullet = `- **One-Time Pro Unlock:** ${productName} Pro is a single one-time payment of **$${priceStr} USD** (no automatic recurring charges or subscription renewals).`;
  } else if (config.billingType === "subscription") {
    if (config.billingInterval !== "month" && config.billingInterval !== "year") {
      throw new Error(
        'legal-templates: "billingInterval" must be "month" or "year" when billingType is "subscription".'
      );
    }
    pricingBullet = `- **Subscription Plans:** ${productName} Pro renews automatically at **$${priceStr} USD per ${config.billingInterval}** until canceled. You may cancel anytime prior to your next billing date through the Polar Customer Portal link in your receipt email; cancellation stops future renewals and access continues through the end of the paid period.`;
  } else {
    throw new Error('legal-templates: "billingType" must be "one_time" or "subscription".');
  }

  const rendered = `## Paid Plans, Merchant of Record & License Terms

### 1. Merchant of Record (Polar.sh)
Our order process, payment collection, invoicing, and applicable indirect tax compliance (including sales tax, VAT, and GST) are handled by our Merchant of Record, **Polar Software, Inc.** ("Polar", https://polar.sh). When you purchase ${productName} Pro, Polar is the legal reseller and Merchant of Record for the transaction, and your purchase is also subject to Polar's Checkout Buyer Terms (https://polar.sh/legal/terms). **${operatorName}** remains responsible for providing and supporting the ${productName} software features described on this site.

### 2. Pricing, Billing & Taxes
${pricingBullet}
- **Taxes:** Applicable sales tax, VAT, or GST is calculated based on your billing location and displayed clearly at checkout by Polar before you complete payment.

### 3. Digital Software License & Local Storage
Upon payment confirmation, Polar automatically issues a unique digital license key. Subject to your compliance with these Terms, ${operatorName} grants you a non-exclusive, non-transferable, revocable license to activate and use ${productName} Pro features for your personal or single-organization business operations (up to ${activationLimit}). You may not resell, publicly share, sublicense, or redistribute your license key. Because ${productName} stores your workspace and license unlock state locally in your browser (\`localStorage\`/\`IndexedDB\`), clearing your browser data will require re-entering your license key (always retrievable from your Polar order confirmation email or Customer Portal).

### 4. 14-Day Refund & Statutory Cancellation Policy {#refunds}
We want you to be confident in ${productName} Pro. If you are unsatisfied or experience a technical issue we cannot resolve, you may request a full refund within **14 calendar days** of purchase by emailing **${supportEmail}** with your order email or Polar order ID (or through Polar's buyer support). Upon issuing a refund, your associated Pro license key is permanently revoked and Pro features revert to the Free tier. Nothing in this policy limits any non-waivable statutory consumer cancellation or warranty rights you hold under applicable law (including EU/EEA, UK, or Israeli consumer law). As Merchant of Record, Polar may also process refunds in accordance with its Checkout Buyer Terms.

### 5. Disclaimer of Warranties ("AS-IS") & Limitation of Liability
${productName} is provided **"AS IS"** and **"AS AVAILABLE"**, without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, accuracy of calculations/estimates, or non-infringement. To the maximum extent permitted by applicable law, ${operatorName} shall not be liable for any indirect, incidental, special, consequential, or lost-profit damages arising from your use of ${productName}. Our total aggregate liability for any claim relating to ${productName} shall not exceed the amount you actually paid for ${productName} in the twelve (12) months preceding the claim (or $0 USD for Free-tier use), except where mandatory law prohibits such a limitation.`;

  assertNoUnresolvedPlaceholders(rendered, "renderPolarTermsSection");
  return rendered;
}

export function renderPolarPrivacySection(config: PolarPrivacyConfig): string {
  const productName = assertRequiredString(config.productName, "productName");
  const subdomain = assertRequiredString(config.subdomain, "subdomain");
  const supportEmail = assertRequiredString(
    config.supportEmail ?? DEFAULT_SUPPORT_EMAIL,
    "supportEmail"
  );
  const operatorName = assertRequiredString(
    config.operatorName ?? DEFAULT_LEGAL_OPERATOR_NAME,
    "operatorName"
  );

  const rendered = `## Payment Processing & License Key Privacy

### A. Merchant of Record Payment Data (Polar Software, Inc.)
When you purchase ${productName} Pro, checkout is handled by **Polar Software, Inc.** ("Polar"), our Merchant of Record. Payment card numbers, billing addresses, tax IDs, and payment credentials are collected and processed directly by Polar and its PCI-DSS certified payment infrastructure in accordance with Polar's Privacy Policy (https://polar.sh/legal/privacy). **${operatorName} never receives, processes, or stores your credit card number, CVV, or bank account details.**

Clicking "Buy Pro" redirects you to Polar's hosted checkout page (\`buy.polar.sh\`). No Polar payment scripts or third-party payment cookies are loaded on ${subdomain} prior to clicking the checkout link.

### B1. License Validation & Webhook Telemetry
- **License Validation:** When you enter a license key to unlock Pro features, your browser sends only the license key and product identifier over HTTPS to our validation service (\`https://license.rigorlabs.dev\`), which verifies the key with Polar's API and returns only non-personal entitlement status (\`valid\`, \`status\`, \`expires_at\`). We strip any customer profile fields returned by Polar and store only your license key and unlock status locally in your browser's \`localStorage\` (which you can erase anytime via **"Clear Local Data"**).
- **Order Webhooks:** Polar notifies our Worker of purchase and refund events exclusively to maintain anonymized, aggregate per-product sales counts and revenue totals. We do not store customer names, email addresses, IP addresses, or billing records in our application database or KV storage.

### C. Your Privacy Rights & Data Deletion
Your working project data stays locally on your device and can be deleted instantaneously via **"Clear Local Data"** or your browser settings. To access, update, or delete billing and receipt records held by Polar as Merchant of Record, use the Polar Customer Portal link in your receipt email or consult Polar's Privacy Policy. For any privacy inquiry, support request, or GDPR/CCPA/Israeli Privacy Protection Law deletion request relating to emails you send us directly, contact **${supportEmail}**. Support emails are retained only as long as needed to resolve your request or meet statutory bookkeeping obligations.`;

  assertNoUnresolvedPlaceholders(rendered, "renderPolarPrivacySection");
  return rendered;
}
