'use client';

import Link from 'next/link';
import { LightPage } from '@/components/prism/LightPage';
import { Button } from '@/components/ui/button';
import { STRAIGHT_THROUGH } from '@/lib/prism/stage';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <LightPage words="Something went wrong" rest={STRAIGHT_THROUGH}>
      <div className="border border-text bg-surface p-6 sm:p-8">
        <h1 className="display text-5xl text-text">Something went wrong.</h1>
        <p className="mt-4 text-lg leading-snug text-text">
          This page could not be shown. Your saved practice is not affected.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button size="lg" onClick={reset}>
            Try again
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </div>
    </LightPage>
  );
}
