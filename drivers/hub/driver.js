'use strict';

const Homey = require('homey');

class HubButtonDriver extends Homey.Driver {

  // Homey hides buttons that are already paired, because their data.id matches.
  async onPairListDevices() {
    const buttons = this.homey.app.buttons.all();
    if (buttons.length === 0) throw new Error(this.homey.__('pair.no_hub'));
    return buttons.map(({ id, name, serial }) => ({
      name: name || `Flic ${serial || id}`,
      data: { id },
    }));
  }

}

module.exports = HubButtonDriver;
