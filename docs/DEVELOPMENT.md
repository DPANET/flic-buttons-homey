# Development

How to install the app is in the [README](../README.md#install). To watch live logs, use `npx homey app run`. It removes the app again when you stop it.

## Links that work anywhere

People who install from the App Store will not need this: the publisher's webhook is part of the store build. In a development build you use your own.

1. Sign in at [tools.developer.homey.app/webhooks](https://tools.developer.homey.app/webhooks), select **New Webhook**, keep **Query Parameter** selected and save.
2. Copy `env.example.json` to `env.json` and fill in the webhook's ID and secret. Git ignores `env.json`: never commit it.
3. Install the app again. The links then appear in the phone button's advanced settings.

If the secret gets out, delete that webhook, create a new one, install the app again and replace the links in the Flic app.

## Tests and files

```bash
npm test
```

The tests need no Homey, hub or internet connection. The app has no dependencies. `app.json` is edited directly.

| Path | Purpose |
|---|---|
| `flic-hub/main.js` | Script that runs on the Flic Hub |
| `api.js`, `app.js` | Receive clicks and pass them to the right device |
| `drivers/hub`, `drivers/phone` | The two kinds of button, and the screen for connecting a hub |
| `lib/Hubs.js` | Approving hubs and checking their tokens |
| `lib/Webhook.js` | Optional cloud route for phone buttons |
| `settings/index.html` | Managing hubs and phone links |
| `docs/PUBLISHING.md` | Checklist for the Homey App Store |
