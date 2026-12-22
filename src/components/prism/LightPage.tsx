import type { ReactNode } from 'react';
import type { Angles } from '@/lib/prism/stage';
import { PrismLight } from './PrismLight';

/** A whole page lit by one prism, with its content standing in the light. */
export function LightPage({
  words,
  values,
  rest,
  children,
}: {
  words: string;
  values?: number[];
  rest?: Angles;
  children: ReactNode;
}) {
  return (
    <PrismLight
      words={words}
      values={values}
      rest={rest}
      at={{ x: 0.27, y: 0.44, size: 0.82, most: 0.46 }}
      atNarrow={{ x: 0.36, y: 0.16, size: 0.36, most: 0.76 }}
      className="grid min-h-screen lg:grid-cols-2"
    >
      <main className="relative mx-auto flex w-full max-w-md flex-col justify-end px-4 pb-10 pt-[34vh] sm:justify-center sm:py-12 lg:col-start-2">
        {children}
      </main>
    </PrismLight>
  );
}
