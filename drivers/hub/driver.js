'use strict';

const Homey = require('homey');

class HubButtonDriver extends Homey.Driver {

  async onPair(session) {
    const { app } = this.homey;
    session.setHandler('setup', async () => app.getSetup());
    session.setHandler('script', async () => app.getHubScript());
    session.setHandler('decide', async ({ id, approve }) => app.decideHub(id, approve === true));
    session.setHandler('list_devices', async () => this.onPairListDevices());
  }

  // Homey hides buttons that are already paired, because their data.id matches.
  async onPairListDevices() {
    return this.homey.app.buttons.all().map(({ id, name, serial }) => ({
      name: name || `Flic ${serial || id}`,
      data: { id },
    }));
  }

}

module.exports = HubButtonDriver;
