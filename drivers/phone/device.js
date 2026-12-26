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
    const { app, settings: appSettings } = this.homey;
    const base = await app.getBaseUrl();
    const token = appSettings.get('token');
    const links = {};
    for (const action of ACTIONS) {
      const params = { id: this.getData().id, action, token };
      links[`url_${action}`] = `${base}/phone/event?${new URLSearchParams(params)}`;
      links[`webhook_${action}`] = app.webhook.isConfigured()
        ? await app.webhook.getUrl(params)
        : this.homey.__('phone.webhook_missing');
    }
    await this.setSettings(links);
  }

}

module.exports = PhoneButtonDevice;
