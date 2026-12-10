import { NextResponse } from 'next/server';
import { getServerAdminSession } from '@/src/lib/adminSessionServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET() {
  const session = await getServerAdminSession();
  if (!session.authenticated) {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { authenticated: true, email: session.email },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
