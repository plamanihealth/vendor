import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { ClosingBanner } from './ClosingBanner';
import { FeaturesSection } from './FeaturesSection';
import { HeroSection } from './HeroSection';
import { HowItWorksSection } from './HowItWorksSection';

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <MarketingHeader />
      <main id="main-content" className="flex-1">
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <ClosingBanner />
      </main>
      <SiteFooter />
    </div>
  );
}
