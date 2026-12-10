import { NextResponse } from 'next/server';
import { buildAdminSessionCookieOptions } from '@/src/lib/adminAuth';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function POST() {
  const response = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  response.cookies.set({
    ...buildAdminSessionCookieOptions(0),
    value: '',
  });
  return response;
}
