// Opt-in configuration of an existing isolated local or HTTPS remote realm; never re-import it.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import assert from 'node:assert/strict';

const args = process.argv.slice(2);
const applyLocal = args.includes('--apply-local');
const applyRemote = args.includes('--apply-remote');
if (applyLocal === applyRemote) {
  console.error(
    'Usage: node scripts/configure-mobile-identity.mjs --apply-local | --apply-remote --base-url https://<keycloak-host> [--web-origin https://<web-host>]',
  );
  process.exit(1);
}
function argValue(flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? (args[index + 1] ?? '').trim() : '';
}
const rawBase = applyLocal ? 'http://localhost:8180' : argValue('--base-url');
let baseUrl;
try {
  baseUrl = new URL(rawBase);
} catch {
  console.error('Invalid --base-url value.');
  process.exit(1);
}
if (applyRemote && baseUrl.protocol !== 'https:') {
  console.error('--apply-remote requires an https:// --base-url.');
  process.exit(1);
}
const base = baseUrl.origin;
const rawWebOrigin = argValue('--web-origin');
let webOrigin = '';
if (rawWebOrigin) {
  const parsedWeb = new URL(rawWebOrigin);
  if (parsedWeb.protocol !== 'https:' && parsedWeb.origin !== 'http://localhost:5173') {
    console.error('Invalid --web-origin; use https://<host> or http://localhost:5173.');
    process.exit(1);
  }
  webOrigin = parsedWeb.origin;
}
const callback = 'com.quantify.app:/oauth2redirect';
async function checked(url, options) {
  const result = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  if (!result.ok) throw new Error('Identity configuration request failed');
  return result;
}
try {
  const envLocalPath = new URL('../infrastructure/docker/.env.local', import.meta.url);
  const fileSettings = existsSync(envLocalPath)
    ? parseEnv(readFileSync(envLocalPath, 'utf8'))
    : {};
  const settings = { ...fileSettings, ...process.env };
  const response = await checked(`${base}/realms/master/protocol/openid-connect/token`, {
    method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli',
      username: settings.KC_BOOTSTRAP_ADMIN_USERNAME, password: settings.KC_BOOTSTRAP_ADMIN_PASSWORD }),
  });
  const { access_token: token } = await response.json();
  async function admin(path, method = 'GET', body) {
    return checked(`${base}/admin/realms/quantify${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  const realm = await (await admin('')).json();
  assert.equal(realm.realm, 'quantify');
  const matches = await (await admin('/clients?clientId=quantify-mobile')).json();
  assert.equal(matches.length, 1);
  const client = await (await admin(`/clients/${matches[0].id}`)).json();
  assert.equal(client.publicClient, true);
  assert.deepEqual(client.redirectUris, [callback]);
  assert.equal(client.attributes['pkce.code.challenge.method'], 'S256');
  await admin('', 'PUT', { registrationAllowed: true });
  await admin(`/clients/${client.id}`, 'PUT', {
    attributes: { ...client.attributes, 'post.logout.redirect.uris': callback },
  });
  assert.equal((await (await admin('')).json()).registrationAllowed, true);
  assert.equal((await (await admin(`/clients/${client.id}`)).json()).attributes['post.logout.redirect.uris'], callback);

  if (webOrigin) {
    const webMatches = await (await admin('/clients?clientId=quantify-web')).json();
    assert.equal(webMatches.length, 1);
    const webClient = await (await admin(`/clients/${webMatches[0].id}`)).json();
    const redirectSet = new Set([...(webClient.redirectUris ?? []), `${webOrigin}/auth/callback`]);
    const originSet = new Set([...(webClient.webOrigins ?? []), webOrigin]);
    const logoutRaw = (webClient.attributes?.['post.logout.redirect.uris'] ?? '')
      .split('##')
      .map((s) => s.trim())
      .filter(Boolean);
    const logoutSet = new Set([...logoutRaw, `${webOrigin}/`]);
    await admin(`/clients/${webClient.id}`, 'PUT', {
      ...webClient,
      redirectUris: [...redirectSet],
      webOrigins: [...originSet],
      attributes: {
        ...webClient.attributes,
        'post.logout.redirect.uris': [...logoutSet].join('##'),
      },
    });
    const verifiedWeb = await (await admin(`/clients/${webClient.id}`)).json();
    assert.ok(verifiedWeb.redirectUris.includes(`${webOrigin}/auth/callback`));
    assert.ok(verifiedWeb.webOrigins.includes(webOrigin));
    console.log(`Quantify realm: quantify-web redirect/origin configured for ${webOrigin}.`);
  }

  const userRole = await (await admin('/roles/user')).json();
  const defaultRoleName = realm.defaultRole?.name ?? 'default-roles-quantify';
  const composites = await (await admin(`/roles/${encodeURIComponent(defaultRoleName)}/composites`)).json();
  if (!composites.some((role) => role.name === 'user')) {
    await admin(`/roles/${encodeURIComponent(defaultRoleName)}/composites`, 'POST', [
      { id: userRole.id, name: userRole.name },
    ]);
  }
  const updatedComposites = await (await admin(`/roles/${encodeURIComponent(defaultRoleName)}/composites`)).json();
  assert.ok(updatedComposites.some((role) => role.name === 'user'));

  const userProfile = await (await admin('/users/profile')).json();
  const profileAttributes = Array.isArray(userProfile.attributes) ? userProfile.attributes : [];
  const pictureAttribute = {
    name: 'picture',
    displayName: 'Picture URL',
    permissions: { view: ['admin', 'user'], edit: ['admin'] },
    multivalued: false,
  };
  const updatedAttributes = profileAttributes.some((attr) => attr.name === 'picture')
    ? profileAttributes.map((attr) => (attr.name === 'picture' ? pictureAttribute : attr))
    : [...profileAttributes, pictureAttribute];
  await admin('/users/profile', 'PUT', {
    ...userProfile,
    attributes: updatedAttributes,
  });

  async function configureSocialIdp({
    alias,
    displayName,
    providerId,
    clientIdKey,
    clientSecretKey,
    trustEmail,
    extraConfig,
    pictureMapper,
    verifyConfig,
    enabledSummary,
    missingHint,
  }) {
    const clientId = (settings[clientIdKey] ?? '').trim();
    const clientSecret = (settings[clientSecretKey] ?? '').trim();
    if (!clientId || !clientSecret) {
      console.log(missingHint);
      return;
    }
    const idpUrl = `${base}/admin/realms/quantify/identity-provider/instances/${alias}`;
    const existingIdp = await fetch(idpUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!existingIdp.ok && existingIdp.status !== 404) {
      throw new Error('Identity provider lookup failed');
    }
    const idpPayload = {
      alias,
      displayName,
      providerId,
      enabled: true,
      trustEmail,
      storeToken: false,
      addReadTokenRoleOnCreate: false,
      firstBrokerLoginFlowAlias: 'first broker login',
      config: {
        clientId,
        clientSecret,
        syncMode: 'FORCE',
        ...extraConfig,
      },
    };
    if (existingIdp.status === 404) {
      await admin('/identity-provider/instances', 'POST', idpPayload);
    } else {
      await admin(`/identity-provider/instances/${alias}`, 'PUT', idpPayload);
    }
    if (pictureMapper) {
      const existingMappers = await (
        await admin(`/identity-provider/instances/${alias}/mappers`)
      ).json();
      const foundMapper = existingMappers.find((m) => m.name === pictureMapper.name);
      if (foundMapper) {
        await admin(`/identity-provider/instances/${alias}/mappers/${foundMapper.id}`, 'PUT', {
          ...pictureMapper,
          id: foundMapper.id,
        });
      } else {
        await admin(`/identity-provider/instances/${alias}/mappers`, 'POST', pictureMapper);
      }
    }
    const verifiedIdp = await (await admin(`/identity-provider/instances/${alias}`)).json();
    assert.equal(verifiedIdp.enabled, true);
    assert.equal(verifiedIdp.providerId, providerId);
    assert.equal(verifiedIdp.trustEmail, trustEmail);
    assert.equal(verifiedIdp.storeToken, false);
    if (verifyConfig) verifyConfig(verifiedIdp);
    console.log(enabledSummary);
  }

  await configureSocialIdp({
    alias: 'google',
    displayName: 'Google',
    providerId: 'google',
    clientIdKey: 'GOOGLE_CLIENT_ID',
    clientSecretKey: 'GOOGLE_CLIENT_SECRET',
    trustEmail: true,
    extraConfig: {
      defaultScope: 'openid profile email',
      prompt: 'select_account',
    },
    pictureMapper: {
      name: 'google-picture',
      identityProviderAlias: 'google',
      identityProviderMapper: 'google-user-attribute-mapper',
      config: {
        syncMode: 'FORCE',
        jsonField: 'picture',
        userAttribute: 'picture',
      },
    },
    verifyConfig: (idp) => assert.equal(idp.config?.prompt, 'select_account'),
    enabledSummary:
      'Local quantify realm: Google Identity Provider (select_account + picture mapper) configured and enabled.',
    missingHint:
      'Google Identity Provider skipped: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in infrastructure/docker/.env.local to enable Google login.',
  });

  await configureSocialIdp({
    alias: 'facebook',
    displayName: 'Facebook',
    providerId: 'facebook',
    clientIdKey: 'FACEBOOK_APP_ID',
    clientSecretKey: 'FACEBOOK_APP_SECRET',
    trustEmail: false,
    extraConfig: {
      defaultScope: 'email,public_profile',
      fetchedFields: 'picture.type(large)',
    },
    pictureMapper: {
      name: 'facebook-picture',
      identityProviderAlias: 'facebook',
      identityProviderMapper: 'facebook-user-attribute-mapper',
      config: {
        syncMode: 'FORCE',
        jsonField: 'picture.data.url',
        userAttribute: 'picture',
      },
    },
    verifyConfig: (idp) => assert.equal(idp.config?.fetchedFields, 'picture.type(large)'),
    enabledSummary:
      'Local quantify realm: Facebook Identity Provider (first broker login + picture mapper) configured and enabled.',
    missingHint:
      'Facebook Identity Provider skipped: set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in infrastructure/docker/.env.local to enable Facebook login.',
  });
  console.log('Local quantify realm: registration enabled, default role user verified, and exact mobile logout callback verified.');
  console.log('Existing users, credentials and other client attributes preserved.');
} catch {
  console.error('Local identity setup failed. Check Docker, the existing private configuration and the local realm; values omitted.');
  process.exitCode = 1;
}
