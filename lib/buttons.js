'use strict';

const ACTIONS = ['click', 'double_click', 'hold'];
const LABELS = { click: 'click', double_click: 'double click', hold: 'hold' };

function normalizeId(id) {
  if (typeof id !== 'string') return null;
  const value = id.trim().toLowerCase();
  return /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(value) ? value : null;
}

// Flic reports null while the battery level is unknown.
function normalizeBattery(level) {
  if (typeof level !== 'number' || !Number.isFinite(level)) return null;
  return Math.max(0, Math.min(100, Math.round(level)));
}

function text(value) {
  return typeof value === 'string' ? value.slice(0, 100) : '';
}

function normalizeButton(raw) {
  const id = normalizeId(raw && raw.id);
  if (!id) return null;
  return {
    id,
    name: text(raw.name),
    serial: text(raw.serial),
    battery: normalizeBattery(raw.battery),
  };
}

module.exports = {
  ACTIONS, LABELS, normalizeId, normalizeBattery, normalizeButton,
};
