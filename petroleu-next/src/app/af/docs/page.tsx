import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/DocsMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/docs")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/docs"}>
      <Page />
    </MarketingRoute>
  )
}
