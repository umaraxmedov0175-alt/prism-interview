import Link from 'next/link';
import { Check } from 'lucide-react';
import { PageHeader } from '@/components/marketing/PageHeader';
import { Button } from '@/components/ui/button';
import { DAILY_AI_LIMITS } from '@/lib/ai/limits';

export const metadata = {
  title: 'Pricing',
  description: 'Prism: Interview is free to use.',
};

const FEATURES = [
  'All interview tracks, including coding, whiteboard, and case rooms',
  'Feedback reports with rubric scores and retry drills',
  'Story Bank and day-by-day Interview Plan',
  'Full public question bank',
];

export default function PricingPage() {
  return (
    <>
      <PageHeader title="It is free." ghost="$0" rest={{ x: 0.1, y: -0.22, z: 0.02 }}>
        <p>There are no paid plans, and we do not ask for a card.</p>
      </PageHeader>
      <div className="mx-auto grid max-w-[1384px] gap-12 px-4 py-14 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="text-2xl font-semibold">What you get</h2>
          <ul className="mt-4 border-b border-border">
            {FEATURES.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-3 border-t border-border py-4 text-xl leading-snug"
              >
                <Check className="mt-1 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-5 lg:col-span-4 lg:col-start-9">
          <h2 className="text-2xl font-semibold">The one limit</h2>
          <p className="text-lg leading-snug">
            To keep it free for everyone, AI use stops at {DAILY_AI_LIMITS.report} reports and{' '}
            {DAILY_AI_LIMITS.drill} drills a day.
          </p>
          <Button size="lg" asChild>
            <Link href="/app/practice/new">Start a mock interview</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
