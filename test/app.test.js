'use strict';

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const Hubs = require('../lib/Hubs');
const {
  createHomey, startHub, until, hubScript,
} = require('./helpers');

const KITCHEN = '80:e4:da:00:00:01';
const HALL = '80:e4:da:00:00:02';
const flic = (bdaddr, name, batteryStatus) => ({
  bdaddr, name, batteryStatus, serialNumber: `SN-${name}`,
});

let box;
let hubs;
let others;

function connect(options = {}) {
  const hub = startHub({ network: () => [box.address()], ...options });
  hubs.push(hub);
  return hub;
}

// What the user does: compare the code, then approve it.
async function approve(hub, homey = box) {
  const waiting = () => homey.homey.app.hubs.waiting().find(({ code }) => code === hub.code());
  await until(waiting);
  await homey.homey.app.decideHub(waiting().id, true);
  await until(() => hub.logs.some(line => line.startsWith('Sent ')));
}

async function connected(list, options) {
  const hub = connect({ list, ...options });
  await approve(hub);
  return hub;
}

const post = async (path, body, homey = box) => {
  const response = await fetch(`${await homey.homey.app.getBaseUrl()}${path}`, {
    method: 'POST', body: JSON.stringify(body),
  });
  return response.json();
};

const pause = () => new Promise(done => { setTimeout(done, 80); });

beforeEach(async () => {
  hubs = [];
  others = [];
  box = await createHomey();
  box.startDrivers();
});

afterEach(async () => {
  hubs.forEach(hub => hub.stop());
  await Promise.all([box, ...others].map(homey => homey.close()));
});

// ---- Connecting a hub ----

test('the hub finds Homey, shows a code, and connects once that code is approved', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)]);
  assert.match(hub.code(), /^\d{6}$/);
  const setup = await box.homey.app.getSetup();
  assert.equal(setup.hubs[0].hub, 'HUB-1');
  assert.ok(setup.hubs[0].lastSeen);
  assert.equal(setup.buttons, 1);
  assert.deepEqual(setup.requests, []);
});

test('nothing works before approval, and declining stops the hub from asking', async () => {
  const hub = connect({ list: [flic(KITCHEN, 'Kitchen', 90)] });
  await box.pair('hub', KITCHEN);
  await until(() => box.homey.app.hubs.waiting().length === 1);
  hub.press(KITCHEN);
  await box.homey.app.decideHub(box.homey.app.hubs.waiting()[0].id, false);
  await until(() => hub.logs.some(line => line.startsWith('Declined')));
  const count = box.requests.length;
  await pause();
  assert.equal(box.requests.length, count);
  assert.deepEqual(box.fired, []);
  assert.deepEqual(box.homey.app.buttons.all(), []);
});

test('the hub stays connected after it restarts', async () => {
  const list = [flic(KITCHEN, 'Kitchen', 90)];
  const first = await connected(list);
  first.stop();
  const second = connect({ list, store: first.store });
  await until(() => second.logs.some(line => line.startsWith('Sent ')));
  assert.equal(second.code(), undefined);
});

test('the hub finds Homey again after its address changes, without a new approval', async () => {
  let current = box;
  const hub = connect({ list: [flic(KITCHEN, 'Kitchen', 90)], network: () => [current.address()] });
  await approve(hub);
  await until(() => !hub.searching());
  const moved = await createHomey(box.stored()); // the same Homey on another port
  others.push(moved);
  moved.startDrivers();
  await moved.pair('hub', KITCHEN);
  await box.close();
  current = moved;
  hub.press(KITCHEN);
  await until(() => moved.fired.length === 1);
  assert.equal(moved.homey.app.hubs.waiting().length, 0);
});

test('the hub reconnects by itself when Homey comes back much later', async () => {
  let network = [];
  const hub = connect({ list: [flic(KITCHEN, 'Kitchen', 90)], network: () => network });
  network = [box.address()];
  await approve(hub);
  await until(() => !hub.searching());
  const stored = box.stored();
  network = [];
  await box.close();
  hub.press(KITCHEN);
  await until(() => hub.logs.some(line => line.startsWith('Homey does not answer')));
  const back = await createHomey(stored);
  others.push(back);
  back.startDrivers();
  await back.pair('hub', KITCHEN);
  network = [back.address()];
  await until(() => hub.logs.some(line => line.startsWith('Homey has a new address')));
  hub.press(KITCHEN);
  await until(() => back.fired.length === 1);
});

test('another Homey on the network is not used in place of the approved one', async () => {
  const other = await createHomey();
  others.push(other);
  other.startDrivers();
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)], {
    network: () => [box.address(), other.address()], offline: 1,
  });
  await box.pair('hub', KITCHEN);
  await other.pair('hub', KITCHEN);
  hub.press(KITCHEN);
  await until(() => box.fired.length === 1);
  assert.deepEqual(other.fired, []);
});

test('a hub that is removed in Homey has to be approved again', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)]);
  await box.pair('hub', KITCHEN);
  await box.homey.app.removeHub('HUB-1');
  assert.deepEqual(box.homey.app.buttons.all(), []);
  hub.press(KITCHEN);
  await until(() => box.homey.app.hubs.waiting().length === 1);
  assert.deepEqual(box.fired, []);
  hub.logs.splice(0, hub.logs.length, ...hub.logs.filter(line => !line.startsWith('Sent ')));
  await approve(hub);
  hub.press(KITCHEN);
  await until(() => box.fired.length === 1);
});

test('two hubs keep their own buttons', async () => {
  await connected([flic(KITCHEN, 'Kitchen', 90)]);
  await connected([flic(HALL, 'Hall', 90)], { serial: 'HUB-2' });
  assert.equal(box.homey.app.buttons.all().length, 2);
  await box.homey.app.removeHub('HUB-1');
  assert.deepEqual(box.homey.app.buttons.all().map(({ id }) => id), [HALL]);
});

test('Homey can be reached by a typed address when it is not found', async () => {
  const typed = hubScript.replace('HOMEY_ADDRESS = ""', `HOMEY_ADDRESS = "${box.address()}"`);
  await connected([flic(KITCHEN, 'Kitchen', 90)], { network: () => [], script: typed });
});

test('the hub keeps searching until Homey is there', async () => {
  let online = false;
  const hub = connect({ network: () => (online ? [box.address()] : []) });
  await until(() => hub.logs.some(line => line.startsWith('Homey not found')));
  online = true;
  await approve(hub);
});

test('the hub script is the same for everyone and holds nothing private', async () => {
  const script = await box.homey.app.getHubScript();
  assert.equal(script, hubScript);
  assert.match(script, /const HOMEY_ADDRESS = "";/);
  assert.ok(script.includes(`/api/app/${box.homey.manifest.id}"`));
});

// ---- Security ----

test('requests from hubs that are not approved do nothing', async () => {
  const hub = await connected([]);
  await box.pair('hub', KITCHEN);
  const event = { eventId: 'x', button: { id: KITCHEN }, action: 'click' };
  const { token } = JSON.parse(hub.store.get('homey'));
  const phoneToken = box.homey.settings.get('token');
  for (const sender of [{}, { hub: 'HUB-1' }, { hub: 'HUB-1', token: 'wrong' }, { hub: 'HUB-1', token: {} },
    { hub: 'HUB-1', token: phoneToken }, { hub: 'HUB-2', token }, { hub: 'constructor', token }, { hub: {}, token }]) {
    assert.equal((await post('/hub/event', { ...sender, ...event })).error, 'not_approved');
    assert.equal((await post('/hub/buttons', { ...sender, buttons: [] })).error, 'not_approved');
  }
  assert.deepEqual(box.fired, []);
});

test('only the hub that asked gets the token, not another that copies its name and code', async () => {
  const real = { hub: 'HUB-1', key: 'a'.repeat(32), code: '123456' };
  assert.deepEqual(await post('/hub/pair', real), { status: 'waiting' });
  await box.homey.app.decideHub(box.homey.app.hubs.waiting()[0].id, true);
  assert.deepEqual(await post('/hub/pair', { ...real, key: 'b'.repeat(32) }), { status: 'waiting' });
  assert.equal((await post('/hub/pair', real)).status, 'approved');
});

test('pairing requests are checked, limited, and expire', async () => {
  let time = 0;
  const { settings } = box.homey;
  const list = new Hubs(settings, () => time);
  const ask = number => list.request({ hub: `H${number}`, key: String(number).repeat(32), code: '123456' });
  for (const bad of [{}, { hub: '<b>', key: 'a'.repeat(32), code: '123456' }, { hub: 'H', key: 'a', code: '123456' },
    { hub: 'H', key: 'a'.repeat(32), code: 'abc' }]) {
    assert.equal(list.request(bad).status, 'invalid');
  }
  for (let number = 0; number < 9; number += 1) ask(number);
  assert.equal(list.waiting().length, 5);
  const { id } = list.waiting()[0];
  assert.ok(!JSON.stringify(list.waiting()).includes('0'.repeat(32)));
  time = 60 * 1000;
  assert.equal(list.waiting().length, 0);
  assert.equal(list.decide(id, true), false);
  assert.deepEqual(list.list(), []);
});

// ---- Clicks ----

test('buttons are offered for pairing by name, with a unique id each', async () => {
  await connected([flic(KITCHEN, 'Kitchen', 90), flic(HALL, null, null)]);
  assert.deepEqual(await box.drivers.hub.onPairListDevices(), [
    { name: 'Kitchen', data: { id: KITCHEN } },
    { name: 'Flic SN-null', data: { id: HALL } },
  ]);
});

test('the pairing screen has everything it asks for', async () => {
  const handlers = {};
  await box.drivers.hub.onPair({ setHandler: (name, handler) => { handlers[name] = handler; } });
  assert.deepEqual((await handlers.setup()).hubs, []);
  assert.equal(await handlers.script(), hubScript);
  await post('/hub/pair', { hub: 'HUB-1', key: 'a'.repeat(32), code: '123456' });
  const [{ id }] = (await handlers.setup()).requests;
  assert.equal((await handlers.decide({ id, approve: true })).hubs.length, 1);
  assert.deepEqual(await handlers.list_devices(), []);
});

test('pairing only counts new buttons of approved hubs', async () => {
  const handlers = {};
  await box.drivers.hub.onPair({ setHandler: (name, handler) => { handlers[name] = handler; } });
  // Left over from an older version of the app, without an approved hub.
  box.homey.settings.set('buttons', [{ id: HALL, name: 'Hall' }]);
  assert.equal((await handlers.setup()).newButtons, 0);
  assert.deepEqual(await handlers.list_devices(), []);

  await connected([flic(KITCHEN, 'Kitchen', 90)]);
  assert.equal((await handlers.setup()).newButtons, 1);
  await box.pair('hub', KITCHEN);
  assert.equal((await handlers.setup()).newButtons, 0);
});

test('click, double click and hold each start their own Flow', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)]);
  await box.pair('hub', KITCHEN);
  for (const kind of ['isSingleClick', 'isDoubleClick', 'isHold']) {
    const count = box.fired.length;
    hub.press(KITCHEN, kind);
    await until(() => box.fired.length > count);
  }
  assert.deepEqual(box.fired, [`${KITCHEN} click`, `${KITCHEN} double_click`, `${KITCHEN} hold`]);
});

test('a button paired later works without restarting the app', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90), flic(HALL, 'Hall', 50)]);
  await box.pair('hub', KITCHEN);
  hub.press(KITCHEN);
  await until(() => box.fired.length === 1);
  await box.pair('hub', HALL);
  hub.press(HALL);
  await until(() => box.fired.length === 2);
  assert.equal(box.fired[1], `${HALL} click`);
});

test('battery is shown when known, and an unknown level does not block a click', async () => {
  const button = flic(KITCHEN, 'Kitchen', 73);
  const hub = await connected([button]);
  const device = await box.pair('hub', KITCHEN);
  assert.equal(device.values.measure_battery, 73);
  button.batteryStatus = null;
  hub.press(KITCHEN);
  await until(() => box.fired.length === 1);
  assert.equal(device.values.measure_battery, 73);
});

test('a click is retried when the network fails', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)], { offline: 3 });
  await box.pair('hub', KITCHEN);
  hub.press(KITCHEN);
  await until(() => box.fired.length === 1);
});

test('a click that arrives while Homey is starting is retried, and runs once', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)]);
  await box.pair('hub', KITCHEN);
  const saved = box.drivers.hub;
  delete box.drivers.hub;
  hub.press(KITCHEN);
  await until(() => box.requests.includes('hubEvent'));
  box.drivers.hub = saved;
  await until(() => box.fired.length === 1);
  await pause();
  assert.equal(box.fired.length, 1);
});

test('the same event delivered twice runs once', async () => {
  await box.pair('hub', KITCHEN);
  const event = { eventId: 'e1', button: { id: KITCHEN.toUpperCase() }, action: 'click' };
  await box.homey.app.handleHubEvent('HUB-1', event);
  assert.deepEqual(await box.homey.app.handleHubEvent('HUB-1', event), { ok: true, duplicate: true });
  assert.equal(box.fired.length, 1);
});

test('invalid actions, ids and lists are refused', async () => {
  const { app } = box.homey;
  assert.equal((await app.handleHubEvent('H', { button: { id: KITCHEN }, action: 'x' })).ok, false);
  assert.equal((await app.handleHubEvent('H', { button: { id: 'nope' }, action: 'click' })).ok, false);
  assert.equal((await app.handleHubEvent('H', { action: 'click' })).ok, false);
  app.buttons.replaceAll('H', 'not a list');
  assert.deepEqual(app.buttons.all(), []);
});

test('buttons in the Homey app start the same Flows', async () => {
  const device = await box.pair('hub', KITCHEN);
  await device.listeners['button.hold']();
  assert.deepEqual(box.fired, [`${KITCHEN} hold`]);
});

// ---- Phone buttons ----

test('phone links start the matching Flow', async () => {
  const device = await box.pair('phone', 'phone-1');
  for (const action of ['click', 'double_click', 'hold']) {
    assert.deepEqual(await (await fetch(device.settings[`url_${action}`])).json(), { ok: true });
  }
  assert.deepEqual(box.fired, ['phone-1 click', 'phone-1 double_click', 'phone-1 hold']);
});

test('replacing the phone links stops the old ones, and leaves hubs connected', async () => {
  const hub = await connected([flic(KITCHEN, 'Kitchen', 90)]);
  const phone = await box.pair('phone', 'phone-1');
  await box.pair('hub', KITCHEN);
  const oldLink = phone.settings.url_click;
  await box.homey.app.resetPhoneLinks();
  assert.equal((await (await fetch(oldLink)).json()).error, 'invalid_token');
  assert.equal((await (await fetch(phone.settings.url_click)).json()).ok, true);
  hub.press(KITCHEN);
  await until(() => box.fired.length === 2);
});

const env = { WEBHOOK_ID: 'hook-1', WEBHOOK_SECRET: 'secret-1' };

async function withWebhook(options, run) {
  const remote = await createHomey({}, options);
  remote.startDrivers();
  try {
    await run(remote, await remote.pair('phone', 'phone-1'));
  } finally {
    await remote.close();
  }
}

// Homey's service passes on the query of the link that was opened.
const open = (remote, link) => remote.webhooks[0].emit('message', {
  query: Object.fromEntries(new URL(link).searchParams), headers: {}, body: {},
});

test('webhook links start the matching Flow, next to the local links', async () => {
  await withWebhook({ env }, async (remote, device) => {
    await until(() => remote.webhooks.length === 1);
    const link = new URL(device.settings.webhook_hold);
    assert.equal(link.origin + link.pathname, 'https://webhooks.athom.com/webhook/hook-1');
    assert.equal(link.searchParams.get('homey'), 'homey-1');
    for (const action of ['click', 'double_click', 'hold']) {
      open(remote, device.settings[`webhook_${action}`]);
      await until(() => remote.fired.at(-1) === `phone-1 ${action}`);
    }
    assert.equal((await (await fetch(device.settings.url_click)).json()).ok, true);
    assert.equal(remote.fired.length, 4);
    assert.ok(!JSON.stringify(device.settings).includes('secret-1'));
  });
});

test('webhook messages with a wrong token or no query do nothing', async () => {
  await withWebhook({ env }, async (remote, device) => {
    await until(() => remote.webhooks.length === 1);
    open(remote, device.settings.webhook_click.replace(/token=[^&]+/, 'token=wrong'));
    remote.webhooks[0].emit('message', {});
    await new Promise(done => { setTimeout(done, 20); });
    assert.deepEqual(remote.fired, []);
  });
});

test('without internet at start, local works and the webhook is retried', async () => {
  await withWebhook({ env, webhookFailures: 2 }, async (remote, device) => {
    assert.equal((await (await fetch(device.settings.url_click)).json()).ok, true);
    await until(() => remote.webhooks.length === 1);
  });
});

test('without webhook credentials no webhook is made', async () => {
  const device = await box.pair('phone', 'phone-1');
  assert.equal(device.settings.webhook_click, 'phone.webhook_missing');
  assert.equal(box.webhooks.length, 0);
});
