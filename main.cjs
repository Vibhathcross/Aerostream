const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const fsSync = require('fs');
const https = require('https');
const { spawn } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegStatic);

const isDev = process.env.NODE_ENV === 'development';

const getPortableBaseDir = () => {
  // If running as portable executable (packaged by electron-builder)
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return process.env.PORTABLE_EXECUTABLE_DIR;
  }
  // Fallback in dev or normal installations
  return isDev ? __dirname : path.dirname(process.execPath);
};

const vaultPath = path.join(getPortableBaseDir(), 'user_vault.json');

const ytDlpFilename = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
const ytDlpPath = isDev
  ? path.join(__dirname, ytDlpFilename)
  : path.join(process.resourcesPath, ytDlpFilename);
let isYtDlpReady = false;

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fsSync.createWriteStream(destPath);
    const request = (targetUrl) => {
      https.get(targetUrl, (response) => {
        if (response.statusCode === 301 || response.statusCode === 302) {
          request(response.headers.location);
          return;
        }
        if (response.statusCode !== 200) {
          reject(new Error(`Failed to download: ${response.statusCode}`));
          return;
        }
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        fsSync.unlink(destPath, () => reject(err));
      });
    };
    request(url);
  });
}

async function ensureYtDlp() {
  if (fsSync.existsSync(ytDlpPath)) {
    isYtDlpReady = true;
    console.log('yt-dlp binary is already present.');
    return;
  }
  
  console.log('Downloading yt-dlp binary...');
  const url = process.platform === 'win32'
    ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
    : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
    
  try {
    await downloadFile(url, ytDlpPath);
    if (process.platform !== 'win32') {
      fsSync.chmodSync(ytDlpPath, '755');
    }
    isYtDlpReady = true;
    console.log('yt-dlp binary downloaded successfully.');
  } catch (err) {
    console.error('Failed to download yt-dlp:', err);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#060608',
    icon: isDev 
      ? path.join(__dirname, 'public', 'favicon.svg') 
      : path.join(__dirname, 'dist', 'favicon.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    // win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  // Override CORS headers for googlevideo streams to allow HTML5 Audio visualizer
  session.defaultSession.webRequest.onHeadersReceived({
    urls: ['https://*.googlevideo.com/*', 'http://*.googlevideo.com/*']
  }, (details, callback) => {
    const responseHeaders = { ...details.responseHeaders };
    responseHeaders['Access-Control-Allow-Origin'] = ['*'];
    responseHeaders['Access-Control-Allow-Methods'] = ['GET', 'HEAD', 'OPTIONS'];
    responseHeaders['Access-Control-Allow-Headers'] = ['*'];
    responseHeaders['Access-Control-Expose-Headers'] = ['*'];
    callback({ responseHeaders });
  });

  createWindow();
  ensureYtDlp();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers

// Ensure Vault Exists and Prunes Legacy/Removed Tracks
async function ensureVault() {
  try {
    await fs.access(vaultPath);
    const data = JSON.parse(await fs.readFile(vaultPath, 'utf-8'));
    if (data && data.starred_tracks) {
      let changed = false;
      
      const originalLength = data.starred_tracks.length;
      // Filter out invalid legacy mock tracks and explicitly removed tracks
      data.starred_tracks = data.starred_tracks.filter(
        track => track.id !== 'UX8D93kLp' && 
                 track.id !== '5qap5aO4i9A' &&
                 track.id !== '84IZ5_-2L-c' && // Resonance
                 track.id !== 'dX3kSGsoo28'    // Midnight City
      );
      
      if (data.starred_tracks.length !== originalLength) {
        changed = true;
      }
      
      if (!data.has_seeded) {
        data.has_seeded = true;
        changed = true;
      }
      
      if (!data.playlists) {
        data.playlists = [];
        changed = true;
      }
      if (changed) {
        await fs.writeFile(vaultPath, JSON.stringify(data, null, 2));
      }
    }
  } catch {
    const defaultVault = {
      user_profile: 'Vibhath',
      starred_tracks: [], // Empty by default
      playlists: [],
      has_seeded: true
    };
    await fs.writeFile(vaultPath, JSON.stringify(defaultVault, null, 2));
  }
}

ipcMain.handle('save-vault', async (event, data) => {
  await ensureVault();
  await fs.writeFile(vaultPath, JSON.stringify(data, null, 2));
  return data;
});

ipcMain.handle('get-vault', async () => {
  await ensureVault();
  const data = await fs.readFile(vaultPath, 'utf-8');
  return JSON.parse(data);
});

ipcMain.handle('star-track', async (event, track) => {
  await ensureVault();
  const data = JSON.parse(await fs.readFile(vaultPath, 'utf-8'));
  const existing = data.starred_tracks.find(t => t.id === track.id);
  
  if (existing) {
    data.starred_tracks = data.starred_tracks.filter(t => t.id !== track.id);
  } else {
    data.starred_tracks.push({
      ...track,
      date_starred: new Date().toISOString()
    });
  }
  
  await fs.writeFile(vaultPath, JSON.stringify(data, null, 2));
  return data;
});

// Run yt-dlp using local binary
const runYtDlp = (args) => {
  return new Promise((resolve, reject) => {
    let output = '';
    const ytDlp = spawn(ytDlpPath, args);
    ytDlp.stdout.on('data', data => output += data.toString());
    ytDlp.stderr.on('data', data => console.error(`yt-dlp stderr: ${data}`));
    ytDlp.on('close', code => {
      if (code === 0) resolve(output);
      else reject(new Error(`yt-dlp exited with code ${code}`));
    });
    ytDlp.on('error', err => reject(err));
  });
};

ipcMain.handle('search-tracks', async (event, query) => {
  try {
    const yts = require('yt-search');
    const r = await yts(query);
    const videos = r.videos || [];
    return videos.slice(0, 15).map(v => ({
      id: v.videoId,
      title: v.title,
      uploader: v.author ? v.author.name : 'Unknown Artist',
      duration_seconds: v.seconds,
      url: v.url,
      thumbnail: v.thumbnail || v.image || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
    }));
  } catch (err) {
    console.error('Search failed:', err);
    throw err;
  }
});

ipcMain.handle('get-stream-url', async (event, videoId) => {
  if (!isYtDlpReady) {
    throw new Error('AeroStream is preparing the extraction kernel. Please try again in a moment.');
  }
  try {
    // Pass the full URL to avoid ambiguous IDs
    const output = await runYtDlp([`https://www.youtube.com/watch?v=${videoId}`, '-f', 'bestaudio', '-g']);
    // Filter output to get the line that starts with http
    const lines = output.trim().split('\n');
    const streamUrl = lines.find(line => line.startsWith('http')) || lines[0];
    return streamUrl.trim();
  } catch (err) {
    console.error('Stream URL extraction failed:', err);
    throw err;
  }
});

ipcMain.handle('download-track', async (event, trackInfo, quality) => {
  const baseDownloadPath = path.join(getPortableBaseDir(), 'AeroStream_Downloads');
  const targetFolder = path.join(baseDownloadPath, 'Songs');
  await fs.mkdir(targetFolder, { recursive: true });

  // Safe filename
  const safeTitle = trackInfo.title.replace(/[^\w\s-]/gi, '');
  const outputPath = path.join(targetFolder, `${safeTitle}.mp3`);
  
  const bitrate = quality || '320k';

  return new Promise((resolve, reject) => {
    ffmpeg(trackInfo.streamUrl)
      .noVideo()
      .audioBitrate(bitrate)
      .audioFrequency(44100)
      .outputOptions('-y') // overwrite
      .save(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err.message));
  });
});

ipcMain.handle('get-video-stream-url', async (event, videoId, quality) => {
  if (!isYtDlpReady) {
    throw new Error('AeroStream is preparing the extraction kernel. Please try again in a moment.');
  }
  try {
    let format = 'best[ext=mp4]/best';
    if (quality && quality !== 'Auto') {
      const height = quality.replace('p', '');
      format = `best[height<=${height}][ext=mp4]/best[height<=${height}]/best`;
    }
    // Pass the full URL to avoid ambiguous IDs
    const output = await runYtDlp([`https://www.youtube.com/watch?v=${videoId}`, '-f', format, '-g']);
    const lines = output.trim().split('\n');
    const streamUrl = lines.find(line => line.startsWith('http')) || lines[0];
    return streamUrl.trim();
  } catch (err) {
    console.error('Video stream URL extraction failed:', err);
    throw err;
  }
});

ipcMain.handle('download-video', async (event, videoInfo, quality) => {
  if (!isYtDlpReady) {
    throw new Error('AeroStream is preparing the extraction kernel. Please try again in a moment.');
  }
  const baseDownloadPath = path.join(getPortableBaseDir(), 'AeroStream_Downloads');
  const targetFolder = path.join(baseDownloadPath, 'Videos');
  await fs.mkdir(targetFolder, { recursive: true });

  const safeTitle = videoInfo.title.replace(/[^\w\s-]/gi, '');
  const outputPath = path.join(targetFolder, `${safeTitle}.mp4`);

  return new Promise((resolve, reject) => {
    let format = 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best';
    if (quality && quality !== 'Auto') {
      const height = quality.replace('p', '');
      format = `bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${height}][ext=mp4]/best`;
    }
    const args = [
      `https://www.youtube.com/watch?v=${videoInfo.id}`,
      '-f', format,
      '--ffmpeg-location', ffmpegStatic,
      '-o', outputPath
    ];
    console.log('Spawning yt-dlp for video download:', ytDlpPath, args.join(' '));
    const child = spawn(ytDlpPath, args);
    let stderr = '';
    child.stderr.on('data', data => stderr += data.toString());
    child.on('close', code => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`yt-dlp exited with code ${code}. Stderr: ${stderr}`));
    });
    child.on('error', err => reject(err));
  });
});
