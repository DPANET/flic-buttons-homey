'use strict';

// Runs a request from a Flic Hub, if the user has approved that hub.
async function forHub(homey, body, run) {
  const { hub, token } = body || {};
  if (!homey.app.hubs.isApproved(hub, token)) {
    return { ok: false, error: 'not_approved', id: homey.app.getInstanceId() };
  }
  return run(hub);
}

module.exports = {
  // Public: called by a Flic Hub. Hello and pair give nothing away until the
  // user approves the hub. The others need the token that the hub then gets.
  async hubHello({ homey }) {
    return { app: 'flic-buttons', id: homey.app.getInstanceId() };
  },

  async hubPair({ homey, body }) {
    return homey.app.hubs.request(body || {});
  },

  async hubButtons({ homey, body }) {
    return forHub(homey, body, hub => homey.app.syncButtons(hub, body.buttons));
  },

  async hubEvent({ homey, body }) {
    return forHub(homey, body, hub => homey.app.handleHubEvent(hub, body));
  },

  // Public: called by the Flic phone app, protected by the token in the link.
  async phoneEvent({ homey, query }) {
    if (!query || !homey.app.isValidToken(query.token)) return { ok: false, error: 'invalid_token' };
    return homey.app.handlePhoneEvent(query);
  },

  // Private: only for this app's settings page.
  async getSetup({ homey }) {
    return homey.app.getSetup();
  },

  async decideHub({ homey, body }) {
    return homey.app.decideHub(body.id, body.approve === true);
  },

  async removeHub({ homey, body }) {
    return homey.app.removeHub(body.hub);
  },

  async resetPhoneLinks({ homey }) {
    return homey.app.resetPhoneLinks();
  },
};
