import type { ReactNode } from 'react';
import { PrismLight } from '@/components/prism/PrismLight';
import { Card, CardContent } from '@/components/ui/card';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  /** Off where the page already has a prism. */
  light?: boolean;
}

const NO_LIGHT = [0, 0, 0, 0, 0];

/** Nothing here yet: the prism waits, and each colour is still a thin line. */
export function EmptyState({ title, description, action, light = true }: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="grid items-center p-0 md:grid-cols-2">
        <div className="p-6 sm:p-8">
          <h2 className="text-2xl font-semibold leading-tight text-text">{title}</h2>
          <p className="mt-2 max-w-md text-text-muted">{description}</p>
          {action && <div className="mt-5">{action}</div>}
        </div>
        {light && (
          <PrismLight words={title} values={NO_LIGHT} alive={false} className="h-52 bg-surface" />
        )}
      </CardContent>
    </Card>
  );
}
