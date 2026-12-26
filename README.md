# Flic Buttons for Homey Pro

Start Homey Flows with your Flic buttons. Buttons on a Flic Hub reach your Homey Pro directly over your own network, so they keep working without internet. Buttons connected to your phone work too.

```
Flic button --Bluetooth--> Flic Hub --your network--> Homey Pro --> your Flows
```

> **Status: in development.** This app is meant for the Homey App Store but is **not available there yet**. It passes automated tests against simulated versions of Homey and the Flic Hub, and has not been tried on real hardware. To try it now, see [Install the development version](#install-the-development-version).

## What you need

- A Homey Pro on Homey 12 or newer. Homey Cloud is not supported.
- For local clicks: a Flic Hub that supports Flic Hub Studio, on the same network as Homey, and a computer for a one-time setup.
- Without a hub: the Flic app on your phone.

## Connect a Flic Hub

You do this once per hub. In Homey, add a device and choose **Flic Buttons > Flic button (Flic Hub)**. It shows these steps and waits for your hub:

1. In the Flic app, open your hub's settings and turn on **SDK access**.
2. On a computer on the same network, open [hubsdk.flic.io](https://hubsdk.flic.io) and choose your hub. The password is on the label of the hub.
3. Create a module and replace everything in its `main.js` with the **[hub script](flic-hub/main.js)**.
4. Turn on **restart after crash** and start the module. It finds your Homey and shows a 6-digit code.
5. Homey shows the same code. Approve it, and pick your buttons from the list.

The script is the same for everyone and holds nothing private. If Homey gets another network address, the hub finds it again by itself.

## Use a button without a hub

1. In Homey, add **Flic button (phone app)** and open its advanced settings.
2. In the Flic app, add an Internet Request (GET) for each action and paste a link:

| Links | Work |
|---|---|
| For home | On your own Wi-Fi, also without internet |
| For anywhere | Anywhere with internet. Only in builds that include a webhook |

Use one link per action. With both, every press runs twice. The battery level is not available for phone buttons.

## Use your buttons in Flows

Pick your button under **When** and choose **Button was clicked**, **Button was double-clicked** or **Button was held down**. Actions you set for the same button in the Flic app still run as well.

## If something does not work

The module's console in Flic Hub Studio says what went wrong:

| Message | What to do |
|---|---|
| `Homey not found yet` | Check that the app is installed, and that the hub and Homey are on the same network. If it stays like this, put Homey's address between the quotes after `HOMEY_ADDRESS` in the script. The pairing screen shows the address |
| `approve this code` | Approve the code in Homey: add a Flic button, or open the app's settings |
| `button_not_paired` | Add the button as a device in Homey |
| `This hub was removed in Homey` | Approve the new code to connect it again |
| `Homey does not answer` | Check that Homey is on and the app is running. The hub keeps looking |

## Limits

- Flic Duo: both of its buttons start the same Flow cards, and gestures have no cards of their own.
- Flic Twist: only presses can work, not turning.

## Privacy and security

- **Approving a hub:** a hub can do nothing until you approve its code in Homey. Approve only the code that your own hub shows. Each hub then gets its own token, which it keeps to itself. You can remove a hub in the app's settings.
- **Phone links:** each link contains a token, so keep links private and leave them out of screenshots and issues. If one gets out, select **Replace all phone links** in the app's settings.
- **On your network:** the hub and local links use plain HTTP. Someone who can read the traffic on your network could copy a token. All a token allows is triggering your buttons and changing the app's list of them.
- **Outside your network:** clicks from a Flic Hub stay at home. Clicks through the links for anywhere pass through Homey's webhook service. The app sends nothing to its developer.

## Reporting a problem

[Open an issue](https://github.com/DPANET/flic-buttons-homey/issues) with your Homey model and version, Flic Hub model, the app version, what you did, and the message you saw. Issues are public, so remove tokens, links and network addresses from any logs first.

## Install the development version

You need a computer on the same network as Homey, with git, [Node.js](https://nodejs.org) 24 or newer and Docker (running).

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

To watch live logs, use `npx homey app run` instead. It removes the app again when you stop it.

### Optional: links for anywhere

People who install from the App Store will not need this: the publisher's webhook is part of the store build. In a development build you use your own.

1. Sign in at [tools.developer.homey.app/webhooks](https://tools.developer.homey.app/webhooks), select **New Webhook**, keep **Query Parameter** selected and save.
2. Copy `env.example.json` to `env.json` and fill in the webhook's ID and secret. Git ignores `env.json`: never commit it.
3. Install the app again. The links then appear in the phone button's advanced settings.

If the secret gets out, delete that webhook, create a new one, install the app again and replace the links in the Flic app.

## Development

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

## Credits

Inspired by [io.flic](https://github.com/XattSPT/io.flic) by Gerard Ricart. This is a separate, newly written app. It is not affiliated with Flic (Shortcut Labs) or Homey (Athom).

## License

[MIT](LICENSE)
