/**
 * The landing page (§7.1 P1, §16.3, §17.2).
 *
 * A judge opens a cold URL and decides in about four seconds, so the page
 * leads with the problem rather than the features: someone far away sends a
 * pile of photographs to a group chat, and the answer that comes back is a
 * muddle. The chat and the answered version sit side by side, and only then
 * do the three things that make it work get named (DECISIONS.md D47).
 */
import Image from 'next/image';
import Link from 'next/link';
import { Camera, Mic, Share, PicksyMark } from '@/components/icons';
import { Sample } from '@/components/sample';
import { DEMO_ID, ensureDemo } from '@/lib/demo.ts';
import { publicSession, readSession } from '@/lib/session.ts';
import { tally } from '@/lib/vote.ts';
import { t } from '@/lib/language.ts';

export const dynamic = 'force-dynamic';

const FRAMES = [
  {
    icon: Camera,
    title: 'Put the photos up',
    body: 'Two to six. Or one photo with everything in it.',
  },
  {
    icon: Share,
    title: 'Send your link',
    body: 'One person or a whole group. No account, no app.',
  },
  {
    icon: Mic,
    title: 'Read the answer',
    body: 'Who picked what, and in their words, why.',
  },
];

/** The three cards under the comparison. */
const POWERS = [
  {
    tag: 'One link, everyone',
    title: 'Ask one person or twenty',
    body: 'A chat can only ask one person at a time. Your link can go to the family group, to three friends, or to a customer — and every tap lands in the same place.',
  },
  {
    tag: 'The hard one',
    title: 'Four things in one photo',
    body: 'Sent a photo of the whole rack? Mark what is in it and people tap the exact one — no more "the green one" when two of them are green.',
  },
  {
    tag: 'Not just a number',
    title: 'Names, and the why',
    body: 'Everyone can leave their name and a line of reasoning. You get a count, and you get the reason behind it, which is the part you actually needed.',
  },
];

/** The four boxes drawn over the shop-window photograph, in percentages.
    They match the regions in lib/demo.ts, so the landing page and the live
    sample below it tell the same story. */
const DEMO_BOXES = [
  { id: 1, x: 1, y: 37, w: 21, h: 58, lit: false },
  { id: 2, x: 39, y: 17, w: 20, h: 72, lit: false },
  { id: 3, x: 58, y: 16, w: 21, h: 75, lit: true },
  { id: 4, x: 78, y: 14, w: 21, h: 81, lit: false },
];

const WAVE_HEIGHTS = [30, 55, 80, 45, 70, 35, 90, 50, 25, 65, 40, 75, 30, 60, 45];

export default async function Home() {
  await ensureDemo();
  const demo = await readSession(DEMO_ID);
  const counts = demo.status === 'ok' ? await tally(demo.session) : null;

  return (
    <>
      <header className="bar">
        <div className="wrap row" style={{ justifyContent: 'space-between' }}>
          <span className="mark">
            <PicksyMark size={26} /> picksy
          </span>
          <Link className="btn btn-quiet" href="/privacy">
            Privacy
          </Link>
        </div>
      </header>

      <main className="wrap landing">
        <section className="hero">
          <p className="eyebrow">
            For anyone who has been sent forty photos and asked &ldquo;which
            one?&rdquo;
          </p>
          <h1 className="hero-title">
            Help them pick. <em>Properly.</em>
          </h1>
          <p className="hero-sub">
            Your mother sends twelve photos from a shop in Karachi. You are in
            Toronto, scrolling, trying to work out which dupatta she means.
            Picksy turns that pile into one link — she sends it to you, or to
            the whole family, and everyone taps the one they like and says why.
          </p>

          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" href="/new">
              {t('cta.primary')}
            </Link>
            <Link className="btn btn-quiet" href={`/s/${DEMO_ID}`}>
              or open one that is already running →
            </Link>
          </div>
        </section>

        <section className="contrast">
          <div className="panel-chaos">
            <span className="panel-label">In the group chat</span>
            <h3>Twelve photos and a guess</h3>
            <div className="chat">
              <div className="bubble-dump" aria-hidden="true">
                {Array.from({ length: 12 }, (_, index) => (
                  <i key={index} />
                ))}
              </div>
              <p className="bubble bubble-them">which one beta?</p>
              <p className="bubble bubble-you">the green one</p>
              <p className="bubble bubble-them">which green one??</p>
              <p className="bubble bubble-them">
                and chachi says she likes the 4th
              </p>
              <p className="bubble bubble-you">4th of which photo</p>
            </div>
            <p className="chat-note">
              One person at a time, nothing added up, and no way to point at
              the thing you mean.
            </p>
          </div>

          <div className="contrast-arrow" aria-hidden="true">
            →
          </div>

          <div className="panel-clear">
            <span className="panel-label">On your link</span>
            <h3>Which one for the mehndi?</h3>
            <div className="clear-rows">
              <div className="clear-row" data-win="true">
                <b>Green</b>
                <span className="clear-track">
                  <i style={{ width: '68%' }} />
                </span>
                <span className="clear-count">6</span>
              </div>
              <div className="clear-row">
                <b>Red</b>
                <span className="clear-track">
                  <i style={{ width: '22%' }} />
                </span>
                <span className="clear-count">2</span>
              </div>
              <div className="clear-row">
                <b>Grey</b>
                <span className="clear-track">
                  <i style={{ width: '10%' }} />
                </span>
                <span className="clear-count">1</span>
              </div>
            </div>
            <div className="clear-reasons">
              <p className="clear-reason">
                <b>Ammi</b> — the green one suits the mehndi best
              </p>
              <p className="clear-reason">
                <b>Sara</b> — red clashes with the stage lighting
              </p>
              <p className="clear-reason">
                <b>Chachi</b> — second from the left on the counter photo
              </p>
            </div>
          </div>
        </section>

        <section className="powers">
          {POWERS.map((power) => (
            <article key={power.title} className="power">
              <span className="power-tag">{power.tag}</span>
              <h2>{power.title}</h2>
              <p>{power.body}</p>
            </article>
          ))}
        </section>

        <section className="shown">
          <div className="shown-head">
            <span className="eyebrow">Shown, not claimed</span>
            <h2>The two fiddly bits, handled</h2>
          </div>
          <div className="shown-pair">
            <article className="power">
              <span className="power-tag">Tap inside the photo</span>
              <p>
                One photo of the whole counter. Mark what is on it once, and
                every person who opens the link taps the exact item — even when
                two of them are nearly the same colour.
              </p>
              <div className="power-demo">
                <div className="region-demo">
                  <Image
                    src="/demo/shop-window.jpg"
                    alt="A shop window with four outfits in it, each marked with a box"
                    width={640}
                    height={800}
                  />
                  {DEMO_BOXES.map((box) => (
                    <span key={box.id}>
                      <span
                        className="region-demo-box"
                        data-lit={box.lit}
                        style={{
                          left: `${box.x}%`,
                          top: `${box.y}%`,
                          width: `${box.w}%`,
                          height: `${box.h}%`,
                        }}
                      />
                      <span
                        className="region-demo-pin"
                        data-lit={box.lit}
                        style={{
                          left: `${box.x + box.w / 2}%`,
                          top: `${box.y}%`,
                        }}
                      >
                        {box.id}
                      </span>
                    </span>
                  ))}
                  <span className="region-demo-caption">
                    Chachi tapped the orange sari
                  </span>
                </div>
              </div>
            </article>

            <article className="power">
              <span className="power-tag">Or just say it</span>
              <p>
                Nobody wants to type six names and six prices on a phone. Hold
                the microphone and talk, or let the assistant read the photos
                and fill them in. Every field stays yours to edit.
              </p>
              <div className="power-demo voice-demo">
                <div className="voice-wave" aria-hidden="true">
                  {WAVE_HEIGHTS.map((height, index) => (
                    <span
                      key={index}
                      style={{
                        height: `${height}%`,
                        animationDelay: `${index * 70}ms`,
                      }}
                    />
                  ))}
                </div>
                <p className="voice-said">
                  &ldquo;Which one for the mehndi? The green one is twenty-two
                  thousand and the red one is nineteen five.&rdquo;
                </p>
                <div className="voice-fields">
                  <div className="voice-field">
                    <b>Green mehndi outfit</b>
                    <span>22,000</span>
                  </div>
                  <div className="voice-field">
                    <b>Red mehndi outfit</b>
                    <span>19,500</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <ol className="frames">
          {FRAMES.map((frame, index) => (
            <li key={frame.title} className="frame">
              <span className="frame-icon">
                <frame.icon size={20} />
              </span>
              <span className="frame-step">0{index + 1}</span>
              <h2>{frame.title}</h2>
              <p className="small">{frame.body}</p>
            </li>
          ))}
        </ol>

        {demo.status === 'ok' && counts ? (
          <Sample session={publicSession(demo.session)} initialTally={counts} />
        ) : null}

        <section className="below">
          <h2>No account, ever</h2>
          <p>
            Photos live at an unguessable address, nothing is logged beyond
            timings, and everything is deleted after 30 days.{' '}
            <Link href="/privacy">The privacy note says it plainly.</Link>
          </p>
        </section>
      </main>
    </>
  );
}
