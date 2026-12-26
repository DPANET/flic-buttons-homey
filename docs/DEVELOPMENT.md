# Development

How to install the app is in the [README](../README.md#install). To watch live logs, use `npx homey app run`. It removes the app again when you stop it.

## Tests and files

```bash
npm test
```

The tests need no Homey, hub or internet connection. The app has no dependencies. `app.json` is edited directly.

| Path | Purpose |
|---|---|
| `flic-hub/main.js` | Script that runs on the Flic Hub |
| `api.js`, `app.js` | Receive clicks and pass them to the right device |
| `drivers/hub`, `drivers/phone` | The two kinds of button, each with its setup screen. `phone` is the button for the Flic app |
| `lib/Hubs.js` | Approving hubs and checking their tokens |
| `settings/index.html` | Managing hubs, steps for the Flic app, and the last press |
| `docs/PUBLISHING.md` | Checklist for the Homey App Store |

## How a hub connects

The script finds Homey through mDNS and asks to connect every few seconds. The setup screen accepts it by itself, but only while that screen is open, when one hub asks, and when that hub is not known yet. Otherwise the user compares a 6-digit code. Each hub gets its own token.

A connected hub reports its buttons every minute. When its Homey does not answer, it searches again and also asks any other Homey it finds, because the app has a new id after it is removed and installed again. It keeps its old connection until another Homey accepts it.
