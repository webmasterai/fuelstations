import type { Metadata } from 'next'
import './globals.css'
import { AppProviders } from '@/components/AppProviders'
import { ensureSeedData } from '@/lib/storage/ensureSeed'
import { SITE_ORIGIN } from '@/config/siteSeo'

/**
 * Marketing HTML must not be treated as a year-long static CDN object.
 * CMS-backed pages need fresh SSR; `/_next/static/*` keeps immutable caching.
 */
export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * Root defaults only. Per-route canonical/title/description come from
 * `resolveMarketingMetadata` via each marketing page's `generateMetadata`.
 * Do NOT set alternates.canonical here — it forced the homepage onto every URL.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default: 'FuelStation — Petrol Pump Software Pakistan | Fuel Station Management',
    template: '%s | FuelStation',
  },
  description:
    'FuelStation: cloud petrol pump management for Pakistan — real-time stock, nozzle sales, dipping, customer credit, payroll & financial reports.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.json',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    siteName: 'FuelStation',
    locale: 'en_PK',
  },
}

/** Sets html lang/dir from pathname before paint (AF Dari/Pashto RTL). DocumentLocaleEffect keeps it in sync. */
const LOCALE_BOOT_SCRIPT = `(function(){try{var p=location.pathname||'/';var lang='en-PK',dir='ltr',af=false;if(p==='/af/ps'||p.indexOf('/af/ps/')===0){lang='ps-AF';dir='rtl';af=true;}else if(p==='/af/en'||p.indexOf('/af/en/')===0){lang='en-AF';dir='ltr';af=true;}else if(p==='/af'||p.indexOf('/af/')===0){lang='fa-AF';dir='rtl';af=true;}var h=document.documentElement;h.lang=lang;h.dir=dir;h.classList.toggle('font-naskh',dir==='rtl');h.classList.toggle('market-af',af);}catch(e){}})();`

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await ensureSeedData()
  return (
    <html lang="en-PK" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_BOOT_SCRIPT }} />
      </head>
      <body className="min-w-0 overflow-x-hidden bg-background text-foreground antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
