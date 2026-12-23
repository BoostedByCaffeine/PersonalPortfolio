'use client';

import dynamic from 'next/dynamic';
import {
  Fragment,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { CertificateItem } from '../data/certificates';
import type { ProjectItem } from '../data/projects';
import type {
  CmsProfileData,
  CurrentWorkItem,
} from '../lib/cmsTypes';
import {
  PORTFOLIO_URL_CHANGE_EVENT,
  parseProjectSlugFromSearch,
  syncProjectDrawerUrl,
} from '../lib/drawerNavigation';
import { getAdjacentProjects, getProjectBySlug } from '../lib/portfolio';
import type { HomepageSectionId } from '../lib/siteExperience';
import CertificatesSection from './CertificatesSection';
import CollapsibleSectionShell from './CollapsibleSectionShell';
import CurrentlyBuildingSection from './CurrentlyBuildingSection';
import DesignEditorialSection from './DesignEditorialSection';
import GitHubStandaloneSection from './GitHubStandaloneSection';
import SectionDivider from './SectionDivider';
import { useSiteExperience } from './SiteExperienceProvider';
import StudioMonitorSection from './StudioMonitorSection';
import WorkbenchNotesSection from './WorkbenchNotesSection';
import WorkflowSection from './WorkflowSection';
import UnifiedArchiveView from './showcase/UnifiedArchiveView';

const CaseStudyDrawer = dynamic(() => import('./CaseStudyDrawer'), {
  ssr: false,
});

function subscribeUrlProject(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(PORTFOLIO_URL_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(PORTFOLIO_URL_CHANGE_EVENT, callback);
  };
}

function getRawUrlProjectSearchSnapshot(): string {
  return window.location.search;
}

function getServerUrlProjectSearchSnapshot(): string {
  return '';
}

interface HomepageSectionOrchestratorProps {
  profile: CmsProfileData;
  projects: readonly ProjectItem[];
  certificates: readonly CertificateItem[];
  currentWork: readonly CurrentWorkItem[];
}

const COLLAPSED_META: Readonly<
  Record<HomepageSectionId, { title: string; summary: string }>
> = {
  selectedWork: {
    title: 'Selected Work',
    summary: 'Flagship client & lab builds',
  },
  currentlyBuilding: {
    title: 'Currently Building',
    summary: 'Active studio WIP prototypes',
  },
  designEditorial: {
    title: 'Design & Editorial',
    summary: 'Print monographs & UI/UX studies',
  },
  workflow: {
    title: 'Bio & Workflow',
    summary: 'Approach, skills & studio tools',
  },
  github: {
    title: 'GitHub Activity',
    summary: 'Live contribution matrix & repos',
  },
  certificates: {
    title: 'Certificates',
    summary: 'Credentials & downloadable PDFs',
  },
  notes: {
    title: 'Workbench Notes',
    summary: '3D printed guestbook wall',
  },
};

export default function HomepageSectionOrchestrator({
  profile,
  projects,
  certificates,
  currentWork,
}: HomepageSectionOrchestratorProps) {
  const { siteControls } = useSiteExperience();
  const [hasOpenedDrawer, setHasOpenedDrawer] = useState(false);

  const rawSearch = useSyncExternalStore(
    subscribeUrlProject,
    getRawUrlProjectSearchSnapshot,
    getServerUrlProjectSearchSnapshot,
  );

  const activeSlug = useMemo(
    () => parseProjectSlugFromSearch(rawSearch, projects),
    [rawSearch, projects],
  );
  const activeProject = useMemo(
    () => getProjectBySlug(projects, activeSlug),
    [projects, activeSlug],
  );
  const { previous, next } = useMemo(
    () =>
      activeProject
        ? getAdjacentProjects(projects, activeProject.slug)
        : { previous: null, next: null },
    [projects, activeProject],
  );

  const handleSelectProject = useCallback(
    (project: ProjectItem) => {
      setHasOpenedDrawer(true);
      const currentSlug = parseProjectSlugFromSearch(
        window.location.search,
        projects,
      );
      syncProjectDrawerUrl(project.slug, currentSlug === null ? 'push' : 'replace');
    },
    [projects],
  );

  const handleCloseDrawer = useCallback(() => {
    syncProjectDrawerUrl(null, 'replace');
  }, []);

  const workProjects = useMemo(
    () => projects.filter((p) => p.tier !== 'design'),
    [projects],
  );
  const designProjects = useMemo(
    () => projects.filter((p) => p.tier === 'design'),
    [projects],
  );

  const archiveDensity = siteControls.layout.archiveDensity;
  const drawerPresentation = siteControls.layout.drawerPresentation;

  const visibleOrderedSections = useMemo(
    () =>
      siteControls.layout.sectionOrder.filter((sectionId) => {
        if (siteControls.layout.sectionVisibility[sectionId] === 'hidden') {
          return false;
        }
        if (sectionId === 'currentlyBuilding' && currentWork.length === 0) {
          return false;
        }
        return true;
      }),
    [
      currentWork.length,
      siteControls.layout.sectionOrder,
      siteControls.layout.sectionVisibility,
    ],
  );

  return (
    <div className="relative z-10">
      {visibleOrderedSections.map((sectionId, idx) => {
        const numberLabel = String(idx + 2).padStart(2, '0');
        const isCollapsed =
          siteControls.layout.sectionVisibility[sectionId] === 'collapsed';

        let node: React.ReactNode = null;
        if (sectionId === 'selectedWork') {
          node =
            archiveDensity === 'editorial' ? (
              <StudioMonitorSection
                projects={projects}
                layoutConfig={profile.showcaseLayout}
                workbenchConfig={profile.workbench}
                onSelect={handleSelectProject}
              />
            ) : (
              <UnifiedArchiveView
                id="work"
                sectionNumber={numberLabel}
                heading="Selected Work"
                subtitle="Client systems, prototypes, and interactive 3D builds."
                density={archiveDensity}
                projects={workProjects}
                onSelect={handleSelectProject}
              />
            );
        } else if (sectionId === 'currentlyBuilding') {
          node = <CurrentlyBuildingSection items={currentWork} />;
        } else if (sectionId === 'designEditorial') {
          node =
            archiveDensity === 'editorial' ? (
              <DesignEditorialSection
                projects={projects}
                layoutConfig={profile.showcaseLayout}
                onSelect={handleSelectProject}
              />
            ) : (
              <UnifiedArchiveView
                id="design"
                sectionNumber={numberLabel}
                heading="Design & Editorial"
                subtitle="Print monographs, Figma design systems, and UI prototypes."
                density={archiveDensity}
                projects={designProjects}
                onSelect={handleSelectProject}
              />
            );
        } else if (sectionId === 'workflow') {
          node = <WorkflowSection profile={profile} />;
        } else if (sectionId === 'github') {
          node = (
            <GitHubStandaloneSection
              username={profile.githubUsername}
              sectionNumber={numberLabel}
            />
          );
        } else if (sectionId === 'certificates') {
          node = <CertificatesSection certificates={certificates} />;
        } else if (sectionId === 'notes') {
          node = <WorkbenchNotesSection />;
        }

        const content = isCollapsed ? (
          <CollapsibleSectionShell
            sectionNumber={numberLabel}
            title={COLLAPSED_META[sectionId].title}
            summary={COLLAPSED_META[sectionId].summary}
          >
            {node}
          </CollapsibleSectionShell>
        ) : (
          node
        );

        return (
          <Fragment key={sectionId}>
            {idx > 0 ? <SectionDivider /> : null}
            {content}
          </Fragment>
        );
      })}

      {(hasOpenedDrawer || activeProject !== null) && (
        <CaseStudyDrawer
          project={activeProject}
          previousProject={previous}
          nextProject={next}
          presentation={drawerPresentation}
          onClose={handleCloseDrawer}
          onNavigate={handleSelectProject}
        />
      )}
    </div>
  );
}
