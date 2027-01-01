<div align="center">
  <img src="extension/icons/brand-128.png" width="84" alt="MeCurrently waveform logo">

  <h1>MeCurrently</h1>
  <p>What I’m listening to. What I’m working on. What I’m probably procrastinating on.</p>

  <a href="https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml"><img src="https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml/badge.svg?branch=main" alt="Windows build"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20Chrome%20%7C%20Edge-242832" alt="Windows, Chrome and Edge">
  <br><br>
  <a href="https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml"><strong>Download Windows build</strong></a> · <a href="#installation">Install</a> · <a href="#how-it-works">Architecture</a> · <a href="SECURITY.md">Verify the build</a>
</div>

MeCurrently gives Discord Desktop a little more personality. A compact browser extension controls YouTube playback, automatically recognizes supported apps, and fills the quiet moments with personal activity modes. No bot, no account token, no hosted relay.

## One popup, three ways to share

![MeCurrently popup showing a track, detected Figma activity, and a personal cat mode](docs/popup-preview.webp)

*Captured from the actual popup in Chrome with simulated playback and activity data.*

| Now playing | Automatic activity | Personal modes |
| --- | --- | --- |
| YouTube Music and regular YouTube videos appear as **Listening**. | The active supported browser tab or Windows app sets your activity. | Set a custom status, shuffle the built-in jokes, or pin your own mode. |
| Album art, title, artist, progress and playback controls. | Real app logos and a rotating sarcastic second line. | Original project cat stickers and editable text. |

![MeCurrently activity app logos and personal cat sticker collection](docs/activity-icons.webp)

### What can it detect?

| Category | Browser | Windows desktop |
| --- | --- | --- |
| Music | YouTube Music, YouTube watch pages | — |
| Design | Figma, Canva, Photoshop | Figma, Canva, Photoshop |
| AI | ChatGPT, Claude, Gemini | ChatGPT |
| Development | VS Code web, GitHub, Vercel, LeetCode | VS Code, Cursor |
| Work | Slack, Google Meet, Google Docs, Luma | Slack |
| Study | IIT Madras portals, Amity LMS / Amizone | — |

Only the active supported app or site is considered. Merely leaving a tab open won't automatically publish it. Detection settles after 15 seconds, and brief switches don't immediately replace an established activity.

### A few personal favourites

| Mode | Second line |
| --- | --- |
| Figma at 2 AM | Moved it 1px. Moved it back. |
| One last commit | Famous last words. |
| Academic comeback | Starting tomorrow since 2024. |
| Trust the process | The process is ChatGPT. |
| Unavailable | Probably said yes to another project. |

In the popup, choose a mode and press **Set mode**. Use **When idle** for fallback or **Always** to pin it. **Shuffle** changes the fallback each idle session. **Clear mode** removes the manual selection but leaves automatic detection enabled. In the settings, choose Music first or Work first, exclude individual apps, and edit their second lines.

## How it works

```mermaid
flowchart LR
  subgraph Browser["Chrome or Edge"]
    Y["YouTube playback"]
    W["Active supported tab"]
    M["Personal mode"]
    E["Activity selector"]
    Y --> E
    W --> E
    M --> E
  end
  subgraph Windows["Windows companion"]
    H["Native messaging host"]
    D["Foreground app detector"]
    D --> H
  end
  E <-->|"Local native messaging"| H
  H <-->|"Local named pipe"| R["Discord Desktop"]
```

The extension handles browser playback, tab activity, settings and the popup. The companion bridges the browser to Discord's local IPC service and optionally checks the foreground Windows process once per second. An ordinary browser extension cannot directly open Discord's Windows named pipe or inspect other desktop applications.

There is no separate app window to manage. Once registered, the browser starts the companion through native messaging whenever needed. Keep the browser and Discord Desktop running for presence updates. There is no standalone Windows-startup service.

### Activity priority

```mermaid
flowchart TD
  A{"Sharing enabled and user active?"}
  A -->|No| X["Clear Discord presence"]
  A -->|Yes| B{"Pinned personal mode?"}
  B -->|Yes| P["Show pinned mode"]
  B -->|No| C{"Music / recognized work activity?"}
  C -->|Yes| D["Apply Music first or Work first"]
  C -->|No| F["Selected or random fallback"]
```

Locking the screen or five minutes without input clears Discord presence, even during music playback. Returning resumes automatic sharing. The Windows detector stops when sharing or desktop detection is disabled or when you're away.

## Installation

**Requirements:** Windows 10/11 (x64), Chrome or Edge, Discord Desktop, and a Discord Application ID. No Node.js is needed when using the prebuilt package.

1. Open the [Windows package workflow](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml), choose a successful **main** run, then download the **MeCurrently-Windows** artifact. Extract it. GitHub may require sign-in to download artifacts.
2. [Verify the package checksums and signed build provenance](SECURITY.md#verify-a-downloaded-build) before running the installer. The browser and Windows publisher signatures have separate trust requirements; see the security page for current limitations.
3. Create an application named **MeCurrently** at the [Discord Developer Portal](https://discord.com/developers/applications). Copy its **Application ID** under General Information. Do not create a bot or share a client secret.
4. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked**, choose the extracted `extension` folder, and copy the extension ID.
5. Open PowerShell in the extracted folder:

   ```powershell
   .\windows\Install.ps1 -ExtensionId 'YOUR_EXTENSION_ID' -DiscordApplicationId 'YOUR_APPLICATION_ID' -Browser Chrome
   ```

   For Edge, use `-Browser Edge`. Registration uses the current user's registry and LocalAppData; administrator access is not required.
6. Reload the extension, open Discord Desktop, and enable sharing in Discord's Activity Privacy settings. Play something on YouTube Music or focus a supported app.

Pin the extension in your browser toolbar for quick access. Keep the unpacked extension folder in place.

### Upgrading or removing

For a V2 upgrade, close the browser before reinstalling the matching companion. To remove it, close the browser, run `.\windows\Uninstall.ps1` from the package, and remove the extension. This removes both browser registrations and the installed native host.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Companion unavailable | Recheck the extension ID, browser choice and whether the EXE exists. Reload the extension. |
| Discord not connected | Open Discord Desktop and check activity-sharing settings. Click the connection status in the popup to retry. |
| Incorrect app or no activity | Focus a supported tab or desktop app for 15 seconds; check auto detection, priority and exclusions. |
| PowerShell policy or signing warning | Review [package verification and publisher signing](SECURITY.md); do not disable your security policy. |

## Measured resource usage

Windows CI benchmark of the actual packaged v2.0.1 host and PowerShell detector:

| Scenario | Companion RAM | Detector RAM | Combined RAM | Total CPU |
| --- | ---: | ---: | ---: | ---: |
| No music, detector active | 35.8 MiB | 85.8 MiB | 121.6 MiB | 0.026% |
| Music metadata updates, detector active | 36.0 MiB | 89.0 MiB | 125.0 MiB | 0.065% |
| Detector disabled | 35.9 MiB | — | 35.9 MiB | 0.000% observed |

31 samples over 30 seconds per scenario on Windows Server 2025, Intel Xeon (4 logical CPUs). Combined working sets can include shared memory; CPU is normalized to all logical CPUs. Music uses simulated metadata updates, not actual browser decoding. Browser and Discord resource usage are excluded. [Benchmark source](https://github.com/SanskariXD/MeCurrently/tree/benchmark/windows-resources) · [Benchmark run](https://github.com/SanskariXD/MeCurrently/actions/runs/53137807437)

## Privacy and security

- Work detection matches allowlisted hosts and process names locally. It does not send window titles, document names, work URLs, or prompts.
- Incognito tabs cannot provide an activity. YouTube playback shares media metadata, artwork and the public watch link separately.
- Personal modes are stored locally. App logos and cat stickers are bundled; Discord receives public versioned GitHub image links for these activities.
- The local named pipe needs no Discord account token or cloud server.
- CI produces SHA-256 checksums and cryptographically signed GitHub provenance. Windows Authenticode publisher signing is supported but requires the maintainer's verified signing identity. [How to verify a build](SECURITY.md).

## Development

On Windows with Node.js 26 installed:

```powershell
node --test companion/host.test.cjs extension/worker.test.cjs
node --build-sea companion/sea.json
```

The build produces `windows/MeCurrently.exe`. Follow the installation instructions from step 3 using the repository folder. Tests cover native messaging, Discord protocol, music formatting and activity detection, with a real Windows named-pipe and foreground observer smoke test in Windows CI.

| Directory | Responsibility |
| --- | --- |
| `extension/` | Popup, YouTube controls, browser detection, activity rules |
| `companion/` | Native messaging, Discord IPC and Windows foreground observer |
| `windows/` | Per-user install and removal |
| `.github/workflows/` | Windows build, tests, signing, provenance |
| `docs/` | Visual documentation |

## Credits

Made by [SanskariXD](https://github.com/SanskariXD). Code released under the [MIT License](LICENSE). Third-party app logos identify their respective products; this project is not affiliated with them. See [asset credits](extension/icons/CREDITS.txt).
