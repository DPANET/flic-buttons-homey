'use strict';

const Homey = require('homey');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const ButtonStore = require('./lib/ButtonStore');
const Hubs = require('./lib/Hubs');
const RecentIds = require('./lib/RecentIds');
const Webhook = require('./lib/Webhook');
const { ACTIONS, normalizeId } = require('./lib/buttons');
const { createToken, isSame } = require('./lib/tokens');

const HUB_SCRIPT = path.join(__dirname, 'flic-hub', 'main.js');

class FlicButtonsApp extends Homey.App {

  async onInit() {
    const { settings } = this.homey;
    this.buttons = new ButtonStore(settings);
    this.hubs = new Hubs(settings);
    this.recentEvents = new RecentIds();
    // Lets a hub recognise this Homey when its network address changes.
    if (!settings.get('instanceId')) settings.set('instanceId', crypto.randomUUID());
    // Used in the links for phone buttons. Hubs each have their own token.
    if (!settings.get('token')) settings.set('token', createToken());
    this.webhook = new Webhook(this);
    this.webhook.start(); // not awaited, so a slow connection cannot delay the app
    this.log(`Flic Buttons ${this.homey.manifest.version} started`);
  }

  getInstanceId() {
    return this.homey.settings.get('instanceId');
  }

  isValidToken(token) {
    return isSame(token, this.homey.settings.get('token'));
  }

  async getBaseUrl() {
    const address = await this.homey.cloud.getLocalAddress();
    return `http://${address}/api/app/${this.homey.manifest.id}`;
  }

  // ---- Clicks ----

  // A hub sends its full button list when it starts and when buttons change.
  async syncButtons(hub, list) {
    this.buttons.replaceAll(hub, list);
    this.hubs.markSeen(hub);
    for (const device of this.homey.drivers.getDriver('hub').getDevices()) {
      const button = this.buttons.get(device.getData().id);
      if (button) await device.updateBattery(button.battery);
    }
    return { ok: true };
  }

  async handleHubEvent(hub, { eventId, button, action }) {
    const id = normalizeId(button && button.id);
    if (!id || !ACTIONS.includes(action)) return { ok: false, error: 'invalid_event' };

    // A hub retries when it gets no answer, so the same click can arrive twice.
    if (this.recentEvents.seen(eventId)) return { ok: true, duplicate: true };

    try {
      this.buttons.upsert(hub, button);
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

  // ---- Setup, for the pairing screen and the settings page ----

  async getSetup() {
    return {
      hubs: this.hubs.list(),
      requests: this.hubs.waiting(),
      buttons: this.buttons.all().length,
      address: await this.homey.cloud.getLocalAddress().catch(() => null),
      webhook: this.webhook.isConfigured(),
    };
  }

  async getHubScript() {
    return fs.promises.readFile(HUB_SCRIPT, 'utf8');
  }

  async decideHub(id, approve) {
    this.hubs.decide(id, approve);
    return this.getSetup();
  }

  async removeHub(hub) {
    this.buttons.replaceAll(hub, []);
    this.hubs.remove(hub);
    return this.getSetup();
  }

  async resetPhoneLinks() {
    this.homey.settings.set('token', createToken());
    for (const device of this.homey.drivers.getDriver('phone').getDevices()) {
      await device.updateLinks();
    }
    return this.getSetup();
  }

}

module.exports = FlicButtonsApp;
