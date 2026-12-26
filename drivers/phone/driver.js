'use strict';

const Homey = require('homey');
const crypto = require('crypto');

class AppButtonDriver extends Homey.Driver {

  async onPair(session) {
    session.setHandler('new_button', async () => ({
      name: this.homey.__('pair.button_name'),
      data: { id: crypto.randomUUID() },
    }));
    session.setHandler('last_press', async () => this.homey.app.lastPress);
  }

}

module.exports = AppButtonDriver;
