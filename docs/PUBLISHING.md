# Homey App Store checklist

For the publisher. The rules are in Homey's [App Store guidelines](https://apps.developer.homey.app/app-store/guidelines). Nothing here has been submitted yet.

## Ready

- [x] SDK 3, Homey Pro only, no special permissions
- [x] Short store text without links, feature lists or formatting
- [x] Tagline that does not repeat the app's name
- [x] Icons follow the rules: line drawings, transparent, full 960x960 canvas, a different one for the app and each kind of button
- [x] Links to report a problem, in the store page and in the app's settings
- [x] Setup steps inside the app, with one public hub script for everyone
- [x] Newly written code, with credit to the app that inspired it

## Before submitting

- [ ] **Contact the developer of the existing Flic app** through [its issues](https://github.com/XattSPT/io.flic/issues). Homey wants one app per brand, and rejects similar apps that come without an explanation. Keep a link to the conversation.
- [ ] **Consider a photo for the app image.** `assets/images` holds a 3D picture of the button, the hub and a phone. Homey prefers lifestyle or brand pictures and advises against generic illustrations, so a photo that you have the right to use is safer. Sizes: 250x175, 500x350 and 1000x700 pixels. It must not show a Homey.
- [ ] **Check the name.** Homey prefers the exact brand name, but the existing app is already called "Flic".
- [ ] **Push the hub script to `main` first.** The pairing screen sends people to this repository for it. Keep it working with older app versions once people use it.
- [ ] **Test on real hardware** (below), then update the note about the App Store in `README.md`.

## Hardware test

- [ ] Follow the steps on the pairing screen exactly as written, and correct any label that differs
- [ ] **The hub finds Homey by itself.** This relies on Homey's network announcement and has only been simulated
- [ ] The hub is added by itself while the setup screen is open, and its buttons are listed
- [ ] Flic app: the guide stays open after **Add button**, and its steps match the screens of the Flic app
- [ ] Flic app: Push, Double Push and Hold each start the right Flow, and **Last press** in the button's settings changes
- [ ] The Open and Copy buttons work on the setup screens, on iOS and Android
- [ ] After Homey gets another address, the hub reconnects within a minute
- [ ] Add at least two hub buttons, one of them after the app has been running for a while
- [ ] Click, double click and hold each start the right Flow, once
- [ ] The battery level appears
- [ ] Clicks work with the internet disconnected
- [ ] Clicks work again after restarting Homey, and after restarting the hub
- [ ] Removing the hub stops its buttons, and opening the setup screen again restores them
- [ ] Removing one button and adding a device offers that button again
- [ ] After removing the app and installing it again, the hub connects again without touching it
- [ ] A second hub can be connected, and its buttons are listed

## Explanation for the reviewer

Adjust this to what happened, and add the link to your conversation with the other developer:

> There is an existing app named Flic (io.flic). Its current version uses SDK 2, and its store page says it only works on Homeys from 2019 or earlier. This app is a new implementation on SDK 3 for current Homey Pro models. It connects a Flic Hub to Homey over the local network instead of through a cloud webhook, and offers virtual buttons for Flic's own Homey integration. I contacted the developer on [date]: [link and outcome].

## Submit

1. Run `npm test` and `npx homey app validate --level publish`.
2. Run `npx homey app publish`. This uploads a draft.
3. In [Homey Developer Tools](https://tools.developer.homey.app/apps), release it as **Test** first.
4. Submit it for certification after the hardware test. Review can take up to two weeks.
