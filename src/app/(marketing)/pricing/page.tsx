import Link from 'next/link';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
    <div className="mx-auto max-w-[800px] px-4 py-16 sm:px-6 sm:py-24">
      <div className="mb-10 space-y-3">
        <h1 className="text-3xl font-semibold text-text sm:text-4xl">Pricing</h1>
        <p className="text-text-muted">
          Prism: Interview is free. There are no paid plans and we do not ask for a card.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Free</CardTitle>
          <span className="pt-2 font-mono text-3xl font-semibold text-text">$0</span>
        </CardHeader>
        <CardContent className="space-y-5">
          <ul className="space-y-2.5 text-sm text-text-muted">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-text-muted">
            To keep it free for everyone, AI use is limited to {DAILY_AI_LIMITS.report} reports and{' '}
            {DAILY_AI_LIMITS.drill} drills a day.
          </p>
          <Button asChild>
            <Link href="/app/practice/new">Start a mock interview</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
