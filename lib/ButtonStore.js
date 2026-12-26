'use strict';

const { normalizeButton } = require('./buttons');

const MAX_BUTTONS = 200;

/** Buttons the Flic Hubs have told us about, kept across app restarts. */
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

  // Replaces the buttons of one hub, and leaves those of other hubs alone.
  replaceAll(hub, list) {
    const buttons = new Map(this.all()
      .filter(button => button.hub !== hub)
      .map(button => [button.id, button]));
    for (const raw of Array.isArray(list) ? list : []) {
      const button = normalizeButton(raw);
      if (button && (buttons.has(button.id) || buttons.size < MAX_BUTTONS)) {
        buttons.set(button.id, { ...button, hub });
      }
    }
    const result = [...buttons.values()];
    if (JSON.stringify(result) !== JSON.stringify(this.all())) this.settings.set('buttons', result);
  }

  upsert(hub, raw) {
    const normalized = normalizeButton(raw);
    if (!normalized) return;
    const button = { ...normalized, hub };
    const current = this.get(button.id);
    if (JSON.stringify(current) === JSON.stringify(button)) return;
    if (!current && this.all().length >= MAX_BUTTONS) return;
    this.settings.set('buttons', [...this.all().filter(({ id }) => id !== button.id), button]);
  }

}

module.exports = ButtonStore;
