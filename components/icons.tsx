/**
 * Every icon Picksy uses (§8.7). Inline SVG only: no icon package, no network
 * request. 24×24 viewBox, 1.75 stroke, round caps and joins, `currentColor`.
 */
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 24, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function Camera(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </Icon>
  );
}

export function Image(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 17 4.5-4.5a2 2 0 0 1 2.8 0L16 17" />
      <path d="m14.5 15.5 1.7-1.7a2 2 0 0 1 2.8 0L20 15" />
    </Icon>
  );
}

export function Mic(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
      <path d="M12 18v3" />
    </Icon>
  );
}

export function MicOff(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 6a3 3 0 0 1 6 0v4" />
      <path d="M15 13.5a3 3 0 0 1-5.6-1.5V9" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 10.1 5.4" />
      <path d="M18.5 11.5a6.5 6.5 0 0 1-.4 2.2" />
      <path d="M12 18v3" />
      <path d="m4 4 16 16" />
    </Icon>
  );
}

export function Check(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Icon>
  );
}

export function X(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6 18 18" />
      <path d="M18 6 6 18" />
    </Icon>
  );
}

export function Plus(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Icon>
  );
}

export function Share(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15V4" />
      <path d="m8 7.5 4-3.5 4 3.5" />
      <path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
    </Icon>
  );
}

export function Copy(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 6.5V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h1.5" />
    </Icon>
  );
}

export function Download(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4v11" />
      <path d="m8 11.5 4 3.5 4-3.5" />
      <path d="M5 19h14" />
    </Icon>
  );
}

export function Sparkle(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5 13.7 9 19 10.7 13.7 12.4 12 18l-1.7-5.6L5 10.7 10.3 9 12 3.5Z" />
      <path d="M18.5 16.5 19.2 18.6 21 19.3 19.2 20 18.5 22 17.8 20 16 19.3 17.8 18.6Z" />
    </Icon>
  );
}

export function Pin(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2.25" />
    </Icon>
  );
}

export function Lock(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </Icon>
  );
}

export function ChevronLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m14.5 5-7 7 7 7" />
    </Icon>
  );
}

export function Spinner({ size = 24, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      style={{ animation: 'picksy-spin 900ms linear infinite' }}
      {...rest}
    >
      <circle cx="12" cy="12" r="8.5" opacity={0.25} />
      <path d="M20.5 12A8.5 8.5 0 0 0 12 3.5" />
      <style>{'@keyframes picksy-spin{to{transform:rotate(360deg)}}'}</style>
    </svg>
  );
}

/** The one brand glyph (§8.7), used once on the share sheet. */
export function WhatsApp({ size = 24, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.48 1.34 5L2 22l5.17-1.35a9.93 9.93 0 0 0 4.87 1.24h.01c5.5 0 9.96-4.46 9.96-9.96 0-2.66-1.04-5.16-2.92-7.04A9.9 9.9 0 0 0 12.04 2Zm0 1.82c2.17 0 4.21.85 5.75 2.38a8.1 8.1 0 0 1 2.38 5.76c0 4.49-3.65 8.14-8.14 8.14a8.1 8.1 0 0 1-4.14-1.13l-.3-.18-3.07.8.82-2.99-.2-.31a8.08 8.08 0 0 1-1.24-4.33c0-4.49 3.65-8.14 8.14-8.14Zm-2.4 4.1c-.17 0-.45.07-.69.33-.24.26-.9.88-.9 2.14 0 1.26.92 2.48 1.05 2.65.13.17 1.8 2.75 4.37 3.76 2.14.84 2.58.68 3.04.63.46-.04 1.5-.61 1.71-1.2.21-.6.21-1.1.15-1.21-.06-.1-.24-.17-.5-.3-.26-.13-1.5-.74-1.74-.83-.23-.08-.4-.13-.58.14-.17.26-.66.82-.8.99-.16.17-.3.19-.56.06-.26-.13-1.08-.4-2.06-1.27-.76-.68-1.28-1.52-1.43-1.78-.15-.26-.02-.4.11-.53.12-.12.26-.3.39-.46.13-.17.17-.28.26-.47.09-.17.04-.33-.02-.46-.07-.13-.57-1.38-.8-1.89-.2-.47-.4-.4-.56-.41h-.44Z" />
    </svg>
  );
}

/** The Picksy mark: a rounded square with a tap pointer (§8.8). */
/**
 * The mark: four things, one picked (DECISIONS.md D48).
 *
 * The old mark was a cursor with sparkles, which said "click" and nothing
 * about this product. This one is the region feature in miniature — a grid
 * of four with one chosen and ringed — and it still reads at 16px, where a
 * cursor and a sparkle turn to mush.
 */
export function PicksyMark({ size = 24, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <rect width="32" height="32" rx="9" fill="var(--paper, #f7f4d5)" />
      <rect x="6.5" y="6.5" width="8.5" height="8.5" rx="2.5" fill="#b9c3a2" />
      <rect x="17" y="6.5" width="8.5" height="8.5" rx="2.5" fill="#b9c3a2" />
      <rect x="6.5" y="17" width="8.5" height="8.5" rx="2.5" fill="#b9c3a2" />
      <rect
        x="16.25"
        y="16.25"
        width="10"
        height="10"
        rx="3"
        fill="var(--accent, #d3968c)"
      />
      <path
        d="m18.9 21.3 1.9 1.9 3.4-3.6"
        stroke="#0a3323"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const ICONS = {
  Camera,
  Image,
  Mic,
  MicOff,
  Check,
  X,
  Plus,
  Share,
  Copy,
  Download,
  Sparkle,
  Pin,
  Lock,
  ChevronLeft,
  Spinner,
  WhatsApp,
  PicksyMark,
} as const;
