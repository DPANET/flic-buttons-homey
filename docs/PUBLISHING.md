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
- [ ] **Replace the app image.** `assets/images` holds a drawn button on a plain background, which Homey does not approve. It asks for a lively lifestyle or brand picture, in 250x175 and 500x350 pixels, that you have the right to use. It must not show a Homey.
- [ ] **Check the name.** Homey prefers the exact brand name, but the existing app is already called "Flic".
- [ ] **Push the hub script to `main` first.** The pairing screen sends people to this repository for it. Keep it working with older app versions once people use it.
- [ ] **Prepare the webhook.** The `env.json` on the publisher's computer goes into the store build and is shared by everyone who installs the app. Use a webhook whose secret was never shown to anyone. Changing it later breaks every "for anywhere" link in use. Without `env.json`, those links are marked as not available.
- [ ] **Test on real hardware** (below), then update the note about the App Store in `README.md`.

## Hardware test

- [ ] Follow the steps on the pairing screen exactly as written, and correct any label that differs
- [ ] **The hub finds Homey by itself.** This relies on Homey's network announcement and has only been simulated
- [ ] The code on the hub and in Homey match, and approving it lists the buttons
- [ ] After Homey gets another address, the hub reconnects within a minute
- [ ] Add at least two hub buttons, one of them after the app has been running for a while
- [ ] Click, double click and hold each start the right Flow, once
- [ ] The battery level appears
- [ ] Clicks work with the internet disconnected
- [ ] Clicks work again after restarting Homey, and after restarting the hub
- [ ] A phone button works with a link for home, and with a link for anywhere on mobile data
- [ ] Removing the hub stops its buttons, and approving it again restores them
- [ ] Replacing the phone links stops the old ones

## Explanation for the reviewer

Adjust this to what happened, and add the link to your conversation with the other developer:

> There is an existing app named Flic (io.flic). Its current version uses SDK 2, and its store page says it only works on Homeys from 2019 or earlier. This app is a new implementation on SDK 3 for current Homey Pro models. Its main route is local, from a Flic Hub to Homey, instead of through a cloud webhook. I contacted the developer on [date]: [link and outcome].

## Submit

1. Run `npm test` and `npx homey app validate --level publish`.
2. Run `npx homey app publish`. This uploads a draft.
3. In [Homey Developer Tools](https://tools.developer.homey.app/apps), release it as **Test** first.
4. Submit it for certification after the hardware test. Review can take up to two weeks.
