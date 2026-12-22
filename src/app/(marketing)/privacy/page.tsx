import { PageHeader } from '@/components/marketing/PageHeader';

export const metadata = {
  title: 'Privacy Policy',
};

const SECTIONS = [
  {
    heading: 'What we store',
    body: 'If you create an account, we store your email address, a scrambled copy of your password that we cannot read, and the setup answers you save: target role, level, target companies, and interview date. We also count how many AI requests you make each day so that we can apply limits.',
  },
  {
    heading: 'Your practice data',
    body: 'Your newest 50 interviews and reports, and your stories, plans, and saved questions, are kept in this browser. When you are signed in, they are also saved to your account, so you can see them on other devices. Only you can read them there through the app. Other people who use the same browser profile may be able to see the browser copy.',
  },
  {
    heading: 'What AI providers receive',
    body: 'When AI practice is on, we send your answers, target role, company, and any job description you paste to our AI provider, Groq or Google Gemini, to write interviewer replies and feedback. Please leave out confidential information.',
  },
  {
    heading: 'Microphone and camera',
    body: 'If you use the microphone, your browser turns speech into text. Some browsers, including Chrome, send the audio to their own servers to do this. We receive only the text. The camera is a preview for you: video is never recorded, uploaded, or scored.',
  },
  {
    heading: 'Your choices',
    body: 'In Settings you can export your practice data, delete it, or delete your whole account. Deleting your account also deletes your setup answers and saved practice data.',
  },
];

export default function PrivacyPage() {
  return (
    <>
      {/* TODO: Replace with lawyer-reviewed privacy policy before public launch */}
      <PageHeader title="Privacy Policy" ghost="Yours" rest={{ x: 0.05, y: -0.05, z: -0.02 }} />
      <div className="mx-auto max-w-[1384px] px-4 py-10 sm:px-8">
        {SECTIONS.map((section) => (
          <section
            key={section.heading}
            className="grid gap-x-10 gap-y-2 border-t border-border py-7 first:border-0 lg:grid-cols-12"
          >
            <h2 className="text-2xl font-semibold leading-tight text-text lg:col-span-4">
              {section.heading}
            </h2>
            <p className="max-w-[64ch] text-[17px] leading-relaxed text-text lg:col-span-8">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
