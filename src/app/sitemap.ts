import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site-url';
import { COMPANY_GUIDES, LEARN_GUIDES, PUBLIC_QUESTIONS } from '@/lib/content/catalog';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const staticRoutes = [
    '',
    '/pricing',
    '/about',
    '/privacy',
    '/terms',
    '/contact',
    '/questions',
    '/learn',
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${base}${route}`,
      lastModified: new Date(),
    })),
    ...PUBLIC_QUESTIONS.map((q) => ({
      url: `${base}/questions/${q.slug}`,
      lastModified: new Date(),
    })),
    ...COMPANY_GUIDES.map((c) => ({
      url: `${base}/companies/${c.slug}`,
      lastModified: new Date(),
    })),
    ...LEARN_GUIDES.map((g) => ({
      url: `${base}/learn/${g.slug}`,
      lastModified: new Date(),
    })),
  ];
}
