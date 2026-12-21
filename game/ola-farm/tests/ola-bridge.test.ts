import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import type { OlaTokenRequest } from '../assets/farm/scripts/app/services/OlaBridge.types';

const HOST = 'https://ola.example';
const g = globalThis as Record<string, any>;
const A = '0b6a2c1e-7d4f-4a51-9e3c-2f8d1b7a6c50';
const jwt = `x.${Buffer.from(JSON.stringify({ data: { id: A } })).toString('base64url')}.y`;
let asked = 0;
let request: OlaTokenRequest | null = null;

/** The bridge reads the page once, so the globals exist before its module loads. */
function page(search: string, embedded: boolean) {
  asked = 0;
  g.location = { search };
  g.document = Object.assign(new EventTarget(), { referrer: HOST + '/chat' });
  g.window = Object.assign(new EventTarget(), {
    parent: { postMessage: (m: { type: string }) => void (m.type === 'get_token' && asked++) },
  });
  if (!embedded) g.window.parent = g.window;
}
function reply(data: unknown, origin = HOST) {
  g.window.dispatchEvent(
    Object.assign(new Event('message'), {
      origin,
      source: g.window.parent,
      data: { source: 'ola-host', type: 'token', data },
    })
  );
}
const open = () => {
  const { requestOlaToken } = require('../assets/farm/scripts/app/services/OlaBridge');
  return (request = requestOlaToken() as OlaTokenRequest);
};
const settled = async (promise: Promise<unknown>) => {
  let value: unknown = 'pending';
  void promise.then(v => (value = v ?? 'settled'));
  await Promise.resolve();
  await Promise.resolve();
  return value;
};

page('', true);
beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }));
afterEach(() => {
  request?.cancel();
  mock.timers.reset();
});

test('a prompt answer names the player and ends the request', async () => {
  page('', true);
  const r = open();
  assert.equal(asked, 1);
  reply(jwt);
  assert.equal(await r.account, A);
  mock.timers.tick(20000);
  assert.equal(asked, 1);
  assert.equal(await settled(r.unanswered), 'pending');
});

test('a silent host is asked again, then the player is told, and a late answer still counts', async () => {
  page('', true);
  const r = open();
  mock.timers.tick(7999);
  assert.equal(asked, 4);
  assert.equal(await settled(r.unanswered), 'pending');
  mock.timers.tick(1);
  assert.equal(await settled(r.unanswered), 'settled');
  assert.equal(await settled(r.account), 'pending', 'silence never becomes "no account"');
  mock.timers.tick(60000);
  reply(jwt);
  assert.equal(await r.account, A);
});

test('an answer without a readable account asks the player at once and stops repeating; asking again can still succeed', async () => {
  page('', true);
  for (const empty of [null, '', '  ', undefined, 'jwt', 'a.!!.b', `x.${btoa('{}')}.y`]) {
    const r = open();
    reply(empty);
    assert.equal(await settled(r.unanswered), 'settled');
    assert.equal(await settled(r.account), 'pending');
    const before = asked;
    mock.timers.tick(20000);
    assert.equal(asked, before);
    r.ask();
    assert.equal(asked, before + 1);
    reply(jwt);
    assert.equal(await r.account, A);
  }
});

test('other origins are ignored and a cancelled request stops listening', async () => {
  page('', true);
  const r = open();
  reply('forged', 'https://evil.example');
  assert.equal(await settled(r.account), 'pending');
  r.cancel();
  reply(jwt);
  mock.timers.tick(20000);
  assert.equal(asked, 1);
  assert.equal(await settled(r.account), 'pending');
});

test('standalone play has no account to wait for; ?token= answers by itself', async () => {
  page('', false);
  const r = open();
  assert.equal(r.hosted(), false);
  assert.equal(asked, 0);
  r.cancel();
  page(`?token=${jwt}`, true);
  assert.equal(await open().account, A);
  page('?token=abc', true);
  assert.equal(await open().account, null, 'a testing token without an account plays the device farm');
  assert.equal(asked, 0);
});

test('an app bridge added after the page started, or failing at first, still answers', async () => {
  page('', false);
  const r = open();
  let heard = 0;
  g.ReactNativeWebView = {
    postMessage: () => {
      if (++heard === 1) throw Error('bridge not ready');
    },
  };
  try {
    assert.equal(r.hosted(), true);
    mock.timers.tick(4000);
    assert.equal(heard, 2);
    const data = JSON.stringify({ source: 'ola-host', type: 'token', data: jwt });
    g.document.dispatchEvent(Object.assign(new Event('message'), { data }));
    assert.equal(await r.account, A);
  } finally {
    delete g.ReactNativeWebView;
  }
});
