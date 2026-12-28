/**
 * VERBATIM COUNSEL COMPLIANCE COPY PACK (RIG-12 §5.2 & RIG-17 §3).
 * Do not alter wording of Notices #1-#5.
 */

export const NOTICE_1_INDEPENDENT_TOOL =
  'StockistSheet is an independent software utility operated by RigorLabs and is not affiliated with, endorsed by, sponsored by, or officially connected to Faire, Shopify, or Etsy. All third-party names are trademarks of their respective owners and are referenced solely for descriptive CSV compatibility and user-editable channel fee presets.';

export const NOTICE_1_ESTIMATES_NON_ADVICE =
  'Wholesale margin calculations, keystone benchmarks, and marketplace commission/payout fee presets are editable planning estimates only — not accounting, tax, financial, or legal advice. Margin estimates do not include sales tax, VAT, income taxes, duties, returns, or fixed overhead unless entered by you. Always verify current commission tiers and payout processing fees directly with your wholesale marketplace or payment processor.';

export const NOTICE_2_OPERATIONAL_SUMMARY =
  'Fields here generate informational wholesale ordering details for your line sheet. StockistSheet does not provide legal templates or legal advice. Review your wholesale payment, Net-30 credit, shipping, cancellation, and return terms with a qualified attorney before binding retail buyers.';

export const NOTICE_3_INTERNAL_ONLY =
  'INTERNAL ONLY — CONTAINS PRIVATE COGS & MARGIN DATA — DO NOT SEND TO BUYERS. Buyer-facing PDF Line Sheets and Buyer Order Form CSVs automatically exclude all COGS and maker-margin fields. Always review exported files before sharing externally.';

export const NOTICE_4_FREE_FOOTER_DISCLOSURE =
  'Free exports include up to 6 SKUs on the Minimal Editorial theme with a subtle footer (Formatted with StockistSheet — stockistsheet.rigorlabs.dev). Pro ($29 one-time) removes the footer and unlocks unlimited SKUs, all 3 boutique themes, and matching Buyer Order Form CSV export.';

export const NOTICE_5_PRO_MODAL_HEADING =
  'StockistSheet Pro Studio — $29 One-Time (Not a Subscription)';

export const NOTICE_5_PRO_MODAL_BODY =
  'Free tier includes unlimited margin simulations plus up to 6 SKUs on the Minimal Editorial PDF theme (with subtle tool footer). Pro unlocks unlimited SKUs, unbranded PDFs, all 3 editorial themes, Shopify/Etsy CSV import, and matching Buyer Order Form CSV export.';

export const NOTICE_5_PRO_MODAL_SUBNOTE =
  'Self-serve checkout is launching shortly. Enter an existing Pro License Key below, or request priority checkout access to receive your one-time $29 purchase link when live.';

export const SUPPORT_EMAIL = 'support@rigorlabs.dev';

export const PRIORITY_ACCESS_MAILTO =
  'mailto:support@rigorlabs.dev?subject=StockistSheet%20Pro%20Studio%20(%2429%20One-Time)%20%E2%80%94%20Priority%20Checkout%20Access&body=Hi%20RigorLabs%20team%2C%0A%0APlease%20notify%20me%20once%20self-serve%20checkout%20opens%20for%20StockistSheet%20Pro%20Studio%20(%2429%20one-time).%0A%0AApproximate%20SKU%20count%3A%20%0APrimary%20wholesale%20channel%20(Direct%20%2F%20Marketplace%20%2F%20Both)%3A%20%0A%0AThanks!';

export interface FaqItem {
  question: string;
  answer: string;
}

/** Exact 7 verbatim FAQs matching index.html FAQPage JSON-LD (RIG-17 §1.5 & §2.3). */
export const SEO_FAQS: readonly FaqItem[] = [
  {
    question:
      'What is wholesale keystone pricing, and why do retail boutiques expect a 50% margin?',
    answer:
      "Keystone pricing is a standard retail pricing benchmark where the manufacturer's suggested retail price (MSRP) is set to twice the wholesale price (MSRP = 2 × Wholesale), giving the retail boutique a 50% gross margin before store overhead. Independent boutiques rely on keystone margins to cover rent, staff, and shipping, so StockistSheet flags any SKU below a 50% retailer margin before you pitch buyers.",
  },
  {
    question:
      'How do Faire commissions and payout fees affect my actual wholesale profit margin?',
    answer:
      'Wholesale marketplaces often charge commission fees (for example, 15% plus a $10 new-customer order fee on many North American Faire opening orders, or 15% on reorders) alongside payout processing fees, while direct referrals or direct boutique invoices typically carry 0% marketplace commission. Because those fees come out of your wholesale price, StockistSheet lets you edit each channel preset and instantly see your net margin, net profit per unit, and the minimum safe wholesale price required to stay profitable. Always verify your current rates directly with your marketplace or payment processor.',
  },
  {
    question:
      'Why must Unit COGS and maker margins be stripped from buyer-facing PDF line sheets?',
    answer:
      'Sharing your internal Unit COGS, raw-material costs, or maker profit margins with a retail buyer exposes sensitive cost structure and weakens your pricing negotiations. StockistSheet builds buyer-facing PDF line sheets and Buyer Order Form CSVs from a strict buyer-only field allow-list so private COGS and margin figures are excluded automatically—not merely hidden with CSS. Your full cost breakdown is kept separate in a clearly labeled internal-only audit CSV.',
  },
  {
    question: 'Should I format my wholesale line sheet in US Letter or A4?',
    answer:
      'Use US Letter (8.5 × 11 in) when pitching boutiques and trade-show buyers in the United States, Canada, and Mexico, and switch to A4 (210 × 297 mm) for retail stockists in the UK, Europe, Australia, and most other international markets. StockistSheet lets you toggle between print-calibrated US Letter and A4 layouts before exporting your PDF.',
  },
  {
    question:
      'Are my product photos, SKU pricing, and COGS uploaded to StockistSheet servers?',
    answer:
      "No. StockistSheet runs 100% locally inside your web browser with zero account registration. Product photos and your brand logo are compressed via HTML5 Canvas and stored locally in your browser's IndexedDB, while your catalog, pricing presets, and settings stay in localStorage. You can wipe all stored data anytime with the in-app Clear Local Data button.",
  },
  {
    question:
      'Why is StockistSheet a $29 one-time payment instead of a monthly wholesale portal subscription?',
    answer:
      'Many B2B wholesale portals charge $39 to $250+ per month for features small makers rarely need when pitching independent boutiques by email or at trade shows. StockistSheet gives you unlimited margin simulations plus up to 6 SKUs on the Minimal Editorial PDF theme for free, and unlocks unlimited SKUs, unbranded PDFs, all 3 editorial themes, local Shopify/Etsy CSV import, and matching Buyer Order Form CSV exports for a single $29 one-time payment—not a recurring subscription.',
  },
  {
    question:
      'Can I import my existing Shopify or Etsy product catalog CSV into StockistSheet?',
    answer:
      'Yes. With StockistSheet Pro Studio ($29 one-time), you can import a product CSV exported from Shopify, Etsy, or a generic spreadsheet directly inside your browser—no platform login or server upload required. StockistSheet is an independent utility operated by RigorLabs and is not affiliated with, endorsed by, or sponsored by Faire, Shopify, or Etsy.',
  },
];
