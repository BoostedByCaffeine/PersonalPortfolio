import type { DiskId } from '../data/diskManifest';
import type { DiskApp } from './ScreenBridge';
import { AseetInspectorMini } from './disks/portfolio/AseetInspectorMini';
import { BloomHubPosMini } from './disks/portfolio/BloomHubPosMini';
import { BrewingBadMini } from './disks/portfolio/BrewingBadMini';
import { KlasikMini } from './disks/portfolio/KlasikMini';
import { KuryenTipidMini } from './disks/portfolio/KuryenTipidMini';
import { LiloGardenMini } from './disks/portfolio/LiloGardenMini';

/**
 * Shared lazy loader for all 13 portfolio mini-apps and arcade games so every
 * swappable 3D hero scene runs identical ScreenBridge cartridges.
 */
export async function loadDiskAppInstance(diskId: DiskId): Promise<DiskApp> {
  switch (diskId) {
    case 'bloomhub-pos':
      return new BloomHubPosMini();
    case 'kuryentipid':
      return new KuryenTipidMini();
    case 'lilo-garden':
      return new LiloGardenMini();
    case 'klasik-3d':
      return new KlasikMini();
    case 'aseet-view':
      return new AseetInspectorMini();
    case 'brewing-bad':
      return new BrewingBadMini();
    case 'super-tonio': {
      const { SuperTonioGame } = await import('./disks/arcade/SuperTonioGame');
      return new SuperTonioGame();
    }
    case 'faith-87': {
      const { FaithHorrorGame } = await import('./disks/arcade/FaithHorrorGame');
      return new FaithHorrorGame();
    }
    case 't-rex': {
      const { TRexGame } = await import('./disks/arcade/TRexGame');
      return new TRexGame();
    }
    case 'snake': {
      const { SnakeGame } = await import('./disks/arcade/SnakeGame');
      return new SnakeGame();
    }
    case 'swarm': {
      const { SwarmGame } = await import('./disks/arcade/SwarmGame');
      return new SwarmGame();
    }
    case 'maze': {
      const { MazeGame } = await import('./disks/arcade/MazeGame');
      return new MazeGame();
    }
    case 'tank90': {
      const { TankGame } = await import('./disks/arcade/TankGame');
      return new TankGame();
    }
  }
}
