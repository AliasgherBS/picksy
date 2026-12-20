/**
 * The privacy note (§16.4). Plain language, no hedging, no legal throat
 * clearing. Everything it says is true of the code in this repository.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { PicksyMark } from '@/components/icons';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What Picksy keeps, for how long, and what it never asks for.',
};

export default function PrivacyPage() {
  return (
    <>
      <header className="bar">
        <div className="wrap row" style={{ justifyContent: 'space-between' }}>
          <Link className="mark" href="/">
            <PicksyMark size={28} /> picksy
          </Link>
          <Link className="btn btn-quiet" href="/new">
            Ask people
          </Link>
        </div>
      </header>

      <main className="wrap prose">
        <h1>Privacy</h1>

        <p>
          <b>No account, ever.</b> Picksy never asks for your name, your number
          or your email, and there is nothing to sign up for. The person asking
          and the people answering are all anonymous to us.
        </p>

        <p>
          <b>Your photos are public to anyone with the link.</b> When you add a
          photograph it is stored at a long, unguessable web address. We do not
          list it anywhere and it will not turn up in a search, but anybody who
          has that address can open the picture directly, exactly as anybody
          you forward the link to can see the options. Treat a Picksy link the
          way you would treat a photo you have sent to a group: once it is out,
          it is out. Do not put anything in a photograph that you would mind a
          stranger seeing.
        </p>

        <p>
          <b>Votes are tied to a browser, not a person.</b> The first time you
          vote, Picksy sets one cookie holding a random id. That is how it knows
          to move your vote rather than add a second one when you change your
          mind. It holds nothing else, it is not shared with anyone, and
          clearing your cookies makes you a new voter. A name on a vote is
          whatever the voter typed, which can be anything at all.
        </p>

        <p>
          <b>Nothing is logged beyond timings.</b> We keep what any web server
          keeps — that a request happened, when, and how long it took — and we
          use it to stop one person flooding the service. Photographs, voice
          recordings and the words people type are not written to any log.
          Voice recordings are transcribed and then dropped; the audio is never
          stored.
        </p>

        <p>
          <b>Everything is deleted after 30 days.</b> A session, its photos and
          its votes expire 30 days after it was created, and the photographs
          are swept from storage with them. The person who made a session can
          delete it at once from the link they created, which removes the votes
          and the photographs straight away.
        </p>

        <p className="small muted">
          Questions, or something you want removed sooner? Delete the session
          from its own link. That is the fastest route, and it does not depend
          on us.
        </p>

        <p>
          <Link href="/">← Back to Picksy</Link>
        </p>
      </main>
    </>
  );
}
