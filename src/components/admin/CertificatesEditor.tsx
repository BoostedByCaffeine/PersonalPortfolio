'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PROFILE } from '../../data/profile';
import type { CmsCertificateRecord } from '../../lib/cmsTypes';
import { isBuiltInCertificateId } from '../../lib/cmsValidation';
import MediaDropzone from './MediaDropzone';

export interface CertificatesEditorProps {
  readonly certificates: readonly CmsCertificateRecord[];
  readonly supabaseConfigured: boolean;
  readonly missingDefaultCount?: number;
  readonly seedingDefaults?: boolean;
  readonly onRestoreDefaults?: () => Promise<void> | void;
  readonly onCertificatesChange: (
    next: CmsCertificateRecord[],
    syncedDefaults?: boolean,
  ) => void;
  readonly onAuthExpired: () => void;
}

interface CertificateFormState {
  mode: 'create' | 'edit';
  id: string;
  sort_order: number;
  is_visible: boolean;
  title: string;
  shortTitle: string;
  certificateType: string;
  issuer: string;
  issuerUnit: string;
  program: string;
  dateIssued: string;
  isoDate: string;
  durationHours: number;
  durationLabel: string;
  platform: string;
  recipient: string;
  signatory: string;
  signatoryRole: string;
  courseCode: string;
  certificateNo: string;
  previewSrc: string | null;
  pdfSrc: string | null;
  downloadFilename: string;
}

const INPUT_CLASS =
  'h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const LABEL_CLASS =
  'block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]';

function createEmptyCertificateForm(nextSortOrder: number): CertificateFormState {
  return {
    mode: 'create',
    id: '',
    sort_order: nextSortOrder,
    is_visible: true,
    title: '',
    shortTitle: '',
    certificateType: 'Certificate of Participation',
    issuer: '',
    issuerUnit: '',
    program: '',
    dateIssued: '2026',
    isoDate: new Date().toISOString().slice(0, 10),
    durationHours: 2,
    durationLabel: '2 Hours',
    platform: 'Online',
    recipient: PROFILE.fullName,
    signatory: '',
    signatoryRole: '',
    courseCode: '',
    certificateNo: '',
    previewSrc: null,
    pdfSrc: null,
    downloadFilename: '',
  };
}

function recordToForm(record: CmsCertificateRecord): CertificateFormState {
  const d = record.data;
  return {
    mode: 'edit',
    id: record.id,
    sort_order: record.sort_order,
    is_visible: record.is_visible,
    title: d.title,
    shortTitle: d.shortTitle,
    certificateType: d.certificateType,
    issuer: d.issuer,
    issuerUnit: d.issuerUnit,
    program: d.program,
    dateIssued: d.dateIssued,
    isoDate: d.isoDate,
    durationHours: d.durationHours,
    durationLabel: d.durationLabel,
    platform: d.platform,
    recipient: d.recipient,
    signatory: d.signatory,
    signatoryRole: d.signatoryRole,
    courseCode: d.courseCode ?? '',
    certificateNo: d.certificateNo ?? '',
    previewSrc: d.previewSrc || null,
    pdfSrc: d.pdfSrc || null,
    downloadFilename: d.downloadFilename,
  };
}

export default function CertificatesEditor({
  certificates,
  supabaseConfigured,
  missingDefaultCount = 0,
  seedingDefaults = false,
  onRestoreDefaults,
  onCertificatesChange,
  onAuthExpired,
}: CertificatesEditorProps) {
  const [drawerForm, setDrawerForm] = useState<CertificateFormState | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!drawerForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingForm) {
        setDrawerForm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerForm, savingForm]);

  const sortedCertificates = useMemo(
    () => [...certificates].sort((a, b) => a.sort_order - b.sort_order),
    [certificates],
  );

  const handleToggleVisibility = async (record: CmsCertificateRecord) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(record.id);
    setErrorNotice(null);
    setStatusNotice(null);
    setConfirmDeleteId(null);

    try {
      const res = await fetch('/api/admin/certificates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_visibility',
          id: record.id,
          is_visible: !record.is_visible,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        certificate?: CmsCertificateRecord;
        error?: string;
      };
      if (!res.ok || !payload.certificate) {
        setErrorNotice(payload.error ?? 'Could not update visibility.');
        return;
      }

      const updated = payload.certificate;
      onCertificatesChange(
        certificates.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStatusNotice(
        updated.is_visible
          ? `Published "${updated.data.shortTitle}" to the credentials table.`
          : `Hidden "${updated.data.shortTitle}" from the credentials table.`,
      );
    } catch {
      setErrorNotice('Network error while updating certificate visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (
      busyId ||
      !supabaseConfigured ||
      targetIndex < 0 ||
      targetIndex >= sortedCertificates.length
    ) {
      return;
    }

    const reordered = [...sortedCertificates];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const updatedOrders = reordered.map((item, idx) => ({
      id: item.id,
      sort_order: idx,
    }));

    setBusyId(moved.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/admin/certificates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reorder',
          items: updatedOrders,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setErrorNotice(payload.error ?? 'Could not save certificate order.');
        return;
      }

      const orderMap = new Map(updatedOrders.map((u) => [u.id, u.sort_order]));
      onCertificatesChange(
        certificates.map((item) =>
          orderMap.has(item.id)
            ? { ...item, sort_order: orderMap.get(item.id)! }
            : item,
        ),
      );
      setStatusNotice(`Updated order for "${moved.data.shortTitle}".`);
    } catch {
      setErrorNotice('Network error while reordering certificates.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (record: CmsCertificateRecord) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(record.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/admin/certificates', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: record.id }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        hiddenBuiltIn?: boolean;
        certificate?: CmsCertificateRecord;
        error?: string;
      };
      if (!res.ok || (!payload.deleted && !payload.hiddenBuiltIn)) {
        setErrorNotice(payload.error ?? 'Could not delete certificate.');
        return;
      }

      if (payload.hiddenBuiltIn && payload.certificate) {
        const updated = payload.certificate;
        onCertificatesChange(
          certificates.map((item) => (item.id === updated.id ? updated : item)),
        );
        setConfirmDeleteId(null);
        setStatusNotice(
          `Hidden built-in certificate "${record.data.shortTitle}" from the credentials table.`,
        );
      } else {
        onCertificatesChange(
          certificates.filter((item) => item.id !== record.id),
        );
        setConfirmDeleteId(null);
        setStatusNotice(`Deleted "${record.data.shortTitle}".`);
      }
    } catch {
      setErrorNotice('Network error while deleting certificate.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!drawerForm || savingForm || !supabaseConfigured) return;

    setSavingForm(true);
    setErrorNotice(null);
    setStatusNotice(null);

    const requestBody = {
      ...(drawerForm.mode === 'edit' ? { id: drawerForm.id } : {}),
      sort_order: drawerForm.sort_order,
      is_visible: drawerForm.is_visible,
      data: {
        title: drawerForm.title.trim(),
        shortTitle: drawerForm.shortTitle.trim() || drawerForm.title.trim(),
        certificateType: drawerForm.certificateType.trim(),
        issuer: drawerForm.issuer.trim(),
        issuerUnit: drawerForm.issuerUnit.trim(),
        program: drawerForm.program.trim(),
        dateIssued: drawerForm.dateIssued.trim(),
        isoDate: drawerForm.isoDate.trim(),
        durationHours: Number(drawerForm.durationHours) || 0,
        durationLabel:
          drawerForm.durationLabel.trim() ||
          `${Number(drawerForm.durationHours) || 0} Hours`,
        platform: drawerForm.platform.trim(),
        recipient: drawerForm.recipient.trim(),
        signatory: drawerForm.signatory.trim(),
        signatoryRole: drawerForm.signatoryRole.trim(),
        courseCode: drawerForm.courseCode.trim() || undefined,
        certificateNo: drawerForm.certificateNo.trim() || undefined,
        previewSrc: drawerForm.previewSrc ?? '',
        pdfSrc: drawerForm.pdfSrc ?? drawerForm.previewSrc ?? '',
        downloadFilename: drawerForm.downloadFilename.trim() || undefined,
      },
    };

    try {
      const res = await fetch('/api/admin/certificates', {
        method: drawerForm.mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        certificate?: CmsCertificateRecord;
        certificates?: CmsCertificateRecord[];
        autoSeededCount?: number;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.certificate) {
        setErrorNotice(
          payload.hint
            ? `${payload.error ?? 'Could not save certificate.'} ${payload.hint}`
            : (payload.error ?? 'Could not save certificate.'),
        );
        return;
      }

      const saved = payload.certificate;
      if (drawerForm.mode === 'create') {
        const didSync = Boolean(
          payload.autoSeededCount && payload.autoSeededCount > 0,
        );
        if (
          Array.isArray(payload.certificates) &&
          payload.certificates.length > 0
        ) {
          onCertificatesChange(payload.certificates, didSync);
        } else {
          onCertificatesChange([...certificates, saved], didSync);
        }
        setStatusNotice(
          didSync
            ? `Created "${saved.data.shortTitle}" and synced ${payload.autoSeededCount} built-in certificates into Supabase.`
            : `Created "${saved.data.shortTitle}".`,
        );
      } else {
        onCertificatesChange(
          certificates.map((item) => (item.id === saved.id ? saved : item)),
        );
        setStatusNotice(`Saved changes to "${saved.data.shortTitle}".`);
      }
      setDrawerForm(null);
    } catch {
      setErrorNotice('Network error while saving certificate.');
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            04 // CREDENTIALS &amp; ARCHIVE CMS
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Certificates
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
            Upload preview images and original PDF certificates to Supabase
            Storage, reorder entries, or archive credentials from the public
            table.
          </p>
        </div>

        <button
          type="button"
          disabled={!supabaseConfigured}
          onClick={() => {
            setErrorNotice(null);
            setDrawerForm(createEmptyCertificateForm(sortedCertificates.length));
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
          <span>New Certificate</span>
        </button>
      </div>

      {supabaseConfigured && missingDefaultCount > 0 && onRestoreDefaults ? (
        <div
          data-testid="restore-default-certificates-banner"
          className="flex flex-col gap-3 border border-[#09090B] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#FAFAFA] dark:bg-[#141417]"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
              <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>
                {missingDefaultCount} Built-In{' '}
                {missingDefaultCount === 1 ? 'Certificate' : 'Certificates'}{' '}
                Missing from Supabase
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
              Restore built-in credentials without overwriting existing entries.
            </p>
          </div>

          <button
            type="button"
            disabled={seedingDefaults}
            onClick={() => void onRestoreDefaults()}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
          >
            {seedingDefaults ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
            ) : (
              <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
            <span>
              {seedingDefaults
                ? 'Restoring...'
                : 'Restore Built-In Certificates'}
            </span>
          </button>
        </div>
      ) : null}

      {statusNotice ? (
        <p
          role="status"
          className="flex items-center gap-2 border border-[#D4D4D8] bg-white px-4 py-2.5 font-mono text-xs text-[#18181B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          <span>{statusNotice}</span>
        </p>
      ) : null}

      {errorNotice ? (
        <p
          role="alert"
          className="border border-[#09090B] bg-[#09090B]/[0.05] px-4 py-2.5 font-mono text-xs text-[#09090B] dark:border-[#FAFAFA] dark:bg-[#FAFAFA]/[0.07] dark:text-[#FAFAFA]"
        >
          {errorNotice}
        </p>
      ) : null}

      {sortedCertificates.length === 0 ? (
        <div className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-8 text-center dark:border-white/10 dark:bg-[#131317]/95">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
            No certificates in Supabase yet.
          </p>
          <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Use the one-click importer in Overview or click New Certificate
            above.
          </p>
        </div>
      ) : (
        <div className="admin-elevated-card overflow-hidden rounded-2xl divide-y divide-zinc-900/8 border border-zinc-900/10 bg-white/95 dark:divide-white/8 dark:border-white/10 dark:bg-[#131317]/95">
          {sortedCertificates.map((record, idx) => {
            const isBusy = busyId === record.id;
            const isConfirming = confirmDeleteId === record.id;
            const isBuiltIn = isBuiltInCertificateId(record.id);

            return (
              <div
                key={record.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="w-6 shrink-0 font-mono text-xs tabular-nums text-[#71717A]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden border border-[#E4E4E7] bg-[#F0F0F0] dark:border-[#27272A] dark:bg-[#101012]">
                    {record.data.previewSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={record.data.previewSrc}
                        alt={record.data.shortTitle}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileText
                        className="h-4 w-4 text-[#71717A]"
                        strokeWidth={1.6}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] ${
                          record.is_visible
                            ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                            : 'border-[#D4D4D8] text-[#71717A] dark:border-[#3F3F46] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {record.is_visible ? 'Visible' : 'Hidden'}
                      </span>

                      {isBuiltIn ? (
                        <span className="border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                          Built-in
                        </span>
                      ) : null}

                      <p className="truncate text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {record.data.shortTitle}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {record.data.issuer} · {record.data.dateIssued} ·{' '}
                      {record.data.durationLabel}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy || idx === 0}
                    onClick={() => handleReorder(idx, -1)}
                    aria-label={`Move ${record.data.shortTitle} up`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || idx === sortedCertificates.length - 1}
                    onClick={() => handleReorder(idx, 1)}
                    aria-label={`Move ${record.data.shortTitle} down`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleVisibility(record)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                    ) : record.is_visible ? (
                      <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                    ) : (
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                    )}
                    <span>{record.is_visible ? 'Hide' : 'Show'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setErrorNotice(null);
                      setConfirmDeleteId(null);
                      setDrawerForm(recordToForm(record));
                    }}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Edit</span>
                  </button>

                  {!isBuiltIn ? (
                    isConfirming ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(record)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[11px] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={1.7} />
                          <span>Confirm</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex h-8 cursor-pointer items-center border border-[#D4D4D8] px-2 font-mono text-[11px] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(record.id)}
                        aria-label={`Delete ${record.data.shortTitle}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Slide-Over Certificate Drawer */}
      {drawerForm ? (
        <div
          className="animate-in fade-in duration-200 fixed inset-0 z-50 flex justify-end bg-[#09090B]/45 backdrop-blur-xs dark:bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-label={
            drawerForm.mode === 'create'
              ? 'Create new certificate'
              : `Edit ${drawerForm.shortTitle}`
          }
        >
          <div className="animate-in slide-in-from-right duration-250 flex h-full w-full max-w-2xl flex-col border-l border-zinc-900/12 bg-[#FAF9F6] text-[#09090B] shadow-2xl dark:border-white/12 dark:bg-[#101014] dark:text-[#FAFAFA]">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-900/10 bg-white/95 px-5 py-4 dark:border-white/10 dark:bg-[#15151A]/95">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                  {drawerForm.mode === 'create'
                    ? 'NEW CREDENTIAL'
                    : `EDITING // ${drawerForm.id}`}
                </p>
                <h2 className="mt-0.5 font-serif text-xl font-normal text-[#09090B] dark:text-[#FAFAFA]">
                  {drawerForm.shortTitle ||
                    drawerForm.title ||
                    'Untitled Certificate'}
                </h2>
              </div>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setDrawerForm(null)}
                aria-label="Close certificate drawer"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <form
              id="cms-certificate-drawer-form"
              onSubmit={handleSubmitForm}
              className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="cert-title" className={LABEL_CLASS}>
                    Full Certificate Title *
                  </label>
                  <input
                    id="cert-title"
                    type="text"
                    required
                    value={drawerForm.title}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, title: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-short" className={LABEL_CLASS}>
                    Short Display Title
                  </label>
                  <input
                    id="cert-short"
                    type="text"
                    value={drawerForm.shortTitle}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, shortTitle: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-type" className={LABEL_CLASS}>
                    Certificate Type
                  </label>
                  <input
                    id="cert-type"
                    type="text"
                    value={drawerForm.certificateType}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, certificateType: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-issuer" className={LABEL_CLASS}>
                    Issuer Organization *
                  </label>
                  <input
                    id="cert-issuer"
                    type="text"
                    required
                    value={drawerForm.issuer}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, issuer: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-unit" className={LABEL_CLASS}>
                    Issuer Unit / Department
                  </label>
                  <input
                    id="cert-unit"
                    type="text"
                    value={drawerForm.issuerUnit}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, issuerUnit: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-program" className={LABEL_CLASS}>
                    Program Name
                  </label>
                  <input
                    id="cert-program"
                    type="text"
                    value={drawerForm.program}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, program: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-platform" className={LABEL_CLASS}>
                    Platform / Venue
                  </label>
                  <input
                    id="cert-platform"
                    type="text"
                    value={drawerForm.platform}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, platform: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-date" className={LABEL_CLASS}>
                    Date Issued (Display)
                  </label>
                  <input
                    id="cert-date"
                    type="text"
                    placeholder="October 9, 2024"
                    value={drawerForm.dateIssued}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, dateIssued: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-iso" className={LABEL_CLASS}>
                    ISO Date (YYYY-MM-DD)
                  </label>
                  <input
                    id="cert-iso"
                    type="text"
                    placeholder="2024-10-09"
                    value={drawerForm.isoDate}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, isoDate: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-hours" className={LABEL_CLASS}>
                    Duration (Hours)
                  </label>
                  <input
                    id="cert-hours"
                    type="number"
                    min={0}
                    max={1000}
                    step="0.5"
                    value={drawerForm.durationHours}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDrawerForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              durationHours: val,
                              durationLabel: `${val} ${val === 1 ? 'Hour' : 'Hours'}`,
                            }
                          : prev,
                      );
                    }}
                    className={`mt-1.5 font-mono tabular-nums ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-duration-label" className={LABEL_CLASS}>
                    Duration Label
                  </label>
                  <input
                    id="cert-duration-label"
                    type="text"
                    value={drawerForm.durationLabel}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, durationLabel: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-code" className={LABEL_CLASS}>
                    Course Code (Optional)
                  </label>
                  <input
                    id="cert-code"
                    type="text"
                    value={drawerForm.courseCode}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, courseCode: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-no" className={LABEL_CLASS}>
                    Certificate Number (Optional)
                  </label>
                  <input
                    id="cert-no"
                    type="text"
                    value={drawerForm.certificateNo}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, certificateNo: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-signatory" className={LABEL_CLASS}>
                    Signatory (Optional)
                  </label>
                  <input
                    id="cert-signatory"
                    type="text"
                    value={drawerForm.signatory}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, signatory: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="cert-signatory-role" className={LABEL_CLASS}>
                    Signatory Role (Optional)
                  </label>
                  <input
                    id="cert-signatory-role"
                    type="text"
                    value={drawerForm.signatoryRole}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, signatoryRole: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* Media Uploads */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
                  Document Assets
                </h3>

                <MediaDropzone
                  label="Preview Image (WebP / PNG / JPG)"
                  folder="certificates"
                  accept="image"
                  value={drawerForm.previewSrc}
                  onChange={(url) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, previewSrc: url } : prev,
                    )
                  }
                  onAuthExpired={onAuthExpired}
                  helperText="Displayed in the lightbox preview"
                />

                <MediaDropzone
                  label="Original Certificate PDF"
                  folder="certificates"
                  accept="pdf"
                  value={drawerForm.pdfSrc}
                  onChange={(url) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, pdfSrc: url } : prev,
                    )
                  }
                  onAuthExpired={onAuthExpired}
                  helperText="Linked to Download PDF / View Original actions"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                <input
                  type="checkbox"
                  checked={drawerForm.is_visible}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, is_visible: e.target.checked } : prev,
                    )
                  }
                  className="h-4 w-4 accent-[#09090B] dark:accent-[#FAFAFA]"
                />
                <span className="font-mono text-xs text-[#09090B] dark:text-[#FAFAFA]">
                  Visible on public credentials ledger
                </span>
              </label>
            </form>

            <div className="flex items-center justify-end gap-2 border-t border-zinc-900/10 bg-white/95 px-5 py-3.5 dark:border-white/10 dark:bg-[#15151A]/95">
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setDrawerForm(null)}
                className="inline-flex h-9 cursor-pointer items-center border border-[#D4D4D8] px-3.5 font-mono text-xs text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="cms-certificate-drawer-form"
                disabled={savingForm}
                className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
              >
                {savingForm ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                ) : (
                  <Save className="h-3.5 w-3.5" strokeWidth={1.7} />
                )}
                <span>
                  {savingForm
                    ? 'Saving...'
                    : drawerForm.mode === 'create'
                      ? 'Create Certificate'
                      : 'Save Changes'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
