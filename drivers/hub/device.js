'use strict';

const FlicDevice = require('../../lib/FlicDevice');

class HubButtonDevice extends FlicDevice {

  async onInit() {
    await super.onInit();
    const button = this.homey.app.buttons.get(this.getData().id);
    if (button) await this.updateBattery(button.battery);
  }

}

module.exports = HubButtonDevice;
