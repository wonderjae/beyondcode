# Beyond

A GUI for your coding agents. Beyond is a fork of [MonoCode](https://github.com/hardbeat920/monocode) (MIT). The original copyright stays in [LICENSE](LICENSE).

Works with your subscriptions on Claude Code, Codex, Cursor, Grok Build, OpenCode, Antigravity, Pi, omp, fx, Hermes Agent, and Devin. If they’re installed and logged in, Beyond can run them. Tabs are sessions. The composer is the input. Beyond does not sell tokens.

Beyond uses its own app data folder (`com.wonderjae.beyond`). It does not read or write a MonoCode install.

## Install

Install and sign in to at least one supported agent first. See [provider setup](docs/providers.md) for instructions.

Windows builds are published on [GitHub Releases](https://github.com/wonderjae/beyondcode/releases). Run `Beyond_<version>_x64-setup.exe`. Each release also includes a zip of that installer, `SHA256SUMS.txt`, and `latest.json`.

On macOS and Linux, build from source. The layout matches MonoCode; only the name, icon, and update feed changed.

## Get started

Open a project folder, choose an agent, and send a message. Each tab is a session. Split panes to work with sessions side by side.

- Keep conversations organized by project.
- Use separate Git worktrees for parallel tasks.
- Edit files and review changes in the app.
- Start a message with `/operator` to let an agent open sessions and manage worktrees and notes.

If something breaks, [report a bug](https://github.com/wonderjae/beyondcode/issues).

## Guides

- [Provider setup](docs/providers.md)
- [Linux installation](docs/install.md)
- [Agent access with /operator](docs/agent-access.md)
- [Remote sessions, experimental](docs/remote-access.md)

## Updates

In-app updates download from this repository’s GitHub Releases:

`https://github.com/wonderjae/beyondcode/releases/latest/download/latest.json`

They stay **off** until three Actions secrets exist. A build without them still installs, and Check for Updates says automatic updates are not configured and links to the releases page. Nothing in this repository is a private key.

Generate a minisign key pair on your own machine. Do not commit it.

```powershell
npx tauri signer generate -w $env:USERPROFILE\.beyond\updater.key
```

The command prints the public key and writes the private key to that file. If you set a password, remember it.

Add these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `TAURI_UPDATER_PUBKEY` | The public key line the generator printed. |
| `TAURI_SIGNING_PRIVATE_KEY` | The entire contents of `%USERPROFILE%\.beyond\updater.key`. |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | The password you chose. Leave this secret unset when the key has no password. |

The next push to `main` embeds the public key and signs the Windows installer. Until the installed app’s version is older than the release version, the updater reports that you are current.

## Build from source

You’ll need Node.js 20+ and a stable Rust toolchain. See [build setup](docs/building.md) for platform dependencies and packaging.

```bash
npm install
npm run tauri dev
```

Windows installer:

```powershell
npm run build:windows
```

The experimental Native GPUI preview is optional and is not published by the Windows release workflow.

## License

[MIT](LICENSE). Copyright (c) 2026 Nick. Beyond is a fork of MonoCode. Provider names and logos are trademarks of their owners. See [NOTICE](NOTICE).
