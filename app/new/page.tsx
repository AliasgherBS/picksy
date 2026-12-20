/**
 * /new — compose. A static shell around a client-heavy island (§11.1).
 *
 * The shell's whole job is to tell the island where uploads go and whether the
 * assistant is live, both of which are server facts.
 */
import type { Metadata } from 'next';
import { Compose } from './compose';
import { env } from '@/lib/env.ts';

export const metadata: Metadata = {
  title: 'Ask people',
  description: 'Add 2 to 6 photos, say what they are, and send one link.',
  robots: { index: false },
};

export default function NewSessionPage() {
  return <Compose uploadMode={env.blobMode} assistant={env.aiMode === 'fixtures' ? 'fixtures' : 'live'} />;
}
