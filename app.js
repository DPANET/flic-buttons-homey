'use strict';

const Homey = require('homey');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const ButtonStore = require('./lib/ButtonStore');
const Hubs = require('./lib/Hubs');
const RecentIds = require('./lib/RecentIds');
const { ACTIONS, LABELS, normalizeId } = require('./lib/buttons');

const HUB_SCRIPT = path.join(__dirname, 'flic-hub', 'main.js');

class FlicButtonsApp extends Homey.App {

  async onInit() {
    const { settings } = this.homey;
    this.buttons = new ButtonStore(settings);
    this.hubs = new Hubs(settings);
    this.recentEvents = new RecentIds();
    // Lets a hub recognise this Homey when its network address changes.
    if (!settings.get('instanceId')) settings.set('instanceId', crypto.randomUUID());
    settings.unset('token'); // was used by the phone links, up to version 1.2
    this.lastPress = null; // shown in the setup screens, so users can test a button
    for (const action of ACTIONS) {
      this.homey.flow.getActionCard(`press_${action}`)
        .registerRunListener(({ device }) => device.press(action));
    }
    this.log(`Flic Buttons ${this.homey.manifest.version} started`);
  }

  getInstanceId() {
    return this.homey.settings.get('instanceId');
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

    this.hubs.markSeen(hub);
    try {
      this.buttons.upsert(hub, button);
      return await this.press(id, action, button.battery);
    } catch (error) {
      // Let the hub's retry through, otherwise this click would be lost.
      this.recentEvents.forget(eventId);
      throw error;
    }
  }

  async press(id, action, battery) {
    // Look devices up on every click, so newly paired buttons work right away.
    const device = this.homey.drivers.getDriver('hub').getDevices()
      .find(candidate => candidate.getData().id === id);
    if (!device) return { ok: false, error: 'button_not_paired' };

    await device.updateBattery(battery);
    await device.press(action);
    return { ok: true };
  }

  notePress(device, action) {
    this.lastPress = {
      id: device.getData().id, name: device.getName(), label: LABELS[action], at: new Date().toISOString(),
    };
  }

  // ---- Setup, for the pairing screen and the settings page ----

  async getSetup() {
    return {
      hubs: this.hubs.list(),
      requests: this.hubs.waiting(),
      declined: this.hubs.declined(),
      buttons: this.buttons.all().length,
      address: await this.homey.cloud.getLocalAddress().catch(() => null),
      lastPress: this.lastPress,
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

}

module.exports = FlicButtonsApp;
