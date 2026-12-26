'use strict';

const Homey = require('homey');
const crypto = require('crypto');

class AppButtonDriver extends Homey.Driver {

  async onPair(session) {
    session.setHandler('new_button', async () => {
      const name = this.homey.__('pair.button_name');
      const count = this.getDevices().length;
      return { name: count ? `${name} ${count + 1}` : name, data: { id: crypto.randomUUID() } };
    });
  }

}

module.exports = AppButtonDriver;
