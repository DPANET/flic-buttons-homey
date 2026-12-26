'use strict';

/** Remembers the latest event IDs, to ignore repeats. */
class RecentIds {

  constructor(limit = 200) {
    this.limit = limit;
    this.ids = new Set();
  }

  seen(id) {
    if (typeof id !== 'string' || !id) return false;
    if (this.ids.has(id)) return true;
    this.ids.add(id);
    if (this.ids.size > this.limit) this.ids.delete(this.ids.values().next().value);
    return false;
  }

  forget(id) {
    this.ids.delete(id);
  }

}

module.exports = RecentIds;
