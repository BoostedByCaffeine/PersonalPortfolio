'use client';

import { Download, Loader2, Printer, Save, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CmsProfileData } from '../../lib/cmsTypes';
import {
  drawReceiptToCanvas,
  exportReceiptAsPng,
} from '../../lib/receiptRenderer';
import {
  DEFAULT_NOTE_PRINTER_CONFIG,
  resolveHeroSyncedNotePrinter,
  type CmsNotePrinterConfig,
  type NoteInkToneId,
  type NotePaperStockId,
  type NotesBoardLayout,
  type NoteTimestampFormat,
  type PrinterChassisFinish,
  type PrinterCompanionProp,
  type PrinterDetachMode,
  type PrinterFeedCadence,
  type PrinterFoleyProfile,
  type PrinterLedMode,
  type PrinterOledReadout,
  type PrinterTearBarStyle,
  type ReceiptFooterCode,
  type ReceiptHeaderEmblem,
  type ReceiptTearEdgeStyle,
  type ReceiptTemplateId,
  type VisibleSlipCap,
} from '../../lib/siteExperience';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface NotePrinterStudioEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

export default function NotePrinterStudioEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: NotePrinterStudioEditorProps) {
  const [draft, setDraft] = useState<CmsNotePrinterConfig>(() =>
    structuredClone(profile.siteControls.notePrinter),
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeHeroScene = profile.siteControls.hero.activeScene;
  const resolved = useMemo(
    () => resolveHeroSyncedNotePrinter(draft, activeHeroScene),
    [draft, activeHeroScene],
  );

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    drawReceiptToCanvas(canvas, {
      authorName: 'Maya Lin',
      role: 'Designer',
      message: 'Loved the tactile thermal receipt wall and interactive 3D hero stage!',
      dateLabel: '2026.12.23',
      stockId: resolved.paperStock,
      config: resolved,
      stampId: draft.enableVisitorStamps ? 'spark' : null,
      ownerReply: 'Thank you for stopping by the studio!',
      serialId: 'PREVIEW-07',
      drawTearEdges: true,
    });
  }, [draft.enableVisitorStamps, resolved]);

  const handleSave = useCallback(async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteControls: { notePrinter: draft },
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: CmsProfileData;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setError(data.error ?? 'Could not save Note Printer settings.');
        return;
      }
      onProfileSaved(data.profile);
      setNotice('3D Note Printer studio settings published live.');
    } catch {
      setError('Network error while saving Note Printer settings.');
    } finally {
      setSaving(false);
    }
  }, [draft, onAuthExpired, onProfileSaved, saving, supabaseConfigured]);

  const handleTestPng = useCallback(() => {
    void exportReceiptAsPng(
      {
        authorName: 'Maya Lin',
        role: 'Designer',
        message: 'Loved the tactile thermal receipt wall and interactive 3D hero stage!',
        dateLabel: '2026.12.23',
        stockId: resolved.paperStock,
        config: resolved,
        stampId: draft.enableVisitorStamps ? 'spark' : null,
        ownerReply: 'Thank you for stopping by the studio!',
        serialId: 'PREVIEW-07',
      },
      'av-receipt-preview.png',
    );
  }, [draft.enableVisitorStamps, resolved]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            07 // 3D THERMAL PRINTER &amp; WALL
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Note Printer Studio
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDraft(structuredClone(DEFAULT_NOTE_PRINTER_CONFIG))}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saving ? 'Saving...' : 'Save Printer'}</span>
          </button>
        </div>
      </div>

      <AdminAnimatedNotice
        variant="status"
        message={notice}
        onDismiss={() => setNotice(null)}
      />
      <AdminAnimatedNotice
        variant="error"
        message={error}
        onDismiss={() => setError(null)}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* Auto-Sync Banner */}
          <AdminElevatedCard className="flex flex-wrap items-center justify-between gap-3 p-4">
            <label className="inline-flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.autoSyncWithHero}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    autoSyncWithHero: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#09090B] dark:accent-white"
              />
              <div>
                <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                  Auto-Sync Finish, Paper &amp; Ink With Active 3D Hero
                </p>
                <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                  Active hero: <strong>{activeHeroScene}</strong> → {resolved.chassisFinish} / {resolved.paperStock} / {resolved.inkTone}
                </p>
              </div>
            </label>
            <Sparkles className="h-4 w-4 text-[#71717A]" />
          </AdminElevatedCard>

          {/* Hardware */}
          <AdminElevatedCard className="space-y-4 p-5">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
              <Printer className="h-4 w-4" />
              <span>3D Hardware Chassis &amp; Desk Props</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Chassis Finish</span>
                <select
                  disabled={draft.autoSyncWithHero}
                  value={resolved.chassisFinish}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      chassisFinish: e.target.value as PrinterChassisFinish,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="beige-pos">Beige POS</option>
                  <option value="brushed-aluminum">Brushed Aluminum</option>
                  <option value="smoked-acrylic">Smoked Acrylic (Translucent)</option>
                  <option value="walnut-terracotta">Walnut &amp; Terracotta</option>
                  <option value="matte-obsidian">Matte Obsidian</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Mini-OLED Readout</span>
                <select
                  value={draft.oledReadout}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      oledReadout: e.target.value as PrinterOledReadout,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="slip-count">Slip Count</option>
                  <option value="custom-ticker">Custom Ticker</option>
                  <option value="paper-percent">Paper Roll %</option>
                  <option value="local-clock">Local Clock</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Tear Bar Style</span>
                <select
                  value={draft.tearBarStyle}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      tearBarStyle: e.target.value as PrinterTearBarStyle,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="serrated-steel">Serrated Steel</option>
                  <option value="brass-guillotine">Brass Guillotine</option>
                  <option value="matte-perforator">Matte Perforator</option>
                  <option value="flush-slot">Flush Slot</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Companion Prop</span>
                <select
                  value={draft.companionProp}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      companionProp: e.target.value as PrinterCompanionProp,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="spare-roll">Spare Paper Roll</option>
                  <option value="brass-weight">Brass Weight</option>
                  <option value="ceramic-cat">Ceramic Cat</option>
                  <option value="terracotta-sprout">Terracotta Sprout</option>
                  <option value="none">None</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Status LED Mode</span>
                <select
                  value={draft.ledMode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ledMode: e.target.value as PrinterLedMode,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="amber">Amber</option>
                  <option value="emerald">Emerald</option>
                  <option value="site-accent">Site Accent</option>
                  <option value="off">Off</option>
                </select>
              </label>

              <label className="flex items-end pb-2">
                <span className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
                  <input
                    type="checkbox"
                    checked={draft.deskLampRimLight}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        deskLampRimLight: e.target.checked,
                      }))
                    }
                    className="accent-[#09090B] dark:accent-white"
                  />
                  <span>Warm Rim Light</span>
                </span>
              </label>
            </div>

            {draft.oledReadout === 'custom-ticker' && (
              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">OLED Custom Ticker</span>
                <input
                  type="text"
                  maxLength={48}
                  value={draft.oledCustomTicker}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, oledCustomTicker: e.target.value }))
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </label>
            )}
          </AdminElevatedCard>

          {/* Paper & Receipt Template */}
          <AdminElevatedCard className="space-y-4 p-5">
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Paper Stock, Ink &amp; Receipt Template
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Default Paper Stock</span>
                <select
                  disabled={draft.autoSyncWithHero}
                  value={resolved.paperStock}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      paperStock: e.target.value as NotePaperStockId,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="thermal-white">Thermal White</option>
                  <option value="archive-cream">Archive Cream</option>
                  <option value="blueprint-grid">Blueprint Grid</option>
                  <option value="botanical-kraft">Botanical Kraft</option>
                  <option value="inverted-carbon">Inverted Carbon</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Ink Tone</span>
                <select
                  disabled={draft.autoSyncWithHero}
                  value={resolved.inkTone}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      inkTone: e.target.value as NoteInkToneId,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="deep-carbon">Deep Carbon</option>
                  <option value="faded-slate">Faded Slate</option>
                  <option value="cobalt-blue">Cobalt Blue</option>
                  <option value="espresso-sepia">Espresso Sepia</option>
                  <option value="botanical-green">Botanical Green</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Receipt Template</span>
                <select
                  value={draft.receiptTemplate}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      receiptTemplate: e.target.value as ReceiptTemplateId,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="pos-classic">POS Classic</option>
                  <option value="signal-telemetry">Signal Telemetry</option>
                  <option value="studio-postage">Studio Postage</option>
                  <option value="editorial-specimen">Editorial Specimen</option>
                  <option value="archive-tag">Archive Tag</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Header Emblem</span>
                <select
                  value={draft.headerEmblem}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      headerEmblem: e.target.value as ReceiptHeaderEmblem,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="none">None</option>
                  <option value="monogram">AV Monogram</option>
                  <option value="spark">Spark</option>
                  <option value="leaf">Leaf</option>
                  <option value="wave">Wave</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Footer Code</span>
                <select
                  value={draft.footerCode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      footerCode: e.target.value as ReceiptFooterCode,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="none">None</option>
                  <option value="barcode-1d">1D Barcode</option>
                  <option value="portfolio-qr">Scannable QR Code</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Tear Edge Style</span>
                <select
                  value={draft.tearEdgeStyle}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      tearEdgeStyle: e.target.value as ReceiptTearEdgeStyle,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="zigzag">Zigzag</option>
                  <option value="torn-fiber">Torn Fiber</option>
                  <option value="straight">Straight Cut</option>
                  <option value="perforated">Perforated</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                maxLength={42}
                value={draft.headerTitle}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, headerTitle: e.target.value }))
                }
                placeholder="Receipt Header Title"
                className={ADMIN_INPUT_CLASS}
              />
              <input
                type="text"
                maxLength={42}
                value={draft.headerSubtitle}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, headerSubtitle: e.target.value }))
                }
                placeholder="Receipt Subtitle"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A]">
                Thermal Grit &amp; Printhead Banding: {draft.thermalGrit}%
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={draft.thermalGrit}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    thermalGrit: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#09090B] dark:accent-white"
              />
            </label>
          </AdminElevatedCard>

          {/* Mechanics & Notes Wall */}
          <AdminElevatedCard className="space-y-4 p-5">
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Feed Physics &amp; Notes Wall Layout
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Feed Cadence</span>
                <select
                  value={draft.feedCadence}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      feedCadence: e.target.value as PrinterFeedCadence,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="smooth-thermal">Smooth Thermal</option>
                  <option value="stepped-mechanical">Stepped Mechanical</option>
                  <option value="dot-matrix">Dot Matrix</option>
                  <option value="instant">Instant</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Detach Mode</span>
                <select
                  value={draft.detachMode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      detachMode: e.target.value as PrinterDetachMode,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="auto-detach">Auto-Detach &amp; Pin</option>
                  <option value="manual-pull">Manual Pull / Click to Rip</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Foley Profile</span>
                <select
                  value={draft.foleyProfile}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      foleyProfile: e.target.value as PrinterFoleyProfile,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="silent">Silent</option>
                  <option value="thermal-whir">Thermal Whir</option>
                  <option value="mechanical-clicks">Mechanical Clicks</option>
                  <option value="dot-matrix-buzz">Dot-Matrix Buzz</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Notes Wall Layout</span>
                <select
                  value={draft.boardLayout}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      boardLayout: e.target.value as NotesBoardLayout,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="magnetic-grid">Magnetic Grid</option>
                  <option value="order-rail">Order Rail</option>
                  <option value="continuous-feed">Continuous Feed Tape</option>
                  <option value="desk-pile">Desk Pile</option>
                  <option value="ledger-index">Ledger Index</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Visible Slip Cap</span>
                <select
                  value={draft.visibleSlipCap}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      visibleSlipCap: Number(e.target.value) as VisibleSlipCap,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value={6}>6 Slips</option>
                  <option value={12}>12 Slips</option>
                  <option value={18}>18 Slips</option>
                  <option value={24}>24 Slips</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">Timestamp Format</span>
                <select
                  value={draft.timestampFormat}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      timestampFormat: e.target.value as NoteTimestampFormat,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="exact">Exact (YYYY.MM.DD HH:MM)</option>
                  <option value="relative">Relative (14m ago)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">
                  Paper Curl Tension: {draft.paperCurlTension}%
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.paperCurlTension}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      paperCurlTension: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#09090B] dark:accent-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A]">
                  Low-Paper Reload Interval (0 = off): {draft.lowPaperReloadInterval}
                </span>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={draft.lowPaperReloadInterval}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      lowPaperReloadInterval: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#09090B] dark:accent-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={draft.enableVisitorStamps}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, enableVisitorStamps: e.target.checked }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>Visitor Stamps Picker</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={draft.enablePngExport}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, enablePngExport: e.target.checked }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>Allow PNG Receipt Export</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={draft.pinnedWelcomeEnabled}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, pinnedWelcomeEnabled: e.target.checked }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>Pin Welcome Receipt (#1)</span>
              </label>
            </div>

            {draft.pinnedWelcomeEnabled && (
              <textarea
                rows={2}
                maxLength={200}
                value={draft.pinnedWelcomeText}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, pinnedWelcomeText: e.target.value }))
                }
                className="w-full rounded-xl border border-zinc-900/12 bg-white px-3 py-2 text-xs text-[#09090B] focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#131317] dark:text-white dark:focus:border-white"
                placeholder="Pinned welcome note message..."
              />
            )}
          </AdminElevatedCard>
        </div>

        {/* Sticky Live 2D Receipt Preview */}
        <div className="xl:sticky xl:top-24 xl:self-start">
          <AdminElevatedCard className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
                Live 2D Receipt Preview
              </span>
              <button
                type="button"
                onClick={handleTestPng}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-zinc-900/12 px-2 font-mono text-[10px] text-[#18181B] hover:border-[#09090B] dark:border-white/12 dark:text-white"
              >
                <Download className="h-3 w-3" />
                <span>PNG</span>
              </button>
            </div>
            <div className="flex justify-center rounded-xl border border-zinc-900/8 bg-[#E9E7E0]/60 p-3 dark:border-white/8 dark:bg-[#0B0B0E]">
              <canvas
                ref={previewCanvasRef}
                width={512}
                height={680}
                className="h-auto w-full max-w-[290px] drop-shadow-md"
              />
            </div>
          </AdminElevatedCard>
        </div>
      </div>
    </div>
  );
}
