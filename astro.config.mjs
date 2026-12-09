import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import react from "@astrojs/react";

import sitemap from '@astrojs/sitemap';

import robotsTxt from 'astro-robots-txt';
import llms from 'astro-llms-md';
import { excludedMarkdownPages } from './src/data/llms.ts';

// key.js (generated from a CI secret, git-ignored) may read process.env.PUBLIC_FIREBASE_*,
// which does not exist in the browser. Inline those values at build time; an empty string
// lets key.js fall back to its own literal values.
const firebaseEnv = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID', 'MEASUREMENT_ID'];
const firebaseDefine = Object.fromEntries(
  firebaseEnv.map((k) => [`process.env.PUBLIC_FIREBASE_${k}`, JSON.stringify(process.env[`PUBLIC_FIREBASE_${k}`] ?? '')])
);

// Dashboard preview (development only): `npm run dashboard:preview` swaps the Firebase
// modules the staff dashboard uses for in-memory fakes with sample cars, so its screens
// can be designed without real credentials or real inventory. Never active in a build.
// The public site's firebase/app + firebase/firestore/lite imports are not touched.
const dashPreview =
  (process.env.DASH_PREVIEW === '1' || process.env.npm_lifecycle_event === 'dashboard:preview') &&
  process.argv.includes('dev');
const previewDir = fileURLToPath(new URL('./src/dashboard/preview/', import.meta.url));
const previewAlias = dashPreview
  ? [
      { find: /^firebase\/firestore$/, replacement: previewDir + 'firestore.ts' },
      { find: /^firebase\/auth$/, replacement: previewDir + 'auth.ts' },
      { find: /^firebase\/storage$/, replacement: previewDir + 'storage.ts' },
      { find: /^react-firebase-hooks\/storage$/, replacement: previewDir + 'hooks-storage.ts' },
    ]
  : [];

// https://astro.build/config
export default defineConfig({
  integrations: [
    react(),
    sitemap({
      // Keep staff-only and client-rendered shell pages out of the sitemap.
      filter: (page) => !/\/(dashboard|vehicle|404)\/?$/.test(new URL(page).pathname),
      // Match the canonical URLs (no trailing slash) emitted by Head.astro.
      serialize: (item) => ({ ...item, url: item.url.replace(/(.)\/$/, '$1') }),
    }),
    robotsTxt({
      policy: [{ userAgent: '*', allow: '/', disallow: ['/dashboard'] }],
    }),
    llms({
      // The Astro endpoint owns the curated index; the plugin exports page content.
      generateLlmsTxt: false,
      generateLlmsFullTxt: false,
      generateIndividualMd: true,
      titleSelector: 'title',
      contentSelector: 'main',
      exclude: excludedMarkdownPages.map((page) => `${page}/index.html`),
      excludeSelectors: ['nav', 'aside', 'form', '#inventory', '[aria-hidden="true"]', '[hidden]'],
    }),
  ],
  site: 'https://cherokeeautosalestn.com/',
  base: '/',
  vite: {
    define: { ...firebaseDefine, __DASH_PREVIEW__: JSON.stringify(dashPreview) },
    resolve: { alias: previewAlias },
    ssr: {
      noExternal: ['react-firebase-hooks'],
      external: ['firebase/database']
    },
  }
});
