/**
 * The web manifest (§8.8). Next.js serves this at /manifest.webmanifest and
 * links it for us; there is no hand-written <link> anywhere.
 */
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Picksy',
    short_name: 'Picksy',
    description: 'One link. Everyone picks.',
    start_url: '/',
    display: 'standalone',
    theme_color: '#C2410C',
    background_color: '#FBF8F3',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
