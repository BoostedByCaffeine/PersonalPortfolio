import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { resolveAssetUrl } from '../src/lib/imageLoader';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const isGitHubPages =
  process.env.GITHUB_PAGES === 'true' || process.env.GITHUB_ACTIONS === 'true';
const rawBasePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').trim();
const normalizedBasePath =
  isGitHubPages && rawBasePath
    ? `/${rawBasePath.replace(/^\/+|\/+$/g, '')}`
    : '';

export const metadata: Metadata = {
  title: 'Dominique Anton E. Valois — BSIT Student, UI/UX Designer & Developer',
  description:
    'Editorial portfolio of Dominique Anton E. Valois, 21-year-old BSIT student at CBSUA–Sipocot and hobbyist developer building full-stack web systems and interactive 3D web experiences.',
  icons: {
    icon: [
      {
        url: resolveAssetUrl('/favicon.svg', normalizedBasePath),
        type: 'image/svg+xml',
      },
    ],
  },
  openGraph: {
    title: 'Dominique Anton E. Valois — BSIT Student, UI/UX Designer & Developer',
    description:
      'Editorial portfolio of Dominique Anton E. Valois, 21-year-old BSIT student at CBSUA–Sipocot and hobbyist developer building full-stack web systems and interactive 3D web experiences.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dominique Anton E. Valois — BSIT Student, UI/UX Designer & Developer',
    description:
      'Editorial portfolio of Dominique Anton E. Valois, 21-year-old BSIT student at CBSUA–Sipocot and hobbyist developer building full-stack web systems and interactive 3D web experiences.',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='av-portfolio-theme';var s=localStorage.getItem(k);var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} scroll-smooth`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&family=Space+Grotesk:wght@400;500;600;700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#FAFAFA] text-[#18181B] dark:bg-[#09090B] dark:text-[#E4E4E7] font-sans antialiased selection:bg-[#09090B] selection:text-white dark:selection:bg-[#FAFAFA] dark:selection:text-[#09090B] overflow-x-clip transition-colors duration-200"
      >
        {children}
      </body>
    </html>
  );
}
