'use strict';

const { createToken, fingerprint, isSame } = require('./tokens');

const REQUEST_TTL = 30 * 1000; // hubs repeat their request every few seconds
const FRESH = 10 * 1000; // older: the hub was restarted, and asks again with a new code
const MAX_REQUESTS = 5;
const SEEN_INTERVAL = 60 * 60 * 1000; // do not store every update
const ONLINE = 10 * 60 * 1000;

/**
 * Flic Hubs that may send clicks, and hubs that are asking to.
 * A hub gets its own token once it is approved: by itself while the user has the
 * setup screen open, or by the user when it is not clear which hub is theirs.
 */
class Hubs {

  constructor(settings, now = Date.now) {
    this.settings = settings;
    this.now = now;
    this.requests = new Map();
    this.seen = new Map(); // the exact time of the last update, by hub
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
    return this.withStatus('waiting');
  }

  // Hubs the user said no to, and may still allow.
  declined() {
    return this.withStatus('declined');
  }

  withStatus(wanted) {
    this.removeExpired();
    return [...this.requests.values()]
      .filter(({ status, seen }) => status === wanted && this.now() - seen <= FRESH)
      .map(({ id, hub, code }) => ({ id, hub, code }));
  }

  // Only for the setup screen. A hub that is already known is left to the user,
  // so that another device cannot take its place by using its name.
  approveOnlyNewHub() {
    const waiting = this.waiting();
    if (waiting.length !== 1 || Object.hasOwn(this.approved(), waiting[0].hub)) return false;
    return this.decide(waiting[0].id, true);
  }

  decide(id, approve) {
    this.removeExpired();
    const request = this.requests.get(id);
    if (!request || request.status === 'approved') return false;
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
    if (!Object.hasOwn(hubs, hub)) return;
    this.seen.set(hub, this.now());
    if (this.now() - Date.parse(hubs[hub].lastSeen || 0) < SEEN_INTERVAL) return;
    this.settings.set('hubs', {
      ...hubs, [hub]: { ...hubs[hub], lastSeen: new Date(this.now()).toISOString() },
    });
  }

  remove(hub) {
    const hubs = { ...this.approved() };
    delete hubs[hub];
    this.seen.delete(hub);
    this.settings.set('hubs', hubs);
    for (const [id, request] of this.requests) {
      if (request.hub === hub) this.requests.delete(id);
    }
  }

  list() {
    return Object.entries(this.approved()).map(([hub, stored]) => {
      const seen = this.seen.get(hub) || Date.parse(stored.lastSeen) || 0;
      return {
        hub,
        lastSeen: seen ? new Date(seen).toISOString() : null,
        online: this.now() - seen < ONLINE,
      };
    });
  }

  removeExpired() {
    for (const [id, { seen }] of this.requests) {
      if (this.now() - seen > REQUEST_TTL) this.requests.delete(id);
    }
  }

}

module.exports = Hubs;
