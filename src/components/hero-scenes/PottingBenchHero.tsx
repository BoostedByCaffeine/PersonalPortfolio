'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PROJECTS } from '../../data/projects';
import { DEFAULT_HERO_CONFIG } from '../../lib/siteExperience';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import type { DiskId } from '../hero-workbench/data/diskManifest';
import type { HeroSceneProps } from '../hero-workbench/heroRegistry';
import { useSiteExperience } from '../SiteExperienceProvider';
import HeroStageShell from './HeroStageShell';
import { PottingBenchScene } from './PottingBenchScene';

export default function PottingBenchHero({
  projects = PROJECTS,
  workbenchConfig,
  companionConfig,
  heroConfig = DEFAULT_HERO_CONFIG,
}: HeroSceneProps) {
  const { siteControls } = useSiteExperience();
  const prefersReducedMotion = useSafeReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PottingBenchScene | null>(null);

  const [ready, setReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activeDiskId, setActiveDiskId] = useState<DiskId | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [hasTriggeredAdmin, setHasTriggeredAdmin] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let instance: PottingBenchScene | null = null;
    try {
      instance = new PottingBenchScene({
        container: el,
        heroConfig,
        companionConfig,
        scrollScrubWeight: siteControls.motion.scrollCameraScrub / 100,
        prefersReducedMotion,
        callbacks: {
          onHoverChange: setHoverLabel,
          onDiskChange: setActiveDiskId,
          onPauseChange: setPaused,
          onAdminTrigger: () => {
            setHasTriggeredAdmin(true);
            setAdminModalOpen(true);
          },
          onReady: () => setReady(true),
        },
      });
      sceneRef.current = instance;
    } catch {
      setWebglFailed(true);
    }
    return () => {
      instance?.dispose();
      sceneRef.current = null;
    };
  }, [companionConfig, heroConfig, prefersReducedMotion, siteControls.motion.scrollCameraScrub]);

  const handleBootDisk = useCallback((id: DiskId) => {
    void sceneRef.current?.bootDisk(id);
  }, []);
  const handleEject = useCallback(() => sceneRef.current?.ejectDisk(), []);
  const handleTogglePause = useCallback(() => sceneRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => {
    if (!sceneRef.current) return;
    setMuted(sceneRef.current.toggleMute());
  }, []);
  const handleKey = useCallback((type: 'down' | 'up', code: string) => {
    sceneRef.current?.sendKey(type, code);
  }, []);
  const handleScrollScrub = useCallback((p: number) => {
    sceneRef.current?.setScrollScrub(p);
  }, []);

  return (
    <HeroStageShell
      sceneLabel="CONSERVATORY // POTTING BENCH"
      sceneHint="Water the plant · Tap stakes to swap easel tablet"
      ready={ready}
      webglFailed={webglFailed}
      activeDiskId={activeDiskId}
      paused={paused}
      muted={muted}
      hoverLabel={hoverLabel}
      adminModalOpen={adminModalOpen}
      hasTriggeredAdmin={hasTriggeredAdmin}
      onCloseAdminModal={() => setAdminModalOpen(false)}
      projects={projects}
      workbenchConfig={workbenchConfig}
      heroConfig={heroConfig}
      onBootDisk={handleBootDisk}
      onEjectDisk={handleEject}
      onTogglePause={handleTogglePause}
      onToggleMute={handleToggleMute}
      onInputKey={handleKey}
      onScrollScrubChange={
        siteControls.motion.scrollCameraScrub > 0 ? handleScrollScrub : undefined
      }
      stageRef={stageRef}
    >
      <div ref={mountRef} className="h-full w-full" />
    </HeroStageShell>
  );
}
