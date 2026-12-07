import CertificatesSection from '@/src/components/CertificatesSection';
import GeometricParticlesBackdrop from '@/src/components/GeometricParticlesBackdrop';
import HeroSection from '@/src/components/HeroSection';
import PortfolioShowcase from '@/src/components/PortfolioShowcase';
import SiteFooter from '@/src/components/SiteFooter';
import SiteHeader from '@/src/components/SiteHeader';
import WorkflowSection from '@/src/components/WorkflowSection';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B] transition-colors duration-200 dark:bg-[#09090B] dark:text-[#E4E4E7]">
      <SiteHeader />
      <main>
        <HeroSection />
        <div className="relative">
          <GeometricParticlesBackdrop />
          <div className="relative z-10">
            <PortfolioShowcase />
            <WorkflowSection />
            <CertificatesSection />
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
