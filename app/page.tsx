import CertificatesSection from '@/src/components/CertificatesSection';
import HeroSection from '@/src/components/HeroSection';
import PortfolioShowcase from '@/src/components/PortfolioShowcase';
import { PortfolioTelemetryProvider } from '@/src/components/PortfolioTelemetryProvider';
import RocketScrollTop from '@/src/components/RocketScrollTop';
import SiteBackdrop from '@/src/components/SiteBackdrop';
import SiteFooter from '@/src/components/SiteFooter';
import SiteHeader from '@/src/components/SiteHeader';
import WittyExperienceController from '@/src/components/WittyExperienceController';
import WorkbenchNotesSection from '@/src/components/WorkbenchNotesSection';
import WorkflowSection from '@/src/components/WorkflowSection';
import { getPortfolioCmsData } from '@/src/lib/cmsData';

export default async function HomePage() {
  const cms = await getPortfolioCmsData();

  return (
    <PortfolioTelemetryProvider>
      <div className="min-h-screen overflow-x-clip bg-[#FAFAFA] text-[#18181B] transition-colors duration-200 dark:bg-[#09090B] dark:text-[#E4E4E7]">
        <SiteHeader />
        <SiteBackdrop />
        <main>
          <HeroSection profile={cms.profile} projects={cms.projects} />
          <div className="relative z-10">
            <PortfolioShowcase
              projects={cms.projects}
              currentWork={cms.currentWork}
              showcaseLayout={cms.profile.showcaseLayout}
            />
            <WorkflowSection profile={cms.profile} />
            <CertificatesSection certificates={cms.certificates} />
            <WorkbenchNotesSection />
          </div>
        </main>
        <SiteFooter profile={cms.profile} />
        <RocketScrollTop />
        <WittyExperienceController />
      </div>
    </PortfolioTelemetryProvider>
  );
}
