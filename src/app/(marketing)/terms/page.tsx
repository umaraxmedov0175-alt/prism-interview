import { PageHeader } from '@/components/marketing/PageHeader';

export const metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <PageHeader title="Terms of Service" ghost="Terms" rest={{ x: 0.2, y: -0.6, z: -0.04 }}>
      <p>
        {/* TODO: Replace with lawyer-reviewed terms of service before public launch */}
        Prism: Interview is provided exclusively for interview preparation and practice. You retain
        ownership of your stories, resumes, and session transcripts.
      </p>
    </PageHeader>
  );
}
