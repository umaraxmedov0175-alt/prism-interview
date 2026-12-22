import Image from 'next/image';
import Link from 'next/link';

export function Founder({ as: Heading = 'h2', link = true }: { as?: 'h1' | 'h2'; link?: boolean }) {
  return (
    <section className="relative overflow-hidden px-4 py-20 sm:px-8 sm:py-28">
      <span
        aria-hidden="true"
        className="ghost-word absolute -left-[2vw] top-10 text-[34vw] text-[var(--ghost)]"
      >
        Umar
      </span>
      <div className="relative mx-auto grid max-w-[1320px] items-end gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:order-2 lg:col-span-5">
          <Image
            src="/images/umar.jpg"
            alt="Portrait of Umar, who builds Prism"
            width={900}
            height={1100}
            sizes="(min-width: 1024px) 40vw, 92vw"
            className="h-auto w-full max-w-[520px]"
          />
          <div aria-hidden="true" className="h-3 max-w-[520px] bg-[image:var(--spectrum)]" />
        </div>
        <div className="space-y-6 lg:col-span-7 lg:pb-6">
          <Heading className="display text-[clamp(2.75rem,7vw,6.5rem)] text-text">
            Umar builds Prism.
          </Heading>
          <p className="max-w-[46ch] text-lg leading-snug text-text">
            Prism follows one rule: it trains you before the interview and never during it. That is
            why there is no live copilot, no hidden overlay, and no scripted answer to memorize.
          </p>
          {link && (
            <Link
              href="/about"
              className="inline-flex h-11 items-center font-semibold text-text underline decoration-2 underline-offset-4"
            >
              Read what Prism will not do
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
