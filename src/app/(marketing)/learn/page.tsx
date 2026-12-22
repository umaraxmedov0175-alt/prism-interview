import Link from 'next/link';
import { PageHeader } from '@/components/marketing/PageHeader';
import { LEARN_GUIDES } from '@/lib/content/catalog';

export const metadata = {
  title: 'Learn Hub',
  description: 'Short, practical interview guides with linked practice drills.',
};

const FILLS = [
  { backgroundColor: 'var(--ray-red)', color: '#111113' },
  { backgroundColor: 'var(--ray-amber)', color: '#111113' },
  { backgroundColor: 'var(--ray-green)', color: '#111113' },
];

export default function LearnHubPage() {
  return (
    <>
      <PageHeader
        title="Read for four minutes, then try it."
        ghost="Learn"
        rest={{ x: 0.08, y: -0.5, z: -0.06 }}
      >
        <p>Short guides. Each one ends in a drill, so you use the idea straight away.</p>
      </PageHeader>
      <div className="on-colour grid lg:grid-cols-3">
        {LEARN_GUIDES.map((guide, i) => (
          <Link
            key={guide.slug}
            href={`/learn/${guide.slug}`}
            className="ray-button flex min-h-[340px] flex-col justify-between gap-10 p-6 sm:p-8 lg:min-h-[520px]"
            style={FILLS[i % FILLS.length]}
          >
            <h2 className="display text-[clamp(2.25rem,3.4vw,3.5rem)]">{guide.title}</h2>
            <span>
              <span className="block max-w-[36ch] text-lg leading-snug">{guide.summary}</span>
              <span className="mt-4 block font-semibold">{guide.readTime}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
