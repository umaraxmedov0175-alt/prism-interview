import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Prism: Interview',
    short_name: 'Prism',
    description: 'Practice the exact interview you are about to face.',
    start_url: '/app',
    display: 'standalone',
    background_color: '#111113',
    theme_color: '#111113',
  };
}
