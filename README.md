# MeCurrently

MeCurrently pairs a Chromium popup with a Windows companion for Discord Desktop. V2 shows YouTube Music and ordinary YouTube watch pages as Listening. Both use YouTube Music branding in the popup. Ordinary videos keep their original title, channel, thumbnail and YouTube link. Discord supplies the application name from your registered Application ID.

## Automatic activity

Auto starts enabled. Music first is the default. With Work first, a recognized foreground work app takes precedence over playing music. Changes in focus settle for 15 seconds. Leaving a supported app for a brief glance at another tab keeps the previous activity. A pinned mode overrides both. Sharing off, locking the screen or five minutes without input clears presence, even while a track is playing. Returning resumes selection. Fresh installs shuffle idle modes by default. Clear mode selects no fallback.

The settings icon lets you switch work detection and the Windows helper on or off, choose priority, exclude individual apps and replace each app’s random second line. A blank field restores that app’s built-in lines. Each line stays consistent until the next work session.

- Web: Figma, ChatGPT, Claude, Gemini, VS Code web, GitHub, Vercel, IIT Madras study portals, Amizone/Amity LMS, LeetCode, Canva, Photoshop, Slack, Google Meet, Google Docs documents and Luma. The exact list of supported HTTPS hosts is in extension/modes.js. A focused site indicates presence on the site, not a verified meeting or task.
- Windows: foreground Figma, VS Code, Cursor, Slack, Photoshop, Canva and ChatGPT processes. The browser must be running. Unrecognized apps are ignored.

The extension requests access to the listed sites and system idle state. Work detection matches the active tab locally and sends only preset text or your chosen second line to Discord. It does not send work URLs, window titles, document names or prompts. Incognito tabs are ignored. YouTube playback separately shares media metadata, artwork and a watch link. A local Windows PowerShell process checks the foreground process once per second and reports only supported IDs or an empty value. Turning off desktop detection, disabling work detection or pausing sharing stops that process. If Windows policy blocks it, web activity can still work.

The companion talks directly to Discord Desktop over a local named pipe. No Discord account token or hosted relay is needed.

## Player and activity modes

Play, pause or seek the most recently active supported tab from the popup. The player remains usable with Discord sharing off. Playback controls are limited to YouTube Music and standard YouTube watch pages.

Swipe the covers, click one, or use arrow keys. Browsing does not publish a mode. Choose **When idle** to fill gaps in playback or **Always** to pin the mode over playback, then press **Set mode**. **Shuffle** picks a random built-in mode each idle session. **Clear mode** removes the manual override or idle fallback and leaves automatic app detection unchanged. Editing the personal slot updates that mode immediately if selected. Its text stays in local browser storage and is sent to Discord only when shared. App logos and selected cat stickers are bundled in the popup. Discord receives versioned public GitHub image links for those activities. Music keeps its cover art and uses the YouTube Music badge. An unrecognized custom slot sends no image URL.

V2 requires the updated companion for Windows detection and Listening mode on regular videos. Rebuild and reinstall it if upgrading from a previous release.

## Windows setup

1. Download **MeCurrently-Windows** from a successful V2 [Windows package run](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml) and extract it to a permanent folder. If an artifact is unavailable, build locally as shown below.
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
