import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

function resolveStaticSiteBaseUrl(): string {
  const configured = process.env.SITE_URL?.trim() || '';
  if (configured) return configured.replace(/\/+$/, '');

  const ghRepo = process.env.GITHUB_REPOSITORY?.trim();
  if (ghRepo && ghRepo.includes('/')) {
    const [owner, repo] = ghRepo.split('/');
    if (owner && repo) {
      if (repo.toLowerCase() === `${owner.toLowerCase()}.github.io`) {
        return `https://${owner}.github.io`;
      }
      return `https://${owner}.github.io/${repo}`;
    }
  }
  return '';
}

export default defineConfig(() => {
  const siteBaseUrl = resolveStaticSiteBaseUrl();

  return {
    base: '/mafia/',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'resolve-social-meta-urls',
        apply: 'build',
        transformIndexHtml(html: string) {
          if (!siteBaseUrl) return html;
          return html
            .replace(/content="\.\/og-banner\.jpg"/g, `content="${siteBaseUrl}/og-banner.jpg"`)
            .replace(/"image":\s*"\.\/og-banner\.jpg"/g, `"image": "${siteBaseUrl}/og-banner.jpg"`)
            .replace(/<meta property="og:url" content="\.\/" \/>/g, `<meta property="og:url" content="${siteBaseUrl}/" />`)
            .replace(/<\/head>/i, `    <link rel="canonical" href="${siteBaseUrl}/" />\n  </head>`);
        },
      },
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
      // NEW: Copy data/roster.json into dist/ so GitHub Pages can serve it as a
      // static fallback when the Render API is unreachable/asleep.
      {
        name: 'copy-roster-snapshot',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const rosterSrc = path.resolve(__dirname, 'data', 'roster.json');
          const rosterDest = path.resolve(distDir, 'roster.json');
          if (fs.existsSync(distDir) && fs.existsSync(rosterSrc)) {
            fs.copyFileSync(rosterSrc, rosterDest);
          }
        },
      },
    ],
    resolve: {
      alias: { '@': path.resolve(__dirname, '.') },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
