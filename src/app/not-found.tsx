import type { Metadata } from 'next';
import Link from 'next/link';
import { LightPage } from '@/components/prism/LightPage';
import { Button } from '@/components/ui/button';
import { STRAIGHT_THROUGH } from '@/lib/prism/stage';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <LightPage words="This page is not here" rest={STRAIGHT_THROUGH}>
      <div className="border border-text bg-surface p-6 sm:p-8">
        <p className="figure text-text-muted">404</p>
        <h1 className="display mt-2 text-5xl text-text">This page is not here.</h1>
        <p className="mt-4 text-lg leading-snug text-text">
          The light goes straight through. Turn the prism, or go back.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button size="lg" asChild>
            <Link href="/">Go home</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/questions">See questions</Link>
          </Button>
        </div>
      </div>
    </LightPage>
  );
}
