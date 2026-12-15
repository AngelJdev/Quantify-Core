const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { randomUUID, randomBytes } = require('node:crypto');
const { Pool } = require('pg');
const { generateKeyPair, exportJWK, SignJWT } = require('jose');
const { migrate } = require('../db/migrate.cjs');
const { provisionRuntime } = require('../db/provision-runtime.cjs');
const { createApi } = require('../build/src/main');

async function freePort() {
  const server = net.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  await new Promise((r) => server.close(r));
  return port;
}

test('social friends, challenges, privacy-by-default, reactions, and leaderboard over PostgreSQL', async (t) => {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'quantify-social-'));
  const adminPass = randomBytes(24).toString('hex');
  const runtimePass = randomBytes(32).toString('hex');
  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir: path.join(directory, 'pgdata'),
    user: 'postgres',
    password: adminPass,
    port,
    persistent: true,
    createPostgresUser: false,
    postgresFlags: ['-h', '127.0.0.1', '-k', directory, '-c', 'io_method=sync'],
    onLog() {},
    onError() {},
  });

  let pool;
  let app;
  let issuerServer;

  t.after(async () => {
    if (app) await app.close();
    if (issuerServer) await new Promise((r) => issuerServer.close(r));
    if (pool) await pool.end();
    await pg.stop();
    await fs.rm(path.resolve(directory), { recursive: true, force: true });
  });

  await pg.initialise();
  await pg.start();
  const adminUrl = `postgresql://postgres:${adminPass}@127.0.0.1:${port}/postgres`;
  pool = new Pool({ connectionString: adminUrl });
  await migrate(pool);
  await pool.query('CREATE DATABASE quantify_core_dev');
  const devAdminPool = new Pool({
    connectionString: `postgresql://postgres:${adminPass}@127.0.0.1:${port}/quantify_core_dev`,
  });
  await migrate(devAdminPool);
  await provisionRuntime(devAdminPool, runtimePass);
  await devAdminPool.end();

  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'social-test', alg: 'RS256', use: 'sig' };
  issuerServer = http.createServer((_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise((r) => issuerServer.listen(0, '127.0.0.1', r));
  const issuer = `http://127.0.0.1:${issuerServer.address().port}/realms/quantify`;

  const makeToken = (subject) =>
    new SignJWT({ typ: 'Bearer', realm_access: { roles: ['user'] } })
      .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
      .setIssuer(issuer)
      .setAudience('quantify-api')
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(privateKey);

  const runtimeUrl = `postgresql://quantify_api:${runtimePass}@127.0.0.1:${port}/quantify_core_dev`;
  app = await createApi({
    databaseUrl: runtimeUrl,
    issuer,
    audience: 'quantify-api',
    host: '127.0.0.1',
    port: 0,
    corsOrigins: [],
    dashboardEnabled: false,
    writesEnabled: true,
  });
  await app.listen(0, '127.0.0.1');
  const baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1`;
  const aliceToken = await makeToken('alice-oidc-sub');
  const bobToken = await makeToken('bob-oidc-sub');

  async function req(token, method, route, bodyObj, headers = {}) {
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(bodyObj !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: bodyObj !== undefined ? JSON.stringify(bodyObj) : undefined,
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  }

  // Provision both profiles in core
  const pA = await req(
    aliceToken,
    'POST',
    '/me',
    { timeZone: 'America/Mexico_City' },
    { 'Idempotency-Key': randomUUID() },
  );
  const pB = await req(
    bobToken,
    'POST',
    '/me',
    { timeZone: 'America/Mexico_City' },
    { 'Idempotency-Key': randomUUID() },
  );
  assert.equal(pA.status, 201);
  assert.equal(pB.status, 201);

  // Customize profiles (banner + showcase badges) & verify friend codes
  const profA = await req(aliceToken, 'PUT', '/social/profile', {
    displayName: 'Alicia Ramírez',
    bio: 'Amante de la lectura y caminata.',
    avatarDataUrl: 'https://lh3.googleusercontent.com/a/avatar=s256-c',
    bannerPreset: 'laser-cobalt',
    showcaseBadges: [{ id: 'streak-7', title: 'Semana imparable', icon: 'tendencia' }],
    level: 6,
    xp: 620,
    achievementsCount: 11,
    bestStreak: 9,
  });
  assert.equal(profA.status, 200);
  assert.match(profA.json.friendCode, /^QC-[A-Z0-9]{6}$/);
  assert.equal(profA.json.avatarDataUrl, 'https://lh3.googleusercontent.com/a/avatar=s256-c');

  // Non-HTTPS avatar URLs are ignored and do not overwrite valid HTTPS avatars.
  const profAInsecure = await req(aliceToken, 'PUT', '/social/profile', {
    avatarDataUrl: 'http://insecure.example/avatar.png',
  });
  assert.equal(profAInsecure.status, 200);
  assert.equal(profAInsecure.json.avatarDataUrl, 'https://lh3.googleusercontent.com/a/avatar=s256-c');

  const profB = await req(bobToken, 'PUT', '/social/profile', {
    displayName: 'Roberto Morales',
    bannerPreset: 'emerald-peak',
    level: 4,
    xp: 410,
    bestStreak: 5,
  });
  assert.equal(profB.status, 200);

  // Search by name & by friend code
  const byName = await req(bobToken, 'GET', '/social/users/search?q=alicia');
  assert.equal(byName.status, 200);
  assert.equal(byName.json.items.length, 1);
  assert.equal(byName.json.items[0].friendCode, profA.json.friendCode);

  const byCode = await req(bobToken, 'GET', `/social/users/search?q=${profA.json.friendCode}`);
  assert.equal(byCode.status, 200);
  assert.equal(byCode.json.items[0].id, profA.json.id);

  // Privacy check: Alice creates a private habit, NOT visible to Bob until shared
  const today = new Date().toISOString().slice(0, 10);
  const habitA = await req(
    aliceToken,
    'POST',
    '/habits',
    {
      name: 'Meditar tranquilo',
      targetValue: 15,
      unit: 'min',
      timeZone: 'America/Mexico_City',
      schedule: { weekdays: [1, 2, 3, 4, 5, 6, 7], effectiveFrom: today },
    },
    { 'Idempotency-Key': randomUUID() },
  );
  assert.equal(habitA.status, 201);

  // Send friend request using friendCode -> Alice accepts
  const reqSend = await req(bobToken, 'POST', '/social/friends/requests', {
    friendCode: profA.json.friendCode,
  });
  assert.equal(reqSend.status, 201);
  assert.equal(reqSend.json.status, 'pending');

  const ovAlice = await req(aliceToken, 'GET', '/social/overview');
  assert.equal(ovAlice.status, 200);
  assert.equal(ovAlice.json.incomingRequests.length, 1);

  const resp = await req(
    aliceToken,
    'POST',
    `/social/friends/requests/${ovAlice.json.incomingRequests[0].id}/respond`,
    { action: 'accept' },
  );
  assert.equal(resp.status, 201);
  assert.equal(resp.json.status, 'accepted');

  // Still private before opt-in sharing
  const viewBefore = await req(bobToken, 'GET', `/social/users/${profA.json.id}/profile`);
  assert.equal(viewBefore.status, 200);
  assert.equal(viewBefore.json.sharedHabits.length, 0);

  // Opt-in sharing
  const shareRes = await req(aliceToken, 'PUT', `/social/habits/${habitA.json.id}/share`, {
    shared: true,
  });
  assert.equal(shareRes.status, 200);
  assert.deepEqual(shareRes.json.sharedHabitIds, [habitA.json.id]);

  const viewAfter = await req(bobToken, 'GET', `/social/users/${profA.json.id}/profile`);
  assert.equal(viewAfter.status, 200);
  assert.equal(viewAfter.json.sharedHabits.length, 1);
  assert.equal(viewAfter.json.sharedHabits[0].name, 'Meditar tranquilo');

  // Create habit challenge inviting Bob
  const chCreate = await req(aliceToken, 'POST', '/social/challenges', {
    title: 'Semana de hidratación',
    habitName: 'Tomar agua',
    targetValue: 8,
    unit: 'vasos',
    durationDays: 2,
    inviteeIds: [profB.json.id],
  });
  assert.equal(chCreate.status, 201);
  assert.equal(chCreate.json.participants.length, 2);

  // Bob accepts & records progress
  const chAccept = await req(bobToken, 'POST', `/social/challenges/${chCreate.json.id}/respond`, {
    action: 'accept',
  });
  assert.equal(chAccept.status, 201);

  const chProg = await req(bobToken, 'POST', `/social/challenges/${chCreate.json.id}/progress`, {
    value: 8,
    businessDate: today,
  });
  assert.equal(chProg.status, 201);
  const bobPart = chProg.json.participants.find((p) => p.profileId === profB.json.id);
  assert.equal(bobPart.completedDays, 1);
  assert.equal(bobPart.progressPct, 50);

  // Reaction, comment & nudge
  const ovBob = await req(bobToken, 'GET', '/social/overview');
  assert.ok(ovBob.json.feed.length >= 2);
  const postId = ovBob.json.feed[0].id;

  const react1 = await req(aliceToken, 'POST', `/social/feed/${postId}/reactions`, {
    emoji: 'fire',
  });
  assert.equal(react1.json.emoji, 'fire');

  const comment1 = await req(aliceToken, 'POST', `/social/feed/${postId}/comments`, {
    body: '¡Excelente ritmo Roberto!',
  });
  assert.equal(comment1.status, 201);
  assert.equal(comment1.json.body, '¡Excelente ritmo Roberto!');

  const nudge = await req(aliceToken, 'POST', '/social/nudges', {
    recipientId: profB.json.id,
    challengeId: chCreate.json.id,
    message: '¡Vamos por ese segundo día!',
  });
  assert.equal(nudge.status, 201);

  const finalOv = await req(bobToken, 'GET', '/social/overview');
  assert.ok(finalOv.json.leaderboard.length === 2);
  assert.equal(finalOv.json.nudges.length, 1);
  assert.equal(finalOv.json.feed[0].reactionCounts.fire, 1);
  assert.equal(finalOv.json.feed[0].comments.length, 1);
});
