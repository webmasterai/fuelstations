import { notFound } from 'next/navigation'
import type { ComponentType } from 'react'
import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import { assertCmsOrCitySlugExists } from '@/lib/seo/assertMarketingRoute'
import CmsMarketingPage from '@/legacy-pages/marketing/CmsMarketingPage'
import CityLandingPage from '@/legacy-pages/marketing/CityLandingPage'
import { isCityLandingSlug } from '@/content/cityLandingContent'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const pathname = `/af/ps/${slug}`
  return resolveMarketingMetadata(pathname)
}

export default async function RoutePage({ params }: Props) {
  const { slug } = await params
  const pathname = `/af/ps/${slug}`
  if (!(await assertCmsOrCitySlugExists(pathname))) notFound()

  const Child = (
    isCityLandingSlug(slug)
      ? CityLandingPage
      : CmsMarketingPage
  ) as unknown as ComponentType<{ slug?: string }>

  return (
    <MarketingRoute pathname={pathname}>
      <Child slug={slug} />
    </MarketingRoute>
  )
}
