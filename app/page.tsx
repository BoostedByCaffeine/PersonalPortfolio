import CertificatesSection from '@/src/components/CertificatesSection';
import CompanionChatDrawer from '@/src/components/companion/CompanionChatDrawer';
import HeroSection from '@/src/components/HeroSection';
import PortfolioShowcase from '@/src/components/PortfolioShowcase';
import { PortfolioTelemetryProvider } from '@/src/components/PortfolioTelemetryProvider';
import RocketScrollTop from '@/src/components/RocketScrollTop';
import SiteBackdrop from '@/src/components/SiteBackdrop';
import SiteFooter from '@/src/components/SiteFooter';
import SiteHeader from '@/src/components/SiteHeader';
import StudioAnnouncementBanner from '@/src/components/StudioAnnouncementBanner';
import ThemeStyleInjector from '@/src/components/ThemeStyleInjector';
import WittyExperienceController from '@/src/components/WittyExperienceController';
import WorkbenchNotesSection from '@/src/components/WorkbenchNotesSection';
import WorkflowSection from '@/src/components/WorkflowSection';
import { getPortfolioCmsData } from '@/src/lib/cmsData';

export default async function HomePage() {
  const cms = await getPortfolioCmsData();
  const { siteControls, themeAndParticles, companion, workbench } = cms.profile;

  return (
    <PortfolioTelemetryProvider>
      <ThemeStyleInjector themeConfig={themeAndParticles.theme} />
      <div className="min-h-screen overflow-x-clip bg-[var(--av-bg)] text-[var(--av-ink)] transition-colors duration-200">
        <StudioAnnouncementBanner announcement={siteControls.announcement} />
        <SiteHeader siteControls={siteControls} />
        <SiteBackdrop
          particleConfig={themeAndParticles.particles}
          winterModeOverride={siteControls.seasonal.winterMode}
        />
        <main>
          <HeroSection profile={cms.profile} projects={cms.projects} />
          <div className="relative z-10">
            <PortfolioShowcase
              projects={cms.projects}
              currentWork={cms.currentWork}
              showcaseLayout={cms.profile.showcaseLayout}
              workbenchConfig={workbench}
              siteControls={siteControls}
            />
            {siteControls.sections.showWorkflow && (
              <WorkflowSection profile={cms.profile} />
            )}
            {siteControls.sections.showCertificates && (
              <CertificatesSection certificates={cms.certificates} />
            )}
            {siteControls.sections.showWorkbenchNotes && (
              <WorkbenchNotesSection />
            )}
          </div>
        </main>
        <SiteFooter profile={cms.profile} />
        <CompanionChatDrawer cms={cms} config={companion} />
        <RocketScrollTop />
        <WittyExperienceController />
      </div>
    </PortfolioTelemetryProvider>
  );
}
