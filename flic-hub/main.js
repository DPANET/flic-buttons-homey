// Flic Buttons for Homey: runs on the Flic Hub, in Flic Hub Studio.
//
// This script is the same for everyone and contains nothing private. It finds
// your Homey by itself and connects while the setup screen in Homey is open.
//
// Only if your Homey is not found: put its network address between the quotes,
// for example "192.0.2.10".
const HOMEY_ADDRESS = "";

const buttons = require("buttons");
const crypto = require("crypto");
const datastore = require("datastore");
const hubinfo = require("hubinfo");
const http = require("http");
const mdns = require("mdns");

const APP_PATH = "/api/app/com.dpanet.flicbuttons";
const STORE_KEY = "homey";
const SEARCH_TIME = 10 * 1000;
const SEARCH_AGAIN = 30 * 1000;
const POLL_INTERVAL = 3 * 1000;
const RETRY_DELAYS = [500, 1500, 3000]; // after that the click is too old to be useful
const SYNC_INTERVAL = 60 * 1000; // also notices a new address before you press a button
const SYNC_RETRY = 30 * 1000;

const session = randomHex(8);
const requestKey = randomHex(16);
const code = String(100000 + parseInt(randomHex(4), 16) % 900000);

let homey = null; // { id, url, token } once approved
let asking = {}; // Homeys that were asked for approval, by id
let searching = false;
let lost = false; // the approved Homey does not answer
let lastUrl = null; // where Homey was last seen, in case the search does not find it
let searchTimer = null;
let syncTimer = null;
let eventCount = 0;
let lastList = null;

function randomHex(size) {
  return Array.from(crypto.randomBytes(size))
    .map(function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
}

// callback(answer): null when there was no usable answer.
function request(url, method, path, data, callback) {
  const options = { url: url + APP_PATH + path, method: method };
  if (data) {
    options.headers = { "Content-Type": "application/json" };
    options.content = JSON.stringify(data);
  }
  http.makeRequest(options, function (error, result) {
    let answer = null;
    if (!error && result.statusCode === 200) {
      try {
        answer = JSON.parse(result.content);
      } catch (e) {
        // Not our app.
      }
    }
    callback(answer);
  });
}

// ---- Finding Homey ----

function search() {
  if (searching) return;
  searching = true;
  if (searchTimer !== null) clearTimeout(searchTimer);
  searchTimer = null;

  const tried = {};
  const handles = [];
  function tryAddress(address) {
    tryUrl("http://" + address);
  }
  function tryUrl(url) {
    if (tried[url]) return;
    tried[url] = true;
    request(url, "GET", "/hub/hello", null, function (answer) {
      if (answer && answer.app === "flic-buttons" && answer.id) foundHomey(answer.id, url);
    });
  }

  if (HOMEY_ADDRESS) tryAddress(HOMEY_ADDRESS);
  // A typed address chooses the Homey. After that, its id is enough to find it.
  if (!HOMEY_ADDRESS || homey !== null) {
    if (lastUrl !== null) tryUrl(lastUrl);
    handles.push(mdns.serviceBrowse(null, "_homey._tcp", function (service) {
      if (!service.add) return;
      handles.push(mdns.serviceResolve(service.interface, service.serviceName, service.regtype, function (details) {
        handles.push(mdns.getAddrInfo(details.interface, details.hosttarget, true, false, function (info) {
          if (!info.add) return;
          tryAddress(info.ip);
          if (details.port !== 80) tryAddress(info.ip + ":" + details.port);
        }));
      }));
    }));
  }

  setTimeout(function () {
    handles.forEach(function (handle) { handle.cancel(); });
    searching = false;
    if (homey === null ? Object.keys(asking).length === 0 : lost) {
      if (homey === null) console.log("Homey not found yet. Check that the Flic Buttons app is installed on it.");
      else if (Object.keys(asking).length === 0) console.log("Homey does not answer. Still looking for it.");
      searchTimer = setTimeout(search, SEARCH_AGAIN);
    }
  }, SEARCH_TIME);
}

function foundHomey(id, url) {
  if (homey !== null && !lost) return;
  lastUrl = url;
  if (homey !== null && homey.id === id) {
    lost = false;
    if (homey.url !== url) {
      homey.url = url;
      save();
      console.log("Homey has a new address, connected again");
    }
    scheduleSync(0);
    return;
  }
  // Also asks another Homey while ours is lost: after the app is removed and
  // installed again, it has a new id. Ours is kept until the other one approves.
  const isNew = !asking[id];
  asking[id] = url;
  if (isNew) askApproval(id);
}

// ---- Getting approved ----

function askApproval(id) {
  console.log("Homey found. In Homey, add a device: Flic Buttons > Flic button (Flic Hub)");
  console.log("Only if Homey asks for it, your code is " + code);
  let declined = false;
  function poll() {
    if (!asking[id]) return;
    if (homey !== null && !lost) { // our own Homey is back
      delete asking[id];
      return;
    }
    const url = asking[id];
    request(url, "POST", "/hub/pair", {
      hub: hubinfo.serialNumber, key: requestKey, code: code,
    }, function (answer) {
      if (!asking[id] || (homey !== null && !lost)) {
        delete asking[id];
        return;
      }
      if (answer && answer.status === "approved") {
        lost = false;
        lastList = null;
        homey = { id: id, url: url, token: answer.token };
        asking = {};
        save();
        console.log("Connected to Homey");
        sync();
        return;
      }
      // Keeps asking, so that the user can still allow it on the setup screen.
      if (answer && answer.status === "declined" && !declined) {
        console.log("Declined in Homey. You can still allow it on the setup screen.");
      }
      declined = answer !== null && answer.status === "declined";
      if (answer === null) {
        // Homey went away: look for it again.
        delete asking[id];
        if (searchTimer !== null) clearTimeout(searchTimer);
        searchTimer = setTimeout(search, POLL_INTERVAL);
        return;
      }
      setTimeout(poll, POLL_INTERVAL);
    });
  }
  poll();
}

function save() {
  datastore.put(STORE_KEY, homey === null ? "" : JSON.stringify(homey), function (error) {
    if (error) console.log("Could not save the connection: " + error);
  });
}

// ---- Talking to the approved Homey ----

function describe(button) {
  return {
    id: button.bdaddr,
    name: button.name,
    serial: button.serialNumber,
    battery: button.batteryStatus,
  };
}

// callback(delivered): true once our Homey has answered, even if it refused.
function send(path, data, callback) {
  if (homey === null) {
    callback(true);
    return;
  }
  const target = homey;
  const body = Object.assign({ hub: hubinfo.serialNumber, token: target.token }, data);
  request(target.url, "POST", path, body, function (answer) {
    if (homey !== target) {
      callback(true);
      return;
    }
    if (answer === null || (answer.error === "not_approved" && answer.id !== target.id)) {
      lost = true;
      search(); // Homey may have a new address
      // Or the app was removed and installed again: ask it right away.
      if (answer !== null && answer.id) foundHomey(answer.id, target.url);
      callback(false);
      return;
    }
    lost = false;
    if (answer.error === "not_approved") {
      console.log("This hub was removed in Homey. Add it again to use it.");
      homey = null;
      lastList = null;
      save();
      foundHomey(target.id, target.url);
    } else if (answer.ok === false) {
      console.log("Homey answered: " + answer.error);
    }
    callback(true);
  });
}

function sendEvent(event, attempt) {
  send("/hub/event", event, function (delivered) {
    if (delivered) return;
    if (attempt >= RETRY_DELAYS.length) {
      console.log("Could not reach Homey, so a click was lost");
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
  if (homey === null) return;
  const list = buttons.getButtons().map(describe);
  scheduleSync(SYNC_INTERVAL);
  send("/hub/buttons", { buttons: list }, function (delivered) {
    if (!delivered) scheduleSync(SYNC_RETRY);
    else if (homey !== null && JSON.stringify(list) !== lastList) {
      lastList = JSON.stringify(list);
      console.log("Sent " + list.length + " button(s) to Homey");
    }
  });
}

buttons.on("buttonSingleOrDoubleClickOrHold", function (obj) {
  const action = obj.isSingleClick ? "click"
    : obj.isDoubleClick ? "double_click"
      : obj.isHold ? "hold" : null;
  if (!action) return;
  if (homey === null) {
    console.log("Not connected to Homey yet");
    return;
  }
  const button = buttons.getButton(obj.bdaddr) || { bdaddr: obj.bdaddr };
  eventCount += 1;
  sendEvent({ eventId: session + "-" + eventCount, button: describe(button), action: action }, 0);
});

["buttonAdded", "buttonUpdated", "buttonDeleted"].forEach(function (name) {
  buttons.on(name, function () {
    scheduleSync(1000);
  });
});

datastore.get(STORE_KEY, function (error, value) {
  try {
    const saved = JSON.parse(value);
    if (saved && saved.id && saved.url && saved.token) homey = saved;
  } catch (e) {
    // Nothing saved yet.
  }
  if (homey !== null) {
    lastUrl = homey.url;
    sync();
  } else {
    search();
  }
});
