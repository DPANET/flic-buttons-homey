'use strict';

// A small stand-in for Homey (SDK 3) and for the Flic Hub, joined by real HTTP.
const Module = require('module');
const crypto = require('crypto');
const http = require('http');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { EventEmitter } = require('events');

const manifest = require('../app.json');

const hubScript = fs.readFileSync(path.join(__dirname, '../flic-hub/main.js'), 'utf8');

class Base {

  constructor(homey) {
    this.homey = homey;
    this.log = () => {};
    this.error = () => {};
  }

}

class Device extends Base {

  constructor(homey, id, capabilities) {
    super(homey);
    this.id = id;
    this.capabilities = capabilities;
    this.values = {};
    this.settings = {};
    this.listeners = {};
  }

  getData() { return { id: this.id }; }

  getName() { return this.id; }

  hasCapability(name) { return this.capabilities.includes(name); }

  registerCapabilityListener(name, listener) {
    if (!this.hasCapability(name)) throw new Error(`Invalid Capability: ${name}`);
    this.listeners[name] = listener;
  }

  async setCapabilityValue(name, value) {
    if (typeof value !== 'number' || Number.isNaN(value)) throw new Error('Invalid value');
    this.values[name] = value;
  }

  async setSettings(settings) {
    for (const [key, value] of Object.entries(settings)) {
      if (typeof value !== 'string') throw new Error(`Invalid setting: ${key}`);
    }
    Object.assign(this.settings, settings);
  }

}

const resolve = Module._resolveFilename;
Module._resolveFilename = function resolveFilename(request, ...rest) {
  return request === 'homey' ? 'homey' : resolve.call(this, request, ...rest);
};
require.cache.homey = {
  id: 'homey', filename: 'homey', loaded: true, exports: { App: Base, Driver: Base, Device },
};

const App = require('../app');
const api = require('../api');

async function createHomey(stored = {}) {
  const settings = new Map(Object.entries(stored));
  const drivers = {};
  const fired = [];
  const actions = {};
  let address;

  const homey = {
    manifest,
    settings: {
      get: key => settings.get(key) ?? null,
      set: (key, value) => { settings.set(key, value); },
      unset: key => { settings.delete(key); },
    },
    clock: { getTimezone: () => 'Europe/Amsterdam' },
    cloud: { getLocalAddress: async () => address },
    __: key => key,
    drivers: {
      getDriver(id) {
        if (!drivers[id]) throw new Error('Driver not ready');
        return drivers[id];
      },
    },
    flow: {
      getActionCard(id) {
        if (!manifest.flow.actions.some(card => card.id === id)) throw new Error('Invalid Flow Card ID');
        return { registerRunListener(listener) { actions[id] = listener; } };
      },
      getDeviceTriggerCard(id) {
        if (!manifest.flow.triggers.some(card => card.id === id)) throw new Error('Invalid Flow Card ID');
        return { trigger: async device => { fired.push(`${device.id} ${id}`); } };
      },
    },
  };

  const requests = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', async () => {
      const url = new URL(req.url, 'http://homey');
      const prefix = `/api/app/${manifest.id}`;
      const [name] = Object.entries(manifest.api).find(([, route]) => route.public
        && route.method === req.method && prefix + route.path === url.pathname) || [];
      if (!name) return res.writeHead(404).end();
      requests.push(name);
      try {
        const body = raw ? JSON.parse(raw) : {};
        const result = await api[name]({
          homey, body, query: Object.fromEntries(url.searchParams), params: {},
        });
        return res.writeHead(200).end(JSON.stringify(result));
      } catch (error) {
        return res.writeHead(500).end(JSON.stringify({ error: error.message }));
      }
    });
  });
  await new Promise(done => { server.listen(0, '127.0.0.1', done); });
  address = `127.0.0.1:${server.address().port}`;

  homey.app = new App(homey);
  await homey.app.onInit();

  const startDrivers = () => {
    for (const { id, capabilities } of manifest.drivers) {
      const Driver = require(`../drivers/${id}/driver`);
      drivers[id] = Object.assign(new Driver(homey), {
        devices: [],
        capabilities,
        getDevices() { return [...this.devices]; },
      });
    }
  };

  return {
    homey,
    address: () => address,
    baseUrl: () => `http://${address}/api/app/${manifest.id}`,
    fired,
    // What Homey does when a Flow with this card under Then is started.
    runAction: (id, device) => actions[id]({ device }, {}),
    requests,
    drivers,
    startDrivers,
    stored: () => Object.fromEntries(settings),
    async pair(driverId, buttonId) {
      const DeviceClass = require(`../drivers/${driverId}/device`);
      const device = new DeviceClass(homey, buttonId, drivers[driverId].capabilities);
      drivers[driverId].devices.push(device);
      await device.onInit();
      return device;
    },
    close: () => new Promise(done => { server.close(done); server.closeAllConnections(); }),
  };
}

// Runs flic-hub/main.js with the modules that Flic Hub Studio provides.
// `network` lists the addresses that answer a search for Homey.
function startHub({
  network, list = [], store = new Map(), serial = 'HUB-1', script = hubScript, offline = 0,
}) {
  const buttons = new EventEmitter();
  buttons.getButtons = () => list;
  buttons.getButton = id => list.find(button => button.bdaddr === id);
  const logs = [];
  const timers = new Set();
  const state = { offline, stopped: false };
  let handles = 0;
  const handle = () => {
    handles += 1;
    return { cancel() { handles -= 1; } };
  };

  const modules = {
    buttons,
    crypto,
    hubinfo: { serialNumber: serial },
    datastore: {
      get: (key, callback) => setImmediate(callback, null, store.get(key) ?? null),
      put: (key, value, callback) => { store.set(key, value); setImmediate(callback, null); },
    },
    mdns: {
      serviceBrowse(iface, regtype, callback) {
        if (regtype === '_homey._tcp') {
          network().forEach(serviceName => setImmediate(callback, { add: true, serviceName, regtype }));
        }
        return handle();
      },
      serviceResolve(iface, name, regtype, callback) {
        setImmediate(callback, { hosttarget: name, port: Number(name.split(':')[1]) });
        return handle();
      },
      getAddrInfo(iface, host, ipv4, ipv6, callback) {
        setImmediate(callback, { add: true, ip: host.split(':')[0] });
        return handle();
      },
    },
    http: {
      makeRequest({
        url, method, headers, content,
      }, callback) {
        if (state.stopped) return;
        if (state.offline > 0 && url.includes('/hub/event')) {
          state.offline -= 1;
          setImmediate(callback, 'Connection refused');
          return;
        }
        fetch(url, { method, headers, body: content }).then(async response => {
          callback(null, { statusCode: response.status, content: await response.text() });
        }).catch(error => callback(error.message));
      },
    },
  };

  vm.runInNewContext(script, {
    require: name => modules[name],
    console: { log: line => logs.push(line) },
    // Delays run 100 times faster; the regular sync runs every 0.6 seconds.
    setTimeout: (task, delay) => {
      const timer = setTimeout(() => { if (!state.stopped) task(); }, delay / 100);
      timers.add(timer);
      return timer;
    },
    clearTimeout,
  });

  return {
    logs,
    store,
    // For example 'buttonAdded', after a change in `list`.
    emit: name => buttons.emit(name),
    searching: () => handles > 0,
    code: () => logs.join('\n').match(/your code is (\d{6})/)?.[1],
    press: (bdaddr, kind = 'isSingleClick') => buttons.emit('buttonSingleOrDoubleClickOrHold', {
      bdaddr, isSingleClick: false, isDoubleClick: false, isHold: false, [kind]: true,
    }),
    stop() { state.stopped = true; timers.forEach(clearTimeout); },
  };
}

async function until(check) {
  const end = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > end) throw new Error('Timed out');
    await new Promise(done => { setTimeout(done, 5); });
  }
}

module.exports = { createHomey, startHub, until, hubScript };
