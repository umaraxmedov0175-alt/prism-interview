import type { Metadata } from 'next';
import { Archivo, JetBrains_Mono, Newsreader } from 'next/font/google';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import './globals.css';

// One family for the whole interface. The width axis sets the extra-wide background words.
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

// Used only for words that somebody says: questions, answers and quotes.
const newsreader = Newsreader({
  subsets: ['latin'],
  style: 'italic',
  variable: '--font-newsreader',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: 'Prism: Interview — Practice the exact interview you are about to face',
    template: '%s | Prism: Interview',
  },
  description:
    'Honest AI interview practice with realistic voice & text follow-ups, published rubrics, delivery analytics, and role-specific technical rounds.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-bg text-text antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <CookieBanner />
        </ThemeProvider>
      </body>
    </html>
  );
}
