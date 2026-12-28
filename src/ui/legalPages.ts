import {
  NOTICE_1_ESTIMATES_NON_ADVICE,
  NOTICE_1_INDEPENDENT_TOOL,
  SUPPORT_EMAIL,
} from '../domain/complianceCopy';
import { escHtml } from './buyerPreview';

export const BRAND_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="30" height="30" fill="none" role="img" aria-label="StockistSheet Logo Mark" style="flex-shrink:0;">
  <path d="M5 3.5C5 2.67157 5.67157 2 6.5 2H20.5L27 8.5V28.5C27 29.3284 26.3284 30 25.5 30H6.5C5.67157 30 5 29.3284 5 28.5V3.5Z" fill="#2B2520"/>
  <path d="M20.5 2L27 8.5H22C21.1716 8.5 20.5 7.82843 20.5 7V2Z" fill="#3D5245"/>
  <rect x="8.5" y="7.5" width="7.5" height="9" rx="1" fill="#FAF8F4"/>
  <rect x="18" y="11" width="5.5" height="5.5" rx="0.75" fill="#9A6B2F"/>
  <line x1="8.5" y1="20.5" x2="23.5" y2="20.5" stroke="#FAF8F4" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="8.5" y1="24.5" x2="18.5" y2="24.5" stroke="#C7BDB0" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="22.5" cy="24.5" r="1.25" fill="#9A6B2F"/>
</svg>`;

export function renderGlobalFooterHtml(): string {
  return `<footer class="global-footer">
    <div class="footer-inner stack">
      <div class="row-between">
        <div class="row-wrap">
          <a href="/" class="brand-link" data-nav="/">
            ${BRAND_MARK_SVG}
            <span class="brand-wordmark"><strong>Stockist</strong><em>Sheet</em></span>
          </a>
          <span style="font-size:12px;color:#665E55;">© 2026 RigorLabs</span>
        </div>
        <nav aria-label="Legal and data controls" class="row-wrap" style="font-size:12.5px;gap:14px;">
          <a href="/terms" data-nav="/terms" style="font-weight:600;color:#1E1B18;">Terms of Service</a>
          <a href="/privacy" data-nav="/privacy" style="font-weight:600;color:#1E1B18;">Privacy Policy</a>
          <a href="/licenses" data-nav="/licenses" style="font-weight:600;color:#1E1B18;">Open-Source Licenses</a>
          <a href="mailto:${SUPPORT_EMAIL}" style="color:#524B44;">Contact: ${SUPPORT_EMAIL}</a>
          <button type="button" class="btn-ghost-danger btn-sm" data-action="open-clear-modal" style="border:0;font-weight:600;color:#8A1F21;padding:2px 6px;">Clear Local Data</button>
        </nav>
      </div>
      <div style="border-top:1px solid #E2DBD0;padding-top:14px;max-width:960px;font-size:12px;line-height:1.55;color:#524B44;">
        <p style="margin:0 0 8px;"><strong style="color:#1E1B18;">Independent Tool Notice:</strong> ${escHtml(NOTICE_1_INDEPENDENT_TOOL)}</p>
        <p style="margin:0;"><strong style="color:#1E1B18;">Estimates &amp; Non-Advice Disclaimer:</strong> ${escHtml(NOTICE_1_ESTIMATES_NON_ADVICE)}</p>
      </div>
    </div>
  </footer>`;
}

function wrapLegalShell(title: string, bodyHtml: string): string {
  return `<main id="studio-workspace" class="legal-shell">
    <button type="button" class="btn btn-outline btn-sm" data-nav="/" style="margin-bottom:16px;">← Back to StockistSheet Studio</button>
    <article class="legal-article">
      <h1>${escHtml(title)}</h1>
      <div class="row-wrap" style="font-size:12.5px;color:#665E55;border-bottom:1px solid #E2DBD0;padding-bottom:14px;margin-bottom:18px;gap:14px;">
        <span><strong style="color:#524B44;">Effective Date:</strong> December 28, 2026</span>
        <span><strong style="color:#524B44;">Operator:</strong> RigorLabs</span>
        <span><strong style="color:#524B44;">URL:</strong> https://stockistsheet.rigorlabs.dev</span>
        <span><strong style="color:#524B44;">Contact:</strong> ${SUPPORT_EMAIL}</span>
      </div>
      ${bodyHtml}
    </article>
  </main>`;
}

export function renderTermsPageHtml(): string {
  return wrapLegalShell(
    'Terms of Service — StockistSheet',
    `<p>Please read these Terms of Service (&ldquo;Terms&rdquo;) carefully before using StockistSheet (the &ldquo;Service&rdquo;). By accessing or using StockistSheet, you agree to be bound by these Terms.</p>

    <h2>1. Scope of Service (Browser-Local Planning &amp; Formatting Utility)</h2>
    <p>StockistSheet is a client-side web utility operated by RigorLabs that helps independent product brands and makers simulate wholesale pricing margins and format product catalogs into printable PDF line sheets and CSV spreadsheets directly inside their web browser. All catalog processing occurs locally on your device.</p>

    <h2>2. Independent Tool &amp; Third-Party Trademarks (Non-Affiliation)</h2>
    <p>StockistSheet is an independent software utility operated by RigorLabs and is <strong>not affiliated with, endorsed by, sponsored by, or officially connected to</strong> Faire, Shopify, or Etsy. All third-party brand names, product names, and trademarks belong to their respective owners and are referenced solely for descriptive CSV compatibility and user-editable channel fee presets. StockistSheet does not connect to, scrape, or sync live data from any third-party marketplace or e-commerce platform.</p>

    <h2>3. Informational Estimates Only — Not Legal, Tax, Accounting, or Financial Advice</h2>
    <ul>
      <li><strong>Margin &amp; Fee Calculations:</strong> Wholesale margin simulations, keystone benchmarks, and marketplace commission or payout fee presets are user-editable planning estimates provided for general informational purposes only. They do <strong>not</strong> constitute accounting, tax, financial, pricing, or legal advice. Calculations exclude sales tax, VAT, income taxes, tariffs/duties, shrinkage, returns, chargebacks, and fixed overhead unless manually entered by you. Always verify current fee schedules directly with your wholesale marketplace, payment processor, or qualified accountant.</li>
      <li><strong>Ordering Information Fields (Not a Legal Contract):</strong> Wholesale ordering details entered into StockistSheet (such as opening order minimums, reorder minimums, lead times, payment preferences, and shipping notes) generate an informational operational summary only. StockistSheet does not provide legal contract templates or legal advice. Consult a qualified attorney to draft or review enforceable wholesale payment, Net-30 credit, shipping, cancellation, and return agreements before binding retail buyers.</li>
    </ul>

    <h2>4. User Content, Media Rights Warranty &amp; Sole Review Responsibility</h2>
    <ul>
      <li><strong>Your Media &amp; Intellectual Property Rights:</strong> You represent and warrant that you own or hold all necessary rights, licenses, and permissions to use all product photographs, brand logos, trademarks, descriptions, SKU data, and other content you load into StockistSheet on your device. Because StockistSheet operates locally in your browser, RigorLabs does not upload, host, store, transmit, or distribute your images, catalog files, or exported documents.</li>
      <li><strong>Sole Responsibility to Review Exports:</strong> While StockistSheet uses a buyer-only allow-list designed to exclude private Unit COGS and maker-margin fields from buyer-facing PDF Line Sheets and Buyer Order Form CSVs, <strong>you are solely responsible for reviewing and verifying every exported PDF and CSV file</strong> (including prices, quantities, ordering details, and confirmation that no confidential internal data is included) before sending files to retail buyers or importing them into third-party systems.</li>
      <li><strong>Local Backups:</strong> Because your data is stored only in your browser&apos;s local storage (<code>localStorage</code> and <code>IndexedDB</code>), you are responsible for keeping your own backups (for example, via JSON or CSV export). Clearing browser data or using the in-app <strong>Clear Local Data</strong> button permanently deletes local data from that browser.</li>
    </ul>

    <h2>5. Free Tier &amp; StockistSheet Pro Studio ($29 One-Time Digital Goods)</h2>
    <ul>
      <li><strong>Free Tier:</strong> StockistSheet provides unlimited wholesale margin simulations and buyer-safe PDF line sheet exports for up to 6 SKUs on the Minimal Editorial theme, with a neutral attribution footer (<code>Formatted with StockistSheet — stockistsheet.rigorlabs.dev</code>).</li>
      <li><strong>Pro Studio One-Time License ($29 USD):</strong> StockistSheet Pro Studio is offered as a <strong>$29 USD one-time purchase</strong>—not a recurring subscription. A Pro Studio license unlocks unlimited SKUs in PDF exports, unbranded PDFs (footer removed), all 3 editorial themes, local Shopify/Etsy CSV import, and matching Buyer Order Form CSV export for a single business or brand operator on your browsers.</li>
      <li><strong>Checkout &amp; Taxes:</strong> Self-serve checkout is launching shortly; until live checkout is enabled, you may request priority checkout access via <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> or activate an issued license key locally. Once live self-serve checkout is enabled through an authorized Merchant of Record, applicable sales tax or VAT will be calculated and collected by that Merchant of Record at checkout.</li>
      <li><strong>14-Day Refund Policy:</strong> If you purchase a StockistSheet Pro Studio license key and experience a technical defect we cannot resolve, or if your license key is unused, you may request a full refund within <strong>14 days of purchase</strong> by emailing <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> with your order receipt. Nothing in these Terms limits any non-waivable statutory refund or consumer protection rights under applicable law.</li>
    </ul>

    <h2>6. Acceptable Use</h2>
    <p>You agree not to use StockistSheet for unlawful activity, to misrepresent RigorLabs&apos; endorsement of your brand or products, or to attempt to disrupt or abuse the static web infrastructure serving the Service.</p>

    <h2>7. &ldquo;AS-IS&rdquo; and &ldquo;AS-AVAILABLE&rdquo; Warranty Disclaimer</h2>
    <p style="font-size:13px;color:#524B44;">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, STOCKISTSHEET AND ALL OUTPUTS GENERATED BY IT ARE PROVIDED <strong>&ldquo;AS IS&rdquo;</strong> AND <strong>&ldquo;AS AVAILABLE&rdquo;</strong>, WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, OR STATUTORY, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY, NON-INFRINGEMENT, OR UNINTERRUPTED AVAILABILITY.</p>

    <h2>8. Limitation of Liability</h2>
    <p style="font-size:13px;color:#524B44;">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL RIGORLABS OR ITS OPERATORS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, BUSINESS OPPORTUNITIES, GOODWILL, OR DATA (INCLUDING PRICING ERRORS, MARGIN SHORTFALLS, DISPUTED BUYER ORDERS, OR LOST LOCAL BROWSER DATA), ARISING OUT OF OR RELATED TO YOUR USE OF STOCKISTSHEET.</p>
    <p style="font-size:13px;color:#524B44;">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, RIGORLABS&apos; TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO STOCKISTSHEET SHALL NOT EXCEED THE GREATER OF: (A) THE TOTAL AMOUNT YOU ACTUALLY PAID TO RIGORLABS FOR STOCKISTSHEET IN THE TWELVE (12) MONTHS PRECEDING THE EVENT GIVING RISE TO THE CLAIM, OR (B) ZERO U.S. DOLLARS ($0 USD) FOR FREE-TIER USE.</p>

    <h2>9. Changes to These Terms &amp; Contact</h2>
    <p>RigorLabs may update these Terms from time to time. The updated version will be posted on this page with a revised Effective Date. Continued use of StockistSheet after updates constitutes acceptance of the revised Terms. Questions about these Terms, Pro Studio licensing, or refunds may be sent to <a href="mailto:${SUPPORT_EMAIL}"><strong>${SUPPORT_EMAIL}</strong></a>.</p>`
  );
}

export function renderPrivacyPageHtml(justCleared: boolean): string {
  return wrapLegalShell(
    'Privacy Policy — StockistSheet',
    `<div style="border-radius:8px;border:1px solid #B7D5BF;background:#EAF3EC;padding:14px 16px;color:#1F5132;margin-bottom:16px;">
      <div style="font-weight:700;font-size:14px;">100% Browser-Local Architecture — Plain-English Summary</div>
      <p style="margin:6px 0 0;font-size:13.5px;line-height:1.55;">StockistSheet is built to keep your wholesale business data private by design. <strong>Your product photos, brand logo, SKU catalog, unit COGS, pricing settings, and generated PDFs/CSVs stay 100% inside your own web browser and are never uploaded to RigorLabs servers.</strong></p>
    </div>

    <div style="border-radius:8px;border:1px solid #DF9D98;background:#FBECEB;padding:14px 16px;margin-bottom:18px;">
      <div style="font-weight:700;font-size:14px;color:#8A1F21;">Permanently Delete Local Browser Data</div>
      <p style="margin:6px 0 10px;font-size:13px;color:#524B44;">Click below to immediately wipe all StockistSheet catalog data, settings, and license keys from <code>localStorage</code> AND all locally saved product photos and brand logos from <code>IndexedDB</code> on this browser.</p>
      <div class="row-wrap">
        <button type="button" class="btn btn-danger-solid" data-action="privacy-clear-now">Clear Local Data Now</button>
        ${
          justCleared
            ? `<span role="status" aria-live="polite" style="font-size:12.5px;font-weight:600;color:#1F5132;">✓ All local StockistSheet data and images have been removed from this browser.</span>`
            : ''
        }
      </div>
    </div>

    <h2>1. Data Stored Locally on Your Device (Zero Server Uploads)</h2>
    <p>StockistSheet requires no account registration and runs entirely client-side inside your browser:</p>
    <ul>
      <li><strong>Browser <code>IndexedDB</code>:</strong> Stores compressed copies of product photographs and any brand logo you load into StockistSheet (resized locally using your browser&apos;s HTML5 Canvas API).</li>
      <li><strong>Browser <code>localStorage</code>:</strong> Stores your SKU catalog entries, Unit COGS, wholesale/MSRP pricing, editable channel fee presets, operational ordering details, theme/page-size preferences, and any Pro Studio license key you activate locally.</li>
      <li><strong>Zero Server Uploads:</strong> RigorLabs does <strong>not</strong> upload, receive, cache, inspect, or store your product images, brand logos, SKU lists, COGS, margin calculations, CSV imports, or exported PDF/CSV files on any server.</li>
    </ul>

    <h2>2. Cookies, Advertising &amp; Analytics</h2>
    <ul>
      <li><strong>No Advertising Cookies, Ad Pixels, or Cross-Site Trackers:</strong> StockistSheet does <strong>not</strong> set advertising cookies, cross-site tracking cookies, ad pixels, or third-party advertising/behavioral tracking scripts, and makes zero requests to external font CDNs.</li>
      <li><strong>Cookie-Free Cloudflare Web Analytics:</strong> Because StockistSheet is served on RigorLabs&apos; shared Cloudflare Pages domain (<code>rigorlabs.dev</code>), Cloudflare&apos;s edge serves <strong>Cloudflare Web Analytics</strong> (<code>static.cloudflareinsights.com/beacon.min.js</code>) on HTML routes to measure privacy-first, cookie-free, aggregated pageview counts and Core Web Vitals performance telemetry. Cloudflare Web Analytics sets <strong>zero</strong> cookies, does <strong>not</strong> track users across sites, and never accesses or collects your SKU catalogs, Unit COGS, wholesale/MSRP prices, margins, ordering info, or local photos stored in your browser.</li>
      <li><strong>No PDF Tracking Pixels:</strong> Exported PDF line sheets (both Free and Pro) contain <strong>zero</strong> embedded tracking pixels, hidden telemetry, or beacon URLs.</li>
    </ul>

    <h2>3. Pro Studio Priority-Access &amp; Support Emails (${SUPPORT_EMAIL})</h2>
    <p>If you click <strong>Request Priority Checkout Access</strong> or otherwise email <strong>${SUPPORT_EMAIL}</strong>, your own email client sends that message directly to RigorLabs.</p>
    <ul>
      <li><strong>What We Receive:</strong> Only the email address and message content you choose to send (such as optional approximate SKU count or wholesale channel context).</li>
      <li><strong>Purpose Limitation:</strong> We use your email strictly to respond to your inquiry, notify you once one-time $29 Pro Studio checkout is live, or provide Pro license/refund support. We <strong>never</strong> sell your email address and will <strong>not</strong> add you to marketing newsletters without separate explicit opt-in.</li>
      <li><strong>Retention &amp; Deletion:</strong> Priority-access inquiry emails are deleted within <strong>90 days</strong> after fulfillment (or promptly upon your emailed deletion request), except where basic transaction records must be kept by law for completed purchases.</li>
    </ul>

    <h2>4. Static Web Hosting Infrastructure</h2>
    <p>StockistSheet&apos;s static application files (HTML, CSS, JavaScript, and original sample SVG artwork) are delivered over HTTPS via Cloudflare Pages. Like any standard web host, Cloudflare processes transient network connection metadata (such as IP address and request headers) to deliver files securely and mitigate abuse. RigorLabs does not pair infrastructure logs with your local catalog data or support emails.</p>

    <h2>5. How to Permanently Delete Your Local Data &amp; Privacy Rights</h2>
    <p>You can wipe all stored local data anytime using the <strong>Clear Local Data</strong> button above or in the header/footer, or via your browser&apos;s Site Data settings. If you have emailed ${SUPPORT_EMAIL} and wish to access, correct, or delete your correspondence under GDPR, CCPA/CPRA, or other applicable laws, email <a href="mailto:${SUPPORT_EMAIL}"><strong>${SUPPORT_EMAIL}</strong></a>. StockistSheet is a B2B utility intended for adult business operators and is not directed to children under 16.</p>`
  );
}

export function renderLicensesPageHtml(): string {
  return wrapLegalShell(
    'Open-Source Software & Font Licenses — StockistSheet',
    `<p>StockistSheet ships with <strong>zero third-party runtime npm dependencies</strong> in its production browser bundle. All wholesale margin math, strict buyer-safe serialization, RFC-4180 CSV parsing/sanitization, offline license key validation, and PDF 1.4 generation (using built-in Standard-14 PDF fonts: Times, Helvetica, and Courier) are written in pure TypeScript by RigorLabs. Build and test tooling uses strictly permissive open-source licenses (<code>MIT</code> and <code>Apache-2.0</code>), with zero GPL/AGPL/LGPL/SSPL/BUSL packages and zero vulnerable spreadsheet packages.</p>

    <h2>Build &amp; Test Toolchain Dependencies</h2>
    <div class="data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Package</th>
            <th>Version</th>
            <th>License</th>
            <th>Attribution &amp; Repository</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="font-mono" style="color:#1E1B18;">vite</td>
            <td class="font-mono">7.3.8</td>
            <td style="color:#1F5132;font-weight:600;">MIT</td>
            <td>VoidZero Inc. &amp; Vite Contributors — <a href="https://github.com/vitejs/vite" target="_blank" rel="noreferrer">github.com/vitejs/vite</a></td>
          </tr>
          <tr>
            <td class="font-mono" style="color:#1E1B18;">typescript</td>
            <td class="font-mono">5.9.3</td>
            <td style="color:#1F5132;font-weight:600;">Apache-2.0</td>
            <td>Microsoft Corporation — <a href="https://github.com/microsoft/TypeScript" target="_blank" rel="noreferrer">github.com/microsoft/TypeScript</a></td>
          </tr>
          <tr>
            <td class="font-mono" style="color:#1E1B18;">vitest</td>
            <td class="font-mono">3.2.7</td>
            <td style="color:#1F5132;font-weight:600;">MIT</td>
            <td>Anthony Fu, Vladimir Sheremet &amp; Vitest Contributors — <a href="https://github.com/vitest-dev/vitest" target="_blank" rel="noreferrer">github.com/vitest-dev/vitest</a></td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>PDF Typography &amp; Original Artwork</h2>
    <ul>
      <li><strong>PDF Typography:</strong> Standard-14 built-in PDF Type 1 fonts (Times-Bold, Helvetica, Helvetica-Bold, Courier, Courier-Bold) — zero external font downloads and zero font licensing encumbrances.</li>
      <li><strong>Sample Catalog Illustrations &amp; Brand Assets:</strong> The StockistSheet logo mark, favicon, Open Graph card, and all 8 product illustrations for <em>Artisan Candle &amp; Apothecary Co.</em> are 100% original inline SVG artwork created by RigorLabs for StockistSheet.</li>
    </ul>

    <h2>Permissive License Notices</h2>
    <div class="notice-neutral">
      <p style="margin:0 0 8px;"><strong>MIT License:</strong> Permission is hereby granted, free of charge, to any person obtaining a copy of the above MIT-licensed software and associated documentation files, to deal in the Software without restriction, subject to preserving the copyright and permission notice. THE SOFTWARE IS PROVIDED &ldquo;AS IS&rdquo;, WITHOUT WARRANTY OF ANY KIND.</p>
      <p style="margin:0;"><strong>Apache License 2.0:</strong> Licensed under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0). Distributed on an &ldquo;AS IS&rdquo; BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND.</p>
    </div>

    <h2>License Questions</h2>
    <p>If you believe any attribution is incomplete or inaccurate, please email <a href="mailto:${SUPPORT_EMAIL}"><strong>${SUPPORT_EMAIL}</strong></a> and we will update this page promptly.</p>`
  );
}
