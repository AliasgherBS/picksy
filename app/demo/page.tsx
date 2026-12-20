/**
 * /demo — the sample session, seeded on demand so the link always works
 * (§W20: "the demo link always works").
 */
import { redirect } from 'next/navigation';
import { DEMO_ID, ensureDemo } from '@/lib/demo.ts';

export const dynamic = 'force-dynamic';

export default async function DemoPage() {
  await ensureDemo();
  redirect(`/s/${DEMO_ID}`);
}
