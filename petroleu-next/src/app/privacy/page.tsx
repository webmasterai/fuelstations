import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/PrivacyPolicyPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/privacy")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/privacy"}>
      <Page />
    </MarketingRoute>
  )
}
