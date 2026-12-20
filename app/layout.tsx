import type { Metadata, Viewport } from 'next';
import { ToastHost } from '@/components/toast';
import { env } from '@/lib/env.ts';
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
  themeColor: '#C2410C',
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
