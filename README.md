# MeCurrently

MeCurrently shares the track playing in YouTube Music on your Discord profile. The browser extension reads playback metadata, hands it to the local Rust companion via Chrome Native Messaging, and the companion sends it to Discord Desktop via local IPC.

MeCurrently is a modified standalone copy of [FreeMiD by ClickSentinel](https://github.com/ClickSentinel/FreeMiD), based on upstream commit `1c5b63a8ff16e16dd86fe6b18831814dbb3865e1`. The extension popup and settings use a Material 3–inspired design. The source remains GPL-3.0-or-later. See [LICENSE](LICENSE) and the [full GPL text](COPYING).

## Installation

Build locally on Windows with Node.js 24, stable Rust with the Windows MSVC build tools, PowerShell 7, Chrome or Edge, and Discord Desktop.

1. In the [Discord Developer Portal](https://discord.com/developers/applications), create an application and copy its Application ID. Use that ID for the build. You only need the public Application ID.
2. From the repository root, run:

   ```powershell
   Push-Location extension
   npm ci
   npm run build
   Pop-Location

   $env:DISCORD_CLIENT_ID = "YOUR_DISCORD_APPLICATION_ID"
   cargo build --locked --release -p freemid --bin freemid
   ```

3. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, and select `extension/dist`. Copy the extension ID shown on the extension card.
4. Register the locally built companion for that extension ID.

   ```powershell
   .\install\install.ps1 -ExtensionId "YOUR_EXTENSION_ID" -Binary .\target\release\freemid.exe
   ```

5. Reload MeCurrently on the Extensions page, start Discord Desktop, and play a track at [music.youtube.com](https://music.youtube.com). Check the MeCurrently popup and your Discord profile. Make sure your Discord activity sharing is enabled. YouTube Music artwork availability depends on the metadata supplied by the site and how Discord renders it.

Use the same build and installation steps for manual updates. The graphical installer and signed automatic updates require a configured release.

## Uninstall

Disable or remove the extension in your browser, then run `.\install\uninstall.ps1` from the repository root in PowerShell 7.

## Development

Run `npm run typecheck` and `npm run test:run` from the `extension` directory. The browser extension lives in `extension/` and the Discord companion in `native-host/`.
