import type { Metadata, Viewport } from 'next';
import { Jersey_10, Nunito } from 'next/font/google';
import type { ReactNode } from 'react';
import { EARLY } from '@/core/i18n/early';
import '@/core/ui/party.css';
import '@/core/ui/app.css';

// Fonts from the design: Jersey 10 for headings and buttons, Nunito 700/800 for small text.
// The CSS variables are used by core/ui/party.css.
const jersey = Jersey_10({ weight: '400', subsets: ['latin'], variable: '--font-jersey', display: 'swap' });
const nunito = Nunito({ weight: ['700', '800'], subsets: ['latin'], variable: '--font-nunito', display: 'swap' });

export const metadata: Metadata = {
  title: 'Fun Bit',
  description: 'Party games for your friends. Join with a code, play on your phone.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2A1248',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${jersey.variable} ${nunito.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: EARLY }} /></head>
      <body>{children}</body>
    </html>
  );
}
