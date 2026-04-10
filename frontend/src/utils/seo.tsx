// filename: src/utils/seo.tsx
import { Helmet } from 'react-helmet-async'

export type SEOProps = {
  title: string
  description: string
  image?: string
  url?: string
  type?: 'website' | 'article'
}

const DEFAULT_SITE = import.meta.env.VITE_SITE_URL ?? 'https://amline.ir'

export function SEO({ title, description, image, url = '', type = 'website' }: SEOProps) {
  const siteUrl = DEFAULT_SITE.replace(/\/$/, '')
  const pageUrl = `${siteUrl}${url.startsWith('/') ? url : `/${url}`}`
  const ogImage = image?.startsWith('http') ? image : `${siteUrl}${image ?? '/icons/app-icon.svg'}`

  return (
    <Helmet>
      <title>{title} | املاین</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={`${title} | املاین`} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:type" content={type} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={`${title} | املاین`} />
      <meta name="twitter:description" content={description} />
      <link rel="canonical" href={pageUrl} />
    </Helmet>
  )
}
