/**
 * FlowCanvas - Environment & Runtime Configuration
 *
 * Centralizes all configuration variables with safe local defaults.
 * Never stores hardcoded secrets or credentials.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export function loadConfig(overrides = {}) {
  const env = process.env;
  const authMode = (overrides.authMode || env.AUTH_MODE || 'demo').toLowerCase();
  const storageDriver = (overrides.storageDriver || env.STORAGE_DRIVER || 'file').toLowerCase();

  return {
    port: Number(overrides.port ?? env.PORT ?? 3000),
    host: overrides.host || env.HOST || '127.0.0.1',
    rootDir: ROOT_DIR,
    publicDir: overrides.publicDir || path.join(ROOT_DIR, 'public'),
    dataDir: overrides.dataDir || env.DATA_DIR || path.join(ROOT_DIR, 'data'),
    authMode, // 'demo' | 'supabase'
    storageDriver, // 'file' | 'memory' | 'supabase'
    supabase: {
      url: overrides.supabaseUrl ?? env.SUPABASE_URL ?? '',
      anonKey: overrides.supabaseAnonKey ?? env.SUPABASE_ANON_KEY ?? '',
      serviceRoleKey: overrides.supabaseServiceRoleKey ?? env.SUPABASE_SERVICE_ROLE_KEY ?? '',
      jwtSecret: overrides.supabaseJwtSecret ?? env.SUPABASE_JWT_SECRET ?? ''
    }
  };
}
