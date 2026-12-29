import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const distDir = path.resolve('dist');
const baseHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let legalPages;
try {
  legalPages = await vite.ssrLoadModule('/src/ui/legalPages.ts');
} finally {
  await vite.close();
}

const routes = [
  {
    slug: 'terms',
    title: 'Terms of Service — StockistSheet',
    description:
      'Plain-English Terms of Service for StockistSheet by RigorLabs: Polar.sh Merchant of Record, $29 USD one-time Pro license, 14-day refund policy, and informational scope.',
    canonical: 'https://stockistsheet.rigorlabs.dev/terms',
    bodyHtml: legalPages.renderTermsPageHtml() + legalPages.renderGlobalFooterHtml(),
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy — StockistSheet',
    description:
      'Privacy Policy for StockistSheet: 100% browser-local IndexedDB and localStorage architecture, Polar.sh MoR hosted checkout privacy, zero-PII license validation, and cookie-free Cloudflare Web Analytics.',
    canonical: 'https://stockistsheet.rigorlabs.dev/privacy',
    bodyHtml: legalPages.renderPrivacyPageHtml(false) + legalPages.renderGlobalFooterHtml(),
  },
  {
    slug: 'licenses',
    title: 'Open-Source Licenses — StockistSheet',
    description:
      'Permissive open-source build and test toolchain license attributions (MIT, Apache-2.0, BSD-3-Clause, ISC), vendored MIT checkout-kit, and Standard-14 PDF typography details for StockistSheet by RigorLabs.',
    canonical: 'https://stockistsheet.rigorlabs.dev/licenses',
    bodyHtml: legalPages.renderLicensesPageHtml() + legalPages.renderGlobalFooterHtml(),
  },
];

for (const route of routes) {
  const html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${route.title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="description" content="${route.description}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[\s\S]*?"\s*\/>/,
      `<link rel="canonical" href="${route.canonical}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:url" content="${route.canonical}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:title" content="${route.title}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:description" content="${route.description}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="twitter:title" content="${route.title}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="twitter:description" content="${route.description}" />`
    )
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '')
    .replace('<div id="root"></div>', `<div id="root">${route.bodyHtml}</div>`);

  fs.writeFileSync(path.join(distDir, `${route.slug}.html`), html, 'utf8');
}

console.log(
  'Generated static SEO & legal entry points: /terms.html, /privacy.html, /licenses.html (direct HTTP 200).'
);
