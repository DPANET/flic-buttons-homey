'use strict';

const crypto = require('crypto');

const sha256 = value => crypto.createHash('sha256').update(value).digest();

module.exports = {
  createToken: () => crypto.randomBytes(16).toString('hex'),
  fingerprint: value => sha256(value).toString('hex').slice(0, 16),
  isSame(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
    return crypto.timingSafeEqual(sha256(a), sha256(b));
  },
};
