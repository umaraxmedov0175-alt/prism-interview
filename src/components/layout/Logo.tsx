/** A prism with the spectrum leaving its right face. */
export function LogoMark({ className = 'h-7 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 45 32" className={className} aria-hidden="true">
      <path fill="var(--ray-red)" d="M20 14 45 4v5.2L20 15.2Z" />
      <path fill="var(--ray-amber)" d="M20 15 45 9.2v5.2L20 16Z" />
      <path fill="var(--ray-green)" d="M20 15.8 45 14.4v5.2L20 16.8Z" />
      <path fill="var(--ray-blue)" d="M20 16.6 45 19.6v5.2L20 17.6Z" />
      <path fill="var(--ray-violet)" d="M20 17.4 45 24.8V30L20 18.4Z" />
      <path fill="currentColor" d="M16 2 32 30H0Z" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-text">
      <LogoMark />
      <span className="display text-[26px]">Prism</span>
      <span className="sr-only">Interview</span>
    </span>
  );
}
