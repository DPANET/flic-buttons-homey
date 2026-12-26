# Flic Buttons for Homey Pro

Start Homey Flows with your Flic buttons.

**[Install](#install)** · **[Connect with the Flic app](#connect-with-the-flic-app)** · **[Connect a Flic Hub](#connect-a-flic-hub)** · **[Report a problem](https://github.com/DPANET/flic-buttons-homey/issues/new/choose)**

## Two ways to connect

| | Flic app | Flic Hub |
|---|---|---|
| You need | The Flic app. A Flic Hub is optional | A Flic Hub, and a computer once |
| Works without internet | No | Yes |
| Setup | One small Flow for each kind of press | One script on your hub |
| Battery level in Homey | No | Yes |

Both give you a button that you can use in normal and Advanced Flows. You need a Homey Pro with version 12 or newer. Homey Cloud does not work.

## Install

1. Open the **Homey** app on your phone and tap **More > Apps**.
2. Tap **+** in the upper-right corner and search for **Flic Buttons**.
3. Tap **Install**.
4. Add your first button: [with the Flic app](#connect-with-the-flic-app) or [with a Flic Hub](#connect-a-flic-hub).

> **Not in the Homey App Store yet.** The search finds Flic Buttons only after the app is published. Until then, it has to be [installed from a computer](docs/DEVELOPMENT.md#install-from-a-computer).

## Connect with the Flic app

The Flic app starts a Flow in Homey, and that Flow presses your button in Homey.

1. **Add the button.** In Homey, add a device and choose **Flic Buttons > Flic button (Flic app)**. Tap **Add button**, then **Close**.
2. **In Homey, create a Flow.** Use a normal Flow, because the Flic app does not show Advanced Flows. Give it any name.
   - **When:** This Flow is started
   - **Then:** your Flic button, with **Click**, **Double-click** or **Hold the button**
3. **In the Flic app, choose that Flow.** Open your button and tap **Push**, **Double Push** or **Hold**. Choose **Homey** (under **Smart Home**), sign in the first time, pick your Flow and save.
4. **Press your button.** The **Advanced settings** of the button in Homey show the last press.

Repeat steps 2 and 3 for as many presses and buttons as you like. Without a Flic Hub, your phone must be near the button.

> **Only want to start one normal Flow?** The Flic app can start any normal Flow that begins with **This Flow is started**, also without this app. Add the button to Homey when you want to use its presses in several Flows or in Advanced Flows.

## Connect a Flic Hub

1. In **Homey**, add a device and choose **Flic Buttons > Flic button (Flic Hub)**. Keep that screen open.
2. In the **Flic app**, open your hub's settings and turn on **Enable SDK Access**.
3. On a **computer** on the same network, open [hubsdk.flic.io](https://hubsdk.flic.io) and choose your hub. The password is on the hub's label.
4. Click **Create Module** and replace everything in `main.js` with the [hub script](flic-hub/main.js). GitHub has a copy button at the top right of the script.
5. Tick **Restart after crash or reboot** and click the play button.
6. Homey finds the hub by itself. Pick your buttons.

**New button?** Connect it to your hub in the Flic app and press it once. Then add a device in Homey again, choose **Flic button (Flic Hub)** and tap **Add buttons**.

**Removed the hub or the app?** Open the same setup screen again. The hub comes back by itself in a few minutes.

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
| Homey not found yet | Check that the hub and Homey are on the same network. If that does not help, open **My hub is not found** on the Homey setup screen and follow the step there |
| Homey found | Open the setup screen in Homey: add a device and choose **Flic button (Flic Hub)** |
| button_not_paired | Add the button as a device in Homey |
| Homey does not answer | Check that Homey is on. The hub keeps trying |
| This hub was removed in Homey | If you want it back, open the setup screen in Homey and wait a few minutes |

**Buttons stop after a power cut?** Tick **Restart after crash or reboot** and click play again.

**Your Flow is not in the Flic app?** Check that it is a normal Flow that starts with **This Flow is started**. Some users with many Flows only saw their oldest ones in the Flic app.

**Removed a Flic app button and added it again?** Homey sees it as a new button. Choose the new one in your Flows.

**Nothing arrives from the Flic app?** Look at **Last press** in the **Advanced settings** of the button in Homey. If it does not change, check your internet, and Bluetooth on your phone if you have no Flic Hub.

## Report a problem

**[Open a report](https://github.com/DPANET/flic-buttons-homey/issues/new/choose)** and fill in the short form. You need a free GitHub account.

Reports are public, so leave out passwords and network addresses.

## Good to know

- **Privacy:** presses from a Flic Hub connected to Homey stay on your own network. With the Flic app, they go through Flic and Homey's cloud. Nothing is sent to the developer of this app.
- **Security:** a new hub can only be added while the setup screen in Homey is open. You can remove a hub in the app's settings. Traffic on your own network is not encrypted.
- **Flic Duo and Twist:** with a Flic Hub connected to Homey, both Duo buttons start the same Flows and turning a Twist does nothing. Use the Flic app for those.

---

[For developers](docs/DEVELOPMENT.md) · [App Store checklist](docs/PUBLISHING.md) · [MIT license](LICENSE)

Inspired by [io.flic](https://github.com/XattSPT/io.flic) by Gerard Ricart, but newly written. Not affiliated with Flic (Shortcut Labs) or Homey (Athom).
