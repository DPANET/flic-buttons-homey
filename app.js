'use strict';

const Homey = require('homey');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const ButtonStore = require('./lib/ButtonStore');
const RecentIds = require('./lib/RecentIds');
const Webhook = require('./lib/Webhook');
const { ACTIONS, normalizeId } = require('./lib/buttons');

const HUB_SCRIPT = path.join(__dirname, 'flic-hub', 'main.js');

class FlicButtonsApp extends Homey.App {

  async onInit() {
    this.buttons = new ButtonStore(this.homey.settings);
    this.recentEvents = new RecentIds();
    if (!this.homey.settings.get('token')) this.createToken();
    this.webhook = new Webhook(this);
    this.webhook.start(); // not awaited, so a slow connection cannot delay the app
    this.log(`Flic Buttons ${this.homey.manifest.version} started`);
  }

  createToken() {
    this.homey.settings.set('token', crypto.randomBytes(16).toString('hex'));
  }

  isValidToken(token) {
    const expected = this.homey.settings.get('token');
    if (typeof token !== 'string' || typeof expected !== 'string') return false;
    const digest = value => crypto.createHash('sha256').update(value).digest();
    return crypto.timingSafeEqual(digest(token), digest(expected));
  }

  async getBaseUrl() {
    const address = await this.homey.cloud.getLocalAddress();
    return `http://${address}/api/app/${this.homey.manifest.id}`;
  }

  // The hub sends its full button list when it starts and when buttons change.
  async syncButtons(list) {
    this.buttons.replaceAll(list);
    for (const device of this.homey.drivers.getDriver('hub').getDevices()) {
      const button = this.buttons.get(device.getData().id);
      if (button) await device.updateBattery(button.battery);
    }
    return { ok: true, buttons: this.buttons.all().length };
  }

  async handleHubEvent({ eventId, button, action }) {
    const id = normalizeId(button && button.id);
    if (!id || !ACTIONS.includes(action)) return { ok: false, error: 'invalid_event' };

    // The hub retries when it gets no answer, so the same click can arrive twice.
    if (this.recentEvents.seen(eventId)) return { ok: true, duplicate: true };

    try {
      this.buttons.upsert(button);
      return await this.press('hub', id, action, button.battery);
    } catch (error) {
      // Let the hub's retry through, otherwise this click would be lost.
      this.recentEvents.forget(eventId);
      throw error;
    }
  }

  async handlePhoneEvent({ id, action }) {
    if (!ACTIONS.includes(action)) return { ok: false, error: 'invalid_event' };
    return this.press('phone', id, action);
  }

  async press(driverId, id, action, battery) {
    // Look devices up on every click, so newly paired buttons work right away.
    const device = this.homey.drivers.getDriver(driverId).getDevices()
      .find(candidate => candidate.getData().id === id);
    if (!device) return { ok: false, error: 'button_not_paired' };

    await device.updateBattery(battery);
    await device.press(action);
    return { ok: true };
  }

  async getSetup() {
    const url = await this.getBaseUrl();
    const template = await fs.promises.readFile(HUB_SCRIPT, 'utf8');
    return {
      script: template
        .replace('__HOMEY_URL__', () => url)
        .replace('__TOKEN__', () => this.homey.settings.get('token')),
      buttons: this.buttons.all(),
      lastSync: this.buttons.lastSync(),
      webhook: this.webhook.isConfigured(),
    };
  }

  async resetToken() {
    this.createToken();
    for (const device of this.homey.drivers.getDriver('phone').getDevices()) {
      await device.updateLinks();
    }
    return this.getSetup();
  }

}

module.exports = FlicButtonsApp;
