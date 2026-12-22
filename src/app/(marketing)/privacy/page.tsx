export const metadata = {
  title: 'Privacy Policy',
};

const SECTIONS = [
  {
    heading: 'What we store',
    body: 'If you create an account, we store your email address and the setup answers you save: target role, level, target companies, and interview date. We also count how many AI requests you make each day so that we can apply limits.',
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
    <div className="mx-auto max-w-[800px] space-y-6 px-4 py-16 sm:px-6 sm:py-24">
      {/* TODO: Replace with lawyer-reviewed privacy policy before public launch */}
      <h1 className="text-3xl font-semibold text-text">Privacy Policy</h1>
      {SECTIONS.map((section) => (
        <section key={section.heading} className="space-y-1.5">
          <h2 className="text-lg font-semibold text-text">{section.heading}</h2>
          <p className="text-sm leading-relaxed text-text-muted">{section.body}</p>
        </section>
      ))}
    </div>
  );
}
