# Flic Buttons for Homey Pro

Start Homey Flows with your Flic buttons. Clicks go from your **Flic Hub straight to your Homey Pro over your own network**, with no cloud in between. Buttons connected to your phone can use an optional webhook, so they also work away from home.

```
Flic button --Bluetooth--> Flic Hub --your network--> Homey Pro --> your Flows
```

**Status:** the automated tests pass against simulated versions of Homey and the Flic Hub. It has not been tried on real hardware yet. It is not in the Homey App Store, so you install it yourself with the steps below.

## What you need

- A Homey Pro on Homey 12 or newer. Homey Cloud does not allow the local connection this app uses.
- A Flic Hub that supports Flic Hub Studio, on the same network as Homey.
- A computer on that network with [Node.js](https://nodejs.org) 24 or newer, git and Docker (running).

Give Homey a fixed IP address in your router. If its address changes, the script on the hub needs the new one.

## 1. Install the app on your Homey

```bash
git clone https://github.com/DPANET/flic-buttons-homey.git
```

```bash
cd flic-buttons-homey
```

```bash
npx homey login
```

```bash
npx homey select
```

```bash
npx homey app install
```

To watch live logs while testing, use `npx homey app run` instead. It removes the app again when you stop it.

## 2. Connect the Flic Hub

1. In Homey, open the settings of **Flic Buttons**. They show the script for your hub, with your Homey's address and a private token filled in.
2. In the Flic app, open your hub's settings, turn on SDK access and set a password.
3. On your computer, open [hubsdk.flic.io](https://hubsdk.flic.io) and sign in to the hub.
4. Create a module and replace everything in its `main.js` with the script.
5. Turn on **restart after crash** and start the module. Its console should say `Sent … button(s) to Homey`.

Copy the script from the app's settings, not from this repository: the copy here has no address or token.

## 3. Add your buttons

In Homey, add a device and choose **Flic Buttons > Flic button (Flic Hub)**. Your buttons are listed by the names they have in the Flic app. Then use them in Flows with the **Clicked**, **Double clicked** and **Held down** cards.

If a button also has actions in the Flic app, those still run as well.

## Phone buttons: at home or anywhere

For a button that is connected to your phone instead of the hub, add **Flic button (phone app)**. Its advanced settings contain two sets of links:

| Links | Work | Need |
|---|---|---|
| Local | Only on your home Wi-Fi | Nothing extra |
| Webhook | Anywhere | Internet, and the setup below |

In the Flic app, add an Internet Request (GET) for each action and paste **one** of the two links. With both, every press runs twice. The battery level is not available for phone buttons.

### Set up the webhook

1. Sign in at [tools.developer.homey.app/webhooks](https://tools.developer.homey.app/webhooks) with your Homey account and select **New Webhook**. Give it any name, keep **Query Parameter** selected and save. You don't need to use the URL shown there: the app makes the full links.
2. In the folder of this app, copy `env.example.json` to `env.json` and fill in the webhook's ID and secret. Git ignores `env.json`: never commit it.
3. Run `npx homey app install` again. Your devices and settings are kept.
4. Open the phone button's advanced settings and copy the webhook links.

## If something does not work

The module's console in Flic Hub Studio says what went wrong:

| Message | Meaning |
|---|---|
| `button_not_paired` | Homey got the click, but the button is not added as a device yet |
| `invalid_token` | The token was replaced: copy the script from the app's settings again |
| `Homey did not accept …` | Homey could not be reached: check its address and that the app is running |

## Limits

- Flic Duo: both of its buttons start the same Flow cards, and gestures have no cards of their own.
- Flic Twist: only presses can work, not turning.

## Security

The hub and phone endpoints are reachable without a Homey login, because the hub cannot log in. Every request must carry the random token made by the app. Local connections use plain HTTP, so someone who can read your network traffic could see the token. Webhook links use HTTPS but contain the same token, so treat them as private too. All the token allows is triggering your buttons and changing the app's list of them. You can replace it in the app's settings.

### Keep these private

- `env.json`, which holds your webhook secret
- The hub script copied from the app's settings, which holds your token and Homey's address
- The links in a phone button's advanced settings, which hold your token

Leave them out of commits, screenshots and issues. If a token or link gets out, select **Replace token** in the app's settings, then update the hub script and any phone links. If the webhook secret gets out, delete that webhook, create a new one, install the app again with the new values, and replace the webhook links in the Flic app.

## Reporting a problem

[Open an issue](https://github.com/DPANET/flic-buttons-homey/issues) with your Homey model and version, Flic Hub model, the app version, what you did, and the message you saw. Issues are public, so remove tokens, links and network addresses from any logs first.

## Development

```bash
npm test
```

The tests need no Homey, hub or internet connection. The app has no dependencies. `app.json` is edited directly.

| Path | Purpose |
|---|---|
| `flic-hub/main.js` | Script that runs on the Flic Hub |
| `api.js`, `app.js` | Receive clicks and pass them to the right device |
| `drivers/hub`, `drivers/phone` | The two kinds of button |
| `lib/Webhook.js` | Optional cloud route for phone buttons |
| `settings/index.html` | Setup page in Homey |

## Credits

Inspired by [io.flic](https://github.com/XattSPT/io.flic) by Gerard Ricart. This is a separate, newly written app. It is not affiliated with Flic (Shortcut Labs) or Homey (Athom).

## License

[MIT](LICENSE)
