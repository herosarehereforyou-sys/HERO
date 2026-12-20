import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://hero-blood-donation.vercel.app';
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/find-donors',
          '/donate',
          '/donate/person',
          '/donate/organizations',
          '/donate/camps',
          '/organizations',
          '/camps',
          '/blood-requests',
          '/about',
          '/how-it-works',
          '/safety',
          '/privacy',
          '/terms',
        ],
        disallow: ['/dashboard/', '/organization/', '/admin/', '/api/', '/complete-profile'],
      },
    ],
    sitemap: `${siteUrl.replace(/\/$/, '')}/sitemap.xml`,
  };
}
