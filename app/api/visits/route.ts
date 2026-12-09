import { NextRequest, NextResponse } from 'next/server';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  isSupabaseConfigured,
  logSupabaseError,
  type SupabaseDiagnosticCode,
} from '@/src/lib/supabaseServer';
import { isLikelyBotUserAgent } from '@/src/lib/telemetry';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

function parseVisitCount(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : null;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Number.parseInt(raw.trim(), 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  if (Array.isArray(raw) && raw.length > 0) {
    const first = raw[0];
    if (first && typeof first === 'object') {
      const obj = first as Record<string, unknown>;
      return parseVisitCount(obj.increment_site_visits ?? obj.count);
    }
    return parseVisitCount(first);
  }
  return null;
}

async function readCurrentVisits(): Promise<{
  visits: number | null;
  configured: boolean;
  code?: SupabaseDiagnosticCode;
  hint?: string;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { visits: null, configured: false };
  }

  const { data, error } = await supabase
    .from('site_metrics')
    .select('count')
    .eq('key', 'portfolio_visits')
    .maybeSingle();

  if (error) {
    const code = logSupabaseError(
      'api/visits',
      'GET site_metrics failed',
      error,
    );
    return {
      visits: null,
      configured: true,
      code,
      hint: getSupabaseDiagnosticHint(code),
    };
  }

  if (!data) {
    return { visits: 0, configured: true };
  }

  const parsed = parseVisitCount(data.count);
  return {
    visits: parsed ?? 0,
    configured: true,
  };
}

export async function GET() {
  try {
    const result = await readCurrentVisits();
    return NextResponse.json(result, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    const code = logSupabaseError('api/visits', 'Unexpected GET failure', err);
    return NextResponse.json(
      { visits: null, configured: isSupabaseConfigured(), code },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { visits: null, configured: false, incremented: false },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    // Filter out bots/crawlers cleanly without inflating counts
    const userAgent = req.headers.get('user-agent');
    if (isLikelyBotUserAgent(userAgent)) {
      const current = await readCurrentVisits();
      return NextResponse.json(
        { ...current, incremented: false },
        {
          status: 200,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const { data, error } = await supabase.rpc('increment_site_visits');
    if (error) {
      const code = logSupabaseError(
        'api/visits',
        'POST rpc increment_site_visits failed',
        error,
      );
      const fallback = await readCurrentVisits();
      return NextResponse.json(
        {
          visits: fallback.visits,
          configured: true,
          incremented: false,
          code,
        },
        {
          status: 200,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const parsed = parseVisitCount(data);
    if (parsed === null) {
      const code = logSupabaseError(
        'api/visits',
        'POST rpc increment_site_visits returned non-numeric payload',
        new Error(`Unexpected RPC payload type: ${typeof data}`),
      );
      const fallback = await readCurrentVisits();
      return NextResponse.json(
        {
          visits: fallback.visits,
          configured: true,
          incremented: false,
          code,
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        visits: parsed,
        configured: true,
        incremented: true,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError('api/visits', 'Unexpected POST failure', err);
    return NextResponse.json(
      {
        visits: null,
        configured: isSupabaseConfigured(),
        incremented: false,
        code,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}
