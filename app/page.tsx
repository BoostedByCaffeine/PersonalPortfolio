import CompanionChatDrawer from '@/src/components/companion/CompanionChatDrawer';
import HeroSection from '@/src/components/HeroSection';
import HomepageSectionOrchestrator from '@/src/components/HomepageSectionOrchestrator';
import { PortfolioTelemetryProvider } from '@/src/components/PortfolioTelemetryProvider';
import ScrollTopToy from '@/src/components/ScrollTopToy';
import SiteBackdrop from '@/src/components/SiteBackdrop';
import { SiteExperienceProvider } from '@/src/components/SiteExperienceProvider';
import SiteFooter from '@/src/components/SiteFooter';
import SiteHeader from '@/src/components/SiteHeader';
import StudioAnnouncementBanner from '@/src/components/StudioAnnouncementBanner';
import ThemeStyleInjector from '@/src/components/ThemeStyleInjector';
import WittyExperienceController from '@/src/components/WittyExperienceController';
import { getPortfolioCmsData } from '@/src/lib/cmsData';

export default async function HomePage() {
  const cms = await getPortfolioCmsData();
  const { siteControls, themeAndParticles, companion } = cms.profile;

  return (
    <PortfolioTelemetryProvider>
      <ThemeStyleInjector
        themeConfig={themeAndParticles.theme}
        atmosphere={siteControls.atmosphere}
      />
      <SiteExperienceProvider siteControls={siteControls}>
        <div className="min-h-screen overflow-x-clip bg-[var(--av-bg)] text-[var(--av-ink)] transition-colors duration-200">
          <StudioAnnouncementBanner announcement={siteControls.announcement} />
          <SiteHeader siteControls={siteControls} />
          <SiteBackdrop
            particleConfig={themeAndParticles.particles}
            winterModeOverride={siteControls.seasonal.winterMode}
            ambientPack={siteControls.atmosphere.ambientPack}
          />
          <main>
            <HeroSection profile={cms.profile} projects={cms.projects} />
            <HomepageSectionOrchestrator
              profile={cms.profile}
              projects={cms.projects}
              certificates={cms.certificates}
              currentWork={cms.currentWork}
            />
          </main>
          <SiteFooter profile={cms.profile} />
          <CompanionChatDrawer cms={cms} config={companion} />
          <ScrollTopToy />
          <WittyExperienceController />
        </div>
      </SiteExperienceProvider>
    </PortfolioTelemetryProvider>
  );
}
