import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// Explicit local-only seed. No service accounts, realm-admin roles or production destination.
const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://localhost:8180';
const issuer = `${origin}/realms/quantify`;
const destination = resolve(root, 'infrastructure/keycloak/private/team-admins.json');
async function main() {
  const env = parseEnv(readFileSync(resolve(root, 'infrastructure/docker/.env.local'), 'utf8'));
  const response = await fetch(`${origin}/realms/master/protocol/openid-connect/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: env.KC_BOOTSTRAP_ADMIN_USERNAME, password: env.KC_BOOTSTRAP_ADMIN_PASSWORD }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Local Keycloak operator authentication failed; existing accounts preserved');
  const { access_token } = await response.json();
  async function admin(path, method = 'GET', body) {
    const r = await fetch(`${origin}/admin/realms/quantify${path}`, { method,
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`Local Keycloak operation failed: HTTP ${r.status}`);
    return r.status === 204 || r.status === 201 ? null : r.json();
  }
  const role = await admin('/roles/admin');
  mkdirSync(resolve(root, 'infrastructure/keycloak/private'), { recursive: true });
  const saved = existsSync(destination) ? JSON.parse(readFileSync(destination, 'utf8')) : { issuer, accounts: [] };
  for (let i = 1; i <= 4; i++) {
    const username = `quantify-admin-0${i}`;
    const found = await admin(`/users?username=${username}&exact=true`);
    let user = found[0];
    if (user && !saved.accounts.some(a => a.username === username && a.subject === user.id)) {
      throw new Error('An unmanaged account already uses a seed username; preserved without privilege changes');
    }
    if (!user) {
      const password = randomBytes(24).toString('base64url');
      await admin('/users', 'POST', { username, email: `${username}@example.invalid`, firstName: 'Equipo', lastName: `Quantify ${i}`,
        enabled: true, emailVerified: true, credentials: [{ type: 'password', value: password, temporary: false }] });
      [user] = await admin(`/users?username=${username}&exact=true`);
      saved.accounts.push({ username, subject: user.id, password });
      writeFileSync(destination, JSON.stringify(saved, null, 2), { mode: 0o600 });
    }
    await admin(`/users/${user.id}/role-mappings/realm`, 'POST', [role]);
    if (!/^[a-zA-Z0-9-]+$/.test(user.id)) throw new Error('Unexpected local subject');
    const sql = `INSERT INTO profiles(oidc_issuer,oidc_subject,time_zone) VALUES('${issuer}','${user.id}','America/Mexico_City') ON CONFLICT(oidc_issuer,oidc_subject) DO NOTHING;`;
    const result = spawnSync('docker', ['exec', '-i', 'quantify-core-dev-postgres-1', 'psql', '-U', 'quantify_owner', '-d', 'quantify_core_dev', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
    if (result.status !== 0) throw new Error('Local profile provisioning failed; preserve volumes');
    console.log(`${username}: realm admin role and local profile ready`);
  }
  console.log('Four local accounts ready. Credentials stored privately in infrastructure/keycloak/private/team-admins.json; values omitted.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
