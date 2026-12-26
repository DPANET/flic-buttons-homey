// Flic Buttons for Homey: runs on the Flic Hub, in Flic Hub Studio.
// Copy this script from the app's settings in Homey, where the two values
// below are filled in for you. Keep the token private.
const HOMEY_URL = "__HOMEY_URL__";
const TOKEN = "__TOKEN__";

const buttons = require("buttons");
const http = require("http");

const RETRY_DELAYS = [500, 1500, 3000]; // ms; after that the click is too old to be useful
const SYNC_INTERVAL = 60 * 60 * 1000;
const SYNC_RETRY = 30 * 1000;

const session = Date.now().toString(36) + Math.random().toString(36).slice(2);
let eventCount = 0;
let syncTimer = null;

function describe(button) {
  return {
    id: button.bdaddr,
    name: button.name,
    serial: button.serialNumber,
    battery: button.batteryStatus,
  };
}

// callback(delivered): true once Homey has answered, even if it refused.
function post(path, data, callback) {
  http.makeRequest({
    url: HOMEY_URL + path,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    content: JSON.stringify(Object.assign({ token: TOKEN }, data)),
  }, function (error, result) {
    if (error || result.statusCode !== 200) {
      console.log("Homey did not accept " + path + ": " + (error || "HTTP " + result.statusCode));
      callback(false);
      return;
    }
    let answer = {};
    try {
      answer = JSON.parse(result.content) || {};
    } catch (e) {
      // Not JSON: treated as delivered.
    }
    if (answer.ok === false) console.log("Homey refused " + path + ": " + answer.error);
    callback(true);
  });
}

function sendEvent(event, attempt) {
  post("/hub/event", event, function (delivered) {
    if (delivered) return;
    if (attempt >= RETRY_DELAYS.length) {
      console.log("Giving up on " + event.action + " from " + event.button.id);
      return;
    }
    setTimeout(function () {
      sendEvent(event, attempt + 1);
    }, RETRY_DELAYS[attempt]);
  });
}

function scheduleSync(delay) {
  if (syncTimer !== null) clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, delay);
}

function sync() {
  const list = buttons.getButtons().map(describe);
  scheduleSync(SYNC_INTERVAL);
  post("/hub/buttons", { buttons: list }, function (delivered) {
    if (delivered) console.log("Sent " + list.length + " button(s) to Homey");
    else scheduleSync(SYNC_RETRY);
  });
}

buttons.on("buttonSingleOrDoubleClickOrHold", function (obj) {
  const action = obj.isSingleClick ? "click"
    : obj.isDoubleClick ? "double_click"
      : obj.isHold ? "hold" : null;
  if (!action) return;
  const button = buttons.getButton(obj.bdaddr) || { bdaddr: obj.bdaddr };
  eventCount += 1;
  sendEvent({ eventId: session + "-" + eventCount, button: describe(button), action: action }, 0);
});

["buttonAdded", "buttonUpdated", "buttonDeleted"].forEach(function (name) {
  buttons.on(name, function () {
    scheduleSync(1000);
  });
});

sync();
