'use strict';

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createHomey, startHub, until } = require('./helpers');

const KITCHEN = '80:e4:da:00:00:01';
const HALL = '80:e4:da:00:00:02';
const flic = (bdaddr, name, batteryStatus) => ({
  bdaddr, name, batteryStatus, serialNumber: `SN-${name}`,
});

let box;
let hub;

async function connectHub(list, options) {
  const { script } = await box.homey.app.getSetup();
  hub = startHub(script, list, options);
  return hub;
}

beforeEach(async () => {
  hub = null;
  box = await createHomey();
  box.startDrivers();
});

afterEach(async () => {
  if (hub) hub.stop();
  await box.close();
});

test('pairing explains what to do before the hub has connected', async () => {
  await assert.rejects(box.drivers.hub.onPairListDevices(), /pair\.no_hub/);
});

test('hub buttons can be paired by name, with a unique id each', async () => {
  await connectHub([flic(KITCHEN, 'Kitchen', 90), flic(HALL, null, null)]);
  await until(() => box.homey.app.buttons.all().length === 2);
  assert.deepEqual(await box.drivers.hub.onPairListDevices(), [
    { name: 'Kitchen', data: { id: KITCHEN } },
    { name: 'Flic SN-null', data: { id: HALL } },
  ]);
});

test('click, double click and hold each start their own Flow', async () => {
  await connectHub([flic(KITCHEN, 'Kitchen', 90)]);
  await box.pair('hub', KITCHEN);
  for (const kind of ['isSingleClick', 'isDoubleClick', 'isHold']) {
    const count = box.fired.length;
    hub.press(KITCHEN, kind);
    await until(() => box.fired.length > count);
  }
  assert.deepEqual(box.fired, [`${KITCHEN} click`, `${KITCHEN} double_click`, `${KITCHEN} hold`]);
});

test('a button paired later works without restarting the app', async () => {
  await connectHub([flic(KITCHEN, 'Kitchen', 90), flic(HALL, 'Hall', 50)]);
  await box.pair('hub', KITCHEN);
  hub.press(KITCHEN, 'isSingleClick');
  await until(() => box.fired.length === 1);
  await box.pair('hub', HALL);
  hub.press(HALL, 'isSingleClick');
  await until(() => box.fired.length === 2);
  assert.equal(box.fired[1], `${HALL} click`);
});

test('battery is shown when known, and an unknown level does not block a click', async () => {
  const button = flic(KITCHEN, 'Kitchen', 73);
  await connectHub([button]);
  await until(() => box.homey.app.buttons.all().length === 1);
  const device = await box.pair('hub', KITCHEN);
  assert.equal(device.values.measure_battery, 73);
  button.batteryStatus = null;
  hub.press(KITCHEN, 'isSingleClick');
  await until(() => box.fired.length === 1);
  assert.equal(device.values.measure_battery, 73);
});

test('a click is retried when the network fails', async () => {
  await connectHub([flic(KITCHEN, 'Kitchen', 90)], { failFirst: 3 });
  await box.pair('hub', KITCHEN);
  hub.press(KITCHEN, 'isSingleClick');
  await until(() => box.fired.length === 1);
});

test('a click that arrives while Homey is starting is retried, and runs once', async () => {
  const saved = { ...box.drivers };
  await connectHub([flic(KITCHEN, 'Kitchen', 90)]);
  await box.pair('hub', KITCHEN);
  delete box.drivers.hub;
  hub.press(KITCHEN, 'isSingleClick');
  await until(() => box.requests.includes('hubEvent'));
  box.drivers.hub = saved.hub;
  await until(() => box.fired.length === 1);
});

test('the same event delivered twice runs once', async () => {
  await box.pair('hub', KITCHEN);
  const event = { eventId: 'e1', button: { id: KITCHEN.toUpperCase() }, action: 'click' };
  await box.homey.app.handleHubEvent(event);
  assert.deepEqual(await box.homey.app.handleHubEvent(event), { ok: true, duplicate: true });
  assert.equal(box.fired.length, 1);
});

test('requests with a wrong, missing or malformed token do nothing', async () => {
  const device = await box.pair('phone', 'phone-1');
  const base = await box.homey.app.getBaseUrl();
  await box.pair('hub', KITCHEN);
  for (const token of ['wrong', undefined, { a: 1 }, null]) {
    const response = await fetch(`${base}/hub/event`, {
      method: 'POST',
      body: JSON.stringify({ token, eventId: 'x', button: { id: KITCHEN }, action: 'click' }),
    });
    assert.equal((await response.json()).error, 'invalid_token');
  }
  const url = new URL(device.settings.url_click);
  url.searchParams.set('token', 'wrong');
  assert.equal((await (await fetch(url)).json()).error, 'invalid_token');
  assert.deepEqual(box.fired, []);
});

test('invalid actions and ids are refused', async () => {
  const app = box.homey.app;
  assert.equal((await app.handleHubEvent({ button: { id: KITCHEN }, action: 'x' })).ok, false);
  assert.equal((await app.handleHubEvent({ button: { id: 'nope' }, action: 'click' })).ok, false);
  assert.equal((await app.handleHubEvent({ action: 'click' })).ok, false);
  await app.syncButtons('not a list');
  assert.deepEqual(app.buttons.all(), []);
});

test('phone links start the matching Flow', async () => {
  const device = await box.pair('phone', 'phone-1');
  for (const action of ['click', 'double_click', 'hold']) {
    assert.deepEqual(await (await fetch(device.settings[`url_${action}`])).json(), { ok: true });
  }
  assert.deepEqual(box.fired, ['phone-1 click', 'phone-1 double_click', 'phone-1 hold']);
});

test('replacing the token stops the old script and refreshes phone links', async () => {
  const device = await box.pair('phone', 'phone-1');
  const oldLink = device.settings.url_click;
  await box.homey.app.resetToken();
  assert.equal((await (await fetch(oldLink)).json()).error, 'invalid_token');
  assert.equal((await (await fetch(device.settings.url_click)).json()).ok, true);
});

test('the token and buttons survive an app restart', async () => {
  await box.homey.app.syncButtons([{ id: KITCHEN, name: 'Kitchen', battery: 80 }]);
  const again = await createHomey(box.stored());
  assert.equal(again.homey.settings.get('token'), box.homey.settings.get('token'));
  assert.equal(again.homey.app.buttons.all().length, 1);
  await again.close();
});

test('buttons in the Homey app start the same Flows', async () => {
  const device = await box.pair('hub', KITCHEN);
  await device.listeners['button.hold']();
  assert.deepEqual(box.fired, [`${KITCHEN} hold`]);
});
