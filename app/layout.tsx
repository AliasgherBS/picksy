import type { Metadata, Viewport } from 'next';
import {
  DM_Mono,
  Fraunces,
  Instrument_Sans,
  Noto_Nastaliq_Urdu,
} from 'next/font/google';
import { ToastHost } from '@/components/toast';
import { env } from '@/lib/env.ts';
import './globals.css';

/*
 * Four faces, each with a job (DECISIONS.md D46). Next.js self-hosts them at
 * build time, so none of this costs a third-party request at runtime.
 */
/*
 * Fraunces is the voice of the thing: an old-style serif with soft, slightly
 * wonky serifs that reads warm and a little hand-cut rather than drawn by a
 * machine. Its `SOFT` and `WONK` axes are turned up a touch below. It is
 * elegant without being bridal, which matters — this is for anyone deciding
 * anything, not only a wedding (DECISIONS.md D51).
 */
const display = Fraunces({
  subsets: ['latin'],
  // No `weight` here on purpose: naming weights pins the font to static
  // cuts, and next/font then refuses the axes. Leaving it out loads the
  // variable font, which is what makes SOFT and WONK available at all.
  style: ['normal', 'italic'],
  axes: ['SOFT', 'WONK', 'opsz'],
  variable: '--font-display',
  display: 'swap',
});
const body = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});
const mono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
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
  themeColor: '#0a3323',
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
