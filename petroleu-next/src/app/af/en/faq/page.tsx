import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/FaqMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/en/faq")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/en/faq"}>
      <Page />
    </MarketingRoute>
  )
}
