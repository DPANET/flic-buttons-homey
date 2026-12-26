'use strict';

const UNAUTHORIZED = { ok: false, error: 'invalid_token' };

module.exports = {
  // Public: called by the Flic Hub, protected by the token.
  async hubButtons({ homey, body }) {
    if (!body || !homey.app.isValidToken(body.token)) return UNAUTHORIZED;
    return homey.app.syncButtons(body.buttons);
  },

  async hubEvent({ homey, body }) {
    if (!body || !homey.app.isValidToken(body.token)) return UNAUTHORIZED;
    return homey.app.handleHubEvent(body);
  },

  // Public: called by the Flic phone app, protected by the token.
  async phoneEvent({ homey, query }) {
    if (!query || !homey.app.isValidToken(query.token)) return UNAUTHORIZED;
    return homey.app.handlePhoneEvent(query);
  },

  // Private: only used by this app's settings page.
  async getSetup({ homey }) {
    return homey.app.getSetup();
  },

  async resetToken({ homey }) {
    return homey.app.resetToken();
  },
};
