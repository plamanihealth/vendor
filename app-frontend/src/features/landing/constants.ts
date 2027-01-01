export interface AppScreenshot {
  src: string;
  alt: string;
  label: string;
}

export interface OnboardingStep {
  number: string;
  title: string;
  description: string;
}

export const CAROUSEL_AUTO_ADVANCE_MS = 3500;
export const CAROUSEL_SWIPE_THRESHOLD_PX = 36;

export const HERO_FEATURE_PILLS = [
  { id: 'caller-id', label: 'Live Caller ID' },
  { id: 'call-notes', label: 'Call Notes' },
  { id: 'follow-ups', label: 'Follow-Up Reminders' },
] as const;

/**
 * Ordered Android app screenshots shown in the hero phone carousel.
 * Sign-in (1.jpeg) and permission (2.jpeg) screens are intentionally excluded.
 */
export const APP_SCREENSHOTS: ReadonlyArray<AppScreenshot> = [
  {
    src: '/screenshot/3.jpeg',
    alt: 'Plamani Android app showing recent business calls and missed call count',
    label: 'Recent calls',
  },
  {
    src: '/screenshot/4.jpeg',
    alt: 'Plamani Android app showing a separate alphabetical B2B contacts directory with memory tags',
    label: 'B2B contacts',
  },
  {
    src: '/screenshot/5.jpeg',
    alt: 'Plamani Android app showing the Add New Contact modal with a private memory tag',
    label: 'Add business contact',
  },
  {
    src: '/screenshot/6.jpeg',
    alt: 'Plamani Android app showing active overdue and today follow-up reminders',
    label: 'Follow-up reminders',
  },
  {
    src: '/screenshot/7.jpeg',
    alt: 'Plamani Android app showing a contact detail screen with call timeline and notes',
    label: 'Profile with call timeline and notes',
  },
  {
    src: '/screenshot/8.jpeg',
    alt: 'Plamani Android app showing the Add Note modal with a follow-up date option',
    label: 'Add call note',
  },
];

export const DIRECTORY_CATEGORIES: ReadonlyArray<string> = [
  'Suppliers',
  'Buyers',
  'Transporters',
  'Contractors',
  'Distributors',
];

export const ONBOARDING_STEPS: ReadonlyArray<OnboardingStep> = [
  {
    number: '01',
    title: 'Save your B2B contacts',
    description:
      'Add names, phone numbers, and private memory tags — kept separate from your personal phonebook.',
  },
  {
    number: '02',
    title: 'Identify calls instantly',
    description:
      'See who is calling, their memory tag, and your latest note right before you pick up.',
  },
  {
    number: '03',
    title: 'Log notes & follow-ups',
    description:
      'Attach call notes, set dated reminders, and check overdue callbacks so nothing slips through.',
  },
];
