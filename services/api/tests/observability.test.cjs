const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { OperationalSignals } = require('../build/src/platform/operational-signals');
const { configuration } = require('../build/src/platform/config');
const { ActiveUsers } = require('../build/src/platform/active-users');
const { EventEmitter } = require('node:events');

test('active profiles expire, deduplicate and remain bounded without storing raw IDs', () => {
  let now = 0;
  const users = new ActiveUsers(() => now);
  users.observe('private-profile'); users.observe('private-profile');
  assert.equal(users.count(), 1);
  assert.ok(![...users.seen.keys()].includes('private-profile'));
  now = 299999; assert.equal(users.count(), 1);
  now = 300000; assert.equal(users.count(), 0);
  for (let i = 0; i < 10000; i++) assert.equal(users.observe(`profile-${i}`), true);
  assert.equal(users.observe('overflow'), false);
  assert.equal(users.observe('profile-0'), true);
  assert.equal(users.count(), 10000);
  now += 300000;
  assert.equal(users.observe('overflow'), true);
  assert.equal(users.count(), 1);
});

test('activity requires trusted profile and success; in-flight releases on abort and finish once', async t => {
  const signals = new OperationalSignals({port:0,host:'127.0.0.1'});
  t.after(() => signals.onModuleDestroy());
  const metric = async name => (await signals.registry.getSingleMetric(name).get()).values[0].value;
  function request(owner, status = 200, path = '/api/v1/me') {
    const req = {method:'GET',path,route:{path},headers:{authorization:'Bearer private-canary'},telemetryOwner:owner};
    const res = Object.assign(new EventEmitter(), {statusCode:status,setHeader(){}});
    signals.middleware(req,res,()=>{}); return res;
  }
  request(undefined).emit('finish');
  request('denied',403).emit('finish');
  request('failed',500).emit('finish');
  request('probe',200,'/api/v1/health/ready').emit('finish');
  assert.equal(await metric('quantify_active_users_5m'),0);
  const response=request('private-profile');
  assert.equal(await metric('quantify_http_in_flight'),1);
  response.emit('finish');response.emit('close');
  request('private-profile').emit('finish');
  const aborted=request('aborted');aborted.emit('close');
  assert.equal(await metric('quantify_http_in_flight'),0);
  assert.equal(await metric('quantify_active_users_5m'),1);
  const exported = await signals.registry.metrics();
  assert.ok(!exported.includes('private-profile'));
  assert.ok(!exported.includes('private-canary'));
});

test('operational metrics bound route cardinality and exclude request data', async t => {
  const signals = new OperationalSignals({port:0,host:'127.0.0.1'});
  const app = express(); app.use(signals.middleware);
  app.get('/api/v1/habits/:id', (_req,res)=>res.json({ok:true}));
  const server = await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await signals.onModuleDestroy();});
  const base=`http://127.0.0.1:${server.address().port}`;
  for(let i=0;i<20;i++) {
    await (await fetch(base+`/private-${i}?secret=private-canary`)).arrayBuffer();
    const response=await fetch(base+`/api/v1/habits/private-${i}`,{headers:{Authorization:'Bearer private-canary'}});
    assert.ok(response.headers.get('x-request-id'));await response.arrayBuffer();
  }
  const metrics=await signals.registry.metrics();
  assert.ok(metrics.includes('route="/api/v1/habits/:id"'));
  assert.ok(metrics.includes('route="unmatched"'));
  assert.ok(!metrics.includes('private-'));assert.ok(!metrics.includes('private-canary'));
  assert.equal((metrics.match(/quantify_http_requests_total\{/g)||[]).length,2);
});
test('backchannel preserves issuer and fails closed for arbitrary HTTP or query strings',()=>{
  const base={DATABASE_URL:'postgresql://localhost/test',KEYCLOAK_ISSUER:'http://localhost:8180/realms/quantify',KEYCLOAK_AUDIENCE:'quantify-api'};
  const path='/realms/quantify/protocol/openid-connect/certs';
  const result=configuration({...base,KEYCLOAK_JWKS_URL:'http://keycloak:8080'+path});
  assert.equal(result.issuer,base.KEYCLOAK_ISSUER);
  for(const url of ['http://evil.test'+path,'http://keycloak:8080/wrong','http://keycloak:8080'+path+'?token=x'])
    assert.throws(()=>configuration({...base,KEYCLOAK_JWKS_URL:url}));
  assert.throws(()=>configuration({...base,OBSERVABILITY_ENABLED:'true'}));
  assert.throws(()=>configuration({...base,OBSERVABILITY_ENABLED:'1',METRICS_PORT:'3000'}));
});
