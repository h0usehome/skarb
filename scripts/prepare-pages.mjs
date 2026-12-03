import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [address, destination = 'dist'] = process.argv.slice(2);
if (!address) {
  throw new Error('Usage: node scripts/prepare-pages.mjs https://owner.github.io/project [output-directory]');
}

const url = new URL(address);
if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
  throw new Error('Use a public HTTPS URL without credentials, query parameters or a fragment.');
}

url.pathname = url.pathname.replace(/\/*$/, '/');
const source = fileURLToPath(new URL('../site/', import.meta.url));
const output = resolve(destination);
const marker = '<!-- Publication metadata -->';
const index = readFileSync(join(source, 'index.html'), 'utf8');

if (!index.includes(marker)) throw new Error('The publication metadata marker is missing.');

const escapeMarkup = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const canonical = escapeMarkup(url.href);
const socialImage = escapeMarkup(new URL('assets/images/skarb-social.jpg', url).href);
const metadata = [
  `<link rel="canonical" href="${canonical}">`,
  `<meta property="og:url" content="${canonical}">`,
  `<meta property="og:image" content="${socialImage}">`,
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:alt" content="SKARB — брендинговое агентство">',
  '<meta name="twitter:card" content="summary_large_image">',
].join('\n    ');

readFileSync(join(source, 'assets/images/skarb-social.jpg'));
mkdirSync(output);
cpSync(source, output, { recursive: true });
writeFileSync(join(output, 'index.html'), index.replace(marker, () => metadata));
writeFileSync(join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', url)}\n`);
writeFileSync(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${canonical}</loc></url>
</urlset>
`);
