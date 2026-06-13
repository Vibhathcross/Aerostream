# 🌌 AeroStream

A premium, high-fidelity desktop media companion that brings YouTube music search, video playback, and offline downloads directly to your desktop. Powered by **Electron**, **React**, and **yt-dlp**, AeroStream delivers an uncluttered, high-performance media environment with a dark, modern aesthetic.

---

## ✦ Features

*   **🔍 High-Speed Search & Discovery:** Instantly search for audio tracks and videos with fast, real-time results powered by the YouTube search engine.
*   **🎵 Premium Audio Streaming:** Clean, ads-free audio streaming straight from your desktop with custom volume controls and real-time playback tracking.
*   **🔒 The Local Vault:** A secure local storage system that tracks your starred/bookmarked tracks with timestamps. All vault data is saved locally on your computer.
*   **📂 Playlist Manager:** Create, edit, and organize custom local playlists. Add or remove tracks easily, and play your playlists in sequential order.
*   **📥 Advanced Media Downloader:**
    *   **Audio (MP3):** Convert stream audio into crystal-clear MP3 files at configurable bitrates (up to **320kbps**) with automated metadata packaging using `ffmpeg`.
    *   **Video (MP4):** Download videos directly in your preferred resolution (Auto, 1080p, 720p, 480p, 360p) with combined audio/video encoding.
*   **🎛️ System Audio Diagnostics:** A built-in diagnostic utility featuring a channel-isolated tone generator (Left/Right) to test output devices, balance, and verify speaker performance.
*   **🎒 Portable Design:** Stores configuration, vault data, and playlists locally in `user_vault.json` in the portable application folder, ensuring zero-install portability.

---

## ✦ Tech Stack

*   **Desktop Wrapper:** Electron (v42+)
*   **Frontend Library:** React (v19) + Vite (v8)
*   **Styling & Theme:** Vanilla CSS with custom neon-dark variables, responsive layouts, and glassmorphic overlays
*   **Core Engines:**
    *   `yt-dlp` (Automated extraction kernel for streams)
    *   `ffmpeg` (Ffmpeg-static wrapper for audio transcodings & format merging)
    *   `yt-search` (Fast metadata parsing)

---

## ✦ Installation & Local Development

### Prerequisites

*   [Node.js](https://nodejs.org/) (v18 or higher recommended)
*   [npm](https://www.npmjs.com/) (installed with Node)

### Step 1: Clone and Install Dependencies

```bash
# Clone the repository
git clone https://github.com/Vibhathcross/Aerostream.git
cd Aerostream

# Install project packages
npm install
```

### Step 2: Running in Development Mode

You can run Vite and Electron concurrently using:

```bash
npm run dev
```

This will spin up the local dev server at `http://localhost:5173` and launch the Electron application wrapper automatically.

### Step 3: Production Build & Packaging

To package the application into a portable Windows executable (`.exe`), run:

```bash
npm run package
```

The output executable will be compiled in `C:\Users\USER\AeroStream_Build` (as configured in `package.json`).

---

## ✦ Project Structure

```
Aerostream/
├── main.cjs            # Electron main process (IPC handlers, stream routing, downloading)
├── preload.cjs         # Secure preload script exposing APIs to React context
├── vite.config.js      # Vite project bundler settings
├── eslint.config.js    # Code quality configuration
├── package.json        # Dependencies & package scripts
├── public/             # Static icons & SVGs
└── src/                # Frontend source code
    ├── main.jsx        # App entry point
    ├── index.css       # Global styling tokens
    ├── App.jsx         # Core layout, state machine, and views
    └── App.css         # Styling stylesheet (colors, animations, and views)
```

---

## ✦ How It Works

1.  **Stream Extraction:** When you play a track, AeroStream calls `yt-dlp` through its IPC channel. `yt-dlp` fetches the direct Google Video stream link.
2.  **CORS Bypass:** The Electron main process intercepts the response headers for googlevideo streams, appending CORS headers (`Access-Control-Allow-Origin: *`) to allow standard HTML5 Audio APIs to interface with the stream.
3.  **Local Storage:** Your playlists, starred tracks, and preferences are stored locally in `user_vault.json` inside the directory containing the executable. No external database required.

---

## ✦ License

This project is licensed under the [MIT License](LICENSE) - see the LICENSE file for details.
Designed and developed by [Vibhath T K](https://github.com/Vibhathcross).
