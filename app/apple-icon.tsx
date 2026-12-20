/**
 * The touch icon. Apple's icon slot will not take an SVG, so the same traced
 * mark (components/mark.ts) is rasterised at build time rather than kept as
 * a second, hand-made copy that could drift from app/icon.svg.
 */
import { ImageResponse } from 'next/og';
import { MARK_PINK, MARK_PLUM, MARK_VIEWBOX } from '@/components/mark.ts';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fbefd0',
        }}
      >
        <svg width="146" height="146" viewBox={MARK_VIEWBOX}>
          <path fill="#f4a4be" fillRule="evenodd" d={MARK_PINK} />
          <path fill="#3d0f33" fillRule="evenodd" d={MARK_PLUM} />
        </svg>
      </div>
    ),
    size,
  );
}
