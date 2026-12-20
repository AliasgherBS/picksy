/**
 * The preview for the landing page (§11.4). Static: it says what Picksy is
 * to someone who has never seen it, in the two lines §16.2 gives us.
 */
/* Satori draws plain <img>; next/image has no meaning inside an OG image. */
/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from 'next/og';
import { ogImageSrc } from '@/lib/og.ts';

export const alt = 'Picksy — one link, everyone picks';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const STRIP = [
  '/demo/option-green.png',
  '/demo/option-grey.png',
  '/demo/option-blue.png',
  '/demo/option-red.png',
];

export default async function Image() {
  const sources = (await Promise.all(STRIP.map(ogImageSrc))).filter(Boolean) as string[];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#fbf8f3',
          color: '#191511',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: '72px 64px 0',
            flex: 1,
          }}
        >
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color: '#c2410c' }}>
            picksy
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 24,
              fontSize: 82,
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            One link. Everyone picks.
          </div>
          <div style={{ display: 'flex', marginTop: 20, fontSize: 34, color: '#6b6257' }}>
            Send the options. Get the answer.
          </div>
        </div>

        <div style={{ display: 'flex', height: 240 }}>
          {sources.map((src, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                width: 300,
                height: 240,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* The demo photographs are 640x800: covering 300x240 is 300x375. */}
              <img src={src} width={300} height={375} style={{ flexShrink: 0 }} alt="" />
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
