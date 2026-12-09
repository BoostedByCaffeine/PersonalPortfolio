'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSiteVisits } from '../hooks/useSiteVisits';
import type { PublicVisitorNote } from '../lib/notesValidation';

interface PortfolioTelemetryContextValue {
  visits: number | null;
  visitsConfigured: boolean;
  visitsLoading: boolean;
  notes: PublicVisitorNote[];
  latestNote: PublicVisitorNote | null;
  notesConfigured: boolean;
  notesLoading: boolean;
  prependNote: (note: PublicVisitorNote) => void;
}

const DEFAULT_CONTEXT: PortfolioTelemetryContextValue = {
  visits: null,
  visitsConfigured: false,
  visitsLoading: false,
  notes: [],
  latestNote: null,
  notesConfigured: false,
  notesLoading: false,
  prependNote: () => {},
};

const PortfolioTelemetryContext =
  createContext<PortfolioTelemetryContextValue>(DEFAULT_CONTEXT);

interface NotesApiResponse {
  notes?: PublicVisitorNote[];
  configured?: boolean;
}

/**
 * Shared client telemetry & dispatch provider so the Hero CRT BIOS,
 * Section 07 Workbench Notes, and SiteFooter consume one single live
 * source of truth for visit counts and visitor notes.
 */
export function PortfolioTelemetryProvider({
  children,
}: {
  children: ReactNode;
}) {
  const {
    visits,
    configured: visitsConfigured,
    loading: visitsLoading,
  } = useSiteVisits();

  const [notes, setNotes] = useState<PublicVisitorNote[]>([]);
  const [notesConfigured, setNotesConfigured] = useState(false);
  const [notesLoading, setNotesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadNotes = async () => {
      try {
        const res = await fetch('/api/notes', {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as NotesApiResponse;
        if (!active) return;
        setNotes(Array.isArray(data.notes) ? data.notes : []);
        setNotesConfigured(Boolean(data.configured));
        setNotesLoading(false);
      } catch {
        if (!active) return;
        setNotes([]);
        setNotesConfigured(false);
        setNotesLoading(false);
      }
    };

    void loadNotes();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const prependNote = useCallback((note: PublicVisitorNote) => {
    setNotesConfigured(true);
    setNotes((prev) => {
      const deduped = prev.filter((item) => item.id !== note.id);
      return [note, ...deduped].slice(0, 18);
    });
  }, []);

  const value = useMemo<PortfolioTelemetryContextValue>(
    () => ({
      visits,
      visitsConfigured,
      visitsLoading,
      notes,
      latestNote: notes[0] ?? null,
      notesConfigured,
      notesLoading,
      prependNote,
    }),
    [
      visits,
      visitsConfigured,
      visitsLoading,
      notes,
      notesConfigured,
      notesLoading,
      prependNote,
    ],
  );

  return (
    <PortfolioTelemetryContext.Provider value={value}>
      {children}
    </PortfolioTelemetryContext.Provider>
  );
}

export function usePortfolioTelemetry(): PortfolioTelemetryContextValue {
  return useContext(PortfolioTelemetryContext);
}
