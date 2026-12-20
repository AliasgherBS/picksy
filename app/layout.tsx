import type { Metadata, Viewport } from 'next';
import {
  Bricolage_Grotesque,
  Inter,
  JetBrains_Mono,
  Noto_Nastaliq_Urdu,
} from 'next/font/google';
import { ToastHost } from '@/components/toast';
import { env } from '@/lib/env.ts';
import './globals.css';

/*
 * Four faces, each with a job (DECISIONS.md D46). Next.js self-hosts them at
 * build time, so none of this costs a third-party request at runtime.
 */
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});
const body = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-mono',
  display: 'swap',
});
const urdu = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  weight: ['400', '600'],
  variable: '--font-urdu',
  display: 'swap',
});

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
  themeColor: '#2b1b33',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable} ${urdu.variable}`}
    >
      <body>
        <ToastHost>{children}</ToastHost>
      </body>
    </html>
  );
}
