<div align="center">
  <img src="extension/icons/brand-128.png" width="68" alt="">
  <h1>MeCurrently</h1>
  <p>Your work, your music and the occasional academic comeback. Right on Discord.</p>
  <p><a href="https://github.com/SanskariXD/MeCurrently/releases/download/v2.3.0/MeCurrently-Windows-v2.3.0.zip"><img src="https://img.shields.io/badge/Download_for_Windows-v2.3.0-cde9fb?style=for-the-badge&amp;labelColor=202329" alt="Download MeCurrently v2.3.0 for Windows"></a></p>
  <p><a href="#installation">Installation</a> · <a href="#choosing-an-activity">Activity controls</a> · <a href="#supported-apps">Supported apps</a> · <a href="SECURITY.md">Verify a build</a></p>
</div>

<p align="center">
  <img src="docs/music.webp" width="32%" alt="YouTube Music playback controls">
  <img src="docs/figma.webp" width="32%" alt="Figma selected for Discord">
  <img src="docs/commit.webp" width="32%" alt="One last commit with a cat sticker">
</p>

MeCurrently turns open apps and tabs into Discord activities. Leave Figma open, switch to a reference tab and keep your design session on your profile. Pick music instead with one click.

<p align="center">
  <img src="docs/discord-github.webp" width="48%" alt="Discord showing GitHub, Reviewing code, Approving my own mistakes.">
  <img src="docs/discord-study.webp" width="48%" alt="Discord showing Academic comeback with a sleepy cat and Starting tomorrow since 2024.">
</p>

## Installation

**Windows x64** · **Chrome or Edge** · **Discord Desktop**

| Step | What to do | Keep handy |
| :--- | :--- | :--- |
| **01 · Extract** | [Download the Windows ZIP](https://github.com/SanskariXD/MeCurrently/releases/download/v2.3.0/MeCurrently-Windows-v2.3.0.zip), [verify it](SECURITY.md) and extract it to a permanent folder. | The `windows` and `extension` folders |
| **02 · Discord** | In the [Developer Portal](https://discord.com/developers/applications), choose **New Application** → **MeCurrently** → **General Information**. | Application ID (digits) |
| **03 · Browser** | Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode** → **Load unpacked** → select **extension**. | Extension ID (32 letters) |

**04 · Connect once**

Open PowerShell in the extracted folder. Run one command below and enter the **extension ID first**, then the **application ID**. Keep your Discord token, password and client secret to yourself.

**Chrome**

```powershell
.\windows\Install.ps1 -Browser Chrome
```

**Edge**

```powershell
.\windows\Install.ps1 -Browser Edge
```

Reload MeCurrently on the extensions page. Open Discord Desktop, enable activity sharing, then open Figma or play a track. Pin MeCurrently to your toolbar to see what’s being shared. The browser starts the companion automatically.

> Use the Windows ZIP. GitHub’s source archives omit the executables. GitHub build attestations are available. Windows may still show **Unknown publisher**.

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
| Design | Figma, Canva, Photoshop | Figma, Canva, Photoshop, Illustrator, Premiere Pro, Blender |
| AI | ChatGPT, Claude, Gemini | ChatGPT |
| Development | VS Code web, GitHub, Vercel, LeetCode | VS Code, Cursor |
| Work | Slack, Google Meet, Google Docs, Luma | Slack |

Both YouTube sources appear as **Listening to YouTube Music** with artwork, progress and a link to the original track or video.

**Gaming** · The companion pauses its own presence for [recognized games](companion/foreground.cpp) and exclusive fullscreen Direct3D sessions. It may miss windowed or unlisted games. Switch off sharing in the popup to guarantee a pause while Discord handles the game.

## Privacy

**I already have 47 tabs open. What would I do with yours?**

Detection, preferences and activity selection run locally on your PC. MeCurrently has no analytics service or developer-operated relay. The extension talks to the Windows companion, which talks to Discord Desktop.

Auto checks supported background tabs and minimized windows. A supported site can appear on your profile just because it’s open. Incognito and discarded tabs are ignored. Locking Windows or closing all browser windows clears activity. Reading without moving your mouse keeps it active.

Work URLs, document names, prompts and window titles stay out of the Discord payload. Music shares playback metadata and a watch link. Discord receives your chosen activity, including any custom text, and public artwork links. Your browser and Discord may fetch images from external hosts. App names and logos identify activities and imply no endorsement.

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

Both executables appear in `windows/`. Continue from installation step 02.

</details>

## Contributors

[Anjan Shetty](https://github.com/SanskariXD) · Creator and maintainer<br>
ChatGPT by OpenAI · UI, implementation, tests and documentation

---

[Windows builds](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml) · [Release history](https://github.com/SanskariXD/MeCurrently/releases) · [Asset credits](extension/icons/CREDITS.txt) · [MIT license](LICENSE)
