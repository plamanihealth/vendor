import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Database,
  Mail,
  MessageSquareText,
  PhoneCall,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { GooglePlayButton } from '@/components/GooglePlayButton';
import { PlamaniLogo } from '@/components/PlamaniLogo';
import { APP_NAME, ROUTES, SITE_LINKS, SUPPORT_MAILTO } from '@/config/site';

export const metadata: Metadata = {
  alternates: {
    canonical: SITE_LINKS.home,
  },
  openGraph: {
    url: SITE_LINKS.home,
  },
};

const FEATURES = [
  {
    icon: PhoneCall,
    title: 'Instant B2B Caller ID Overlay',
    description:
      'See vendor name, company, services or products supplied, and your last call note right on your screen during incoming and outgoing calls.',
  },
  {
    icon: Building2,
    title: 'Separate Vendor Directory',
    description:
      'Keep manufacturing suppliers, machinists, and material partners organized by company, service tags, and memory notes without cluttering personal contacts.',
  },
  {
    icon: ClipboardList,
    title: 'Call History & Follow-Up Notes',
    description:
      'Log call outcomes automatically or manually and attach quick follow-up notes per vendor in a clean chronological timeline.',
  },
  {
    icon: Share2,
    title: 'One-Tap WhatsApp, Call & Shareable Vendor Cards',
    description:
      'Reach vendors on phone or WhatsApp or share formatted vendor cards in one tap, backed by offline-first local storage and cloud sync.',
  },
] as const;

const STEPS = [
  {
    step: '01',
    title: 'Sign In with Google & Add Suppliers',
    description:
      'Sign in once to create your private workspace and add vendors with company names, service tags, and quick memory notes.',
  },
  {
    step: '02',
    title: 'Identify Business Calls Automatically',
    description:
      'Enable Caller ID & Display over other apps so Plamani Vendor surfaces vendor identity and your latest note the moment a call rings.',
  },
  {
    step: '03',
    title: 'Track Quotes & Sync Across Devices',
    description:
      'Works seamlessly offline in local SQLite on factory floors and syncs encrypted backups securely when connected.',
  },
] as const;

export default function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#011646] via-[#041d5c] to-[#082975] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-sky-200">
              <ShieldCheck className="h-4 w-4 text-sky-300" />
              <span>Built for Manufacturing Teams, Suppliers &amp; Shop Owners</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Keep B2B Vendor Calls &amp; Contacts Separate from Your Personal Phonebook.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              <strong>{APP_NAME}</strong> is a dedicated B2B vendor directory and live
              Caller ID app for Android. Know which supplier is calling, see what they
              supply, and review your last follow-up note before you even answer.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <GooglePlayButton />
              <a
                href={SUPPORT_MAILTO}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              >
                <Mail className="h-4 w-4" />
                <span>Contact Support</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Offline-first SQLite speed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Zero ads or tracking SDKs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300" />
                Encrypted HTTPS sync
              </span>
            </div>
          </div>

          {/* Native Caller ID Preview Mockup */}
          <div className="lg:col-span-5">
            <div className="mx-auto max-w-md rounded-2xl border border-slate-700/80 bg-[#0F172A] shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between rounded-t-2xl bg-[#011646] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <PlamaniLogo size={26} />
                  <span className="text-sm font-bold text-white">Plamani</span>
                  <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Incoming Call
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-400">Live Card</span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0A66C2] text-base font-bold text-white">
                    RK
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-bold text-white">Rahul Kumar</p>
                    <p className="text-sm font-medium text-[#38BDF8]">
                      Apex Precision Works • CNC Machining, Anodizing
                    </p>
                    <p className="mt-1 text-xs text-slate-300">+91 98110 42190</p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#1E293B] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <MessageSquareText className="h-3.5 w-3.5 text-sky-400" />
                    <span>Last Note • Yesterday</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-200">
                    &ldquo;Confirmed SS304 batch lead time 4 days — follow up on PO
                    #1042.&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0A66C2]">
            Core Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#011646] sm:text-3xl">
            Everything You Need to Manage Supplier Calls
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Designed around fast call identification on the shop floor, clean supplier
            context, and reliable offline-first sync.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#0A66C2]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0A66C2]">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#011646] sm:text-3xl">
              Up and Running in Three Steps
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#011646] text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy & Architecture Trust Strip */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-blue-100 bg-blue-50/70 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A66C2]">
              <Database className="h-4 w-4" />
              <span>Privacy-First B2B Architecture</span>
            </div>
            <h2 className="text-xl font-bold text-[#011646]">
              Transparent Permissions &amp; Full Data Control
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Your personal phonebook stays local on your device and is never uploaded in
              bulk. Review our{' '}
              <Link href={ROUTES.privacy} className="font-semibold text-[#0A66C2] underline">
                Privacy Policy
              </Link>
              ,{' '}
              <Link href={ROUTES.terms} className="font-semibold text-[#0A66C2] underline">
                Terms of Service
              </Link>
              , and{' '}
              <Link
                href={ROUTES.deleteAccount}
                className="font-semibold text-[#0A66C2] underline"
              >
                Account Deletion Guide
              </Link>
              .
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <GooglePlayButton size="sm" />
            <Link
              href={ROUTES.privacy}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100"
            >
              Read Privacy Policy
            </Link>
            <Link
              href={ROUTES.deleteAccount}
              className="rounded-xl bg-[#011646] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#082468]"
            >
              Data Deletion Info
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
