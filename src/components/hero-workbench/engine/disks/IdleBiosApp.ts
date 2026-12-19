import {
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  getDisksByGroup,
  IDLE_PHOSPHOR_TINT,
  type DiskGroup,
  type DiskId,
  type DiskManifestItem,
} from '../../data/diskManifest';
import {
  DEFAULT_MOBILE_BIOS_TAB,
  getMobileBiosCanvasLayout,
  getMobileBiosCounts,
  hitTestMobileBiosCanvas,
  type CanvasHitRect,
} from '../../../../lib/mobileBiosMenu';
import {
  DEFAULT_WORKBENCH_CONFIG,
  getVisibleDisksForGroup,
  resolveEffectiveDiskStatus,
  type CmsWorkbenchConfig,
} from '../../../../lib/workbenchConfig';
import { formatBiosSessionReadout } from '../../../../lib/telemetry';
import type { AudioSynth } from '../AudioSynth';
import type { DiskApp } from '../ScreenBridge';

const BIOS_WINTER_FLAKES: readonly {
  x: number;
  startY: number;
  speed: number;
  glyph: '·' | '*';
}[] = [
  { x: 52, startY: 82, speed: 12, glyph: '·' },
  { x: 98, startY: 164, speed: 15, glyph: '*' },
  { x: 142, startY: 298, speed: 10, glyph: '·' },
  { x: 64, startY: 326, speed: 13, glyph: '·' },
  { x: 168, startY: 96, speed: 11, glyph: '·' },
  { x: 474, startY: 88, speed: 14, glyph: '*' },
  { x: 526, startY: 146, speed: 11, glyph: '·' },
  { x: 572, startY: 222, speed: 16, glyph: '·' },
  { x: 498, startY: 312, speed: 12, glyph: '·' },
  { x: 586, startY: 114, speed: 13, glyph: '*' },
];

export interface IdleBiosOptions {
  mobileMode?: boolean;
  mobileMenuActive?: boolean;
  workbenchConfig?: CmsWorkbenchConfig;
  onMobileDiskBoot?: (diskId: DiskId) => void;
}

/**
 * Default CRT standby screen:
 * - Desktop (`>= 768px`) & Mobile Overview (`'mobile-overview'`): Classic AV // BIOS v2.6
 *   with morphing </> -> AV mark, live clock, synchronized SESSION # telemetry,
 *   latest dispatch, and ASCII winter snow.
 * - Mobile CRT Focus (`'mobile-crt-focus'`): Native canvas-rendered interactive paged
 *   BIOS launcher directly inside the CRT glass (zero HTML overlays, zero browser
 *   scrollbars) with [WORK 04] / [ARCADE 07] tabs, 4 roomy rows/page, tap flash +
 *   synth click, and bottom [< PREV] PAGE 1/2 [NEXT >] phosphor pagination.
 */
export class IdleBiosApp implements DiskApp {
  public readonly id = 'idle-bios';
  public readonly phosphorTint = IDLE_PHOSPHOR_TINT;
  public readonly targetFps = 2;

  private workbenchConfig: CmsWorkbenchConfig;
  private workDisks: readonly DiskManifestItem[];
  private arcadeDisks: readonly DiskManifestItem[];
  private readonly onMobileDiskBoot?: (diskId: DiskId) => void;

  private audio: AudioSynth | null = null;
  private elapsed = 0;
  private statusMessage = 'READY · CLICK ANY FLOPPY DISK TO BOOT';
  private statusTimer = 0;
  private christmasOverride: boolean | null = null;
  private sessionVisitCount: number | null = null;
  private latestDispatch: string | null = null;

  // Mobile-only native in-CRT directory state (active only in 'mobile-crt-focus')
  private mobileMode = false;
  private mobileMenuActive = false;
  private mobileTab: DiskGroup = DEFAULT_MOBILE_BIOS_TAB;
  private mobilePageIndex = 0;
  private flashKey: string | null = null;
  private flashTimer = 0;
  private pendingBootDiskId: DiskId | null = null;
  private pendingBootTimeoutId: number | null = null;

  constructor(options?: IdleBiosOptions) {
    this.mobileMode = Boolean(options?.mobileMode);
    this.mobileMenuActive = Boolean(options?.mobileMenuActive);
    this.workbenchConfig = options?.workbenchConfig ?? DEFAULT_WORKBENCH_CONFIG;
    this.workDisks = getVisibleDisksForGroup(
      getDisksByGroup('work'),
      'work',
      this.workbenchConfig,
    );
    this.arcadeDisks = getVisibleDisksForGroup(
      getDisksByGroup('arcade'),
      'arcade',
      this.workbenchConfig,
    );
    if (this.workDisks.length === 0 && this.arcadeDisks.length > 0) {
      this.mobileTab = 'arcade';
    } else if (this.arcadeDisks.length === 0 && this.workDisks.length > 0) {
      this.mobileTab = 'work';
    }
    this.onMobileDiskBoot = options?.onMobileDiskBoot;
  }

  public setWorkbenchConfig(config: CmsWorkbenchConfig): void {
    this.workbenchConfig = config;
    this.workDisks = getVisibleDisksForGroup(
      getDisksByGroup('work'),
      'work',
      config,
    );
    this.arcadeDisks = getVisibleDisksForGroup(
      getDisksByGroup('arcade'),
      'arcade',
      config,
    );
    if (this.mobileTab === 'work' && this.workDisks.length === 0 && this.arcadeDisks.length > 0) {
      this.mobileTab = 'arcade';
      this.mobilePageIndex = 0;
    } else if (this.mobileTab === 'arcade' && this.arcadeDisks.length === 0 && this.workDisks.length > 0) {
      this.mobileTab = 'work';
      this.mobilePageIndex = 0;
    }
  }

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.elapsed = 0;
    this.clearPendingBoot();
  }

  public destroy(): void {
    this.clearPendingBoot();
  }

  private clearPendingBoot(): void {
    if (this.pendingBootTimeoutId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingBootTimeoutId);
      this.pendingBootTimeoutId = null;
    }
    this.pendingBootDiskId = null;
    this.flashKey = null;
    this.flashTimer = 0;
  }

  public setMobileMode(mobile: boolean): boolean {
    if (this.mobileMode === mobile) return false;
    this.mobileMode = mobile;
    if (!mobile) {
      this.mobileMenuActive = false;
      this.clearPendingBoot();
    }
    return true;
  }

  public setMobileMenuActive(active: boolean): boolean {
    const nextActive = this.mobileMode && active;
    if (this.mobileMenuActive === nextActive) return false;
    this.mobileMenuActive = nextActive;
    if (!nextActive) {
      this.clearPendingBoot();
    }
    return true;
  }

  public isMobileMenuActive(): boolean {
    return this.mobileMode && this.mobileMenuActive;
  }

  public setChristmasOverride(enabled: boolean | null): void {
    this.christmasOverride = enabled;
  }

  public setTelemetry(
    visits: number | null,
    latestDispatch: string | null,
  ): boolean {
    const nextVisits =
      typeof visits === 'number' && Number.isFinite(visits) && visits >= 0
        ? Math.floor(visits)
        : null;
    const nextDispatch =
      typeof latestDispatch === 'string' && latestDispatch.trim().length > 0
        ? latestDispatch.trim()
        : null;

    if (
      this.sessionVisitCount === nextVisits &&
      this.latestDispatch === nextDispatch
    ) {
      return false;
    }

    this.sessionVisitCount = nextVisits;
    this.latestDispatch = nextDispatch;
    return true;
  }

  public isWinterActive(): boolean {
    if (this.christmasOverride !== null) {
      return this.christmasOverride;
    }
    return (
      typeof document !== 'undefined' &&
      document.documentElement.dataset.christmas === 'on'
    );
  }

  public pushStatusLine(message: string): void {
    this.statusMessage = message;
    this.statusTimer = 6.5;
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (!this.isMobileMenuActive() || type !== 'up') return;
    if (this.pendingBootDiskId !== null) return;

    const layout = getMobileBiosCanvasLayout(
      this.mobileTab,
      this.mobilePageIndex,
      this.workDisks,
      this.arcadeDisks,
      {
        showWorkTab: this.workbenchConfig.workDisksEnabled && this.workDisks.length > 0,
        showArcadeTab:
          this.workbenchConfig.arcadeDisksEnabled && this.arcadeDisks.length > 0,
      },
    );
    const hit = hitTestMobileBiosCanvas(x, y, layout);
    if (!hit) return;

    if (hit.kind === 'tab') {
      if (this.mobileTab !== hit.tab) {
        this.mobileTab = hit.tab;
        this.mobilePageIndex = 0;
      }
      this.flashKey = `tab:${hit.tab}`;
      this.flashTimer = 0.22;
      this.audio?.playTick();
      return;
    }

    if (hit.kind === 'prev') {
      this.mobilePageIndex = Math.max(0, layout.slice.pageIndex - 1);
      this.flashKey = 'nav:prev';
      this.flashTimer = 0.22;
      this.audio?.playTick();
      return;
    }

    if (hit.kind === 'next') {
      this.mobilePageIndex = Math.min(
        layout.slice.totalPages - 1,
        layout.slice.pageIndex + 1,
      );
      this.flashKey = 'nav:next';
      this.flashTimer = 0.22;
      this.audio?.playTick();
      return;
    }

    if (hit.kind === 'disk') {
      const diskMeta =
        this.workDisks.find((d) => d.id === hit.diskId) ??
        this.arcadeDisks.find((d) => d.id === hit.diskId);
      if (diskMeta) {
        const eff = resolveEffectiveDiskStatus(
          diskMeta.id,
          diskMeta.group,
          this.workbenchConfig,
        );
        if (eff.status !== 'active') {
          this.audio?.playAlertBuzz();
          this.pushStatusLine(
            `[LOCKED] ${diskMeta.fileName} · ${eff.statusLabel || 'MAINTENANCE'}`,
          );
          return;
        }
      }

      this.pendingBootDiskId = hit.diskId;
      this.flashKey = `disk:${hit.diskId}`;
      this.flashTimer = 0.35;
      this.audio?.playTick();

      if (this.onMobileDiskBoot) {
        const diskId = hit.diskId;
        if (typeof window !== 'undefined') {
          this.pendingBootTimeoutId = window.setTimeout(() => {
            this.pendingBootTimeoutId = null;
            this.pendingBootDiskId = null;
            this.flashKey = null;
            this.flashTimer = 0;
            this.onMobileDiskBoot?.(diskId);
          }, 115);
        } else {
          this.pendingBootDiskId = null;
          this.onMobileDiskBoot(diskId);
        }
      }
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;
    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) {
        this.statusMessage = 'READY · CLICK ANY FLOPPY DISK TO BOOT';
      }
    }
    if (this.flashTimer > 0 && this.pendingBootDiskId === null) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashKey = null;
        this.flashTimer = 0;
      }
    }
  }

  public getRenderSignature(): string {
    const clockText = new Date().toTimeString().slice(0, 8);
    const winterToken = this.isWinterActive()
      ? `|winter:${Math.floor(this.elapsed * 2)}`
      : '|std';
    const sessionToken =
      this.sessionVisitCount !== null ? `|s:${this.sessionVisitCount}` : '|s:-';

    if (this.isMobileMenuActive()) {
      return `mob|${clockText}|${this.mobileTab}|p${this.mobilePageIndex}|f:${this.flashKey ?? ''}|b:${this.pendingBootDiskId ?? ''}${winterToken}${sessionToken}`;
    }

    const cycle = (this.elapsed % 4.6) / 4.6;
    const isMonogram = cycle > 0.45 && cycle < 0.92 ? 1 : 0;
    const showCursor = Math.floor(this.elapsed * 2.4) % 2 === 0 ? 1 : 0;
    const dispatchToken = this.latestDispatch ? `|d:${this.latestDispatch}` : '';
    const viewPrefix = this.mobileMode ? 'mob-idle' : 'desk';
    return `${viewPrefix}|${clockText}|${isMonogram}|${showCursor}|${this.statusMessage}${winterToken}${sessionToken}${dispatchToken}`;
  }

  private drawButtonBox(
    ctx: CanvasRenderingContext2D,
    rect: CanvasHitRect,
    label: string,
    state: 'active' | 'idle' | 'disabled' | 'flash',
    fontPx = 15,
  ): void {
    ctx.save();
    if (state === 'active' || state === 'flash') {
      ctx.fillStyle = '#F4F4F5';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = '#09090B';
    } else if (state === 'disabled') {
      ctx.fillStyle = 'rgba(24, 24, 27, 0.45)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = 'rgba(161, 161, 170, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = 'rgba(161, 161, 170, 0.42)';
    } else {
      ctx.fillStyle = 'rgba(24, 24, 27, 0.85)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = 'rgba(228, 228, 231, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = '#E4E4E7';
    }

    ctx.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.restore();
  }

  private renderMobileBios(ctx: CanvasRenderingContext2D): void {
    const winterActive = this.isWinterActive();
    const counts = getMobileBiosCounts(this.workDisks, this.arcadeDisks);
    const layout = getMobileBiosCanvasLayout(
      this.mobileTab,
      this.mobilePageIndex,
      this.workDisks,
      this.arcadeDisks,
      {
        showWorkTab: this.workbenchConfig.workDisksEnabled && this.workDisks.length > 0,
        showArcadeTab:
          this.workbenchConfig.arcadeDisksEnabled && this.arcadeDisks.length > 0,
      },
    );

    ctx.save();
    ctx.fillStyle = '#0A0B0D';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Outer phosphor perimeter frame
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, CRT_CANVAS_WIDTH - 36, CRT_CANVAS_HEIGHT - 36);

    // Header title (left) + tappable [WORK 04] / [ARCADE 07] tabs (right)
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AV // BIOS v2.6', 32, 47);

    if (winterActive) {
      ctx.fillStyle = '#D4D4D8';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('* WINTER', 228, 48);
    }

    if (layout.showWorkTab) {
      this.drawButtonBox(
        ctx,
        layout.workTabRect,
        counts.workLabel,
        this.flashKey === 'tab:work'
          ? 'flash'
          : this.mobileTab === 'work'
            ? 'active'
            : 'idle',
        15,
      );
    }
    if (layout.showArcadeTab) {
      this.drawButtonBox(
        ctx,
        layout.arcadeTabRect,
        counts.arcadeLabel,
        this.flashKey === 'tab:arcade'
          ? 'flash'
          : this.mobileTab === 'arcade'
            ? 'active'
            : 'idle',
        15,
      );
    }

    // Top divider
    ctx.fillStyle = 'rgba(228, 228, 231, 0.28)';
    ctx.fillRect(30, 80, CRT_CANVAS_WIDTH - 60, 1.5);

    // Sub-header status & live clock / session tag (SESSION #00000 -> SESSION #00418)
    const sessionTag = formatBiosSessionReadout(this.sessionVisitCount);
    const clockText = new Date().toTimeString().slice(0, 8);
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = this.pendingBootDiskId ? '#FFFFFF' : '#A1A1AA';
    ctx.fillText(
      this.pendingBootDiskId
        ? '> BOOTING SELECTED DISK...'
        : 'TAP ANY DISK ROW TO BOOT ON CRT',
      32,
      98,
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#A1A1AA';
    ctx.fillText(`${sessionTag} · ${clockText}`, 608, 98);

    ctx.fillStyle = 'rgba(228, 228, 231, 0.18)';
    ctx.fillRect(30, 114, CRT_CANVAS_WIDTH - 60, 1);

    // 4 spacious monochrome BIOS rows
    for (const row of layout.rows) {
      const { rect, disk, indexLabel } = row;
      const isFlashing = this.flashKey === `disk:${disk.id}`;
      const isBooting = this.pendingBootDiskId === disk.id;

      if (isFlashing || isBooting) {
        ctx.fillStyle = '#F4F4F5';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      } else {
        ctx.fillStyle = 'rgba(24, 24, 27, 0.62)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = 'rgba(228, 228, 231, 0.24)';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      }

      const primaryInk = isFlashing || isBooting ? '#09090B' : '#FFFFFF';
      const secondaryInk = isFlashing || isBooting ? '#27272A' : '#A1A1AA';

      // Row index (01, 02, ...)
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = secondaryInk;
      ctx.font = 'bold 17px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(indexLabel, rect.x + 14, rect.y + rect.h / 2);

      // Vertical hairline separator between index and filename
      ctx.fillStyle =
        isFlashing || isBooting
          ? 'rgba(9, 9, 11, 0.22)'
          : 'rgba(228, 228, 231, 0.18)';
      ctx.fillRect(rect.x + 48, rect.y + 10, 1, rect.h - 20);

      // Disk filename (bold phosphor primary)
      ctx.fillStyle = primaryInk;
      ctx.font = 'bold 19px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(disk.fileName, rect.x + 62, rect.y + 10, 386);

      // Concise 1-line subtitle
      ctx.fillStyle = secondaryInk;
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      const subtitleText = `${disk.shortLabel} · ${disk.description}`;
      ctx.fillText(subtitleText, rect.x + 62, rect.y + 36, 386);

      // Right-aligned [BOOT] / [LOCK] / BOOTING... phosphor tag
      const eff = resolveEffectiveDiskStatus(
        disk.id,
        disk.group,
        this.workbenchConfig,
      );
      const isLocked = eff.status === 'locked';
      const actionText = isBooting
        ? 'BOOTING..'
        : isLocked
          ? '[LOCK]'
          : '[BOOT]';
      const tagW = 104;
      const tagH = 34;
      const tagX = rect.x + rect.w - tagW - 12;
      const tagY = rect.y + (rect.h - tagH) / 2;

      ctx.strokeStyle =
        isFlashing || isBooting
          ? '#09090B'
          : isLocked
            ? 'rgba(251, 191, 36, 0.55)'
            : 'rgba(244, 244, 245, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tagX, tagY, tagW, tagH);

      ctx.fillStyle = isLocked && !isFlashing && !isBooting ? '#FBBF24' : primaryInk;
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionText, tagX + tagW / 2, tagY + tagH / 2 + 1);
    }

    // Bottom divider
    ctx.fillStyle = 'rgba(228, 228, 231, 0.26)';
    ctx.fillRect(30, 396, CRT_CANVAS_WIDTH - 60, 1.5);

    // Bottom phosphor pagination bar
    if (layout.slice.totalPages > 1) {
      this.drawButtonBox(
        ctx,
        layout.prevRect,
        '[< PREV]',
        this.flashKey === 'nav:prev'
          ? 'flash'
          : layout.slice.hasPrev
            ? 'idle'
            : 'disabled',
        16,
      );

      ctx.fillStyle = '#E4E4E7';
      ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layout.slice.pageReadout, CRT_CANVAS_WIDTH / 2, 426);

      this.drawButtonBox(
        ctx,
        layout.nextRect,
        '[NEXT >]',
        this.flashKey === 'nav:next'
          ? 'flash'
          : layout.slice.hasNext
            ? 'idle'
            : 'disabled',
        16,
      );
    } else {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const footerLine = this.latestDispatch
        ? `DISPATCH · ${this.latestDispatch}`
        : `ALL ${counts.work < 10 ? `0${counts.work}` : counts.work} WORK DISKS READY`;
      ctx.fillText(`> ${footerLine}`, 32, 426, 430);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#E4E4E7';
      ctx.fillText(layout.slice.pageReadout, 608, 426);
    }

    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.isMobileMenuActive()) {
      this.renderMobileBios(ctx);
      return;
    }

    ctx.save();
    ctx.fillStyle = '#0A0B0D';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    const winterActive = this.isWinterActive();

    // Subtle calibration perimeter frame
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, CRT_CANVAS_WIDTH - 36, CRT_CANVAS_HEIGHT - 36);

    // Zero-cost monochrome ASCII winter snowfall in the side margins (2 FPS cadence)
    if (winterActive) {
      ctx.fillStyle = 'rgba(228, 228, 231, 0.34)';
      ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const spanY = 278;
      const topY = 78;
      for (let i = 0; i < BIOS_WINTER_FLAKES.length; i++) {
        const flake = BIOS_WINTER_FLAKES[i];
        const y =
          topY +
          ((((flake.startY - topY + this.elapsed * flake.speed) % spanY) +
            spanY) %
            spanY);
        const swayX = flake.x + Math.sin(this.elapsed * 0.9 + i * 1.3) * 6;
        ctx.fillText(flake.glyph, Math.round(swayX), Math.round(y));
      }
    }

    // Top BIOS header bar (sized for crisp desk-overview legibility)
    ctx.fillStyle = '#F4F4F5';
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('AV // BIOS v2.6', 32, 32);

    if (winterActive) {
      ctx.fillStyle = '#D4D4D8';
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('· WINTER', 214, 34);
    }

    // Live clock top-right
    const now = new Date();
    const clockText = now.toTimeString().slice(0, 8);
    ctx.textAlign = 'right';
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#D4D4D8';
    ctx.fillText(clockText, CRT_CANVAS_WIDTH - 32, 32);

    // Divider line
    ctx.fillStyle = 'rgba(228, 228, 231, 0.28)';
    ctx.fillRect(32, 62, CRT_CANVAS_WIDTH - 64, 1.5);

    const cx = CRT_CANVAS_WIDTH / 2;

    // Live session counter tag (SESSION #00000 until resolved -> SESSION #00418)
    const sessionTag = formatBiosSessionReadout(this.sessionVisitCount);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(sessionTag, cx, 92);

    // Animated </> -> AV monogram centerpiece
    const cycle = (this.elapsed % 4.6) / 4.6;
    const isMonogram = cycle > 0.45 && cycle < 0.92;
    const cy = 190;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp registration corners around emblem
    const boxW = 248;
    const boxH = 122;
    const bx = cx - boxW / 2;
    const by = cy - boxH / 2;
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.42)';
    ctx.lineWidth = 2;
    const tick = 16;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(bx, by + tick);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + tick, by);
    // Top-right
    ctx.moveTo(bx + boxW - tick, by);
    ctx.lineTo(bx + boxW, by);
    ctx.lineTo(bx + boxW, by + tick);
    // Bottom-left
    ctx.moveTo(bx, by + boxH - tick);
    ctx.lineTo(bx, by + boxH);
    ctx.lineTo(bx + tick, by + boxH);
    // Bottom-right
    ctx.moveTo(bx + boxW - tick, by + boxH);
    ctx.lineTo(bx + boxW, by + boxH);
    ctx.lineTo(bx + boxW, by + boxH - tick);
    ctx.stroke();

    if (isMonogram) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 74px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('AV', cx, cy + 2);
    } else {
      ctx.fillStyle = '#F4F4F5';
      ctx.font = 'bold 64px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('</>', cx, cy + 2);
    }

    ctx.fillStyle = '#D4D4D8';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('ANTON VALOIS · STUDIO WORKBENCH', cx, 282);

    // Boot prompt with crisp blinking cursor block (readable from overview camera)
    const showCursor = Math.floor(this.elapsed * 2.4) % 2 === 0;
    const bootPrompt = this.mobileMode
      ? 'TAP CRT TO BOOT'
      : 'SELECT A DISK TO BOOT';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `${bootPrompt}${showCursor ? ' _' : '  '}`,
      cx,
      326,
    );

    // Left / Right desk legend summary
    ctx.fillStyle = 'rgba(228, 228, 231, 0.24)';
    ctx.fillRect(32, 366, CRT_CANVAS_WIDTH - 64, 1.5);

    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    const arcadeCountStr = String(this.arcadeDisks.length).padStart(2, '0');
    const workCountStr = String(this.workDisks.length).padStart(2, '0');
    if (this.workbenchConfig.workDisksEnabled && this.workDisks.length > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#D4D4D8';
      ctx.fillText(`LEFT: ${arcadeCountStr} ARCADE`, 32, 392);

      ctx.textAlign = 'right';
      ctx.fillText(`RIGHT: ${workCountStr} WORK`, CRT_CANVAS_WIDTH - 32, 392);
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#D4D4D8';
      ctx.fillText(
        `ARCADE-ONLY MODE · ${arcadeCountStr} DISKS READY`,
        CRT_CANVAS_WIDTH / 2,
        392,
      );
    }

    // Bottom status / latest dispatch line (clipped neatly inside perimeter frame)
    ctx.textAlign = 'left';
    const activeLine =
      this.statusTimer > 0
        ? this.statusMessage
        : this.latestDispatch
          ? `LATEST DISPATCH · ${this.latestDispatch}`
          : this.statusMessage;
    ctx.fillStyle = this.statusTimer > 0 ? '#FFFFFF' : '#C4C4CC';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${activeLine}`, 32, 430, CRT_CANVAS_WIDTH - 64);

    ctx.restore();
  }
}
