import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/BlogMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/blog")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/blog"}>
      <Page />
    </MarketingRoute>
  )
}
