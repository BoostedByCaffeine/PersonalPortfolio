import CertificatesSection from '@/src/components/CertificatesSection';
import HeroSection from '@/src/components/HeroSection';
import IntroductionSection from '@/src/components/IntroductionSection';
import PortfolioShowcase from '@/src/components/PortfolioShowcase';
import SiteFooter from '@/src/components/SiteFooter';
import SiteHeader from '@/src/components/SiteHeader';
import WorkflowSection from '@/src/components/WorkflowSection';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B] dark:bg-[#09090B] dark:text-[#E4E4E7] transition-colors duration-200">
      <SiteHeader />
      <main>
        <HeroSection />
        <IntroductionSection />
        <WorkflowSection />
        <PortfolioShowcase />
        <CertificatesSection />
      </main>
      <SiteFooter />
    </div>
  );
}
