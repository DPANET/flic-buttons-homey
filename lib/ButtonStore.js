'use strict';

const { normalizeButton } = require('./buttons');

const MAX_BUTTONS = 200;

/** Buttons the Flic Hub has told us about, kept across app restarts. */
class ButtonStore {

  constructor(settings) {
    this.settings = settings;
  }

  all() {
    return this.settings.get('buttons') || [];
  }

  get(id) {
    return this.all().find(button => button.id === id);
  }

  lastSync() {
    return this.settings.get('lastSync') || null;
  }

  replaceAll(list) {
    const buttons = new Map();
    for (const raw of (Array.isArray(list) ? list : []).slice(0, MAX_BUTTONS)) {
      const button = normalizeButton(raw);
      if (button) buttons.set(button.id, button);
    }
    this.settings.set('buttons', [...buttons.values()]);
    this.settings.set('lastSync', new Date().toISOString());
  }

  upsert(raw) {
    const button = normalizeButton(raw);
    if (!button) return;
    const current = this.get(button.id);
    if (JSON.stringify(current) === JSON.stringify(button)) return;
    if (!current && this.all().length >= MAX_BUTTONS) return;
    this.settings.set('buttons', [...this.all().filter(({ id }) => id !== button.id), button]);
  }

}

module.exports = ButtonStore;
