# MeCurrently

A Windows companion and Chromium extension that show your current YouTube Music track in Discord. MeCurrently shares the song and artist, adds artwork and progress when available, and clears the activity when you pause, close the tab, or turn off sharing.

The extension reads playback on `music.youtube.com` and sends it through Native Messaging to the companion. The companion talks to Discord Desktop over a local Windows named pipe. There’s no hosted relay or Discord user token. The public Application ID identifies your app to Discord.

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

## Development

On Windows with Node.js 26 installed, run from the repository root:

```powershell
node --test companion/host.test.cjs extension/worker.test.cjs
node --build-sea companion/sea.json
```

This creates `windows/MeCurrently.exe`. Follow the setup starting at step 2 using the local repository folder. The companion tests simulate Discord and exercise the Windows named pipe when run on Windows.

Released under the [MIT License](LICENSE).
