import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/FaqMarketingPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/ps/faq")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/ps/faq"}>
      <Page />
    </MarketingRoute>
  )
}
