'use strict';

const { createToken, fingerprint, isSame } = require('./tokens');

const REQUEST_TTL = 30 * 1000; // hubs repeat their request every few seconds
const MAX_REQUESTS = 5;

/**
 * Flic Hubs that may send clicks, and hubs that are asking to.
 * A hub shows a code, and gets its own token once the user approves that code.
 */
class Hubs {

  constructor(settings, now = Date.now) {
    this.settings = settings;
    this.now = now;
    this.requests = new Map();
  }

  approved() {
    return this.settings.get('hubs') || {};
  }

  isApproved(hub, token) {
    if (typeof hub !== 'string') return false;
    const hubs = this.approved();
    return Object.hasOwn(hubs, hub) && isSame(token, hubs[hub].token);
  }

  // Called by a hub, again and again until the user has decided.
  request({ hub, key, code }) {
    if (typeof hub !== 'string' || !/^[\w-]{1,40}$/.test(hub)
      || typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)
      || typeof code !== 'string' || !/^\d{6}$/.test(code)) return { status: 'invalid' };

    this.removeExpired();
    const id = fingerprint(key); // the key itself is never shown
    let request = this.requests.get(id);
    if (!request) {
      if (this.requests.size >= MAX_REQUESTS) return { status: 'waiting' };
      request = {
        id, hub, code, status: 'waiting',
      };
      this.requests.set(id, request);
    }
    request.seen = this.now();
    return request.status === 'approved'
      ? { status: 'approved', token: request.token }
      : { status: request.status };
  }

  waiting() {
    this.removeExpired();
    return [...this.requests.values()]
      .filter(({ status }) => status === 'waiting')
      .map(({ id, hub, code }) => ({ id, hub, code }));
  }

  decide(id, approve) {
    this.removeExpired();
    const request = this.requests.get(id);
    if (!request || request.status !== 'waiting') return false;
    request.status = approve ? 'approved' : 'declined';
    if (approve) {
      request.token = createToken();
      this.settings.set('hubs', {
        ...this.approved(),
        [request.hub]: { token: request.token, lastSeen: null },
      });
    }
    return true;
  }

  markSeen(hub) {
    const hubs = this.approved();
    this.settings.set('hubs', {
      ...hubs, [hub]: { ...hubs[hub], lastSeen: new Date(this.now()).toISOString() },
    });
  }

  remove(hub) {
    const hubs = { ...this.approved() };
    delete hubs[hub];
    this.settings.set('hubs', hubs);
    for (const [id, request] of this.requests) {
      if (request.hub === hub) this.requests.delete(id);
    }
  }

  list() {
    return Object.entries(this.approved()).map(([hub, { lastSeen }]) => ({ hub, lastSeen }));
  }

  removeExpired() {
    for (const [id, { seen }] of this.requests) {
      if (this.now() - seen > REQUEST_TTL) this.requests.delete(id);
    }
  }

}

module.exports = Hubs;
