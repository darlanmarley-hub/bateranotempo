import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function mediaProxyPlugin() {
  return {
    name: 'media-proxy-plugin',
    configureServer(server: any) {
      server.middlewares.use('/api/proxy', async (req: any, res: any) => {
        try {
          const requestUrl = new URL(req.url || '', 'http://localhost');
          const rawUrl = requestUrl.searchParams.get('url');

          if (!rawUrl) {
            res.statusCode = 400;
            res.end('Missing url parameter');
            return;
          }

          const targetUrl = rawUrl.includes('www.dropbox.com')
            ? rawUrl.replace('www.dropbox.com', 'dl.dropboxusercontent.com')
            : rawUrl;

          const response = await fetch(targetUrl);

          if (!response.ok) {
            res.statusCode = response.status;
            res.end(`Failed to fetch media: ${response.statusText}`);
            return;
          }

          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', '*');

          const contentType = response.headers.get('content-type') || 'application/octet-stream';
          const contentLength = response.headers.get('content-length');

          res.setHeader('Content-Type', contentType);
          if (contentLength) {
            res.setHeader('Content-Length', contentLength);
          }

          const arrayBuffer = await response.arrayBuffer();
          res.end(Buffer.from(arrayBuffer));
        } catch (error: any) {
          console.error('Vite dev server proxy error:', error);
          res.statusCode = 500;
          res.end(error.message || 'Internal server error');
        }
      });

      server.middlewares.use('/api/drive/grant-access', async (req: any, res: any) => {
        try {
          const handlerModule = await import('./api/drive/grant-access');
          const handler = handlerModule.default;
          await handler(req, res);
        } catch (err: any) {
          console.error('Vite dev server /api/drive/grant-access error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
        }
      });
    }
  };
}

function versionJsonPlugin(buildId: string) {
  return {
    name: 'version-json-plugin',
    generateBundle(this: any) {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ buildId }),
      });
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const appBuildId = process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString();
  return {
    plugins: [
      react(), 
      tailwindcss(),
      mediaProxyPlugin(),
      versionJsonPlugin(appBuildId),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['batera-icon-gold.png'],
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globIgnores: ['**/version.json'],
        },
        devOptions: {
          enabled: false
        },
        manifest: {
          name: 'Batera no Tempo',
          short_name: 'Batera no Tempo',
          description: 'Aplicativo de estudos para bateristas',
          theme_color: '#18181b',
          background_color: '#000000',
          display: 'standalone',
          icons: [
            {
              src: 'batera-icon-gold.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: 'batera-icon-gold.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        }
      })
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      __APP_BUILD_ID__: JSON.stringify(appBuildId),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
