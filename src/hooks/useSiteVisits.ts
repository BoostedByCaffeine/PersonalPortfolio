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

/**
 * Session-deduplicated portfolio visit hook.
 * Fires POST /api/visits once per browser session (tracked via sessionStorage
 * key `av_portfolio_visit_logged`), then uses GET /api/visits on subsequent
 * reloads. Degrades silently to `{ visits: null, configured: false }` when
 * Supabase environment variables are not configured.
 */
export function useSiteVisits(): SiteVisitsState {
  const [state, setState] = useState<SiteVisitsState>({
    visits: null,
    configured: false,
    loading: true,
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const syncVisits = async () => {
      let storage: Pick<Storage, 'getItem' | 'setItem'> | null = null;
      try {
        storage = window.sessionStorage;
      } catch {
        storage = null;
      }

      const shouldPost = shouldLogVisitForSession(storage);

      try {
        const res = await fetch('/api/visits', {
          method: shouldPost ? 'POST' : 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as VisitsApiResponse;
        if (!active) return;

        if (shouldPost && data.configured) {
          markVisitLoggedForSession(storage);
        }

        setState({
          visits: typeof data.visits === 'number' ? data.visits : null,
          configured: Boolean(data.configured),
          loading: false,
        });
      } catch {
        if (!active) return;
        setState({
          visits: null,
          configured: false,
          loading: false,
        });
      }
    };

    void syncVisits();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return state;
}
