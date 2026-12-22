import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PUBLIC_QUESTIONS } from '@/lib/content/catalog';
import { Button } from '@/components/ui/button';
import { trackColor } from '@/lib/content/track-colors';

export function generateStaticParams() {
  return PUBLIC_QUESTIONS.map((q) => ({ slug: q.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const q = PUBLIC_QUESTIONS.find((item) => item.slug === slug);
  if (!q) return { title: 'Question Not Found' };
  return {
    title: q.text,
    description: q.whyAsked,
  };
}

export default async function PublicQuestionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const q = PUBLIC_QUESTIONS.find((item) => item.slug === slug);
  if (!q) notFound();

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: q.text,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${q.whyAsked} Strong answers cover: ${q.strongAnswerPoints.join('; ')}.`,
        },
      },
    ],
  };

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <header
        className="on-colour px-4 pb-12 pt-6 sm:px-8 sm:pb-16"
        style={{
          backgroundColor: trackColor(q.trackSlug),
          color: ['system-design', 'consulting'].includes(q.trackSlug) ? '#ffffff' : '#111113',
        }}
      >
        <div className="mx-auto max-w-[1320px]">
          <Link
            href="/questions"
            className="inline-flex h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All questions
          </Link>
          <h1 className="voice mt-8 max-w-[24ch] text-[clamp(2.25rem,6vw,5.5rem)] font-normal leading-[1.02] sm:mt-16">
            {q.text}
          </h1>
          <p className="mt-8 text-lg font-semibold">
            {q.trackName}, {q.category.toLowerCase()}, {q.difficulty}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-[1384px] px-4 py-12 sm:px-8 sm:py-16">
        <p className="max-w-[40ch] text-2xl font-semibold leading-tight">{q.whyAsked}</p>
        <div className="mt-12 grid gap-12 md:grid-cols-2">
          {(
            [
              ['What a strong answer covers', q.strongAnswerPoints],
              ['Common mistakes', q.commonMistakes],
            ] as const
          ).map(([title, points]) => (
            <section key={title}>
              <h2 className="text-2xl font-semibold">{title}</h2>
              <ul className="mt-3 border-b border-border">
                {points.map((point) => (
                  <li key={point} className="border-t border-border py-4 text-lg leading-snug">
                    {point}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Button size="lg" className="mt-12" asChild>
          <Link href={`/app/drills?questionId=${encodeURIComponent(q.id)}`}>
            Practice this question
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
