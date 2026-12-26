import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import '@/styles/globals.css';
import { WebVitalsReporter } from '@/components/layout/web-vitals-reporter';
import { copy } from '@/lib/copy/catalog';

export const metadata: Metadata = {
  title: {
    default: copy('brandName'),
    template: `%s | ${copy('brandName')}`,
  },
  description: copy('footerDescription'),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>{children}</Providers>
        <WebVitalsReporter />
      </body>
    </html>
  );
}
