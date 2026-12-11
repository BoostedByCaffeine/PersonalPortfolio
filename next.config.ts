import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const isStaticExport =
  process.env.STATIC_EXPORT === 'true' ||
  process.env.GITHUB_PAGES === 'true' ||
  process.env.GITHUB_ACTIONS === 'true';

const isGitHubPages = isStaticExport;

const rawBasePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').trim();
const normalizedBasePath = rawBasePath
  ? `/${rawBasePath.replace(/^\/+|\/+$/g, '')}`
  : '';

export default function createNextConfig(phase: string): NextConfig {
  return {
    // Keep dev server artifacts separate from production `next build` (.next)
    // so running builds while the dev server is active never clobbers
    // routes-manifest.json or browser chunk manifests.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    env: {
      NEXT_PUBLIC_ACTIVE_BASE_PATH: isGitHubPages ? normalizedBasePath : '',
    },
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: false,
    },
    ...(isGitHubPages
      ? {
          output: 'export',
          trailingSlash: true,
          basePath: normalizedBasePath || undefined,
          assetPrefix: normalizedBasePath ? `${normalizedBasePath}/` : undefined,
          images: {
            loader: 'custom',
            loaderFile: './src/lib/imageLoader.ts',
          },
        }
      : {
          output: 'standalone',
          images: {
            remotePatterns: [
              {
                protocol: 'https',
                hostname: 'picsum.photos',
                port: '',
                pathname: '/**',
              },
            ],
          },
        }),
    transpilePackages: ['motion'],
    webpack: (config, { dev }) => {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}
