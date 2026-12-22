export const metadata = {
  title: 'Privacy Policy',
};

const SECTIONS = [
  {
    heading: 'What we store',
    body: 'If you create an account, we store your email address and the setup answers you save: target role, level, target companies, and interview date. We also count how many AI requests you make each day so that we can apply limits.',
  },
  {
    heading: 'What stays in your browser',
    body: 'Your interviews, transcripts, reports, stories, and plans are stored in this browser. Other people who use the same browser profile may be able to see them. Clearing your browser data removes them.',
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
    body: 'You can export your practice data or delete it from this browser in Settings. To delete your account and the setup answers saved with it, use the address on our contact page.',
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
