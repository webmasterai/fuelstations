import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/ContactMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/en/contact")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/en/contact"}>
      <Page />
    </MarketingRoute>
  )
}
