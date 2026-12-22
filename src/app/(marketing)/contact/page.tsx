import { PageHeader } from '@/components/marketing/PageHeader';

export const metadata = {
  title: 'Contact',
};

export default function ContactPage() {
  return (
    <PageHeader title="Tell us what to fix." ghost="Write">
      <p>Questions, feedback, or a group that wants to practice together? Write to us.</p>
      <a
        href="mailto:support@prisminterview.com"
        className="mt-6 inline-block break-all text-2xl font-semibold underline decoration-2 underline-offset-[6px] sm:text-3xl"
      >
        support@prisminterview.com
      </a>
    </PageHeader>
  );
}
