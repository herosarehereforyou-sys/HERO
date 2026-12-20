import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://hero-blood-donation.vercel.app').replace(/\/$/, '');
  const routes = [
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
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === '/' || route.includes('donate') ? 'daily' : 'weekly',
    priority: route === '/' ? 1 : 0.7,
  }));
}
