import type { ReactNode } from 'react';
import { PrismLight } from '@/components/prism/PrismLight';
import type { Angles } from '@/lib/prism/stage';

/** The opening of every public page after the home page. */
export function PageHeader({
  title,
  ghost,
  above,
  rest,
  children,
}: {
  title: string;
  /** One word set very large behind the title. */
  ghost: string;
  /** A back link or a badge over the title. */
  above?: ReactNode;
  /** How the prism stands here, so each page bends the light its own way. */
  rest?: Angles;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-text">
      <PrismLight
        words={title}
        rest={rest}
        at={{ x: 0.8, y: 0.5, size: 1.1, most: 0.34 }}
        atNarrow={{ x: 0.42, y: 0.8, size: 0.5, most: 0.62 }}
        className="px-4 pb-64 pt-10 sm:min-h-[400px] sm:px-8 sm:pb-16 sm:pt-20"
      >
        <span
          aria-hidden="true"
          data-behind-glass
          className="ghost-word absolute -right-[2vw] top-6 -z-10 text-[27vw] text-[var(--ghost)]"
        >
          {ghost}
        </span>
        <div className="relative mx-auto max-w-[1320px]">
          {above && <div className="mb-6">{above}</div>}
          <h1 className="display max-w-[13ch] text-[clamp(2.75rem,7.4vw,7rem)] text-text">
            {title.split(' ').map((word, i) => (
              <span key={i}>
                <span className="rise-mask" data-behind-glass>
                  <span className="rise" style={{ animationDelay: `${i * 45}ms` }}>
                    {word}
                  </span>
                </span>{' '}
              </span>
            ))}
          </h1>
          {children && (
            <div className="mt-6 max-w-[46ch] text-lg leading-snug text-text">{children}</div>
          )}
        </div>
      </PrismLight>
    </header>
  );
}
