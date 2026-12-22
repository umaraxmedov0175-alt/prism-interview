'use client';

import { RotateCcw } from 'lucide-react';
import { PrismLight } from '@/components/prism/PrismLight';
import { STRAIGHT_THROUGH } from '@/lib/prism/stage';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this data. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <Card className="border-danger/40">
      <CardContent className="grid items-center p-0 md:grid-cols-2">
        <div className="p-6 sm:p-8">
          <h2 className="text-2xl font-semibold leading-tight text-text">{title}</h2>
          <p className="mt-2 max-w-md text-text-muted">{description}</p>
          {onRetry && (
            <Button variant="outline" onClick={onRetry} className="mt-5">
              <RotateCcw className="h-4 w-4" />
              Try again
            </Button>
          )}
        </div>
        {/* Light that finds no colour goes straight through. */}
        <PrismLight
          words={title}
          rest={STRAIGHT_THROUGH}
          alive={false}
          className="h-52 bg-surface"
        />
      </CardContent>
    </Card>
  );
}
