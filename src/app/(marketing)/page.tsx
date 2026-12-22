import Link from 'next/link';
import { Founder } from '@/components/marketing/Founder';
import { PrismHero } from '@/components/marketing/PrismHero';
import { TrackJourney, type JourneyTrack } from '@/components/marketing/TrackJourney';
import { MVP_QUESTIONS, MVP_TRACKS } from '@/lib/ai/question-bank';
import { scoreRubric } from '@/lib/ai/grader';

const TRACKS: Array<
  Omit<JourneyTrack, 'question' | 'questionCount'> & { questionId: string; shortText?: string }
> = [
  {
    slug: 'behavioral',
    word: 'Behavioral',
    name: 'Behavioral',
    focus: 'Structure, ownership, conflict, failure, and results you can measure.',
    tool: 'a check for each part of your story',
    questionId: 'beh-2',
    color: 'var(--ray-red)',
    text: '#111113',
  },
  {
    slug: 'general-hr',
    word: 'Hello',
    name: 'General and HR screen',
    focus: 'Your story, your reasons for the role, strengths, weaknesses, and what you ask back.',
    tool: 'a rubric made for first calls',
    questionId: 'hr-1',
    color: 'var(--ray-amber)',
    text: '#111113',
  },
  {
    slug: 'software-engineering',
    word: 'Software',
    name: 'Software engineering',
    focus: 'Data structures, algorithms, debugging, complexity, and code quality.',
    tool: 'a code editor that runs your tests',
    questionId: 'swe-4',
    color: 'var(--ray-green)',
    text: '#111113',
  },
  {
    slug: 'system-design',
    word: 'Systems',
    name: 'System design',
    focus: 'Requirements, estimates, APIs, data models, scaling, and trade-offs.',
    tool: 'a whiteboard the interviewer reads',
    questionId: 'sys-1',
    color: 'var(--ray-blue)',
    text: '#ffffff',
  },
  {
    slug: 'consulting',
    word: 'Cases',
    name: 'Consulting and case',
    focus: 'Profitability, market entry, market sizing, exhibits, and case math.',
    tool: 'exhibits and a calculator',
    questionId: 'con-3',
    shortText: 'Revenue grew 9%, yet operating profit fell by 18%. What went wrong, and what now?',
    color: 'var(--ray-violet)',
    text: '#ffffff',
  },
];

function journey(): JourneyTrack[] {
  return TRACKS.map(({ questionId, shortText, ...track }) => {
    const question = MVP_QUESTIONS.find((q) => q.id === questionId);
    if (!question) throw new Error(`Unknown question: ${questionId}`);
    return {
      ...track,
      question: { id: question.id, text: shortText ?? question.text },
      questionCount: MVP_QUESTIONS.filter((q) => q.trackSlug === track.slug).length,
    };
  });
}

const SAMPLE_SCORES = [
  { score: 4, note: '“I led the query-plan rewrite for the checkout service.”' },
  { score: 5, note: '“…from 420 ms to 115 ms over three weeks.”' },
  { score: 3, note: '“We rolled out the index change during the Tuesday deploy.”' },
  { score: 4, note: '“Checkout speed was the reason I was hired.”' },
  { score: 2, note: 'Nothing about what would change next time.' },
  { score: 4, note: 'One minute 50 seconds, with one detour.' },
];
const RAYS = ['red', 'amber', 'green', 'blue', 'violet'];

const FAQS = [
  {
    q: 'Can I use Prism during a real interview?',
    a: 'No. Prism has no stealth overlay and no hidden answer helper. It is only for practice before you walk in.',
  },
  {
    q: 'Will it write answers for me to memorize?',
    a: 'No. It builds an outline from facts you actually said and marks the details that you still need to supply.',
  },
  {
    q: 'How does it measure the way I speak?',
    a: 'Plain code counts words per minute, fillers, hedging, and I against we in your transcript. No AI guesses these numbers, and your accent is never scored.',
  },
  {
    q: 'What does it cost?',
    a: 'Nothing. There are no paid plans, and we do not ask for a card.',
  },
];

function Mark({ children, note, color }: { children: string; note: string; color: string }) {
  return (
    <span className="relative inline-block whitespace-nowrap pb-7 leading-none">
      <span className="border-b-4 sm:border-b-[6px]" style={{ borderColor: `var(--ray-${color})` }}>
        {children}
      </span>
      <span className="absolute bottom-0 left-0 font-sans text-[13px] font-semibold not-italic leading-none tracking-normal">
        {note}
      </span>
    </span>
  );
}

export default function HomePage() {
  const rubric = MVP_TRACKS.find((t) => t.slug === 'behavioral')!.rubric;
  const sample = rubric.map((dim, i) => ({
    dimension: dim.name,
    weight: dim.weight,
    score: SAMPLE_SCORES[i].score,
    evidenceQuote: SAMPLE_SCORES[i].note,
  }));
  const { overallScore } = scoreRubric(sample);

  return (
    <div className="bg-bg text-text">
      <PrismHero />

      <section id="tracks" aria-labelledby="tracks-title" className="relative">
        <h2 id="tracks-title" className="sr-only">
          Interview tracks
        </h2>
        <TrackJourney tracks={journey()} />
      </section>

      <section
        id="how-it-works"
        className="relative bg-[#111113] px-4 py-20 text-[#f3f3f0] sm:px-8 sm:py-32"
      >
        <div className="mx-auto max-w-[1320px]">
          <h2 className="display text-[clamp(3rem,10vw,9.5rem)]">It pushes back.</h2>

          <div className="mt-12 grid gap-y-12 sm:mt-20 lg:grid-cols-12">
            <div className="lg:col-span-10">
              <p className="mb-3 text-[15px] text-[#a5a5ab]">You say</p>
              <p className="voice text-[clamp(1.75rem,4.2vw,3.9rem)] leading-[1.1]">
                “
                <Mark note="Who?" color="amber">
                  We
                </Mark>{' '}
                <Mark note="Hedging" color="green">
                  kind of
                </Mark>{' '}
                improved checkout, and it got{' '}
                <Mark note="By how much?" color="red">
                  a lot faster
                </Mark>
                .”
              </p>
            </div>
            <div className="lg:col-span-9 lg:col-start-4">
              <p className="mb-3 text-[15px] text-[#a5a5ab]">Prism asks</p>
              <p className="voice text-[clamp(1.75rem,4.2vw,3.9rem)] leading-[1.05]">
                “What did you do yourself, and how much faster did it get?”
              </p>
            </div>
          </div>

          <ol className="mt-20 grid gap-8 border-t border-[#55555b] pt-8 sm:mt-28 md:grid-cols-3">
            {[
              [
                'Set up the round',
                'Pick the track, level, and format. Paste the job description to get questions that fit it.',
              ],
              [
                'Answer out loud or in text',
                'The interviewer follows up when your part or your numbers are missing.',
              ],
              [
                'Fix one thing',
                'Your report ranks the top fixes. Each one opens a short drill on that question.',
              ],
            ].map(([title, body]) => (
              <li key={title}>
                <h3 className="text-xl">{title}</h3>
                <p className="mt-2 max-w-[38ch] text-[#c9c9cd]">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="sample-report" className="py-20 sm:py-32">
        <div className="mx-auto flex max-w-[1384px] flex-wrap items-end justify-between gap-8 px-4 sm:px-8">
          <div>
            <h2 className="display max-w-[11ch] text-[clamp(2.75rem,7vw,6.5rem)]">
              Every score shows its evidence.
            </h2>
            <p className="mt-6 max-w-[50ch] text-lg leading-snug">
              Each line of the rubric points to something you said. This is a sample report for a
              behavioral round.
            </p>
          </div>
          <p className="figure text-[clamp(7rem,20vw,19rem)] leading-[0.75]">
            {overallScore}
            <span className="ml-2 text-xl tracking-normal">out of 100</span>
          </p>
        </div>

        <ul className="mt-14 sm:mt-20">
          {sample.map((row, i) => (
            <li key={row.dimension} className="border-t border-border last:border-b">
              <div className="mx-auto grid max-w-[1384px] gap-x-10 gap-y-3 px-4 py-5 sm:px-8 lg:grid-cols-12 lg:items-center">
                <p className="text-lg font-semibold leading-tight lg:col-span-3">
                  {row.dimension}{' '}
                  <span className="text-[15px] font-normal text-text-muted">{row.weight}%</span>
                </p>
                <div className="flex items-center gap-4 lg:col-span-5">
                  <div className="h-9 flex-1">
                    <div
                      className="h-full"
                      style={{
                        width: `${row.score * 20}%`,
                        backgroundColor: `var(--ray-${RAYS[i % RAYS.length]})`,
                      }}
                    />
                  </div>
                  <span className="figure text-xl">{row.score}/5</span>
                </div>
                <p className="voice text-xl leading-tight lg:col-span-4">{row.evidenceQuote}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="border-t border-text">
        <Founder />
      </div>

      <section className="border-t border-text px-4 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto grid max-w-[1320px] gap-10 lg:grid-cols-12">
          <h2 className="display text-[clamp(2.75rem,5vw,4.75rem)] lg:col-span-4">
            Fair questions
          </h2>
          <dl className="lg:col-span-8">
            {FAQS.map((faq) => (
              <div key={faq.q} className="border-t border-border py-6 first:border-0 first:pt-1">
                <dt className="text-2xl font-semibold leading-tight">{faq.q}</dt>
                <dd className="mt-2 max-w-[62ch] text-lg leading-snug text-text-muted">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="on-colour bg-[var(--ray-amber)] px-4 py-20 text-[#111113] sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="display text-[clamp(3rem,11.5vw,11rem)]">Say it badly here first.</h2>
          <Link
            href="/app/practice/new"
            className="ray-button mt-10 inline-flex h-16 items-center bg-[#111113] px-8 text-xl font-semibold text-white"
          >
            Start a mock interview
          </Link>
        </div>
      </section>
    </div>
  );
}
