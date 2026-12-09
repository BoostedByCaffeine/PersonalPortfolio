import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/src/lib/supabaseServer';
import { isLikelyBotUserAgent } from '@/src/lib/telemetry';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

async function readCurrentVisits(): Promise<{
  visits: number | null;
  configured: boolean;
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
    console.error('[api/visits] Failed to fetch site_metrics:', error.message);
    return { visits: null, configured: true };
  }

  const parsed =
    typeof data?.count === 'number'
      ? data.count
      : typeof data?.count === 'string'
        ? Number.parseInt(data.count, 10)
        : 0;

  return {
    visits: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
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
    console.error('[api/visits] Unexpected GET failure:', err);
    return NextResponse.json(
      { visits: null, configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { visits: null, configured: false },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    // Filter out bots/crawlers cleanly without inflating counts
    const userAgent = req.headers.get('user-agent');
    if (isLikelyBotUserAgent(userAgent)) {
      const current = await readCurrentVisits();
      return NextResponse.json(current, {
        status: 200,
        headers: NO_STORE_HEADERS,
      });
    }

    const { data, error } = await supabase.rpc('increment_site_visits');
    if (error) {
      console.error(
        '[api/visits] Failed to invoke increment_site_visits:',
        error.message,
      );
      const fallback = await readCurrentVisits();
      return NextResponse.json(fallback, {
        status: 200,
        headers: NO_STORE_HEADERS,
      });
    }

    const parsed =
      typeof data === 'number'
        ? data
        : typeof data === 'string'
          ? Number.parseInt(data, 10)
          : 0;

    return NextResponse.json(
      {
        visits: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
        configured: true,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('[api/visits] Unexpected POST failure:', err);
    return NextResponse.json(
      { visits: null, configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}
