import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/BlogMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/blog")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/blog"}>
      <Page />
    </MarketingRoute>
  )
}
