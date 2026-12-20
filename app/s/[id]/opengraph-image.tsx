/**
 * The WhatsApp preview for a session (§11.4).
 *
 * This is the single highest-leverage surface in Picksy: it is what a person
 * sees before deciding whether to tap. It therefore shows the actual
 * photographs in an actual grid with the actual question, never a generic
 * card with a logo on it.
 */
/* Satori draws plain <img>; next/image has no meaning inside an OG image. */
/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from 'next/og';
import { resolveSessionId } from '@/lib/slug.ts';
import { isId } from '@/lib/ids.ts';
import { readSession } from '@/lib/session.ts';
import { gridShape, ogImageSrc } from '@/lib/og.ts';

export const alt = 'The options, and the question';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
/** The picker may edit between creating and sharing (§11.4). */
export const revalidate = 300;

const PAPER = '#fbf8f3';
const INK = '#191511';
const ACCENT = '#c2410c';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id: segment } = await params;
  // The link may carry a readable slug in front of the id (D50).
  const id = resolveSessionId(segment) ?? segment;
  const result = isId('session', id) ? await readSession(id) : { status: 'missing' as const };

  if (result.status !== 'ok') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: PAPER,
            color: INK,
            fontSize: 56,
            fontWeight: 700,
          }}
        >
          <div style={{ display: 'flex', color: ACCENT, fontSize: 36 }}>picksy</div>
          <div style={{ display: 'flex', marginTop: 16 }}>This link has expired</div>
        </div>
      ),
      size,
    );
  }

  const options = result.session.options.slice(0, 6);
  const shape = gridShape(options.length);
  const sources = await Promise.all(options.map((option) => ogImageSrc(option.url)));

  const tileW = Math.floor(size.width / shape.columns);
  const tileH = Math.floor(size.height / shape.rows);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: PAPER,
          flexWrap: 'wrap',
        }}
      >
        {options.map((option, index) => {
          /*
           * Satori lays an image out at its natural aspect ratio, so the
           * cover crop is worked out here: the photograph is drawn large
           * enough to fill the tile and the tile clips what hangs over.
           */
          const scale = Math.max(
            tileW / (option.width || tileW),
            tileH / (option.height || tileH),
          );
          return (
            <div
              key={option.id}
              style={{
                width: tileW,
                height: tileH,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                background: '#efe9e0',
                boxSizing: 'border-box',
                borderRight: '2px solid #fbf8f3',
                borderBottom: '2px solid #fbf8f3',
              }}
            >
              {sources[index] ? (
                <img
                  src={sources[index]!}
                  width={Math.ceil((option.width || tileW) * scale)}
                  height={Math.ceil((option.height || tileH) * scale)}
                  style={{ flexShrink: 0 }}
                  alt=""
                />
              ) : null}
            </div>
          );
        })}

        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            flexDirection: 'column',
            padding: '120px 56px 44px',
            background:
              'linear-gradient(to bottom, rgba(25,21,17,0) 0%, rgba(25,21,17,0.86) 58%, rgba(25,21,17,0.96) 100%)',
            color: '#fbf8f3',
          }}
        >
          <div
            style={{
              display: 'flex',
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: '-0.015em',
            }}
          >
            {result.session.question}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 14,
              fontSize: 28,
              color: '#e8e1d6',
            }}
          >
            Tap the one you like · {options.length} options · picksy
          </div>
        </div>
      </div>
    ),
    size,
  );
}
