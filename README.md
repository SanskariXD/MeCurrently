<div align="center">
  <img src="extension/icons/brand-128.png" width="72" alt="">
  <h1>MeCurrently</h1>
  <p>Music, work, and the occasional academic comeback. All on your Discord profile.</p>
  <a href="https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml"><img src="https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml/badge.svg?branch=main" alt="Windows build"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <p><a href="#installation"><strong>Install on Windows</strong></a> · <a href="#detection">Supported apps</a> · <a href="SECURITY.md">Verify a build</a></p>
</div>

<p align="center">
  <img src="docs/music.webp" width="32%" alt="YouTube Music playback controls">
  <img src="docs/figma.webp" width="32%" alt="Figma activity with the app logo">
  <img src="docs/commit.webp" width="32%" alt="One last commit preset with a cat sticker">
</p>

Control YouTube and YouTube Music from Chrome or Edge. Both appear as **Listening** on Discord, with artwork, progress and a link to the original video. When the music stops, MeCurrently can pick up your work activity or switch to a personal mode.

## Detection

| | Browser | Windows desktop |
| --- | --- | --- |
| Design | Figma, Canva, Photoshop | Figma, Canva, Photoshop |
| AI | ChatGPT, Claude, Gemini | ChatGPT |
| Development | VS Code web, GitHub, Vercel, LeetCode | VS Code, Cursor |
| Work | Slack, Google Meet, Google Docs, Luma | Slack |

Focus a supported app for 15 seconds to switch activities. In **Activity settings**, turn individual apps on or off, change priorities, or write your own second line. Detected apps use their logos. Discord buttons open public homepages where available.

### A few personal favourites

| Mode | Second line |
| --- | --- |
| Figma at 2 AM | Moved it 1px. Moved it back. |
| One last commit | Famous last words. |
| Academic comeback | Starting tomorrow since 2024. |
| Trust the process | The process is ChatGPT. |
| Unavailable | Probably said yes to another project. |

Swipe the covers and press **Set mode**. Choose **When idle** to fill gaps or **Always** to pin a mode. **Shuffle** picks a new fallback each idle session. **Clear mode** leaves automatic detection enabled.

## How it works

The extension selects an activity. A Windows companion sends it to Discord Desktop over a local connection. An optional C++ detector listens for foreground app changes. The browser starts the companion automatically.

**Priority** runs from pinned mode to music, then work, then the idle fallback. **Work first** swaps music and work. Turning sharing off, locking the screen or stepping away for five minutes clears presence.

## Installation

**Windows x64 · Chrome or Edge · Discord Desktop**

| Step | What to do |
| --- | --- |
| **1 · Download** | Open [Windows builds](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml), select a successful **main** run, and download **MeCurrently-Windows** under **Artifacts**. Sign in to GitHub if prompted. Extract to a permanent folder and [verify the files](SECURITY.md). |
| **2 · Discord** | Create an application named **MeCurrently** in the [Developer Portal](https://discord.com/developers/applications). Copy **General Information → Application ID**. You only need this numeric ID. |
| **3 · Browser** | Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode → Load unpacked** and choose the extracted `extension` folder. Copy the 32-letter extension ID. |
| **4 · Connect** | Open PowerShell inside the extracted folder. Replace both placeholders below and use your browser name. |

```powershell
.\windows\Install.ps1 -ExtensionId 'YOUR_EXTENSION_ID' -DiscordApplicationId 'YOUR_APPLICATION_ID' -Browser Chrome
```

For Edge, use `-Browser Edge`. Reload the extension, open Discord Desktop and enable activity sharing in Discord's privacy settings. Play a video and check your profile. Other people can see the activity buttons on supported clients.

**Upgrading from 2.0** — Close the browser, replace the unpacked files and rerun the installer to copy both executables. Keep the browser and Discord running during use.

<details>
<summary>Troubleshooting and removal</summary>

- **Companion unavailable** — Check the browser and extension ID, then confirm both executables are installed in `%LOCALAPPDATA%\MeCurrently`.
- **Wrong activity** — Check pinned modes, exclusions and priority. Keep the app in focus for 15 seconds.
- **Disconnected** — Open Discord Desktop and click the connection status in the popup to retry.
- **Remove** — Close the browser, run `.\windows\Uninstall.ps1`, then remove the extension. This clears both browser registrations.

</details>

## Privacy

Work detection sends app identifiers and display text through the local companion. Window titles, prompts, document names and private work URLs stay out of the Discord payload. Incognito tabs are ignored. Playback separately shares media metadata, artwork and the watch link. Personal settings stay in local browser storage. Discord receives public image links for logos and stickers.

The project uses its own Discord application identity. App logos and links identify the activity and imply no endorsement. GitHub signs build provenance. Windows publisher signing depends on a verified certificate. [Security details](SECURITY.md)

## Development

On Windows, install Node.js 26 and Visual Studio Build Tools with the x64 C++ workload and Windows SDK. From the repository root run

```powershell
.\companion\build-detector.cmd
node --test companion/host.test.cjs extension/worker.test.cjs
node --build-sea companion/sea.json
```

The two executables appear in `windows/`. Continue from installation step 2.

Made by [SanskariXD](https://github.com/SanskariXD) · [MIT license](LICENSE) · [Asset credits](extension/icons/CREDITS.txt)
