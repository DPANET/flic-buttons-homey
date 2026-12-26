'use strict';

const Homey = require('homey');

const getName = ({ id, name, serial }) => name || `Flic ${serial || id}`;

class HubButtonDriver extends Homey.Driver {

  async onPair(session) {
    const { app } = this.homey;
    session.setHandler('setup', async () => {
      // Asked again and again while the setup screen is open, and only then.
      if (app.hubs.approveOnlyNewHub()) this.log('Flic Hub connected');
      return this.getPairSetup();
    });
    session.setHandler('script', async () => app.getHubScript());
    session.setHandler('decide', async ({ id, approve }) => {
      await app.decideHub(id, approve === true);
      return this.getPairSetup();
    });
    session.setHandler('list_devices', async () => this.onPairListDevices());
    this.log(`Pairing: ${app.hubs.list().length} hub(s), ${this.getNewButtons().length} new button(s)`);
  }

  async getPairSetup() {
    const { app } = this.homey;
    const unpaired = new Set(this.getNewButtons().map(({ id }) => id));
    return {
      ...await app.getSetup(),
      newButtons: unpaired.size,
      list: app.buttons.all().map(button => ({
        hub: button.hub, name: getName(button), isNew: unpaired.has(button.id),
      })),
    };
  }

  // Buttons of approved hubs that are not a device in Homey yet.
  getNewButtons() {
    const { buttons, hubs } = this.homey.app;
    const approved = new Set(hubs.list().map(({ hub }) => hub));
    const paired = new Set(this.getDevices().map(device => device.getData().id));
    return buttons.all().filter(({ id, hub }) => approved.has(hub) && !paired.has(id));
  }

  async onPairListDevices() {
    return this.getNewButtons().map(button => ({ name: getName(button), data: { id: button.id } }));
  }

}

module.exports = HubButtonDriver;
