/**
 * The landing page (§7.1 P1, §16.3, §17.2).
 *
 * A judge opens a cold URL and decides in about four seconds, so the page
 * leads with the scene rather than the features: your mother is deep in
 * Anarkali with the shopkeeper pulling suits off the shelf, you are in a
 * lecture, and the video call is breaking up. The chat and the answered
 * version sit side by side, and only then do the three things that make it
 * work get named (DECISIONS.md D47, D52).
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
    body: 'Two to six. Or one photo of the whole shelf.',
  },
  {
    icon: Share,
    title: 'Send your link',
    body: 'One person or a whole group. No account, no app.',
  },
  {
    icon: Mic,
    title: 'Read the answer',
    body: 'Who picked what, and in their own words, why.',
  },
];

/** The three cards under the comparison. */
const POWERS = [
  {
    tag: 'One link, everyone',
    title: 'Ask one person or the whole family',
    body: 'A call only reaches whoever picked up. Your link goes to the cousins group, to two friends, or to a customer — and every tap lands in the same place, counted.',
  },
  {
    tag: 'The hard one',
    title: 'Four things in one photo',
    body: 'People photograph the whole shelf, not each thing on it. Mark what is in the picture and everyone taps the exact one — no more "the green one" when two of them are green.',
  },
  {
    tag: 'Not just a number',
    title: 'Names, and the why',
    body: 'Everyone leaves their name and a line of reasoning. You get the count, and you get why — which is the part that actually settles it.',
  },
];

/** The four boxes drawn over the shelf, in percentages. They match the
    regions in lib/demo.ts, so the landing page and the live sample below
    it tell the same story. */
const DEMO_BOXES = [
  { id: 1, x: 4, y: 19, w: 43, h: 23, lit: false },
  { id: 2, x: 53, y: 19, w: 43, h: 23, lit: false },
  { id: 3, x: 4, y: 69, w: 43, h: 23, lit: true },
  { id: 4, x: 53, y: 69, w: 43, h: 23, lit: false },
];

const WAVE_HEIGHTS = [30, 55, 80, 45, 70, 35, 90, 50, 25, 65, 40, 75, 30, 60, 45];

/**
 * The bazaar is the story people recognise first, but nothing about the
 * product is about clothes. These are the other rooms it walks into
 * (DECISIONS.md D57).
 */
const USES = [
  {
    art: 'cushion',
    title: 'Ammi in the bazaar',
    body: 'Eleven suits, a dropped call, and you in a lecture. The one everyone means.',
    lead: true,
  },
  {
    art: 'chair',
    title: 'The home business',
    body: 'Two cake designs, three bouquet sizes. Let the customer point at one.',
  },
  {
    art: 'pot',
    title: 'Retail and wholesale',
    body: 'Send the week’s stock to your buyers and see what they want before you order it.',
  },
  {
    art: 'lamp',
    title: 'Furnishing a room',
    body: 'Sofa, curtains, the paint. Settle it with the people who live there.',
  },
  {
    art: 'cushion',
    title: 'The group decision',
    body: 'Where to eat, which venue, whose design. Anything three people disagree about.',
  },
  {
    art: 'chair',
    title: 'Anything you can photograph',
    body: 'Picksy never needs to know what it is looking at. Two to six photos, one link.',
  },
];

/** Tiny flat marks for the use-case tiles, in the same language as the art. */
const USE_ART: Record<string, React.ReactNode> = {
  cushion: <rect x="6" y="8" width="28" height="24" rx="7" />,
  chair: <path d="M8 16h24v12H8z M4 20h4v10H4z M32 20h4v10h-4z" />,
  pot: <path d="M20 8c-9 0-13 6-13 12s6 12 13 12 13-6 13-12S29 8 20 8z" />,
  lamp: <path d="M11 10h18l5 14H6z M20 24v10 M12 34h16" />,
};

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
            Anarkali · Tariq Road · Ichra · Saddar · and anywhere else
          </p>
          <h1 className="hero-title">
            One link. <em>Everyone picks.</em>
          </h1>
          <p className="hero-sub">
            Ammi is three hours into Anarkali and the uncle at the shop has
            pulled out eleven suits. She video-calls you. You are in a lecture,
            the signal is gone, and you cannot tell which green she means.
            Picksy is where she puts the photos instead — one link, and you tap
            the exact one while she is still standing at the counter.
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
            <span className="panel-label">On the call, signal dropping</span>
            <h3>Eleven photos and a guess</h3>
            <div className="chat">
              <div className="bubble-dump" aria-hidden="true">
                {Array.from({ length: 12 }, (_, index) => (
                  <i key={index} />
                ))}
              </div>
              <p className="bubble bubble-them">beta kaunsa lun?</p>
              <p className="bubble bubble-you">the green one</p>
              <p className="bubble bubble-them">dono green hain</p>
              <p className="bubble bubble-them">
                uncle says is wala better hai
              </p>
              <p className="bubble bubble-you">which one is is wala</p>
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
                <b>Orange</b>
                <span className="clear-track">
                  <i style={{ width: '10%' }} />
                </span>
                <span className="clear-count">1</span>
              </div>
            </div>
            <div className="clear-reasons">
              <p className="clear-reason">
                <b>Ammi</b> — green goes with the mehndi theme
              </p>
              <p className="clear-reason">
                <b>Sara</b> — red will wash out under the stage lights
              </p>
              <p className="clear-reason">
                <b>Chachi</b> — the third one in the photo, not the second
              </p>
            </div>
          </div>
        </section>

        <section className="uses">
          <div className="shown-head">
            <span className="eyebrow">Not only the bazaar</span>
            <h2>Anything two people can disagree about</h2>
          </div>
          <ul className="use-grid">
            {USES.map((use) => (
              <li
                key={use.title}
                className="use-tile"
                data-lead={use.lead ? 'true' : undefined}
              >
                <span className="use-art" aria-hidden="true">
                  <svg viewBox="0 0 40 40" width="28" height="28">
                    <g
                      fill="currentColor"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    >
                      {USE_ART[use.art]}
                    </g>
                  </svg>
                </span>
                <h3>{use.title}</h3>
                <p>{use.body}</p>
              </li>
            ))}
          </ul>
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
                One photo of the whole shelf. Mark what is in it once, and
                everyone who opens the link taps the exact item — even when
                two of them are nearly the same colour.
              </p>
              <div className="power-demo">
                <div className="region-demo">
                  <Image
                    src="/demo/shelf-of-four.svg"
                    alt="A shelf with four different things on it, each marked with a box"
                    width={400}
                    height={560}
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
                    Chachi tapped the lamp
                  </span>
                </div>
              </div>
            </article>

            <article className="power">
              <span className="power-tag">Or just say it</span>
              <p>
                Nobody is typing six names and six prices standing in a shop.
                Hold the microphone and say it, or let the assistant read the
                photos and fill them in. Every field stays yours to edit.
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
