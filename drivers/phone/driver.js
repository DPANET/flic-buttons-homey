'use strict';

const Homey = require('homey');
const crypto = require('crypto');

class PhoneButtonDriver extends Homey.Driver {

  async onPairListDevices() {
    return [{
      name: this.homey.__('pair.phone_name'),
      data: { id: crypto.randomUUID() },
    }];
  }

}

module.exports = PhoneButtonDriver;
