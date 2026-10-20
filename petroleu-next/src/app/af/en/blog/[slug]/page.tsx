import { notFound } from 'next/navigation'
import { MarketingRoute } from '@/components/seo/MarketingRoute'
import { resolveMarketingMetadata } from '@/lib/seo/resolveMarketingMetadata'
import { assertBlogSlugExists } from '@/lib/seo/assertMarketingRoute'
import Page from '@/legacy-pages/marketing/BlogDetailPage'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const pathname = `/af/en/blog/${slug}`
  return resolveMarketingMetadata(pathname)
}

export default async function RoutePage({ params }: Props) {
  const { slug } = await params
  const pathname = `/af/en/blog/${slug}`
  if (!(await assertBlogSlugExists(pathname))) notFound()
  return (
    <MarketingRoute pathname={pathname}>
      <Page />
    </MarketingRoute>
  )
}
