const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getVault: () => ipcRenderer.invoke('get-vault'),
  starTrack: (track) => ipcRenderer.invoke('star-track', track),
  searchTracks: (query) => ipcRenderer.invoke('search-tracks', query),
  getStreamUrl: (videoId) => ipcRenderer.invoke('get-stream-url', videoId),
  downloadTrack: (trackInfo, quality) => ipcRenderer.invoke('download-track', trackInfo, quality),
  getVideoStreamUrl: (videoId, quality) => ipcRenderer.invoke('get-video-stream-url', videoId, quality),
  downloadVideo: (videoInfo, quality) => ipcRenderer.invoke('download-video', videoInfo, quality),
  saveVault: (data) => ipcRenderer.invoke('save-vault', data),
});
