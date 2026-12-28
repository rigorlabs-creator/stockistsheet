import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { BrandMark } from './BrandMark';
import {
  NOTICE_1_ESTIMATES_NON_ADVICE,
  NOTICE_1_INDEPENDENT_TOOL,
  SUPPORT_EMAIL,
} from '../domain/complianceCopy';

export type AppRoute = '/' | '/terms' | '/privacy' | '/licenses';

interface GlobalFooterProps {
  onNavigate: (route: AppRoute) => void;
  onRequestClearData: () => void;
}

export const GlobalFooter: React.FC<GlobalFooterProps> = ({ onNavigate, onRequestClearData }) => {
  const linkClick = (route: AppRoute) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="global-footer mt-12 border-t border-[#E2DBD0] bg-[#EFEAE2] px-4 py-7 sm:px-6">
      <div className="mx-auto max-w-[1400px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a href="/" onClick={linkClick('/')} className="hover:opacity-90">
              <BrandMark size={26} />
            </a>
            <span className="text-[12px] text-[#665E55]">© 2026 RigorLabs</span>
          </div>

          <nav aria-label="Legal and data controls" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
            <a
              href="/terms"
              onClick={linkClick('/terms')}
              className="font-medium text-[#1E1B18] underline-offset-2 hover:underline"
            >
              Terms of Service
            </a>
            <a
              href="/privacy"
              onClick={linkClick('/privacy')}
              className="font-medium text-[#1E1B18] underline-offset-2 hover:underline"
            >
              Privacy Policy
            </a>
            <a
              href="/licenses"
              onClick={linkClick('/licenses')}
              className="font-medium text-[#1E1B18] underline-offset-2 hover:underline"
            >
              Open-Source Licenses
            </a>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-[#524B44] underline-offset-2 hover:underline"
            >
              Contact: {SUPPORT_EMAIL}
            </a>
            <button
              type="button"
              onClick={onRequestClearData}
              className="font-medium text-[#8A1F21] underline-offset-2 hover:underline cursor-pointer"
            >
              Clear Local Data
            </button>
          </nav>
        </div>

        <div className="max-w-[960px] space-y-2 border-t border-[#E2DBD0] pt-4 text-[12px] leading-[1.55] text-[#524B44]">
          <p>
            <strong className="text-[#1E1B18]">Independent Tool Notice:</strong>{' '}
            {NOTICE_1_INDEPENDENT_TOOL}
          </p>
          <p>
            <strong className="text-[#1E1B18]">Estimates &amp; Non-Advice Disclaimer:</strong>{' '}
            {NOTICE_1_ESTIMATES_NON_ADVICE}
          </p>
        </div>
      </div>
    </footer>
  );
};

interface LegalPageShellProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

const LegalPageShell: React.FC<LegalPageShellProps> = ({ title, onBack, children }) => (
  <main className="mx-auto max-w-[780px] px-4 py-8 sm:px-6">
    <button
      type="button"
      onClick={onBack}
      className="mb-5 inline-flex items-center gap-1.5 rounded-md border border-[#E2DBD0] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to StockistSheet Studio
    </button>

    <article className="rounded-[10px] border border-[#E2DBD0] bg-white px-5 py-7 sm:px-11 sm:py-10 shadow-[0_1px_2px_rgba(30,27,24,0.05)]">
      <h1 className="font-serif-editorial text-[26px] sm:text-[30px] font-semibold leading-tight text-[#1E1B18]">
        {title}
      </h1>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#665E55] border-b border-[#E2DBD0] pb-4">
        <span>
          <strong className="text-[#524B44]">Effective Date:</strong> December 28, 2026
        </span>
        <span>
          <strong className="text-[#524B44]">Operator:</strong> RigorLabs
        </span>
        <span>
          <strong className="text-[#524B44]">URL:</strong> https://stockistsheet.rigorlabs.dev
        </span>
        <span>
          <strong className="text-[#524B44]">Contact:</strong> {SUPPORT_EMAIL}
        </span>
      </div>

      <div className="mt-6 space-y-6 text-[14px] leading-[1.68] text-[#1E1B18]">{children}</div>
    </article>
  </main>
);

export const TermsPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <LegalPageShell title="Terms of Service — StockistSheet" onBack={onBack}>
    <p>
      Please read these Terms of Service (&ldquo;Terms&rdquo;) carefully before using StockistSheet
      (the &ldquo;Service&rdquo;). By accessing or using StockistSheet, you agree to be bound by
      these Terms.
    </p>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        1. Scope of Service (Browser-Local Planning &amp; Formatting Utility)
      </h2>
      <p>
        StockistSheet is a client-side web utility operated by RigorLabs that helps independent
        product brands and makers simulate wholesale pricing margins and format product catalogs into
        printable PDF line sheets and CSV spreadsheets directly inside their web browser. All catalog
        processing occurs locally on your device.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        2. Independent Tool &amp; Third-Party Trademarks (Non-Affiliation)
      </h2>
      <p>
        StockistSheet is an independent software utility operated by RigorLabs and is{' '}
        <strong>
          not affiliated with, endorsed by, sponsored by, or officially connected to
        </strong>{' '}
        Faire, Shopify, or Etsy. All third-party brand names, product names, and trademarks belong to
        their respective owners and are referenced solely for descriptive CSV compatibility and
        user-editable channel fee presets. StockistSheet does not connect to, scrape, or sync live
        data from any third-party marketplace or e-commerce platform.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        3. Informational Estimates Only — Not Legal, Tax, Accounting, or Financial Advice
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Margin &amp; Fee Calculations:</strong> Wholesale margin simulations, keystone
          benchmarks, and marketplace commission or payout fee presets are user-editable planning
          estimates provided for general informational purposes only. They do <strong>not</strong>{' '}
          constitute accounting, tax, financial, pricing, or legal advice. Calculations exclude sales
          tax, VAT, income taxes, tariffs/duties, shrinkage, returns, chargebacks, and fixed overhead
          unless manually entered by you. Always verify current fee schedules directly with your
          wholesale marketplace, payment processor, or qualified accountant.
        </li>
        <li>
          <strong>Ordering Information Fields (Not a Legal Contract):</strong> Wholesale ordering
          details entered into StockistSheet (such as opening order minimums, reorder minimums, lead
          times, payment preferences, and shipping notes) generate an informational operational
          summary only. StockistSheet does not provide legal contract templates or legal advice.
          Consult a qualified attorney to draft or review enforceable wholesale payment, Net-30
          credit, shipping, cancellation, and return agreements before binding retail buyers.
        </li>
      </ul>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        4. User Content, Media Rights Warranty &amp; Sole Review Responsibility
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Your Media &amp; Intellectual Property Rights:</strong> You represent and warrant
          that you own or hold all necessary rights, licenses, and permissions to use all product
          photographs, brand logos, trademarks, descriptions, SKU data, and other content you load
          into StockistSheet on your device. Because StockistSheet operates locally in your browser,
          RigorLabs does not upload, host, store, transmit, or distribute your images, catalog files,
          or exported documents.
        </li>
        <li>
          <strong>Sole Responsibility to Review Exports:</strong> While StockistSheet uses a
          buyer-only allow-list designed to exclude private Unit COGS and maker-margin fields from
          buyer-facing PDF Line Sheets and Buyer Order Form CSVs,{' '}
          <strong>
            you are solely responsible for reviewing and verifying every exported PDF and CSV file
          </strong>{' '}
          (including prices, quantities, ordering details, and confirmation that no confidential
          internal data is included) before sending files to retail buyers or importing them into
          third-party systems.
        </li>
        <li>
          <strong>Local Backups:</strong> Because your data is stored only in your browser&apos;s
          local storage (<code className="font-mono-num">localStorage</code> and{' '}
          <code className="font-mono-num">IndexedDB</code>), you are responsible for keeping your own
          backups (for example, via JSON or CSV export). Clearing browser data or using the in-app{' '}
          <strong>Clear Local Data</strong> button permanently deletes local data from that browser.
        </li>
      </ul>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        5. Free Tier &amp; StockistSheet Pro Studio ($29 One-Time Digital Goods)
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Free Tier:</strong> StockistSheet provides unlimited wholesale margin simulations
          and buyer-safe PDF line sheet exports for up to 6 SKUs on the Minimal Editorial theme, with
          a neutral attribution footer (
          <code className="font-mono-num">
            Formatted with StockistSheet — stockistsheet.rigorlabs.dev
          </code>
          ).
        </li>
        <li>
          <strong>Pro Studio One-Time License ($29 USD):</strong> StockistSheet Pro Studio is offered
          as a <strong>$29 USD one-time purchase</strong>—not a recurring subscription. A Pro Studio
          license unlocks unlimited SKUs in PDF exports, unbranded PDFs (footer removed), all 3
          editorial themes, local Shopify/Etsy CSV import, and matching Buyer Order Form CSV export
          for a single business or brand operator on your browsers.
        </li>
        <li>
          <strong>Checkout &amp; Taxes:</strong> Self-serve checkout is launching shortly; until live
          checkout is enabled, you may request priority checkout access via{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline text-[#3D5245]">
            {SUPPORT_EMAIL}
          </a>{' '}
          or activate an issued license key locally. Once live self-serve checkout is enabled through
          an authorized Merchant of Record, applicable sales tax or VAT will be calculated and
          collected by that Merchant of Record at checkout.
        </li>
        <li>
          <strong>14-Day Refund Policy:</strong> If you purchase a StockistSheet Pro Studio license
          key and experience a technical defect we cannot resolve, or if your license key is unused,
          you may request a full refund within <strong>14 days of purchase</strong> by emailing{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline text-[#3D5245]">
            {SUPPORT_EMAIL}
          </a>{' '}
          with your order receipt. Nothing in these Terms limits any non-waivable statutory refund or
          consumer protection rights under applicable law.
        </li>
      </ul>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        6. Acceptable Use
      </h2>
      <p>
        You agree not to use StockistSheet for unlawful activity, to misrepresent RigorLabs&apos;
        endorsement of your brand or products, or to attempt to disrupt or abuse the static web
        infrastructure serving the Service.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        7. &ldquo;AS-IS&rdquo; and &ldquo;AS-AVAILABLE&rdquo; Warranty Disclaimer
      </h2>
      <p className="text-[13px] text-[#524B44]">
        TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, STOCKISTSHEET AND ALL OUTPUTS GENERATED BY
        IT ARE PROVIDED <strong>&ldquo;AS IS&rdquo;</strong> AND{' '}
        <strong>&ldquo;AS AVAILABLE&rdquo;</strong>, WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS,
        IMPLIED, OR STATUTORY, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
        PARTICULAR PURPOSE, ACCURACY, NON-INFRINGEMENT, OR UNINTERRUPTED AVAILABILITY.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        8. Limitation of Liability
      </h2>
      <p className="text-[13px] text-[#524B44]">
        TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL RIGORLABS OR ITS
        OPERATORS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR
        PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, BUSINESS OPPORTUNITIES, GOODWILL, OR DATA
        (INCLUDING PRICING ERRORS, MARGIN SHORTFALLS, DISPUTED BUYER ORDERS, OR LOST LOCAL BROWSER
        DATA), ARISING OUT OF OR RELATED TO YOUR USE OF STOCKISTSHEET.
      </p>
      <p className="text-[13px] text-[#524B44]">
        TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, RIGORLABS&apos; TOTAL AGGREGATE LIABILITY
        FOR ALL CLAIMS ARISING OUT OF OR RELATING TO STOCKISTSHEET SHALL NOT EXCEED THE GREATER OF:
        (A) THE TOTAL AMOUNT YOU ACTUALLY PAID TO RIGORLABS FOR STOCKISTSHEET IN THE TWELVE (12)
        MONTHS PRECEDING THE EVENT GIVING RISE TO THE CLAIM, OR (B) ZERO U.S. DOLLARS ($0 USD) FOR
        FREE-TIER USE.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        9. Changes to These Terms &amp; Contact
      </h2>
      <p>
        RigorLabs may update these Terms from time to time. The updated version will be posted on
        this page with a revised Effective Date. Continued use of StockistSheet after updates
        constitutes acceptance of the revised Terms. Questions about these Terms, Pro Studio
        licensing, or refunds may be sent to{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline text-[#3D5245]">
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
    </section>
  </LegalPageShell>
);

interface PrivacyPageProps {
  onBack: () => void;
  onClearLocalData: () => Promise<void>;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onBack, onClearLocalData }) => {
  const [cleared, setCleared] = useState(false);

  const handleClearNow = async () => {
    await onClearLocalData();
    setCleared(true);
  };

  return (
    <LegalPageShell title="Privacy Policy — StockistSheet" onBack={onBack}>
      <div className="rounded-md border border-[#B7D5BF] bg-[#EAF3EC] p-4 text-[#1F5132]">
        <div className="flex items-center gap-2 font-semibold text-[14.5px]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>100% Browser-Local Architecture — Plain-English Summary</span>
        </div>
        <p className="mt-1.5 text-[13.5px] leading-[1.55]">
          StockistSheet is built to keep your wholesale business data private by design.{' '}
          <strong>
            Your product photos, brand logo, SKU catalog, unit COGS, pricing settings, and generated
            PDFs/CSVs stay 100% inside your own web browser and are never uploaded to RigorLabs
            servers.
          </strong>
        </p>
      </div>

      <div className="rounded-md border border-[#DF9D98] bg-[#FBECEB] p-4 space-y-2.5">
        <div className="font-semibold text-[14px] text-[#8A1F21]">
          Permanently Delete Local Browser Data
        </div>
        <p className="text-[13px] text-[#524B44]">
          Click below to immediately wipe all StockistSheet catalog data, settings, and license keys
          from <code className="font-mono-num">localStorage</code> AND all locally saved product
          photos and brand logos from <code className="font-mono-num">IndexedDB</code> on this
          browser.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleClearNow()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#9E2A2B] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#8A1F21] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Local Data Now
          </button>
          {cleared && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F5132]"
            >
              <CheckCircle2 className="h-4 w-4" />
              All local StockistSheet data and images have been removed from this browser.
            </span>
          )}
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
          1. Data Stored Locally on Your Device (Zero Server Uploads)
        </h2>
        <p>StockistSheet requires no account registration and runs entirely client-side inside your browser:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Browser <code className="font-mono-num">IndexedDB</code>:</strong> Stores
            compressed copies of product photographs and any brand logo you load into StockistSheet
            (resized locally using your browser&apos;s HTML5 Canvas API).
          </li>
          <li>
            <strong>Browser <code className="font-mono-num">localStorage</code>:</strong> Stores your
            SKU catalog entries, Unit COGS, wholesale/MSRP pricing, editable channel fee presets,
            operational ordering details, theme/page-size preferences, and any Pro Studio license key
            you activate locally.
          </li>
          <li>
            <strong>Zero Server Uploads:</strong> RigorLabs does <strong>not</strong> upload,
            receive, cache, inspect, or store your product images, brand logos, SKU lists, COGS,
            margin calculations, CSV imports, or exported PDF/CSV files on any server.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
          2. Cookies, Advertising &amp; Analytics
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>No Advertising Cookies or Trackers:</strong> StockistSheet does{' '}
            <strong>not</strong> set advertising cookies, cross-site tracking cookies, or third-party
            behavioral analytics scripts. All editorial web fonts are self-hosted locally in the
            application bundle (zero requests to external font CDNs).
          </li>
          <li>
            <strong>No PDF Tracking Pixels:</strong> Exported PDF line sheets (both Free and Pro)
            contain <strong>zero</strong> embedded tracking pixels, hidden telemetry, or beacon URLs.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
          3. Pro Studio Priority-Access &amp; Support Emails ({SUPPORT_EMAIL})
        </h2>
        <p>
          If you click <strong>Request Priority Checkout Access</strong> or otherwise email{' '}
          <strong>{SUPPORT_EMAIL}</strong>, your own email client sends that message directly to
          RigorLabs.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>What We Receive:</strong> Only the email address and message content you choose
            to send (such as optional approximate SKU count or wholesale channel context).
          </li>
          <li>
            <strong>Purpose Limitation:</strong> We use your email strictly to respond to your
            inquiry, notify you once one-time $29 Pro Studio checkout is live, or provide Pro
            license/refund support. We <strong>never</strong> sell your email address and will{' '}
            <strong>not</strong> add you to marketing newsletters without separate explicit opt-in.
          </li>
          <li>
            <strong>Retention &amp; Deletion:</strong> Priority-access inquiry emails are deleted
            within <strong>90 days</strong> after fulfillment (or promptly upon your emailed deletion
            request), except where basic transaction records must be kept by law for completed
            purchases.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
          4. Static Web Hosting Infrastructure
        </h2>
        <p>
          StockistSheet&apos;s static application files (HTML, CSS, JavaScript, and original sample
          SVG artwork) are delivered over HTTPS via Cloudflare Pages. Like any standard web host,
          Cloudflare processes transient network connection metadata (such as IP address and request
          headers) to deliver files securely and mitigate abuse. RigorLabs does not pair
          infrastructure logs with your local catalog data or support emails.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
          5. Your Privacy Rights &amp; Contact
        </h2>
        <p>
          Because StockistSheet stores zero catalog or image data on our servers, we cannot access or
          modify your local workspace. If you have emailed {SUPPORT_EMAIL} and wish to access,
          correct, or delete your email correspondence under GDPR, CCPA/CPRA, or other applicable
          privacy laws, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline text-[#3D5245]">
            {SUPPORT_EMAIL}
          </a>{' '}
          and we will honor your request promptly. StockistSheet is a business-to-business wholesale
          planning tool intended for adult business operators and is not directed to children under
          16.
        </p>
      </section>
    </LegalPageShell>
  );
};

interface LicenseRow {
  pkg: string;
  version: string;
  license: string;
  copyright: string;
  repo: string;
}

const BUNDLED_LICENSES: readonly LicenseRow[] = [
  {
    pkg: 'react / react-dom',
    version: '19.3.1',
    license: 'MIT',
    copyright: 'Meta Platforms, Inc. and affiliates',
    repo: 'https://github.com/facebook/react',
  },
  {
    pkg: 'jspdf',
    version: '2.5.2',
    license: 'MIT',
    copyright: 'James Hall & Parallax Agency Ltd. / jsPDF Contributors',
    repo: 'https://github.com/parallax/jsPDF',
  },
  {
    pkg: 'fflate (bundled via jspdf)',
    version: '0.8.4',
    license: 'MIT',
    copyright: 'Arjun Barrett',
    repo: 'https://github.com/101arrowz/fflate',
  },
  {
    pkg: 'dompurify (bundled via jspdf)',
    version: '2.5.9',
    license: 'Apache-2.0 (dual Apache-2.0 / MPL-2.0)',
    copyright: 'Mario Heiderich (Cure53)',
    repo: 'https://github.com/cure53/DOMPurify',
  },
  {
    pkg: 'lucide-react',
    version: '0.475.0',
    license: 'ISC',
    copyright: 'Lucide Contributors',
    repo: 'https://github.com/lucide-icons/lucide',
  },
  {
    pkg: '@fontsource/playfair-display',
    version: '5.3.1',
    license: 'SIL OFL 1.1',
    copyright: 'Claus Eggers Sørensen (Fontsource packaging MIT)',
    repo: 'https://github.com/fontsource/font-files',
  },
  {
    pkg: '@fontsource/plus-jakarta-sans',
    version: '5.3.1',
    license: 'SIL OFL 1.1',
    copyright: 'Tokotype (Fontsource packaging MIT)',
    repo: 'https://github.com/fontsource/font-files',
  },
  {
    pkg: '@fontsource/ibm-plex-mono',
    version: '5.3.2',
    license: 'SIL OFL 1.1',
    copyright: 'IBM Corp. (Fontsource packaging MIT)',
    repo: 'https://github.com/fontsource/font-files',
  },
  {
    pkg: 'vite (build tool)',
    version: '7.3.8',
    license: 'MIT',
    copyright: 'VoidZero Inc. & Vite Contributors',
    repo: 'https://github.com/vitejs/vite',
  },
  {
    pkg: 'tailwindcss (build tool)',
    version: '4.3.5',
    license: 'MIT',
    copyright: 'Tailwind Labs, Inc.',
    repo: 'https://github.com/tailwindlabs/tailwindcss',
  },
  {
    pkg: 'typescript (build tool)',
    version: '5.9.3',
    license: 'Apache-2.0',
    copyright: 'Microsoft Corporation',
    repo: 'https://github.com/microsoft/TypeScript',
  },
];

export const LicensesPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <LegalPageShell title="Open-Source Software & Font Licenses — StockistSheet" onBack={onBack}>
    <p>
      StockistSheet is built strictly using permissive open-source software (<code>MIT</code>,{' '}
      <code>Apache-2.0</code>, <code>BSD</code>, and <code>ISC</code>) alongside{' '}
      <code>SIL OFL 1.1</code> self-hosted typography and built-in Standard-14 PDF fonts (Times,
      Helvetica, Courier). Zero copyleft (GPL/AGPL/LGPL/SSPL/BUSL) packages and zero vulnerable
      spreadsheet packages are used.
    </p>

    <section className="space-y-3">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        Bundled Software &amp; Font Dependencies
      </h2>
      <div className="overflow-x-auto rounded-md border border-[#E2DBD0]">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="bg-[#EFEAE2] text-[#1E1B18]">
              <th className="py-2 px-3">Package</th>
              <th className="py-2 px-2.5">Version</th>
              <th className="py-2 px-2.5">License</th>
              <th className="py-2 px-3">Attribution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2DBD0] bg-white text-[#524B44]">
            {BUNDLED_LICENSES.map((row) => (
              <tr key={row.pkg}>
                <td className="py-2 px-3 font-mono-num text-[#1E1B18]">{row.pkg}</td>
                <td className="py-2 px-2.5 font-mono-num">{row.version}</td>
                <td className="py-2 px-2.5 font-medium text-[#1F5132]">{row.license}</td>
                <td className="py-2 px-3">
                  <div>{row.copyright}</div>
                  <a
                    href={row.repo}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11.5px] underline text-[#3D5245] break-all"
                  >
                    {row.repo}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        Original Sample Catalog Artwork
      </h2>
      <p>
        The StockistSheet brand mark, favicon, Open Graph preview card, and all 8 sample product
        illustrations for <em>Artisan Candle &amp; Apothecary Co.</em> are 100% original inline SVG
        artwork created by RigorLabs for StockistSheet.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        Permissive License Texts
      </h2>
      <div className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] p-3.5 text-[12px] leading-[1.55] text-[#524B44] space-y-3">
        <div>
          <strong className="text-[#1E1B18]">MIT License (Summary Notice):</strong> Permission is
          hereby granted, free of charge, to any person obtaining a copy of the above MIT-licensed
          software and associated documentation files, to deal in the Software without restriction,
          including without limitation the rights to use, copy, modify, merge, publish, distribute,
          sublicense, and/or sell copies of the Software, subject to preserving the copyright and
          permission notice. THE SOFTWARE IS PROVIDED &ldquo;AS IS&rdquo;, WITHOUT WARRANTY OF ANY
          KIND.
        </div>
        <div>
          <strong className="text-[#1E1B18]">ISC License (Summary Notice):</strong> Permission to
          use, copy, modify, and/or distribute this software for any purpose with or without fee is
          hereby granted, provided that the copyright notice and this permission notice appear in all
          copies. THE SOFTWARE IS PROVIDED &ldquo;AS IS&rdquo;.
        </div>
        <div>
          <strong className="text-[#1E1B18]">Apache License 2.0 (Summary Notice):</strong> Licensed
          under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
          Distributed on an &ldquo;AS IS&rdquo; BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND.
        </div>
        <div>
          <strong className="text-[#1E1B18]">SIL Open Font License 1.1 (OFL-1.1):</strong> Playfair
          Display, Plus Jakarta Sans, and IBM Plex Mono are licensed under the SIL Open Font License,
          Version 1.1 (https://scripts.sil.org/OFL), permitting free bundling, embedding, and
          commercial use provided the font software itself is not sold by itself.
        </div>
      </div>
    </section>

    <section className="space-y-1">
      <h2 className="font-serif-editorial text-[18px] font-semibold text-[#1E1B18]">
        License Questions
      </h2>
      <p>
        If you believe any third-party attribution is incomplete or inaccurate, please email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline text-[#3D5245]">
          {SUPPORT_EMAIL}
        </a>{' '}
        and we will update this page promptly.
      </p>
    </section>
  </LegalPageShell>
);
