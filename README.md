# Flic Buttons for Homey Pro

Start Homey Flows with your Flic buttons, also without internet.

**[Install](#install)** · **[Connect a Flic Hub](#connect-a-flic-hub)** · **[Use a button without a hub](#use-a-button-without-a-hub)** · **[Report a problem](https://github.com/DPANET/flic-buttons-homey/issues/new/choose)**

> This app is not in the Homey App Store yet. For now you install it from a computer.

## What you need

- A Homey Pro with version 12 or newer. Homey Cloud does not work.
- A Flic Hub on the same network as Homey, or the Flic app on your phone.
- A computer on the same network, for the setup.

## Install

First install [Node.js](https://nodejs.org) (24 or newer), git and Docker Desktop, and start Docker. Then run these commands one by one:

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

## Connect a Flic Hub

You do this once. When you get a new button later, connect it to your hub in the Flic app and add a device in Homey again. It is then in the list.

1. In **Homey**, add a device and choose **Flic Buttons > Flic button (Flic Hub)**. Keep that screen open.
2. In the **Flic app**, open your hub's settings and turn on **Enable SDK Access**.
3. On your **computer**, open [hubsdk.flic.io](https://hubsdk.flic.io) and choose your hub. The password is on the hub's label.
4. Click **Create Module** and replace everything in `main.js` with the [hub script](flic-hub/main.js). GitHub has a copy button at the top right of the script.
5. Tick **Restart after crash or reboot** and click the play button. A 6-digit code appears.
6. **Homey** shows the same code. Approve it and pick your buttons.

## Use a button without a hub

This works at home, while your phone is near the button.

1. In **Homey**, add a device and choose **Flic Buttons > Flic button (phone app)**.
2. Open its **advanced settings** and copy a link under **Links for home**.
3. In the **Flic app**, open your button and choose Push, Double Push or Hold.
4. Add an **Internet Request**, choose **GET** and paste the link.

Keep these links private. Anyone on your network who has one can press that button.

## Use it in a Flow

Pick your button under **When** and choose what starts the Flow:

| In the Flic app | In Homey |
|---|---|
| Push | Button was clicked |
| Double Push | Button was double-clicked |
| Hold | Button was held down |

## Something does not work?

For a Flic Hub, look at the **Console** on [hubsdk.flic.io](https://hubsdk.flic.io):

| Message | What to do |
|---|---|
| Homey not found yet | Check that the hub and Homey are on the same network. If that does not help, open **No code appears** on the Homey setup screen and follow the step there |
| Approve this code | Approve the code in Homey, on the setup screen or in the app's settings |
| button_not_paired | Add the button as a device in Homey |
| Homey does not answer | Check that Homey is on. The hub keeps trying |
| This hub was removed in Homey | Approve the new code to connect it again |

**Buttons stop after a power cut?** Tick **Restart after crash or reboot** and click play again.

**Phone links stopped working?** Homey may have a new network address. Restart the app in Homey and copy the new links.

## Report a problem

**[Open a report](https://github.com/DPANET/flic-buttons-homey/issues/new/choose)** and fill in the short form. You need a free GitHub account.

Reports are public, so leave out phone links, passwords and network addresses.

## Good to know

- **Privacy:** presses from a Flic Hub stay on your own network, and nothing is sent to the developer.
- **Security:** only hubs you approve can send presses. You can remove a hub, or replace all phone links, in the app's settings. Traffic on your own network is not encrypted.
- **Flic Duo and Twist:** both Duo buttons start the same Flows. Turning a Twist does nothing in Homey.

---

[For developers](docs/DEVELOPMENT.md) · [App Store checklist](docs/PUBLISHING.md) · [MIT license](LICENSE)

Inspired by [io.flic](https://github.com/XattSPT/io.flic) by Gerard Ricart, but newly written. Not affiliated with Flic (Shortcut Labs) or Homey (Athom).
