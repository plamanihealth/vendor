import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { APP_NAME, DEVELOPER_NAME, SITE_LINKS, SITE_URL } from '@/config/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${APP_NAME} — Smart B2B Vendor Directory & Live Caller ID`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    'Dedicated B2B contact directory, live Caller ID overlay, and call follow-up notes for manufacturing vendors, suppliers, and shop owners.',
  applicationName: APP_NAME,
  authors: [{ name: DEVELOPER_NAME, url: SITE_LINKS.home }],
  alternates: {
    canonical: SITE_LINKS.home,
  },
  icons: {
    icon: '/logo-pi.png',
    apple: '/logo-pi.png',
  },
  openGraph: {
    type: 'website',
    url: SITE_LINKS.home,
    siteName: APP_NAME,
    title: `${APP_NAME} — Smart B2B Vendor Directory & Live Caller ID`,
    description:
      'Keep manufacturing vendors separate from your personal phonebook with live Caller ID, service tags, and call follow-up notes.',
    images: [
      {
        url: '/logo-pi.png',
        width: 512,
        height: 512,
        alt: `${APP_NAME} logo`,
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: `${APP_NAME} — Smart B2B Vendor Directory & Live Caller ID`,
    description:
      'Dedicated B2B vendor directory and live Caller ID built for manufacturing suppliers and buyers.',
    images: ['/logo-pi.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
