import { defineConfig } from 'astro/config';

const siteUrl = process.env.SITE_URL || 'https://c8x1.github.io';
const siteBase = process.env.SITE_BASE || '/';

export default defineConfig({
  output: 'static',
  site: siteUrl,
  base: siteBase,
  build: {
    format: 'directory',
  },
  trailingSlash: 'ignore',
});
