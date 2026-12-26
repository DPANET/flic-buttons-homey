'use strict';

const Homey = require('homey');
const { ACTIONS, normalizeBattery } = require('./buttons');

/** Behaviour shared by hub and phone buttons. */
class FlicDevice extends Homey.Device {

  async onInit() {
    for (const action of ACTIONS) {
      this.registerCapabilityListener(`button.${action}`, () => this.press(action));
    }
  }

  async press(action) {
    this.log(`${this.getName()}: ${action}`);
    await this.homey.flow.getDeviceTriggerCard(action).trigger(this);
  }

  async updateBattery(level) {
    const battery = normalizeBattery(level);
    if (battery === null || !this.hasCapability('measure_battery')) return;
    // A battery problem must never block a click.
    await this.setCapabilityValue('measure_battery', battery).catch(this.error);
  }

}

module.exports = FlicDevice;
