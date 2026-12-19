'use client';

import { FileText, Loader2, Upload, X } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { CMS_UPLOAD_MAX_BYTES } from '../../lib/cmsValidation';

export interface MediaDropzoneProps {
  readonly label: string;
  readonly folder: 'avatar' | 'projects' | 'certificates' | 'media';
  readonly accept: 'image' | 'pdf';
  readonly value: string | null | undefined;
  readonly onChange: (nextUrl: string | null) => void;
  readonly onAuthExpired?: () => void;
  readonly helperText?: string;
  readonly previewAspect?: 'square' | 'landscape';
  readonly disabled?: boolean;
}

const IMAGE_ACCEPT_ATTR = 'image/webp,image/png,image/jpeg,.webp,.png,.jpg,.jpeg';
const PDF_ACCEPT_ATTR = 'application/pdf,.pdf';

export default function MediaDropzone({
  label,
  folder,
  accept,
  value,
  onChange,
  onAuthExpired,
  helperText,
  previewAspect = 'landscape',
  disabled = false,
}: MediaDropzoneProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showManualInput, setShowManualInput] = useState(false);

  const uploadFile = useCallback(
    async (file: File) => {
      if (disabled || uploading) return;
      setError(null);

      if (file.size <= 0) {
        setError('Selected file is empty.');
        return;
      }

      if (file.size > CMS_UPLOAD_MAX_BYTES) {
        setError('File exceeds the 5 MB limit.');
        return;
      }

      const lowerType = (file.type || '').toLowerCase();
      if (accept === 'image') {
        const validImageTypes = ['image/webp', 'image/png', 'image/jpeg', 'image/jpg'];
        if (lowerType && !validImageTypes.includes(lowerType)) {
          setError('Only WebP, PNG, and JPG/JPEG images are allowed.');
          return;
        }
      } else if (lowerType && lowerType !== 'application/pdf') {
        setError('Only PDF documents are allowed in this slot.');
        return;
      }

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder);

        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          body: formData,
        });

        if (res.status === 401) {
          onAuthExpired?.();
          return;
        }

        const payload = (await res.json().catch(() => ({}))) as {
          url?: string;
          error?: string;
          hint?: string;
        };

        if (!res.ok || !payload.url) {
          setError(
            payload.hint
              ? `${payload.error ?? 'Upload failed.'} ${payload.hint}`
              : (payload.error ?? 'Upload failed.'),
          );
          return;
        }

        onChange(payload.url);
      } catch {
        setError('Network error while uploading file.');
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [accept, disabled, folder, onAuthExpired, onChange, uploading],
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (disabled || uploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const cleanValue = typeof value === 'string' && value.trim() ? value.trim() : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowManualInput((prev) => !prev)}
            className="cursor-pointer font-mono text-[10px] text-[#71717A] underline underline-offset-4 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
          >
            {showManualInput ? 'Hide URL' : 'Paste URL'}
          </button>
          {cleanValue ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChange(null);
              }}
              disabled={disabled || uploading}
              className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#71717A] hover:text-[#09090B] disabled:opacity-50 dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
            >
              <X className="h-3 w-3" strokeWidth={1.7} />
              <span>Clear</span>
            </button>
          ) : null}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-xl border transition-all duration-150 ${
          dragging
            ? 'scale-[1.01] border-[#09090B] bg-[#09090B]/[0.05] shadow-sm dark:border-[#FAFAFA] dark:bg-[#FAFAFA]/[0.07]'
            : 'border-dashed border-zinc-900/18 bg-[#F8F7F3] dark:border-white/15 dark:bg-[#0E0E12]'
        }`}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept={accept === 'image' ? IMAGE_ACCEPT_ATTR : PDF_ACCEPT_ATTR}
          onChange={handleFileChange}
          disabled={disabled || uploading}
          className="sr-only"
        />

        {cleanValue ? (
          <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
            {accept === 'image' ? (
              <div
                className={`relative shrink-0 overflow-hidden border border-[#E4E4E7] bg-[#101012] dark:border-[#27272A] ${
                  previewAspect === 'square' ? 'h-20 w-20' : 'h-16 w-28'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cleanValue}
                  alt={label}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center border border-[#E4E4E7] bg-white text-[#52525B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]">
                <FileText className="h-5 w-5" strokeWidth={1.5} />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate font-mono text-[11px] text-[#09090B] dark:text-[#FAFAFA]">
                {cleanValue}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled || uploading}
                  className="inline-flex h-7 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[10.5px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                >
                  {uploading ? (
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.7} />
                  ) : (
                    <Upload className="h-3 w-3" strokeWidth={1.7} />
                  )}
                  <span>{uploading ? 'Uploading...' : 'Replace File'}</span>
                </button>

                <a
                  href={cleanValue}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10.5px] text-[#71717A] underline underline-offset-4 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
                >
                  Open
                </a>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 px-4 py-5 text-center transition-colors hover:bg-white/60 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#141417]"
          >
            {uploading ? (
              <Loader2
                className="h-4 w-4 animate-spin text-[#09090B] dark:text-[#FAFAFA]"
                strokeWidth={1.7}
              />
            ) : (
              <Upload
                className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]"
                strokeWidth={1.6}
              />
            )}
            <span className="font-mono text-[11px] text-[#18181B] dark:text-[#E4E4E7]">
              {uploading
                ? 'Uploading to Supabase Storage...'
                : accept === 'image'
                  ? 'Drop WebP, PNG, or JPG here or click to upload'
                  : 'Drop PDF document here or click to upload'}
            </span>
            <span className="font-mono text-[10px] text-[#71717A] dark:text-[#71717A]">
              {helperText ?? 'Max 5 MB · Saved to portfolio-media bucket'}
            </span>
          </button>
        )}
      </div>

      {showManualInput ? (
        <input
          type="text"
          value={cleanValue ?? ''}
          onChange={(e) => {
            setError(null);
            onChange(e.target.value.trim() ? e.target.value : null);
          }}
          placeholder={
            accept === 'image'
              ? 'https://... or /assets/images/...'
              : 'https://... or /assets/certificates/...'
          }
          className="h-8.5 w-full rounded-xl border border-zinc-900/14 bg-white px-3 font-mono text-[11px] text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:focus:border-white"
        />
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border border-[#09090B] bg-[#09090B]/[0.05] px-2.5 py-1.5 font-mono text-[11px] text-[#09090B] dark:border-[#FAFAFA] dark:bg-[#FAFAFA]/[0.07] dark:text-[#FAFAFA]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
