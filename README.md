<div align="center">
  <img src="extension/icons/brand-128.png" width="68" alt="">
  <h1>MeCurrently</h1>
  <p>Share what you’re playing, what you’re working on, or what you keep putting off.</p>
  <p><a href="https://github.com/SanskariXD/MeCurrently/releases/download/v2.2.0/MeCurrently-Windows-v2.2.0.zip"><img src="https://img.shields.io/badge/Download_for_Windows-v2.2.0-cde9fb?style=for-the-badge&amp;labelColor=202329" alt="Download MeCurrently v2.2.0 for Windows"></a></p>
  <p><a href="#installation">Installation</a> · <a href="#choosing-an-activity">Activity controls</a> · <a href="#supported-apps">Supported apps</a> · <a href="SECURITY.md">Verify a build</a></p>
</div>

<p align="center">
  <img src="docs/discord-github.webp" width="48%" alt="Discord showing GitHub, Reviewing code, Approving my own mistakes.">
  <img src="docs/discord-study.webp" width="48%" alt="Discord showing Academic comeback with a sleepy cat and Starting tomorrow since 2024.">
</p>

MeCurrently connects Chrome or Edge to Discord Desktop on Windows. Pick an open app, control YouTube playback, or let a sleepy cat announce your academic comeback.

<p align="center">
  <img src="docs/music.webp" width="32%" alt="YouTube Music playback controls">
  <img src="docs/figma.webp" width="32%" alt="Figma selected for Discord">
  <img src="docs/commit.webp" width="32%" alt="One last commit with a cat sticker">
</p>

## Installation

**Windows x64** · **Chrome or Edge** · **Discord Desktop**

### 1. Download and extract

[Download the Windows ZIP](https://github.com/SanskariXD/MeCurrently/releases/download/v2.2.0/MeCurrently-Windows-v2.2.0.zip) and extract it to a folder you’ll keep. The source archives on GitHub omit the compiled Windows apps. [Check the build signatures and hashes](SECURITY.md) before installing. Windows publisher signing is still pending.

### 2. Copy two IDs

| Where | What to click | What to copy |
| --- | --- | --- |
| [Discord Developer Portal](https://discord.com/developers/applications) | **New Application → MeCurrently → General Information** | **Application ID** · digits only |
| `chrome://extensions` or `edge://extensions` | **Developer mode → Load unpacked → extension** inside the extracted folder | **Extension ID** · 32 letters |

Keep the extension folder in place. You only need the two IDs. Never enter a password, client secret or Discord token.

### 3. Connect once

Open PowerShell in the extracted folder that contains **windows** and **extension**. Run the command for your browser. The installer asks for the extension ID first, then the Discord application ID.

**Chrome**

```powershell
.\windows\Install.ps1 -Browser Chrome
```

**Edge**

```powershell
.\windows\Install.ps1 -Browser Edge
```

Reload MeCurrently on the extensions page. Open Discord Desktop, enable activity sharing, then open Figma or play a track. Pin MeCurrently to your toolbar to see what’s being shared. The browser starts the companion automatically.

<details>
<summary><strong>Already installed? Update in place</strong></summary>

Close the browser completely. Back up your existing folder and replace its contents with the extracted release, keeping the same folder path. Rerun the installer with your existing IDs, reopen the browser and reload the extension. Refresh any YouTube tabs.

</details>

## Choosing an activity

Use the dropdown beside your Discord status to choose a running app or music. Browser and desktop instances of the same app share a single entry.

| Control | What your friends see |
| --- | --- |
| **Auto** | Figma first, then ChatGPT, other supported tools, playing music and finally your fallback. Switch to **Music first** in settings if you prefer. |
| **Choose an app** | The selected app until it closes or you switch to Auto. Selecting music lasts until playback stops or pauses. |
| **Pin now** | The mode you picked, even while other apps are open. |
| **If nothing else** | Your fallback when no supported work app or music is active. |
| **Shuffle** | A different preset for each fallback session. |
| **Discord off** | Clears MeCurrently while leaving playback controls available. |

Swipe or use the arrow keys to browse modes, then press **Set mode**. **Create** saves a custom mode locally. In settings you can exclude apps and edit their second lines.

### A few favourites

| Mode | Second line |
| --- | --- |
| Figma | Just one more pixel. |
| One last commit | Famous last words. |
| Academic comeback | Starting tomorrow since 2024. |
| Trust the process | The process is ChatGPT. |
| Unavailable | Overbooked. Again. |

## Supported apps

| | Browser | Windows |
| --- | --- | --- |
| Music | YouTube Music, YouTube watch pages | — |
| Design | Figma, Canva, Photoshop | Figma, Canva, Photoshop |
| AI | ChatGPT, Claude, Gemini | ChatGPT |
| Development | VS Code web, GitHub, Vercel, LeetCode | VS Code, Cursor |
| Work | Slack, Google Meet, Google Docs, Luma | Slack |

Both YouTube sources appear as **Listening to YouTube Music** with artwork, progress and a link to the original track or video.

**Gaming** · The companion pauses its own presence for [recognized games](companion/foreground.cpp) and exclusive fullscreen Direct3D sessions. It may miss windowed or unlisted games. Switch off sharing in the popup to guarantee a pause while Discord handles the game.

## Privacy

Auto checks supported background tabs and minimized windows. A supported site can appear on your profile just because it’s open. Incognito and discarded tabs are ignored. Locking Windows or closing all browser windows clears activity. Reading without moving your mouse keeps it active.

The extension sends activity data through a local companion to Discord Desktop. Work URLs, document names, prompts and window titles stay out of the Discord payload. Music shares playback metadata and a watch link. Discord receives public image links for artwork. App names and logos identify activities and imply no endorsement.

<details>
<summary><strong>Troubleshooting and removal</strong></summary>

- **Companion missing** — Check your browser choice and extension ID. Both executables should be in `%LOCALAPPDATA%\MeCurrently`.
- **Wrong activity** — Check your picker, pin, background tabs and minimized apps. Choose Auto to resume normal priority.
- **Disconnected** — Open Discord Desktop and click the connection status in the popup.
- **Remove** — Close the browser, run `.\windows\Uninstall.ps1` and remove the extension. The script clears both browser registrations.

</details>

<details>
<summary><strong>Build from source</strong></summary>

Install Node.js 26 and Visual Studio Build Tools with x64 C++ and the Windows SDK. From the project root run

```powershell
.\companion\build-detector.cmd
node --test companion/host.test.cjs extension/worker.test.cjs
node --build-sea companion/sea.json
```

Both executables appear in `windows/`. Continue from installation step 2.

</details>

---

[Windows builds](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml) · [Release history](https://github.com/SanskariXD/MeCurrently/releases) · [Asset credits](extension/icons/CREDITS.txt) · [MIT license](LICENSE)
