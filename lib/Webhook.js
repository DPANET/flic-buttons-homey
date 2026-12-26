'use strict';

const Homey = require('homey');

const RETRY_DELAY = 60 * 1000;

/** Optional cloud route, for phone buttons used away from home. */
class Webhook {

  constructor(app) {
    this.app = app;
    const { WEBHOOK_ID: id, WEBHOOK_SECRET: secret } = Homey.env || {};
    this.id = id;
    this.secret = secret;
  }

  isConfigured() {
    return Boolean(this.id && this.secret);
  }

  // Never throws: local clicks must keep working without internet.
  async start() {
    if (!this.isConfigured()) return;
    try {
      // Links carry ?homey=<id>, which Homey's service uses to find this Homey.
      const webhook = await this.app.homey.cloud.createWebhook(this.id, this.secret, {});
      webhook.on('message', message => this.onMessage(message));
      this.app.log('Webhook registered');
    } catch (error) {
      this.app.error('Could not register the webhook, trying again in a minute:', error.message);
      this.app.homey.setTimeout(() => this.start(), RETRY_DELAY);
    }
  }

  async onMessage(message) {
    try {
      const query = (message && message.query) || {};
      const result = this.app.isValidToken(query.token)
        ? await this.app.handlePhoneEvent(query)
        : { ok: false, error: 'invalid_token' };
      if (!result.ok) this.app.log('Webhook click refused:', result.error);
    } catch (error) {
      this.app.error('Webhook click failed:', error);
    }
  }

  async getUrl(params) {
    const homey = await this.app.homey.cloud.getHomeyId();
    return `https://webhooks.athom.com/webhook/${this.id}?${new URLSearchParams({ homey, ...params })}`;
  }

}

module.exports = Webhook;
