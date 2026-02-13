# Floating Audio Player

An Obsidian plugin that provides a persistent floating audio player. Audio keeps playing while you scroll through your notes in reading mode.

## Features

- **Persistent playback** — Audio continues playing as you scroll, unlike the default embedded player
- **Timestamp linking** — Click `[[#HH:MM:SS]]` internal links to seek to specific times
- **Desktop** — Bottom bar anchored to the content area width
- **Mobile** — Collapsed pill in the header; tap to expand into a full card
- **Seek** — Drag or tap the progress bar to jump to any position
- **Skip** — Back/forward 10 seconds buttons

## Installation

### Manual
1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/junhocho/floating-audio-player/releases)
2. Create a folder `floating-audio-player` inside your vault's `.obsidian/plugins/` directory
3. Place the three files in that folder
4. Enable the plugin in **Settings → Community plugins**

## Usage

1. Embed an audio file in your note (e.g., `![[recording.m4a]]`)
2. Switch to **Reading mode**
3. Press play — the floating player appears and audio keeps playing as you scroll
4. Use timestamp links like `[[#0:05:30]]` to jump to specific moments

## License

MIT
