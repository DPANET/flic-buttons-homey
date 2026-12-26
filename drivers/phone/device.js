'use strict';

const FlicDevice = require('../../lib/FlicDevice');

/** A virtual button. A Flow that the Flic app starts presses it. */
module.exports = class AppButtonDevice extends FlicDevice {

  async press(action) {
    await super.press(action);
    const { label, at } = this.homey.app.lastPress;
    const time = new Date(at).toLocaleString('en-GB', { timeZone: this.homey.clock.getTimezone() });
    // Only information, so a problem here must never fail the Flow.
    await this.setSettings({ last_press: `${label}, ${time}` }).catch(this.error);
  }

};
