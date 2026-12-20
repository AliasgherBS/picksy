import type { Metadata, Viewport } from 'next';
import { ToastHost } from '@/components/toast';
import { env } from '@/lib/env.ts';

/*
 * Real typefaces, installed as packages and served from our own origin
 * (DECISIONS.md D54). Fontsource ships the woff2 files inside node_modules,
 * so these are npm dependencies like any other — nothing is fetched from a
 * font CDN at runtime, and the set is pinned in package-lock.json.
 *
 * Instrument Serif has exactly one weight and one italic. That is the point:
 * it is a display face with a single, confident cut, so headings cannot be
 * bludgeoned into looking important with extra weight.
 */
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import '@fontsource/noto-nastaliq-urdu/arabic-600.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: 'Picksy — one link, everyone picks',
    template: '%s — Picksy',
  },
  description:
    'Photograph the options, say what they are, and send one link. Everyone taps the one they like and you watch the answer arrive.',
  applicationName: 'Picksy',
  openGraph: {
    type: 'website',
    siteName: 'Picksy',
    title: 'Picksy — one link, everyone picks',
    description: 'Send the options. Get the answer.',
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f4e6e1',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ToastHost>{children}</ToastHost>
      </body>
    </html>
  );
}
