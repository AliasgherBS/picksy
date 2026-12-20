/**
 * Token proof sheet (W3). Every colour, every type size and every icon,
 * rendered from the tokens themselves so nothing here can be hardcoded.
 * Not linked from anywhere; kept in the tree as a design reference.
 */
import { ICONS } from '@/components/icons';

export const metadata = { title: 'Tokens', robots: { index: false } };

const COLOURS = [
  'ink',
  'ink-soft',
  'ink-faint',
  'paper',
  'card',
  'line',
  'accent',
  'accent-soft',
  'accent-ink',
  'good',
  'warn',
];

const SIZES = ['32', '24', '20', '17', '15', '13', '11'];
const SPACE = ['1', '2', '3', '4', '5', '6', '7', '8'];

export default function Tokens() {
  return (
    <main className="wrap stack" style={{ paddingBlock: 'var(--s-6)' }}>
      <h1>Picksy tokens</h1>

      <section className="stack">
        <h2>Colour</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 'var(--s-3)',
          }}
        >
          {COLOURS.map((name) => (
            <div key={name} className="panel stack" style={{ gap: 'var(--s-2)' }}>
              <div
                style={{
                  height: 48,
                  borderRadius: 'var(--r-input)',
                  border: '1px solid var(--line)',
                  background: `var(--${name})`,
                }}
              />
              <code className="tiny muted">--{name}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Type</h2>
        {SIZES.map((size) => (
          <p key={size} style={{ fontSize: `var(--t-${size})` }}>
            {size}px — One link. Everyone picks.
          </p>
        ))}
        <p className="ur" style={{ fontSize: 'var(--t-20)' }}>
          ایک لنک۔ سب کا فیصلہ۔
        </p>
      </section>

      <section className="stack">
        <h2>Space</h2>
        <div className="row">
          {SPACE.map((step) => (
            <div key={step} className="stack" style={{ gap: 'var(--s-1)' }}>
              <div
                style={{
                  width: `var(--s-${step})`,
                  height: 32,
                  background: 'var(--accent-soft)',
                  border: '1px solid var(--accent)',
                }}
              />
              <code className="tiny muted">{step}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Icons</h2>
        <div className="row" style={{ gap: 'var(--s-4)' }}>
          {Object.entries(ICONS).map(([name, Glyph]) => (
            <div
              key={name}
              className="stack"
              style={{ gap: 'var(--s-1)', alignItems: 'center', width: 76 }}
            >
              <Glyph />
              <code className="tiny muted">{name}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="stack">
        <h2>Controls</h2>
        <div className="row">
          <button className="btn btn-primary" type="button">
            Ask people
          </button>
          <button className="btn" type="button">
            Copy link
          </button>
          <button className="btn btn-quiet" type="button">
            Close voting
          </button>
          <button className="btn btn-primary" type="button" disabled>
            Get the link
          </button>
          <span className="pill pill-live">
            <span className="dot" /> LIVE
          </span>
        </div>
      </section>
    </main>
  );
}
