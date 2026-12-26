'use strict';

const FlicDevice = require('../../lib/FlicDevice');
const { ACTIONS } = require('../../lib/buttons');

class PhoneButtonDevice extends FlicDevice {

  async onInit() {
    await super.onInit();
    // Refreshed on every start, because Homey's address can change.
    await this.updateLinks().catch(this.error);
  }

  async updateLinks() {
    const base = await this.homey.app.getBaseUrl();
    const token = this.homey.settings.get('token');
    const settings = {};
    for (const action of ACTIONS) {
      const query = new URLSearchParams({ id: this.getData().id, action, token });
      settings[`url_${action}`] = `${base}/phone/event?${query}`;
    }
    await this.setSettings(settings);
  }

}

module.exports = PhoneButtonDevice;
