/**
 * The landing page (§7.1 P1, §16.3, §17.2).
 *
 * A judge opens a cold URL and decides in about four seconds. So: the
 * headline and the loop in three frames with no scroll, one primary button,
 * and a sample session that already has votes on it and can be voted in from
 * here. Everything else goes below the fold.
 */
import Link from 'next/link';
import { Camera, Mic, Share, PicksyMark } from '@/components/icons';
import { Sample } from '@/components/sample';
import { DEMO_ID, ensureDemo } from '@/lib/demo.ts';
import { publicSession, readSession } from '@/lib/session.ts';
import { tally } from '@/lib/vote.ts';
import { t } from '@/lib/language.ts';

export const dynamic = 'force-dynamic';

const FRAMES = [
  { icon: Camera, title: 'Snap the options', body: 'Two to six photos. The camera is enough.' },
  { icon: Mic, title: 'Say what they are', body: 'Hold the mic and talk. Or type, if you would rather.' },
  { icon: Share, title: 'Send one link', body: 'Everyone taps the one they like. You watch it arrive.' },
];

export default async function Home() {
  await ensureDemo();
  const demo = await readSession(DEMO_ID);
  const counts = demo.status === 'ok' ? await tally(demo.session) : null;

  return (
    <>
      <header className="bar">
        <div className="wrap row" style={{ justifyContent: 'space-between' }}>
          <span className="mark">
            <PicksyMark size={20} /> picksy
          </span>
          <Link className="btn btn-quiet" href="/privacy">
            Privacy
          </Link>
        </div>
      </header>

      <main className="wrap landing">
        <section className="hero">
          <h1 className="hero-title">{t('tagline')}</h1>
          <p className="hero-sub">
            You are standing in the shop. They are not. Photograph the options,
            say what they cost, and send one link. Everyone taps the one they
            like, and you watch the answer arrive.
          </p>

          <ol className="frames">
            {FRAMES.map((frame, index) => (
              <li key={frame.title} className="frame">
                <span className="frame-icon">
                  <frame.icon size={20} />
                </span>
                <span className="frame-step nums">{index + 1}</span>
                <h2>{frame.title}</h2>
                <p className="small muted">{frame.body}</p>
              </li>
            ))}
          </ol>

          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" href="/new">
              {t('cta.primary')}
            </Link>
            <Link className="btn btn-quiet" href={`/s/${DEMO_ID}`}>
              or look at one that is already running →
            </Link>
          </div>
        </section>

        {demo.status === 'ok' && counts ? (
          <Sample session={publicSession(demo.session)} initialTally={counts} />
        ) : null}

        <section className="below">
          <h2>What is new here</h2>
          <p>
            Two things. One photograph often holds four suits, and Picksy lets a
            chooser tap the exact one inside it rather than describing it in
            words. And an option does not have to be typed: hold the microphone,
            say &ldquo;first one green eighteen thousand, second grey
            twenty-two&rdquo;, and the fields fill themselves in. Every one of
            them stays editable, and the whole product works with the assistant
            switched off.
          </p>
          <p className="small muted">
            No account, ever. Photos live at an unguessable address, nothing is
            logged beyond timings, and everything is deleted after 30 days.{' '}
            <Link href="/privacy">The privacy note says it plainly.</Link>
          </p>
        </section>
      </main>
    </>
  );
}
