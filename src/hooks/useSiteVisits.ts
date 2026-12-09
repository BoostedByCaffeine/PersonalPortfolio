'use client';

import { useEffect, useState } from 'react';
import {
  markVisitLoggedForSession,
  shouldLogVisitForSession,
} from '../lib/telemetry';

export interface SiteVisitsState {
  visits: number | null;
  configured: boolean;
  loading: boolean;
}

interface VisitsApiResponse {
  visits?: number | null;
  configured?: boolean;
}

interface ResolvedVisitsPayload {
  visits: number | null;
  configured: boolean;
}

// Module-scoped in-flight request deduplicator so React 19 Strict Mode double-mounts
// never fire two concurrent POST /api/visits increments in the same browser session.
let inflightVisitsPromise: Promise<ResolvedVisitsPayload> | null = null;
let cachedSessionVisits: ResolvedVisitsPayload | null = null;

function fetchOrReuseSessionVisits(): Promise<ResolvedVisitsPayload> {
  if (cachedSessionVisits !== null) {
    return Promise.resolve(cachedSessionVisits);
  }
  if (inflightVisitsPromise !== null) {
    return inflightVisitsPromise;
  }

  let storage: Pick<Storage, 'getItem' | 'setItem'> | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }

  const shouldPost = shouldLogVisitForSession(storage);

  inflightVisitsPromise = (async () => {
    try {
      const res = await fetch('/api/visits', {
        method: shouldPost ? 'POST' : 'GET',
        cache: 'no-store',
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as VisitsApiResponse;
      const configured = Boolean(data.configured);
      const visits = typeof data.visits === 'number' ? data.visits : null;

      if (shouldPost && configured) {
        markVisitLoggedForSession(storage);
      }

      const resolved: ResolvedVisitsPayload = { visits, configured };
      if (configured && visits !== null) {
        cachedSessionVisits = resolved;
      }
      return resolved;
    } catch {
      return { visits: null, configured: false };
    } finally {
      inflightVisitsPromise = null;
    }
  })();

  return inflightVisitsPromise;
}

/**
 * Session-deduplicated portfolio visit hook.
 * Fires POST /api/visits strictly once per browser session (tracked via sessionStorage
 * key `av_portfolio_visit_logged` and deduplicated across Strict Mode double-mounts),
 * then uses GET /api/visits on subsequent reloads. Degrades silently to
 * `{ visits: null, configured: false }` when Supabase environment variables are absent.
 */
export function useSiteVisits(): SiteVisitsState {
  const [state, setState] = useState<SiteVisitsState>(() =>
    cachedSessionVisits
      ? {
          visits: cachedSessionVisits.visits,
          configured: cachedSessionVisits.configured,
          loading: false,
        }
      : {
          visits: null,
          configured: false,
          loading: true,
        },
  );

  useEffect(() => {
    let active = true;

    void fetchOrReuseSessionVisits().then((resolved) => {
      if (!active) return;
      setState({
        visits: resolved.visits,
        configured: resolved.configured,
        loading: false,
      });
    });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
