/**
 * FlowCanvas - Authentication & Identity Resolution Boundary
 *
 * Enforces server-side user identity verification.
 * - In `supabase` mode: validates Bearer JWT tokens against Supabase Auth (`/auth/v1/user`).
 * - In `demo` mode (local development before Supabase is connected): resolves a local demo
 *   profile from the `X-Demo-User-Id` header so multi-user isolation can be tested locally.
 *
 * Protected API endpoints MUST reject requests without a resolved authenticated user (401).
 */

export const DEMO_USERS = Object.freeze([
  { id: 'user-adam', name: 'Adam Abdelazim', email: 'adam@flowcanvas.local', role: 'leader' },
  { id: 'user-mazen', name: 'Mazen El-Sayed', email: 'mazen@flowcanvas.local', role: 'member' },
  { id: 'user-mohamed', name: 'Mohamed El-Daghidi', email: 'mohamed@flowcanvas.local', role: 'member' },
  { id: 'user-maha', name: 'Maha', email: 'maha@flowcanvas.local', role: 'member' },
  { id: 'user-hagar', name: 'Hagar', email: 'hagar@flowcanvas.local', role: 'member' }
]);

const DEMO_USER_MAP = new Map(DEMO_USERS.map(u => [u.id, u]));

/**
 * Resolve and verify the current user from an incoming HTTP request.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {Object} config
 * @returns {Promise<{ ok: boolean, status?: number, error?: string, user?: Object }>}
 */
export async function resolveAuthUser(req, config) {
  const mode = config?.authMode || 'demo';

  if (mode === 'supabase') {
    const supabaseUrl = config?.supabase?.url;
    const supabaseAnonKey = config?.supabase?.anonKey;

    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        ok: false,
        status: 503,
        error: 'Supabase authentication is enabled (AUTH_MODE=supabase) but SUPABASE_URL or SUPABASE_ANON_KEY is not configured.'
      };
    }

    const authHeader = req.headers['authorization'] || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (!match) {
      return {
        ok: false,
        status: 401,
        error: 'Authentication required. Missing Bearer access token.'
      };
    }

    const token = match[1].trim();
    try {
      const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey
        }
      });

      if (!response.ok) {
        return {
          ok: false,
          status: 401,
          error: 'Invalid or expired authentication token.'
        };
      }

      const supaUser = await response.json();
      if (!supaUser || !supaUser.id) {
        return {
          ok: false,
          status: 401,
          error: 'Unable to verify authenticated user identity.'
        };
      }

      return {
        ok: true,
        user: {
          id: supaUser.id,
          email: supaUser.email || '',
          name: supaUser.user_metadata?.full_name || supaUser.email || 'User',
          role: supaUser.role || 'authenticated',
          authProvider: 'supabase'
        }
      };
    } catch (err) {
      return {
        ok: false,
        status: 503,
        error: `Failed to verify token with Supabase Auth: ${err.message}`
      };
    }
  }

  // Local Demo Mode (`AUTH_MODE=demo`)
  const demoHeader = req.headers['x-demo-user-id'];
  const authHeader = req.headers['authorization'] || '';
  const bearerMatch = /^Bearer\s+demo:([a-zA-Z0-9_-]+)$/i.exec(authHeader);

  const requestedId = (typeof demoHeader === 'string' && demoHeader.trim()) ||
    (bearerMatch ? bearerMatch[1].trim() : '');

  if (!requestedId) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Select a demo user or provide X-Demo-User-Id header.'
    };
  }

  const known = DEMO_USER_MAP.get(requestedId);
  if (!known) {
    return {
      ok: false,
      status: 401,
      error: `Unknown demo user identity "${requestedId}".`
    };
  }

  return {
    ok: true,
    user: { ...known, authProvider: 'demo' }
  };
}
