import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const baseHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

const routes = [
  {
    slug: 'terms',
    title: 'Terms of Service — StockistSheet',
    description:
      'Plain-English Terms of Service for StockistSheet by RigorLabs: informational scope, non-affiliation, user media rights, and $29 Pro Studio license terms.',
    canonical: 'https://stockistsheet.rigorlabs.dev/terms',
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy — StockistSheet',
    description:
      'Privacy Policy for StockistSheet: 100% browser-local IndexedDB and localStorage architecture with zero server uploads of product photos, SKUs, or COGS.',
    canonical: 'https://stockistsheet.rigorlabs.dev/privacy',
  },
  {
    slug: 'licenses',
    title: 'Open-Source Licenses — StockistSheet',
    description:
      'Permissive open-source software (MIT, Apache-2.0, BSD, ISC) and font (SIL OFL 1.1) license attributions for StockistSheet by RigorLabs.',
    canonical: 'https://stockistsheet.rigorlabs.dev/licenses',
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
    );

  const routeDir = path.join(distDir, route.slug);
  fs.mkdirSync(routeDir, { recursive: true });
  fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf8');
}

console.log('Generated static SEO entry points for /terms, /privacy, and /licenses.');
