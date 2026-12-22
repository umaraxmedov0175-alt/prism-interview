import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LEARN_GUIDES } from '@/lib/content/catalog';
import { PageHeader } from '@/components/marketing/PageHeader';
import { Button } from '@/components/ui/button';

export function generateStaticParams() {
  return LEARN_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = LEARN_GUIDES.find((g) => g.slug === slug);
  if (!guide) return { title: 'Guide Not Found' };
  return { title: guide.title, description: guide.summary };
}

export default async function LearnGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = LEARN_GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();

  return (
    <article>
      <PageHeader
        title={guide.title}
        ghost="Read"
        rest={{ x: 0.12, y: -0.34, z: 0.03 }}
        above={
          <Link
            href="/learn"
            className="inline-flex h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All guides
          </Link>
        }
      >
        <p>{guide.summary}</p>
        <p className="mt-3 text-text-muted">{guide.readTime}</p>
      </PageHeader>
      <div className="mx-auto max-w-[1384px] px-4 pb-20 pt-4 sm:px-8">
        {guide.sections.map((sec) => (
          <section
            key={sec.heading}
            className="grid gap-x-10 gap-y-3 border-b border-border py-9 lg:grid-cols-12"
          >
            <h2 className="text-3xl font-semibold leading-tight lg:col-span-5">{sec.heading}</h2>
            <p className="max-w-[56ch] text-xl leading-snug lg:col-span-7">{sec.body}</p>
          </section>
        ))}
        <Button size="lg" className="mt-10" asChild>
          <Link href={`/app/drills?questionId=${encodeURIComponent(guide.linkedQuestionId)}`}>
            Practice this in a drill
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
