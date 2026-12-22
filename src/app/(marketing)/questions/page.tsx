import { PageHeader } from '@/components/marketing/PageHeader';
import { QuestionIndex } from '@/components/marketing/QuestionIndex';
import { PUBLIC_QUESTIONS } from '@/lib/content/catalog';

export const metadata = {
  title: 'Interview Question Bank',
  description:
    'Browse behavioral, HR, software engineering, system design, and case interview questions with rubrics and practice drills.',
};

export default function PublicQuestionsPage() {
  return (
    <>
      <PageHeader
        title="Pick the question you dread."
        ghost="Ask"
        rest={{ x: 0.3, y: -0.5, z: -0.04 }}
      >
        <p>
          Every question shows why interviewers ask it, what a strong answer covers, and a short
          drill to try it.
        </p>
      </PageHeader>
      <QuestionIndex
        questions={PUBLIC_QUESTIONS.map(({ slug, text, trackSlug, trackName, difficulty }) => ({
          slug,
          text,
          trackSlug,
          trackName,
          difficulty,
        }))}
      />
    </>
  );
}
