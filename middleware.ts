import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function clean(s: string | undefined, fallback: string): string {
  return (s ?? '').replace(/[^\x20-\x7E]/g, '').trim() || fallback;
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });

  const supabase = createServerClient(
    clean(process.env.NEXT_PUBLIC_SUPABASE_URL, 'https://placeholder.supabase.co'),
    clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'placeholder-anon-key'),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) =>
          toSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          ),
      },
    }
  );

  // Refresh session (keeps cookie fresh)
  const { data: { user } } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Payment webhooks carry no session; the route verifies the gateway signature instead.
  const isPublicApi = pathname.startsWith('/api/auth/') || pathname === '/api/billing/webhook';

  // API routes: return 401 JSON instead of redirect
  if (pathname.startsWith('/api/') && !isPublicApi) {
    if (!user) {
      return NextResponse.json(
        { error: { code: 'unauthorized', message: 'Please sign in to continue.' } },
        { status: 401 }
      );
    }
    return response;
  }

  // Protected app routes: redirect to login
  if (pathname.startsWith('/(app)') || pathname.startsWith('/dashboard') ||
      pathname.startsWith('/projects') || pathname.startsWith('/dna') ||
      pathname.startsWith('/billing') || pathname.startsWith('/agency')) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Already authed users visiting auth pages → dashboard
  if ((pathname === '/login' || pathname === '/signup') && user) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = '/dashboard';
    return NextResponse.redirect(dashUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
