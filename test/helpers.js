'use strict';

// A small stand-in for Homey (SDK 3) and for the Flic Hub, joined by real HTTP.
const Module = require('module');
const http = require('http');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { EventEmitter } = require('events');

const manifest = require('../app.json');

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

async function createHomey(stored = {}, { env = {}, webhookFailures = 0 } = {}) {
  require.cache.homey.exports.env = env;
  const webhooks = [];
  const settings = new Map(Object.entries(stored));
  const drivers = {};
  const fired = [];
  let address;

  const homey = {
    manifest,
    settings: { get: key => settings.get(key) ?? null, set: (key, value) => { settings.set(key, value); } },
    setTimeout: task => setTimeout(task, 1),
    cloud: {
      getLocalAddress: async () => address,
      getHomeyId: async () => 'homey-1',
      async createWebhook(id, secret, data) {
        if (webhookFailures > 0) {
          webhookFailures -= 1;
          throw new Error('offline');
        }
        const webhook = Object.assign(new EventEmitter(), { id, secret, data });
        webhooks.push(webhook);
        return webhook;
      },
    },
    __: key => key,
    drivers: {
      getDriver(id) {
        if (!drivers[id]) throw new Error('Driver not ready');
        return drivers[id];
      },
    },
    flow: {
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
    fired,
    requests,
    webhooks,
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
function startHub(script, buttonList, { failFirst = 0 } = {}) {
  const buttons = new EventEmitter();
  buttons.getButtons = () => buttonList;
  buttons.getButton = id => buttonList.find(button => button.bdaddr === id);
  const logs = [];
  const timers = new Set();
  let failures = failFirst;

  const httpModule = {
    makeRequest({ url, method, headers, content }, callback) {
      if (failures > 0) {
        failures -= 1;
        setImmediate(() => callback('Connection refused'));
        return;
      }
      fetch(url, { method, headers, body: content }).then(async response => {
        callback(null, { statusCode: response.status, content: await response.text() });
      }, error => callback(error.message));
    },
  };

  vm.runInNewContext(script, {
    require: name => ({ buttons, http: httpModule })[name],
    console: { log: line => logs.push(line) },
    // Delays run 100 times faster; the hourly sync never fires in a test.
    setTimeout: (task, delay) => {
      const timer = setTimeout(task, delay / 100);
      timers.add(timer);
      return timer;
    },
    clearTimeout,
  });

  return {
    logs,
    press: (bdaddr, kind) => buttons.emit('buttonSingleOrDoubleClickOrHold', {
      bdaddr, isSingleClick: false, isDoubleClick: false, isHold: false, [kind]: true,
    }),
    emit: (...args) => buttons.emit(...args),
    stop: () => timers.forEach(clearTimeout),
  };
}

async function until(check) {
  const end = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > end) throw new Error('Timed out');
    await new Promise(done => { setTimeout(done, 5); });
  }
}

const hubScript = fs.readFileSync(path.join(__dirname, '../flic-hub/main.js'), 'utf8');

module.exports = { createHomey, startHub, until, hubScript };
