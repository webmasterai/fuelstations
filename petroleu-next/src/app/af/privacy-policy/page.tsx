import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import Page from '@/legacy-pages/marketing/PrivacyPolicyPage'

export async function generateMetadata() {
  return resolveMarketingMetadata("/af/privacy-policy")
}

export default async function RoutePage() {
  return (
    <MarketingRoute pathname={"/af/privacy-policy"}>
      <Page />
    </MarketingRoute>
  )
}
