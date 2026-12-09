import * as THREE from 'three';
import {
  mapUvToCanvas,
  type DiskId,
  type WorkbenchMode,
} from '../data/diskManifest';

import type { CollectibleId } from './DeskCollectibles';

export type HoverTargetKind =
  | 'disk'
  | 'frame'
  | 'lamp'
  | 'figurine'
  | 'keyboard'
  | 'joystick'
  | 'aquaflask'
  | 'collectible';

export interface HoverInfo {
  kind: HoverTargetKind;
  id: string;
  title: string;
  description: string;
  screenX: number;
  screenY: number;
}

export interface RaycastControllerOptions {
  domElement: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  interactiveMeshes: THREE.Object3D[];
  crtScreenMesh: THREE.Mesh;
  getMode: () => WorkbenchMode;
  isMobileMode: () => boolean;
  onHoverChange: (hover: HoverInfo | null) => void;
  onDiskClick: (diskId: DiskId) => void;
  onFrameClick: (projectSlug: string) => void;
  onLampClick: () => void;
  onFigurineClick: () => void;
  onHardwareClick: () => void;
  onAquaFlaskClick: () => void;
  onCollectibleClick: (collectibleId: CollectibleId) => void;
  onCrtClickInIdle: () => void;
  onCrtPointer: (type: 'down' | 'move' | 'up', x: number, y: number) => void;
}

const HOVER_THROTTLE_MS = 80;

export class RaycastController {
  private readonly opts: RaycastControllerOptions;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly projected = new THREE.Vector3();

  private cachedRect: DOMRect | null = null;
  private lastHoverAt = 0;
  private currentHoverKey: string | null = null;
  private pointerDownPos: { x: number; y: number } | null = null;
  private isCrtPointerDown = false;
  private disposed = false;

  constructor(options: RaycastControllerOptions) {
    this.opts = options;
    const el = this.opts.domElement;
    el.addEventListener('pointerenter', this.handleRectInvalidate);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('resize', this.handleRectInvalidate, { passive: true });
    window.addEventListener('scroll', this.handleRectInvalidate, { passive: true });
  }

  private handleRectInvalidate = (): void => {
    this.cachedRect = null;
  };

  public invalidateRect(): void {
    this.cachedRect = null;
  }

  private getCanvasRect(): DOMRect | null {
    if (!this.cachedRect) {
      this.cachedRect = this.opts.domElement.getBoundingClientRect();
    }
    if (this.cachedRect.width <= 0 || this.cachedRect.height <= 0) {
      this.cachedRect = null;
      return null;
    }
    return this.cachedRect;
  }

  private setNdcFromEvent(event: PointerEvent): DOMRect | null {
    const rect = this.getCanvasRect();
    if (!rect) return null;
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    return rect;
  }

  private raycastCrt(
    event: PointerEvent,
    pointerType: 'down' | 'move' | 'up',
  ): boolean {
    const rect = this.setNdcFromEvent(event);
    if (!rect) return false;
    this.raycaster.setFromCamera(this.ndc, this.opts.camera);
    const hits = this.raycaster.intersectObject(this.opts.crtScreenMesh, false);
    if (hits.length > 0 && hits[0].uv) {
      const { x, y } = mapUvToCanvas(hits[0].uv.x, hits[0].uv.y);
      this.opts.onCrtPointer(pointerType, x, y);
      return true;
    }
    return false;
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.disposed) return;
    const mode = this.opts.getMode();

    if (mode === 'PLAYING') {
      const hitCrt = this.raycastCrt(event, 'move');
      this.opts.domElement.style.cursor = hitCrt ? 'pointer' : 'default';
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    if (mode === 'INSPECTING') {
      this.opts.domElement.style.cursor = 'grab';
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    if (mode !== 'IDLE') {
      this.opts.domElement.style.cursor = 'default';
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    if (this.opts.isMobileMode()) {
      const rect = this.setNdcFromEvent(event);
      if (rect) {
        this.raycaster.setFromCamera(this.ndc, this.opts.camera);
        const crtHits = this.raycaster.intersectObject(
          this.opts.crtScreenMesh,
          false,
        );
        this.opts.domElement.style.cursor =
          crtHits.length > 0 ? 'pointer' : 'default';
      } else {
        this.opts.domElement.style.cursor = 'default';
      }
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    // Never run hover raycasts while user is dragging/orbiting the camera
    if (this.pointerDownPos !== null || event.buttons !== 0) {
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    // Throttle desk hover raycasts to keep pointer moves light
    const now = performance.now();
    if (now - this.lastHoverAt < HOVER_THROTTLE_MS) return;
    this.lastHoverAt = now;

    const rect = this.setNdcFromEvent(event);
    if (!rect) return;
    this.raycaster.setFromCamera(this.ndc, this.opts.camera);
    const hits = this.raycaster.intersectObjects(
      this.opts.interactiveMeshes,
      false,
    );

    if (hits.length === 0) {
      this.opts.domElement.style.cursor = 'grab';
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    const hit = hits[0];
    const data = hit.object.userData as {
      interactType?: HoverTargetKind;
      diskId?: string;
      frameId?: string;
      collectibleId?: CollectibleId;
      title?: string;
      description?: string;
    };

    if (!data.interactType || !data.title) {
      this.opts.domElement.style.cursor = 'grab';
      if (this.currentHoverKey !== null) {
        this.currentHoverKey = null;
        this.opts.onHoverChange(null);
      }
      return;
    }

    const id =
      data.diskId ?? data.frameId ?? data.collectibleId ?? data.interactType;
    const hoverKey = `${data.interactType}:${id}`;

    // Only notify React & DeskScene when hovered target actually changes (zero re-render spam)
    if (hoverKey === this.currentHoverKey) {
      return;
    }

    // Anchor tooltip cleanly near hit point, clamped within canvas bounds
    this.projected.copy(hit.point).project(this.opts.camera);
    const rawX = (this.projected.x * 0.5 + 0.5) * rect.width;
    const rawY = (-this.projected.y * 0.5 + 0.5) * rect.height;
    const screenX = Math.min(Math.max(8, rawX), Math.max(8, rect.width - 264));
    const screenY = Math.min(Math.max(64, rawY), Math.max(64, rect.height - 24));

    this.opts.domElement.style.cursor = 'pointer';
    this.currentHoverKey = hoverKey;
    this.opts.onHoverChange({
      kind: data.interactType,
      id,
      title: data.title,
      description: data.description ?? '',
      screenX,
      screenY,
    });
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (this.disposed || event.button !== 0) return;
    this.cachedRect = null;
    this.pointerDownPos = { x: event.clientX, y: event.clientY };

    if (this.opts.getMode() === 'PLAYING') {
      const hit = this.raycastCrt(event, 'down');
      this.isCrtPointerDown = hit;
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (this.disposed) return;
    const mode = this.opts.getMode();

    if (mode === 'PLAYING') {
      if (this.isCrtPointerDown) {
        this.raycastCrt(event, 'up');
        this.isCrtPointerDown = false;
      }
      this.pointerDownPos = null;
      return;
    }

    const downPos = this.pointerDownPos;
    this.pointerDownPos = null;

    if (mode !== 'IDLE' || !downPos) return;

    const dx = event.clientX - downPos.x;
    const dy = event.clientY - downPos.y;

    // Mobile (<768px) IDLE: direct CRT glass tap raycasting for native in-CRT BIOS menu
    if (this.opts.isMobileMode()) {
      if (Math.hypot(dx, dy) > 10) return;
      this.raycastCrt(event, 'up');
      return;
    }

    // Desktop IDLE: ignore drags from OrbitControls panning/orbiting
    if (Math.hypot(dx, dy) > 6) return;

    const rect = this.setNdcFromEvent(event);
    if (!rect) return;
    this.raycaster.setFromCamera(this.ndc, this.opts.camera);
    const hits = this.raycaster.intersectObjects(
      this.opts.interactiveMeshes,
      false,
    );
    if (hits.length === 0) {
      // Allow clicking directly on the CRT screen in IDLE overview to engage the loaded game
      const crtHits = this.raycaster.intersectObject(
        this.opts.crtScreenMesh,
        false,
      );
      if (crtHits.length > 0) {
        this.opts.onCrtClickInIdle();
      }
      return;
    }

    const data = hits[0].object.userData as {
      interactType?: HoverTargetKind;
      diskId?: DiskId;
      projectSlug?: string;
      collectibleId?: CollectibleId;
    };

    if (data.interactType === 'disk' && data.diskId) {
      this.opts.onDiskClick(data.diskId);
    } else if (data.interactType === 'frame' && data.projectSlug) {
      this.opts.onFrameClick(data.projectSlug);
    } else if (data.interactType === 'lamp') {
      this.opts.onLampClick();
    } else if (data.interactType === 'figurine') {
      this.opts.onFigurineClick();
    } else if (
      data.interactType === 'keyboard' ||
      data.interactType === 'joystick'
    ) {
      this.opts.onHardwareClick();
    } else if (data.interactType === 'aquaflask') {
      this.opts.onAquaFlaskClick();
    } else if (data.interactType === 'collectible' && data.collectibleId) {
      this.opts.onCollectibleClick(data.collectibleId);
    }
  };

  private handlePointerLeave = (): void => {
    if (this.disposed) return;
    this.pointerDownPos = null;
    if (this.isCrtPointerDown) {
      this.isCrtPointerDown = false;
      this.opts.onCrtPointer('up', 0, 0);
    }
    if (this.currentHoverKey !== null) {
      this.currentHoverKey = null;
      this.opts.onHoverChange(null);
    }
  };

  public clearHover(): void {
    if (this.currentHoverKey !== null) {
      this.currentHoverKey = null;
      this.opts.onHoverChange(null);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cachedRect = null;
    const el = this.opts.domElement;
    el.removeEventListener('pointerenter', this.handleRectInvalidate);
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('resize', this.handleRectInvalidate);
    window.removeEventListener('scroll', this.handleRectInvalidate);
  }
}
