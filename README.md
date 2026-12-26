# Flic Buttons for Homey Pro

Start Homey Flows with your Flic buttons: press, double press or hold.

[Install](#install) · [Add a button](#add-a-button) · [Use it in a Flow](#use-it-in-a-flow) · [Help](#help)

## Install

You need a Homey Pro with version 12 or newer. Homey Cloud is not supported.

1. Open the **Homey** app and tap **More > Apps**.
2. Tap **+** and search for **Flic Buttons**.
3. Tap **Install**.

> Not in the Homey App Store yet. The search finds the app once it is published.

## Add a button

| | Flic app | Flic Hub |
|---|---|---|
| You need | The Flic app | A Flic Hub, and a computer once |
| Setup | One small Flow for each kind of press | One script on your hub |
| Works without internet | No | Yes |
| Shows the battery level | No | Yes |

### With the Flic app

1. In **Homey**, add a device and choose **Flic Buttons > Flic button (Flic app)**. Enter a name, tap **Add button**, then **Close**.
2. Create a normal Flow. The Flic app does not show Advanced Flows.
   - **When:** This Flow is started
   - **Then:** your Flic button, with **Click**, **Double-click** or **Hold the button**
3. In the **Flic app**, open your button and tap **Push**, **Double Push** or **Hold**. Choose **Homey**, sign in, pick your Flow and save.
4. Press your button. **Last press** in its **Advanced settings** in Homey changes.

Repeat steps 2 and 3 for each kind of press. Without a Flic Hub, keep your phone near the button.

### With a Flic Hub

1. In **Homey**, add a device and choose **Flic Buttons > Flic button (Flic Hub)**. Keep this screen open.
2. In the **Flic app**, open your hub's settings and turn on **Enable SDK Access**.
3. On a computer on the same network, open [hubsdk.flic.io](https://hubsdk.flic.io) and choose your hub. The password is on its label.
4. Click **Create Module** and replace everything in `main.js` with the [hub script](flic-hub/main.js).
5. Tick **Restart after crash or reboot** and click the play button.
6. Homey finds your hub and lists its buttons. Pick the ones you want.

To add a button later, connect it to your hub in the Flic app and press it once. Then repeat step 1 and tap **Add buttons**.

## Use it in a Flow

Choose your button under **When**. This works in normal and Advanced Flows.

| Press | Flow card |
|---|---|
| Once | Button was clicked |
| Twice | Button was double-clicked |
| Hold | Button was held down |

## Help

### Flic app

| Problem | Solution |
|---|---|
| Your Flow is not listed | Use a normal Flow that starts with **This Flow is started** |
| **Last press** does not change | Check your internet. Without a Flic Hub, also check Bluetooth on your phone |
| You removed a button and added it again | Choose the new button in your Flows |

### Flic Hub

| Problem | Solution |
|---|---|
| Your hub is not found | Check that it is on the same network as Homey. Then open **My hub is not found** on the setup screen |
| A new button is missing | Press it once while the setup screen is open |
| Buttons stop after a power cut | Tick **Restart after crash or reboot** and click play again |
| You removed the hub or the app | Open the setup screen and wait about a minute. If your hub does not appear, replace the script in your existing module |

Still stuck? [Report a problem](https://github.com/DPANET/flic-buttons-homey/issues/new/choose). You need a free GitHub account. Reports are public, so leave out passwords and network addresses.

## Good to know

- **Flic Duo and Twist on a Flic Hub:** both Duo buttons start the same Flows, and turning a Twist does nothing.
- **Privacy:** with a Flic Hub, presses stay on your own network, unencrypted. With the Flic app, they go through the servers of Flic and Homey. The developer of this app receives nothing.
- **Security:** a new hub can only connect while you have the setup screen open or approve it yourself. You can remove it in the app's settings.

---

[MIT license](LICENSE) · Inspired by [io.flic](https://github.com/XattSPT/io.flic) by Gerard Ricart. Not affiliated with Flic (Shortcut Labs) or Homey (Athom).
