import Link from 'next/link';
import { t } from '@/lib/language.ts';

/** 410 Gone, as a page rather than an error screen (§11.3). */
export function Expired() {
  return (
    <main className="wrap stack" style={{ paddingBlock: 'var(--s-8)', maxWidth: 480 }}>
      <h1 style={{ fontSize: 'var(--t-24)' }}>{t('err.expired')}</h1>
      <p className="muted">
        Picksy keeps a session for 30 days and then deletes it, photographs and
        all. Whoever shared this will need to ask again.
      </p>
      <p>
        <Link className="btn btn-primary" href="/new">
          {t('cta.primary')}
        </Link>
      </p>
    </main>
  );
}
