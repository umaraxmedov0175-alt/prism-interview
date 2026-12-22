import type { ReactNode } from 'react';

/** The opening of every public page after the home page. */
export function PageHeader({
  title,
  ghost,
  children,
}: {
  title: ReactNode;
  /** One word set very large behind the title. */
  ghost: string;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden border-b border-text px-4 pb-10 pt-16 sm:px-8 sm:pb-14 sm:pt-28">
      <span
        aria-hidden="true"
        className="ghost-word absolute -right-[2vw] top-6 text-[27vw] text-[var(--ghost)]"
      >
        {ghost}
      </span>
      <div className="relative mx-auto max-w-[1320px]">
        <h1 className="display max-w-[16ch] text-[clamp(2.75rem,8vw,7.5rem)] text-text">{title}</h1>
        {children && (
          <div className="mt-6 max-w-[54ch] text-lg leading-snug text-text">{children}</div>
        )}
      </div>
    </header>
  );
}
