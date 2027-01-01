# MeCurrently

A Windows companion and Chromium extension that show your current YouTube Music track or regular YouTube video in Discord. MeCurrently shares media details, artwork and progress when available. With no mode selected, stopping playback clears your activity. You can optionally choose a custom idle activity or a random preset in the popup. Turning sharing off always clears activity.

The extension reads playback on `music.youtube.com` and `www.youtube.com/watch` and sends it through Native Messaging to the companion. The companion talks to Discord Desktop over a local Windows named pipe. There’s no hosted relay or Discord user token. The public Application ID identifies your app to Discord.

## Player and activity modes

Play, pause or seek the most recently active supported tab from the popup. The player remains usable with Discord sharing off. The extension reads only YouTube Music and standard YouTube watch pages.

Swipe the covers, click one, or use arrow keys. Browsing does not publish a mode. Choose **When idle** to fill gaps in playback or **Always** to pin the mode over playback, then press **Set mode**. **Shuffle** picks a random built-in mode each idle session. **Clear mode** restores media-only activity. Editing the personal slot updates that mode immediately if selected. Its text stays in local browser storage and is sent to Discord only when shared. Artwork on the mode cards is local to the popup.

The new companion is required for two-line mode text. Rebuild and reinstall it if upgrading from a previous release.

## Windows setup

1. Download **MeCurrently-Windows** from a successful [Windows package run](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml) and extract it to a permanent folder. If an artifact is unavailable, build locally as shown below.
2. Create an application named **MeCurrently** in the [Discord Developer Portal](https://discord.com/developers/applications). Under **General Information**, copy the **Application ID**. You don’t need a bot or client secret.
3. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, select the extracted `extension` folder, and copy the extension’s ID.
4. Open PowerShell in the extracted folder and register the companion:

   ```powershell
   .\windows\Install.ps1 -ExtensionId 'YOUR_EXTENSION_ID' -DiscordApplicationId 'YOUR_APPLICATION_ID' -Browser Chrome
   ```

   Use `-Browser Edge` for Microsoft Edge.

5. Reload MeCurrently from the browser’s Extensions page. Open Discord Desktop and enable activity sharing in Discord’s Activity Privacy settings. Then play a track at [YouTube Music](https://music.youtube.com) and check the MeCurrently popup and your Discord profile.

If the companion is missing in the popup, check that the installer received the ID from the same browser you’re using. Close the browser before reinstalling an already-running companion. To remove it, close the browser, run `.\windows\Uninstall.ps1` and remove the extension.

## Supported activity

- YouTube Music: listening
- Regular YouTube watch pages: watching
- Idle fallback: off (default), a selected preset, or a randomly chosen custom preset until media plays again. These are manual status labels, not detected desktop apps.

Other websites and native desktop apps are not monitored. Live testing on Discord Desktop and both YouTube sites is still required.

## Development

On Windows with Node.js 26 installed, run from the repository root:

```powershell
node --test companion/host.test.cjs extension/worker.test.cjs
node --build-sea companion/sea.json
```

This creates `windows/MeCurrently.exe`. Follow the setup starting at step 2 using the local repository folder. The companion tests simulate Discord and exercise the Windows named pipe when run on Windows.

Released under the [MIT License](LICENSE).
