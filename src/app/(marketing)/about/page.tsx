import { Founder } from '@/components/marketing/Founder';

export const metadata = {
  title: 'About',
};

const REFUSALS = [
  [
    'No live copilot',
    'Prism never listens in on a real interview, and it never shows an answer on a hidden screen.',
  ],
  [
    'No invented stories',
    'Feedback is built from facts you said. When a detail is missing, Prism asks you for it.',
  ],
  [
    'No accent score',
    'Pace, fillers, and hedging are counted by plain code. How you pronounce a word is never graded.',
  ],
];

export default function AboutPage() {
  return (
    <>
      <Founder as="h1" link={false} />
      <section className="bg-[#111113] px-4 py-20 text-[#f3f3f0] sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="display text-[clamp(2.75rem,7vw,6.5rem)]">What Prism will not do</h2>
          <dl className="mt-12">
            {REFUSALS.map(([title, body]) => (
              <div
                key={title}
                className="grid gap-x-10 gap-y-2 border-t border-[#55555b] py-7 lg:grid-cols-12"
              >
                <dt className="text-3xl font-semibold leading-tight tracking-tight lg:col-span-5">
                  {title}
                </dt>
                <dd className="max-w-[54ch] text-lg leading-snug text-[#c9c9cd] lg:col-span-7">
                  {body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
