import type { NextConfig } from 'next'
import path from 'path'

function buildContentSecurityPolicy(isDev: boolean): string {
  // Dev needs 'unsafe-eval' for Next/React Fast Refresh (react-refresh-utils).
  // Production must never allow 'unsafe-eval'.
  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'"

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ')
}

function buildSecurityHeaders(isDev: boolean) {
  const headers = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    },
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy(isDev),
    },
  ]
  if (!isDev) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=31536000; includeSubDomains',
    })
  }
  return headers
}

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  // Prefer non-www canonical host for indexing.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.petroleu.com' }],
        destination: 'https://petroleu.com/:path*',
        permanent: true,
      },
      // Prefer /privacy-policy (footer canonical); keep query string.
      {
        source: '/privacy',
        destination: '/privacy-policy',
        permanent: true,
      },
      {
        source: '/af/privacy',
        destination: '/af/privacy-policy',
        permanent: true,
      },
      {
        source: '/af/en/privacy',
        destination: '/af/en/privacy-policy',
        permanent: true,
      },
      {
        source: '/af/ps/privacy',
        destination: '/af/ps/privacy-policy',
        permanent: true,
      },
    ]
  },
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production'
    const security = buildSecurityHeaders(isDev)
    // Fingerprinted static assets: long immutable cache is correct.
    // HTML/documents must NOT use Next's default s-maxage=31536000 (shared
    // proxies/Traefik will keep a stale CSR shell for a year after redeploy).
    if (isDev) {
      return [{ source: '/:path*', headers: security }]
    }
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          ...security,
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          ...security,
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, max-age=0, must-revalidate',
          },
        ],
      },
    ]
  },
  webpack: (config, { dev }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      // Explicit alias so Coolify/production npm installs still resolve @/ imports
      // even if tsconfig path mapping is unavailable during the build.
      '@': path.join(process.cwd(), 'src'),
      'react-router-dom': path.join(process.cwd(), 'src/shims/react-router-dom.tsx'),
    }
    // Dev: ignore CMS runtime + standalone output so file watching does not stall
    // after a production build shares the same .next tree.
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/storage/**',
          '**/storage-seed/**',
          '**/.next/standalone/**',
          '**/.next/cache/**',
        ],
      }
    }
    return config
  },
}

export default nextConfig
