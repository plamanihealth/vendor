export interface MockVendorRow {
  initials: string;
  name: string;
  category: string;
  timeAgo: string;
  tone: 'tint' | 'success' | 'soft';
}

export interface OnboardingStep {
  number: string;
  title: string;
  description: string;
}

export const MOCK_RECENT_VENDORS: ReadonlyArray<MockVendorRow> = [
  {
    initials: 'MT',
    name: 'Mehta Traders',
    category: 'Supply & Logistics',
    timeAgo: '10m',
    tone: 'tint',
  },
  {
    initials: 'VS',
    name: 'Verma Services',
    category: 'Packaging',
    timeAgo: '2h',
    tone: 'success',
  },
  {
    initials: 'KD',
    name: 'Kiran Distributors',
    category: 'Materials',
    timeAgo: '1d',
    tone: 'soft',
  },
];

export const DIRECTORY_CATEGORIES: ReadonlyArray<string> = [
  'Materials',
  'Packaging',
  'Contractors',
];

export const ORDER_PROGRESS_STEPS: ReadonlyArray<{ label: string; isCurrent: boolean }> = [
  { label: 'Confirmed', isCurrent: false },
  { label: 'Packed', isCurrent: false },
  { label: 'Dispatched', isCurrent: true },
];

export const ONBOARDING_STEPS: ReadonlyArray<OnboardingStep> = [
  {
    number: '01',
    title: 'Add your vendors',
    description:
      'Save names, companies, categories, and quick notes for every party you deal with.',
  },
  {
    number: '02',
    title: 'Identify calls instantly',
    description:
      'See who is calling and your last follow-up note before you even pick up.',
  },
  {
    number: '03',
    title: 'Share one order link',
    description:
      'Keep order updates, dispatch status, and proof files organized in a single WhatsApp-friendly link.',
  },
];
