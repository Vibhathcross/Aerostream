import React, { useState, useEffect, useRef } from 'react';
import { Search, Star, Play, Pause, Download, AlertCircle, Home, Library, Volume2, ListPlus, FolderPlus, Trash2, Plus, Video, X, History, ListMusic, Settings, Lock, Menu, SkipForward } from 'lucide-react';
import './App.css';

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashFade, setSplashFade] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info', visible: false });
  const [dialog, setDialog] = useState({ visible: false, message: '', title: '', type: 'alert', onConfirm: null, onCancel: null });
  const [history, setHistory] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [discoveries, setDiscoveries] = useState([]);
  const [vault, setVault] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [currentView, setCurrentView] = useState('home');
  const [isSearching, setIsSearching] = useState(false);
  const [activeTrack, setActiveTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);
  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [activePlaylist, setActivePlaylist] = useState(null);
  const [trackForPlaylistDropdown, setTrackForPlaylistDropdown] = useState(null);
  const [showReactor, setShowReactor] = useState(false);
  
  const [videoSearchQuery, setVideoSearchQuery] = useState('');
  const [videoDiscoveries, setVideoDiscoveries] = useState([]);
  const [isVideoSearching, setIsVideoSearching] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);
  const [videoStreamUrl, setVideoStreamUrl] = useState('');
  const [downloadingVideos, setDownloadingVideos] = useState({});

  // Settings, Playlist context, and Queue States
  const [videoStreamQuality, setVideoStreamQuality] = useState('Auto');
  const [videoDownloadQuality, setVideoDownloadQuality] = useState('Auto');
  const [audioDownloadQuality, setAudioDownloadQuality] = useState('320k');
  const [queue, setQueue] = useState([]);
  const [currentPlaylist, setCurrentPlaylist] = useState(null);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [floatPos, setFloatPos] = useState({ top: 300, right: 30 });
  const [draggedIndex, setDraggedIndex] = useState(null);

  // Audio Diagnostic State
  const [runningDiagnostic, setRunningDiagnostic] = useState(null);
  const [audioOutputs, setAudioOutputs] = useState([]);
  const [audioKey, setAudioKey] = useState(0);

  // Cleanup diagnostic tone on unmount
  useEffect(() => {
    return () => {
      if (diagnosticTimeoutRef.current) {
        clearTimeout(diagnosticTimeoutRef.current);
      }
      try {
        if (diagnosticOscRef.current) {
          diagnosticOscRef.current.stop();
          diagnosticOscRef.current.disconnect();
        }
      } catch (e) {}
      try {
        if (diagnosticGainRef.current) {
          diagnosticGainRef.current.disconnect();
        }
      } catch (e) {}
      try {
        if (diagnosticCtxRef.current) {
          diagnosticCtxRef.current.close();
        }
      } catch (e) {}
    };
  }, []);

  const playDiagnosticTone = (channel) => {
    stopDiagnosticTone();

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    diagnosticCtxRef.current = ctx;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    diagnosticOscRef.current = osc;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.1);
    diagnosticGainRef.current = gain;

    let panner;
    if (ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      if (channel === 'left') {
        panner.pan.setValueAtTime(-1, ctx.currentTime);
      } else if (channel === 'right') {
        panner.pan.setValueAtTime(1, ctx.currentTime);
      } else {
        panner.pan.setValueAtTime(0, ctx.currentTime);
      }
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    osc.start(ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime + 2.3);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.5);
    osc.stop(ctx.currentTime + 2.5);

    setRunningDiagnostic(channel);

    diagnosticTimeoutRef.current = setTimeout(() => {
      setRunningDiagnostic(null);
    }, 2500);
  };

  const stopDiagnosticTone = () => {
    if (diagnosticTimeoutRef.current) {
      clearTimeout(diagnosticTimeoutRef.current);
      diagnosticTimeoutRef.current = null;
    }
    try {
      if (diagnosticOscRef.current) {
        diagnosticOscRef.current.stop();
        diagnosticOscRef.current.disconnect();
        diagnosticOscRef.current = null;
      }
    } catch (e) {}
    try {
      if (diagnosticGainRef.current) {
        diagnosticGainRef.current.disconnect();
        diagnosticGainRef.current = null;
      }
    } catch (e) {}
    try {
      if (diagnosticCtxRef.current) {
        diagnosticCtxRef.current.close();
        diagnosticCtxRef.current = null;
      }
    } catch (e) {}
    setRunningDiagnostic(null);
  };

  const renderSearchGhost = (value, placeholder) => {
    const text = value || placeholder;
    const isPlaceholder = !value;
    return (
      <div className={`input-ghost-overlay ${isPlaceholder ? 'is-placeholder' : ''}`}>
        {text.split('').map((char, index) => (
          <span 
            key={index} 
            className="ghost-char" 
            style={{ transitionDelay: `${index * 12}ms` }}
          >
            {char === ' ' ? '\u00A0' : char}
          </span>
        ))}
      </div>
    );
  };

  const showNotification = (message, type = 'info') => {
    setToast({ message, type, visible: true });
    // Dismiss after 4.5 seconds
    setTimeout(() => {
      setToast(prev => {
        if (prev.message === message) {
          return { ...prev, visible: false };
        }
        return prev;
      });
    }, 4500);
  };

  const showAlert = (message, title = 'AEROSTREAM') => {
    return new Promise((resolve) => {
      setDialog({
        visible: true,
        message,
        title,
        type: 'alert',
        onConfirm: () => {
          setDialog(prev => ({ ...prev, visible: false }));
          resolve();
        },
        onCancel: null
      });
    });
  };

  const showConfirm = (message, title = 'CONFIRM ACTION') => {
    return new Promise((resolve) => {
      setDialog({
        visible: true,
        message,
        title,
        type: 'confirm',
        onConfirm: () => {
          setDialog(prev => ({ ...prev, visible: false }));
          resolve(true);
        },
        onCancel: () => {
          setDialog(prev => ({ ...prev, visible: false }));
          resolve(false);
        }
      });
    });
  };

  const handleClearHistory = async () => {
    const confirmed = await showConfirm("Are you sure you want to clear your entire play history?", "CLEAR HISTORY");
    if (!confirmed) return;
    setHistory([]);
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.history = [];
        await window.electronAPI.saveVault(currentVault);
        showNotification("Play history cleared successfully.", "success");
      } catch (err) {
        setError("Failed to clear play history.");
      }
    }
  };
  
  const audioRef = useRef(null);
  const canvasRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const searchInputRef = useRef(null);
  const rainCanvasRef = useRef(null);
  const videoSearchInputRef = useRef(null);
  const videoPlayerRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0, active: false, lastMove: 0 });
  const reactorCanvasRef = useRef(null);
  const reactorThumbRef = useRef(null);

  // Audio Diagnostic References
  const diagnosticCtxRef = useRef(null);
  const diagnosticOscRef = useRef(null);
  const diagnosticGainRef = useRef(null);
  const diagnosticTimeoutRef = useRef(null);

  // Initialize Vault, Playlists and Settings
  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getVault().then(data => {
        if (data) {
          if (data.starred_tracks) {
            setVault(data.starred_tracks);
          }
          if (data.playlists) {
            setPlaylists(data.playlists);
          }
          if (data.history) {
            setHistory(data.history);
          }
          if (data.settings) {
            if (data.settings.videoStreamQuality) setVideoStreamQuality(data.settings.videoStreamQuality);
            if (data.settings.videoDownloadQuality) setVideoDownloadQuality(data.settings.videoDownloadQuality);
            if (data.settings.audioDownloadQuality) setAudioDownloadQuality(data.settings.audioDownloadQuality);
          }
        }
      }).catch(err => console.error("Failed to load vault:", err));
    }
  }, []);

  // Splash Screen Timer
  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setSplashFade(true);
    }, 3200);

    const removeTimer = setTimeout(() => {
      setShowSplash(false);
    }, 3800);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  // Audio Context Setup
  const setupAudioContext = () => {
    // Clean up existing context and nodes to avoid Chromium connection leaks/issues
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch (e) {}
      audioCtxRef.current = null;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtxRef.current = new AudioContext();
    analyserRef.current = audioCtxRef.current.createAnalyser();
    analyserRef.current.fftSize = 256;
    
    if (audioRef.current) {
      sourceRef.current = audioCtxRef.current.createMediaElementSource(audioRef.current);
      sourceRef.current.connect(analyserRef.current);
      analyserRef.current.connect(audioCtxRef.current.destination);
    }
  };

  // Visualizer Loop
  useEffect(() => {
    let animationId;
    const renderFrame = () => {
      animationId = requestAnimationFrame(renderFrame);

      // 1. Draw horizontal visualizer in player dock
      if (canvasRef.current) {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        ctx.clearRect(0, 0, width, height);

        if (analyserRef.current && isPlaying) {
          const bufferLength = analyserRef.current.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          analyserRef.current.getByteFrequencyData(dataArray);

          const barWidth = (width / bufferLength) * 2.5;
          let barHeight;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] / 2;
            ctx.fillStyle = `rgb(0, 242, 254)`;
            ctx.fillRect(x, height - barHeight, barWidth, barHeight);
            x += barWidth + 1;
          }
        }
      }

      // 2. Draw circular reactor overlay visualizer
      if (showReactor && reactorCanvasRef.current) {
        const rCanvas = reactorCanvasRef.current;
        const rCtx = rCanvas.getContext('2d');
        const rWidth = rCanvas.width;
        const rHeight = rCanvas.height;

        rCtx.clearRect(0, 0, rWidth, rHeight);

        const centerX = rWidth / 2;
        const centerY = rHeight / 2;
        const baseRadius = 65;

        const rBufferLength = analyserRef.current ? analyserRef.current.frequencyBinCount : 0;
        const rDataArray = new Uint8Array(rBufferLength);
        if (analyserRef.current && isPlaying) {
          analyserRef.current.getByteFrequencyData(rDataArray);
        }

        // Calculate average bass frequency (first 8 bins) to pulse the thumbnail
        let bassSum = 0;
        const bassBinCount = Math.min(8, rBufferLength);
        for (let i = 0; i < bassBinCount; i++) {
          bassSum += rDataArray[i];
        }
        const avgBass = bassBinCount > 0 ? (bassSum / bassBinCount) : 0;
        const bassIntensity = avgBass / 255;

        // Dynamically scale thumbnail via ref to avoid React render lags
        if (reactorThumbRef.current) {
          const targetScale = 1 + (isPlaying ? bassIntensity * 0.12 : 0);
          reactorThumbRef.current.style.transform = `scale(${targetScale})`;
          const shadowGlow = 10 + (isPlaying ? bassIntensity * 40 : 0);
          const shadowAlpha = 0.4 + (isPlaying ? bassIntensity * 0.6 : 0);
          reactorThumbRef.current.style.boxShadow = `0 0 ${shadowGlow}px rgba(0, 242, 254, ${shadowAlpha})`;
        }

        // Dynamic rotation angle
        if (!window.reactorRotation) window.reactorRotation = 0;
        window.reactorRotation += 0.004 + (isPlaying ? bassIntensity * 0.012 : 0);

        rCtx.save();
        rCtx.translate(centerX, centerY);
        rCtx.rotate(window.reactorRotation);

        const numBars = 80;
        const maxBarLength = 60;

        for (let i = 0; i < numBars; i++) {
          const dataIndex = Math.floor((i / numBars) * (rBufferLength * 0.6));
          const val = rDataArray[dataIndex] || 0;

          let barHeight = (val / 255) * maxBarLength;
          if (!isPlaying) {
            const timePhase = Date.now() * 0.0015;
            barHeight = 4 + Math.sin(i * 0.2 + timePhase) * 3;
          }

          const angle = (i / numBars) * Math.PI * 2;
          const cosAngle = Math.cos(angle);
          const sinAngle = Math.sin(angle);

          const startX = cosAngle * baseRadius;
          const startY = sinAngle * baseRadius;
          const endX = cosAngle * (baseRadius + barHeight);
          const endY = sinAngle * (baseRadius + barHeight);

          const gradient = rCtx.createLinearGradient(startX, startY, endX, endY);
          if (i % 2 === 0) {
            gradient.addColorStop(0, 'rgba(0, 242, 254, 0.4)');
            gradient.addColorStop(0.5, 'rgba(0, 242, 254, 0.8)');
            gradient.addColorStop(1, 'rgba(254, 1, 154, 0.9)');
          } else {
            gradient.addColorStop(0, 'rgba(112, 0, 255, 0.4)');
            gradient.addColorStop(0.5, 'rgba(0, 242, 254, 0.8)');
            gradient.addColorStop(1, 'rgba(0, 242, 254, 0.9)');
          }

          rCtx.beginPath();
          rCtx.moveTo(startX, startY);
          rCtx.lineTo(endX, endY);

          rCtx.lineWidth = 3 + (isPlaying ? bassIntensity * 2 : 0);
          rCtx.lineCap = 'round';
          rCtx.strokeStyle = gradient;

          rCtx.shadowBlur = 8 + (isPlaying ? bassIntensity * 12 : 2);
          rCtx.shadowColor = i % 2 === 0 ? 'rgba(0, 242, 254, 0.6)' : 'rgba(254, 1, 154, 0.6)';

          rCtx.stroke();
        }

        rCtx.beginPath();
        rCtx.arc(0, 0, baseRadius - 2, 0, Math.PI * 2);
        rCtx.strokeStyle = 'rgba(0, 242, 254, 0.25)';
        rCtx.lineWidth = 2;
        rCtx.shadowBlur = 10;
        rCtx.shadowColor = 'rgba(0, 242, 254, 0.5)';
        rCtx.stroke();

        rCtx.restore();
      }
    };
    renderFrame();
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying, showReactor]);

  // Click Outside to Close Playlist Dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (trackForPlaylistDropdown && 
          !event.target.closest('.playlist-select-popover') && 
          !event.target.closest('.card-playlist-btn')) {
        setTrackForPlaylistDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [trackForPlaylistDropdown]);

  // Global Hotkeys
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        togglePlay();
      }
      if (e.ctrlKey && e.key === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.ctrlKey && e.key === 'd') {
        e.preventDefault();
        handleDownload();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTrack, isPlaying]);

  // Debounced Live Search
  useEffect(() => {
    const handler = setTimeout(async () => {
      if (searchQuery.trim()) {
        setIsSearching(true);
        setError(null);
        setCurrentView('home'); // Ensure they are on Home view to see the grid
        try {
          if (!navigator.onLine) {
            throw new Error('Network Interrupted: Offline mode active.');
          }
          if (window.electronAPI) {
            const results = await window.electronAPI.searchTracks(searchQuery);
            setDiscoveries(results);
          }
        } catch (err) {
          setError(err.message);
        } finally {
          setIsSearching(false);
        }
      } else {
        setDiscoveries([]);
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Queue and Drag-and-Drop Management
  const handleAddToQueue = (track) => {
    setQueue(prev => [...prev, track]);
    showNotification(`Added "${track.title}" to queue`, 'success');
  };

  const handleRemoveFromQueue = (index) => {
    setQueue(prev => prev.filter((_, i) => i !== index));
    showNotification("Removed track from queue", "info");
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;
    const newQueue = [...queue];
    const [draggedItem] = newQueue.splice(draggedIndex, 1);
    newQueue.splice(targetIndex, 0, draggedItem);
    setQueue(newQueue);
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleFloatMouseDown = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startTop = floatPos.top;
    const startRight = floatPos.right;
    let hasMoved = false;

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
        hasMoved = true;
      }
      const newRight = Math.max(10, Math.min(window.innerWidth - 60, startRight - deltaX));
      const newTop = Math.max(10, Math.min(window.innerHeight - 150, startTop + deltaY));
      setFloatPos({ top: newTop, right: newRight });
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      if (!hasMoved) {
        setShowQueueDrawer(prev => !prev);
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleNextTrack = () => {
    if (queue.length > 0) {
      const nextTrack = queue[0];
      setQueue(prev => prev.slice(1));
      handlePlayTrack(nextTrack, currentPlaylist);
    } else if (currentPlaylist && currentPlaylist.tracks) {
      const currentIndex = currentPlaylist.tracks.findIndex(t => t.id === activeTrack?.id);
      if (currentIndex !== -1 && currentIndex < currentPlaylist.tracks.length - 1) {
        const nextTrack = currentPlaylist.tracks[currentIndex + 1];
        handlePlayTrack(nextTrack, currentPlaylist);
      } else {
        // End of playlist
        setIsPlaying(false);
        setProgress(0);
        if (audioRef.current) {
          audioRef.current.pause();
        }
      }
    } else {
      // End playback after song since not playing from playlist and queue empty
      setIsPlaying(false);
      setProgress(0);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
  };

  const handleTrackEnded = () => {
    handleNextTrack();
  };

  const handleVideoQualityChange = async (newQuality) => {
    setVideoStreamQuality(newQuality);
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.settings = {
          ...currentVault.settings,
          videoStreamQuality: newQuality,
          videoDownloadQuality,
          audioDownloadQuality
        };
        await window.electronAPI.saveVault(currentVault);
      } catch(err) {
        console.error(err);
      }
    }
    
    if (activeVideo && videoPlayerRef.current) {
      const currentPosition = videoPlayerRef.current.currentTime;
      setVideoStreamUrl(''); // Show spinner
      try {
        const url = await window.electronAPI.getVideoStreamUrl(activeVideo.id, newQuality);
        setVideoStreamUrl(url);
        setTimeout(() => {
          if (videoPlayerRef.current) {
            videoPlayerRef.current.load();
            videoPlayerRef.current.currentTime = currentPosition;
            videoPlayerRef.current.play().catch(err => console.error("Video resume failed:", err));
          }
        }, 100);
      } catch (err) {
        setError(`Failed to change video streaming quality: ${err.message || err}`);
      }
    }
  };

  const handleVideoDownloadQualityChange = async (val) => {
    setVideoDownloadQuality(val);
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.settings = {
          ...currentVault.settings,
          videoStreamQuality,
          videoDownloadQuality: val,
          audioDownloadQuality
        };
        await window.electronAPI.saveVault(currentVault);
        showNotification(`Video download quality set to ${val}`, 'success');
      } catch(err) {
        console.error(err);
      }
    }
  };

  const handleAudioDownloadQualityChange = async (val) => {
    setAudioDownloadQuality(val);
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.settings = {
          ...currentVault.settings,
          videoStreamQuality,
          videoDownloadQuality,
          audioDownloadQuality: val
        };
        await window.electronAPI.saveVault(currentVault);
        showNotification(`Audio download quality set to ${val === '320k' ? '320kbps' : val === '256k' ? '256kbps' : val === '192k' ? '192kbps' : '128kbps'}`, 'success');
      } catch(err) {
        console.error(err);
      }
    }
  };

  const handlePlayTrack = async (track, playlistContext = null) => {
    try {
      if (!navigator.onLine) {
        throw new Error('Network Interrupted: Cannot stream track offline.');
      }
      setError(null);
      
      // Update play history persistently
      const updatedHistory = [track, ...history.filter(t => t.id !== track.id)].slice(0, 50);
      setHistory(updatedHistory);
      if (window.electronAPI) {
        window.electronAPI.getVault().then(currentVault => {
          currentVault.history = updatedHistory;
          window.electronAPI.saveVault(currentVault);
        }).catch(err => console.error("Failed to save play history:", err));
      }

      // Set state to trigger the playback useEffect
      setCurrentPlaylist(playlistContext);
      setActiveTrack(track);
      setAudioKey(prev => prev + 1); // Remounts audio element
      setIsPlaying(false);
      setProgress(0);
    } catch (err) {
      setError(err.message);
      setActiveTrack(null);
    }
  };

  // Re-initialize Audio Context and play track when audioKey or activeTrack changes
  useEffect(() => {
    if (!activeTrack) return;
    
    let isCurrent = true;
    
    const startPlayback = async () => {
      try {
        if (window.electronAPI) {
          const streamUrl = await window.electronAPI.getStreamUrl(activeTrack.id);
          
          if (!isCurrent) return;
          
          // Recreate AudioContext for the newly remounted audio element
          setupAudioContext();
          
          if (audioRef.current) {
            audioRef.current.src = streamUrl;
            audioRef.current.load();
            await audioRef.current.play();
            setIsPlaying(true);
            
            if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
              await audioCtxRef.current.resume();
            }
          }
        }
      } catch (err) {
        console.error("Playback start failed:", err);
        setError(err.message || String(err));
      }
    };
    
    startPlayback();
    
    return () => {
      isCurrent = false;
    };
  }, [activeTrack, audioKey]);

  // Handle headphones plug/unplug or bluetooth device changes dynamically
  useEffect(() => {
    const updateAudioOutputs = async () => {
      try {
        const devices = await navigator.mediaDevices?.enumerateDevices();
        if (devices) {
          const outputs = devices.filter(device => device.kind === 'audiooutput');
          setAudioOutputs(outputs);
        }
      } catch (err) {
        console.error("Failed to enumerate audio devices:", err);
      }
    };

    const handleDeviceChange = () => {
      console.log("Audio device change detected. Re-initializing audio context to switch outputs...");
      
      updateAudioOutputs();

      if (activeTrack && isPlaying && audioRef.current) {
        const savedTime = audioRef.current.currentTime;
        setAudioKey(prev => prev + 1);
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.currentTime = savedTime;
          }
        }, 150);
      }
    };
    
    // Initial fetch
    updateAudioOutputs();
    
    navigator.mediaDevices?.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [activeTrack, isPlaying]);

  // Debounced Live Search for Videos
  useEffect(() => {
    const handler = setTimeout(async () => {
      if (videoSearchQuery.trim()) {
        setIsVideoSearching(true);
        setError(null);
        try {
          if (!navigator.onLine) {
            throw new Error('Network Interrupted: Offline mode active.');
          }
          if (window.electronAPI) {
            const results = await window.electronAPI.searchTracks(videoSearchQuery);
            setVideoDiscoveries(results);
          }
        } catch (err) {
          setError(err.message);
        } finally {
          setIsVideoSearching(false);
        }
      } else {
        setVideoDiscoveries([]);
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [videoSearchQuery]);

  const handlePlayVideo = async (video) => {
    try {
      if (!navigator.onLine) {
        throw new Error('Network Interrupted: Cannot stream video offline.');
      }
      setError(null);
      
      // Pause any active audio playing
      if (audioRef.current && isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      
      setActiveVideo(video);
      setVideoStreamUrl('');
      
      if (window.electronAPI) {
        const url = await window.electronAPI.getVideoStreamUrl(video.id, videoStreamQuality);
        setVideoStreamUrl(url);
        
        setTimeout(() => {
          if (videoPlayerRef.current) {
            videoPlayerRef.current.load();
            videoPlayerRef.current.play().catch(err => {
              console.error("Autoplay failed:", err);
            });
          }
        }, 100);
      }
    } catch (err) {
      setError(err.message);
      setActiveVideo(null);
    }
  };

  const handleDownloadVideo = async (video) => {
    try {
      if (downloadingVideos[video.id]) return;
      setDownloadingVideos(prev => ({ ...prev, [video.id]: true }));
      setError(null);
      
      if (window.electronAPI) {
        showNotification(`Starting download for video: ${video.title}...`, 'info');
        const outputPath = await window.electronAPI.downloadVideo(video, videoDownloadQuality);
        showNotification(`Successfully downloaded video to: ${outputPath}`, 'success');
      }
    } catch (err) {
      setError(`Video download failed: ${err.message || err}`);
    } finally {
      setDownloadingVideos(prev => {
        const next = { ...prev };
        delete next[video.id];
        return next;
      });
    }
  };

  const togglePlay = () => {
    if (!audioRef.current || !activeTrack) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setProgress(audioRef.current.currentTime);
      setDuration(audioRef.current.duration || activeTrack?.duration_seconds || 0);
    }
  };

  const handleSeek = (e) => {
    if (!audioRef.current) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - bounds.left) / bounds.width;
    const newTime = percent * duration;
    audioRef.current.currentTime = newTime;
    setProgress(newTime);
  };

  const toggleStar = async (track, e) => {
    e.stopPropagation();
    if (window.electronAPI) {
      try {
        const data = await window.electronAPI.starTrack(track);
        setVault(data.starred_tracks);
      } catch (err) {
        setError("Failed to update vault.");
      }
    }
  };

  const handleDownload = async () => {
    if (!activeTrack) return;
    try {
      if (window.electronAPI) {
        const streamUrl = await window.electronAPI.getStreamUrl(activeTrack.id);
        await window.electronAPI.downloadTrack({ ...activeTrack, streamUrl }, audioDownloadQuality);
        showNotification(`Successfully downloaded: ${activeTrack.title}`, 'success');
      }
    } catch (err) {
      setError(`Download failed: ${err}`);
    }
  };

  const formatTime = (secs) => {
    if (!secs || isNaN(secs)) return "00:00";
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const isStarred = (trackId) => vault.some(t => t.id === trackId);

  // Create Playlist
  const handleCreatePlaylist = async (name) => {
    if (!name || !name.trim()) return;
    const cleanName = name.trim();
    if (playlists.some(p => p.name.toLowerCase() === cleanName.toLowerCase())) {
      showNotification("A playlist with this name already exists.", "error");
      return;
    }
    const newPlaylist = { name: cleanName, tracks: [] };
    const updatedPlaylists = [...playlists, newPlaylist];
    
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.playlists = updatedPlaylists;
        await window.electronAPI.saveVault(currentVault);
        setPlaylists(updatedPlaylists);
        showNotification(`Playlist "${cleanName}" created!`, "success");
      } catch (err) {
        setError("Failed to create playlist.");
      }
    }
  };

  // Add Track to Playlist
  const handleAddTrackToPlaylist = async (track, playlistName) => {
    const updatedPlaylists = playlists.map(p => {
      if (p.name === playlistName) {
        if (p.tracks.some(t => t.id === track.id)) {
          return p;
        }
        return { ...p, tracks: [...p.tracks, track] };
      }
      return p;
    });

    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.playlists = updatedPlaylists;
        await window.electronAPI.saveVault(currentVault);
        setPlaylists(updatedPlaylists);
        setTrackForPlaylistDropdown(null);
        
        // Update active playlist view if open
        const updatedActive = updatedPlaylists.find(p => p.name === playlistName);
        if (activePlaylist && activePlaylist.name === playlistName) {
          setActivePlaylist(updatedActive);
        }
        
        showNotification(`Added "${track.title}" to ${playlistName}`, 'success');
      } catch (err) {
        setError("Failed to add track to playlist.");
      }
    }
  };

  // Remove Track from Playlist
  const handleRemoveTrackFromPlaylist = async (trackId, playlistName) => {
    const updatedPlaylists = playlists.map(p => {
      if (p.name === playlistName) {
        return { ...p, tracks: p.tracks.filter(t => t.id !== trackId) };
      }
      return p;
    });

    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.playlists = updatedPlaylists;
        await window.electronAPI.saveVault(currentVault);
        setPlaylists(updatedPlaylists);
        const updatedActive = updatedPlaylists.find(p => p.name === playlistName);
        setActivePlaylist(updatedActive);
      } catch (err) {
        setError("Failed to remove track from playlist.");
      }
    }
  };

  // Delete Playlist
  const handleDeletePlaylist = async (playlistName) => {
    const confirmed = await showConfirm(`Are you sure you want to delete the playlist "${playlistName}"?`, "DELETE PLAYLIST");
    if (!confirmed) return;
    const updatedPlaylists = playlists.filter(p => p.name !== playlistName);
    
    if (window.electronAPI) {
      try {
        const currentVault = await window.electronAPI.getVault();
        currentVault.playlists = updatedPlaylists;
        await window.electronAPI.saveVault(currentVault);
        setPlaylists(updatedPlaylists);
        if (activePlaylist?.name === playlistName) {
          setActivePlaylist(null);
        }
      } catch (err) {
        setError("Failed to delete playlist.");
      }
    }
  };

  // Resize music rain canvas
  useEffect(() => {
    const handleResize = () => {
      if (rainCanvasRef.current) {
        rainCanvasRef.current.width = window.innerWidth;
        rainCanvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Track mouse coordinates for music trail pointer response
  useEffect(() => {
    const handleMouseMove = (e) => {
      mouseRef.current = {
        x: e.clientX,
        y: e.clientY,
        active: true,
        lastMove: Date.now()
      };
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Music rain falling notes animation loop
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationId;

    const notes = ['♩', '♪', '♫', '♬', '∮', '♭', '♮', '♯', '𝄞'];
    const colors = ['rgba(0, 242, 254, ', 'rgba(112, 0, 255, ', 'rgba(254, 1, 154, '];
    const trailParticles = [];

    const particleCount = 60;
    const particles = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        vy: 1 + Math.random() * 3,
        size: 12 + Math.random() * 18,
        char: notes[Math.floor(Math.random() * notes.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        angle: Math.random() * 0.2 - 0.1,
        spin: Math.random() * 0.02 - 0.01
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let volumeMultiplier = 1;
      if (isPlaying && analyserRef.current) {
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        volumeMultiplier = 1 + (avg / 60);
      } else if (!isPlaying) {
        volumeMultiplier = 0.15;
      }

      particles.forEach(p => {
        p.y += p.vy * volumeMultiplier;
        p.angle += p.spin;

        if (p.y > canvas.height + 20) {
          p.y = -30;
          p.x = Math.random() * canvas.width;
          p.vy = 1 + Math.random() * 3;
          p.char = notes[Math.floor(Math.random() * notes.length)];
          p.size = 12 + Math.random() * 18;
          p.color = colors[Math.floor(Math.random() * colors.length)];
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        const opacity = isPlaying ? (0.2 + (volumeMultiplier - 1) * 0.15) : 0.06;
        ctx.fillStyle = p.color + Math.min(opacity, 0.7) + ')';
        ctx.font = `${p.size}px serif`;

        ctx.shadowBlur = isPlaying ? (volumeMultiplier * 3) : 2;
        ctx.shadowColor = 'rgba(0, 242, 254, 0.5)';

        ctx.fillText(p.char, 0, 0);
        ctx.restore();
      });

      // Spawn pointer trail particles reacting to music volume
      if (mouseRef.current.active && Date.now() - mouseRef.current.lastMove < 1500) {
        // Higher volume spawns particles faster
        const spawnCount = isPlaying ? Math.ceil(volumeMultiplier) : 1;
        for (let j = 0; j < spawnCount; j++) {
          trailParticles.push({
            x: mouseRef.current.x + (Math.random() * 12 - 6),
            y: mouseRef.current.y + (Math.random() * 12 - 6),
            vx: (Math.random() * 2.5 - 1.25) * volumeMultiplier,
            vy: (Math.random() * 2.5 - 1.25) * volumeMultiplier - (0.4 + Math.random() * 0.6), // Drift upward
            size: (6 + Math.random() * 10) * volumeMultiplier,
            alpha: 0.8,
            decay: 0.015 + Math.random() * 0.015,
            char: notes[Math.floor(Math.random() * notes.length)],
            color: colors[Math.floor(Math.random() * colors.length)],
            angle: Math.random() * Math.PI * 2,
            spin: Math.random() * 0.06 - 0.03
          });
        }
      }

      // Render pointer trail particles
      for (let i = trailParticles.length - 1; i >= 0; i--) {
        const p = trailParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        p.angle += p.spin;

        if (p.alpha <= 0) {
          trailParticles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        // Draw note shape
        ctx.fillStyle = p.color + p.alpha + ')';
        ctx.font = `${p.size}px serif`;
        ctx.shadowBlur = (8 + volumeMultiplier * 6) * p.alpha;
        ctx.shadowColor = 'rgba(0, 242, 254, 0.6)';
        ctx.fillText(p.char, 0, 0);

        // Core light dot particle
        ctx.beginPath();
        ctx.arc(0, 0, 2 * volumeMultiplier * p.alpha, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, ' + p.alpha + ')';
        ctx.fill();

        ctx.restore();
      }

      animationId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying]);

  return (
    <div className="app-container">
      {/* Splash Screen */}
      {showSplash && (
        <div className={`splash-screen ${splashFade ? 'fade-out' : ''}`}>
          <div className="splash-particles">
            <div className="splash-particle note-1">♫</div>
            <div className="splash-particle note-2">♬</div>
            <div className="splash-particle note-3">♪</div>
            <div className="splash-particle note-4">♩</div>
            <div className="splash-particle note-5">∮</div>
            <div className="splash-particle pulse-circle"></div>
          </div>
          <div className="splash-content">
            <div className="splash-logo-container">
              <svg viewBox="0 0 24 24" className="splash-logo">
                <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837z" fill="#ff0000"/>
                <polygon points="9.545,15.568 9.545,8.432 15.818,12" fill="#ffffff"/>
              </svg>
              <div className="splash-waves">
                <span className="splash-wave wave-1"></span>
                <span className="splash-wave wave-2"></span>
                <span className="splash-wave wave-3"></span>
                <span className="splash-wave wave-4"></span>
                <span className="splash-wave wave-5"></span>
              </div>
            </div>
            <h1 className="splash-title">
              {"AEROSTREAM".split("").map((char, index) => (
                <span key={index} style={{ animationDelay: `${index * 80}ms` }} className="splash-letter">
                  {char}
                </span>
              ))}
            </h1>
            <div className="splash-subtitle">Initialising Futuristic Soundscape...</div>
            <div className="splash-progress-container">
              <div className="splash-progress-bar"></div>
            </div>
          </div>
        </div>
      )}

      {/* Music Rain Background */}
      <canvas ref={rainCanvasRef} className="music-rain-canvas" />

      {/* Invisible Audio Element */}
      <audio 
        key={audioKey}
        ref={audioRef} 
        onTimeUpdate={handleTimeUpdate} 
        onEnded={handleTrackEnded}
        crossOrigin="anonymous" 
      />

      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div className="sidebar-brand">
          <svg viewBox="0 0 24 24" className="youtube-logo-svg" style={{ width: '48px', height: '48px', minWidth: '48px', flexShrink: 0 }}>
            <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837z" fill="#ff0000"/>
            <polygon points="9.545,15.568 9.545,8.432 15.818,12" fill="#ffffff"/>
          </svg>
          AEROSTREAM
        </div>
        <div className="nav-menu">
          <button 
            className={`nav-item ${currentView === 'home' ? 'active' : ''}`}
            onClick={() => { setCurrentView('home'); setActivePlaylist(null); }}
          >
            <Home size={20} />
            Home
          </button>
          <button 
            className={`nav-item ${currentView === 'vault' ? 'active' : ''}`}
            onClick={() => { setCurrentView('vault'); setActivePlaylist(null); }}
          >
            <Library size={20} />
            Your Vault
          </button>
          <button 
            className={`nav-item ${currentView === 'playlists' ? 'active' : ''}`}
            onClick={() => { setCurrentView('playlists'); setActivePlaylist(null); }}
          >
            <ListPlus size={20} />
            Playlists
          </button>
          <button 
            className={`nav-item ${currentView === 'videos' ? 'active' : ''}`}
            onClick={() => { setCurrentView('videos'); setActivePlaylist(null); }}
          >
            <Video size={20} />
            Video Sanctum
          </button>
          <button 
            className={`nav-item ${currentView === 'history' ? 'active' : ''}`}
            onClick={() => { setCurrentView('history'); setActivePlaylist(null); }}
          >
            <History size={20} />
            History
          </button>
          <button 
            className={`nav-item ${currentView === 'settings' ? 'active' : ''}`}
            onClick={() => { setCurrentView('settings'); setActivePlaylist(null); }}
          >
            <Settings size={20} />
            Settings
          </button>
        </div>
      </div>

      {/* Main Area */}
      <div className="main-area">
        
        {/* Content Viewport */}
        <div className="content-viewport" style={{ paddingTop: '12px' }}>
          {error && (
            <div className="error-banner">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
          
          {/* Home View */}
          <div className={`view-pane ${currentView === 'home' ? 'active' : ''}`}>
            {discoveries.length === 0 ? (
                <div className="home-search-center">
                  <div className="home-search-title" style={{ display: 'flex', alignItems: 'center', gap: '20px', justifyContent: 'center' }}>
                    <svg viewBox="0 0 24 24" className="youtube-logo-svg" style={{ width: '72px', height: '72px', filter: 'drop-shadow(0 0 15px rgba(255, 0, 0, 0.5))' }}>
                      <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837z" fill="#ff0000"/>
                      <polygon points="9.545,15.568 9.545,8.432 15.818,12" fill="#ffffff"/>
                    </svg>
                    AEROSTREAM
                  </div>
                  <div className="home-search-subtitle">Summon melodies from the depths of YouTube</div>
                  <div className="omnibar-container center-bar">
                    <Search size={22} color="var(--text-secondary)" />
                    <div className="input-animation-wrapper">
                      <input 
                        ref={searchInputRef}
                        type="text"
                        className="omnibar-input"
                        placeholder="Seek harmonies across YouTube..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      {renderSearchGhost(searchQuery, "Seek harmonies across YouTube...")}
                    </div>
                    {isSearching && <span style={{ color: 'var(--cyber-cyan)', fontSize: '0.85rem' }}>Searching...</span>}
                  </div>
                </div>
              ) : (
                <div className="home-search-results">
                  <div className="results-header-bar">
                    <div className="results-header-brand" style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '1.25rem', fontWeight: '800', fontFamily: 'var(--font-fantasy)', letterSpacing: '2px', color: '#ffffff', textShadow: '0 0 10px rgba(112, 0, 255, 0.4)' }}>
                      <svg viewBox="0 0 24 24" className="youtube-logo-svg" style={{ width: '42px', height: '42px', filter: 'drop-shadow(0 0 6px rgba(255, 0, 0, 0.4))' }}>
                        <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837z" fill="#ff0000"/>
                        <polygon points="9.545,15.568 9.545,8.432 15.818,12" fill="#ffffff"/>
                      </svg>
                      AEROSTREAM
                    </div>
                    <div className="omnibar-container mini-bar">
                      <Search size={20} color="var(--text-secondary)" />
                      <div className="input-animation-wrapper">
                        <input 
                          ref={searchInputRef}
                          type="text"
                          className="omnibar-input"
                          placeholder="Seek harmonies across YouTube..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {renderSearchGhost(searchQuery, "Seek harmonies across YouTube...")}
                      </div>
                      {isSearching && <span style={{ color: 'var(--cyber-cyan)', fontSize: '0.85rem' }}>Searching...</span>}
                    </div>
                    <div className="results-header-placeholder"></div>
                  </div>
                  
                  <div className="track-grid">
                    {discoveries.map(track => (
                      <div 
                        key={track.id} 
                        className={`grid-card hover-glow ${activeTrack?.id === track.id ? 'active' : ''}`}
                        onClick={() => handlePlayTrack(track)}
                      >
                        <div className="card-thumbnail-wrapper" style={{ position: 'relative' }}>
                          <img src={track.thumbnail} alt={track.title} className="card-thumbnail" />
                          <span className="card-duration">{formatTime(track.duration_seconds)}</span>
                          
                          {/* Star Button */}
                          <button 
                            onClick={(e) => toggleStar(track, e)} 
                            className={`card-star-btn ${isStarred(track.id) ? 'active' : ''}`}
                            title="Star Melody"
                          >
                            <Star size={16} fill={isStarred(track.id) ? "var(--gold-shine)" : "none"} />
                          </button>

                          {/* Add to Queue Button */}
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddToQueue(track);
                            }} 
                            className="card-queue-btn"
                            title="Add to Queue"
                          >
                            <Plus size={16} />
                          </button>

                          {/* Add to Playlist Button */}
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setTrackForPlaylistDropdown(trackForPlaylistDropdown === track.id ? null : track.id);
                            }} 
                            className="card-playlist-btn"
                            title="Add to Playlist"
                          >
                            <ListPlus size={16} />
                          </button>

                          {/* Playlist Select Popover */}
                          {trackForPlaylistDropdown === track.id && (
                            <div className="playlist-select-popover" onClick={(e) => e.stopPropagation()}>
                              <div className="playlist-select-header">Add to Playlist</div>
                              {playlists.map(p => (
                                <div 
                                  key={p.name} 
                                  className="playlist-select-item"
                                  onClick={() => handleAddTrackToPlaylist(track, p.name)}
                                >
                                  {p.name}
                                </div>
                              ))}
                              <div 
                                className="playlist-select-item"
                                style={{ borderTop: '1px solid rgba(112,0,255,0.15)', color: 'var(--cyber-cyan)', fontWeight: '600' }}
                                onClick={() => {
                                  setTrackForPlaylistDropdown(null);
                                  setShowCreatePlaylistModal(true);
                                }}
                              >
                                + Create New
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="card-info">
                          <div className="card-title" title={track.title}>{track.title}</div>
                          <div className="card-uploader">{track.uploader}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>

          {/* Vault View */}
          <div className={`view-pane ${currentView === 'vault' ? 'active' : ''}`}>
            <div className="panel-header">The Arcane Vault</div>
              <div className="track-list">
                {vault.map(track => (
                  <div 
                    key={track.id} 
                    className={`track-item hover-glow ${activeTrack?.id === track.id ? 'active' : ''}`}
                    onClick={() => handlePlayTrack(track, { name: 'starred', tracks: vault })}
                  >
                    <div className="track-info">
                      <div className="track-title">{track.title}</div>
                      <div className="track-meta">{track.uploader} • {formatTime(track.duration_seconds)}</div>
                    </div>
                    <div className="track-actions" style={{ position: 'relative' }}>
                      {/* Add to Queue inside Vault */}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToQueue(track);
                        }} 
                        className="hover-text-glow"
                        style={{ color: 'var(--cyber-cyan)' }}
                        title="Add to Queue"
                      >
                        <Plus size={18} />
                      </button>

                      {/* Add to Playlist inside Vault */}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrackForPlaylistDropdown(trackForPlaylistDropdown === track.id ? null : track.id);
                        }} 
                        className="hover-text-glow"
                        title="Add to Playlist"
                      >
                        <ListPlus size={18} />
                      </button>

                      <button 
                        onClick={(e) => toggleStar(track, e)} 
                        className="hover-text-glow active-star"
                        title="Remove from Vault"
                      >
                        <Star size={18} fill="var(--gold-shine)" />
                      </button>

                      {/* Playlist Select Popover */}
                      {trackForPlaylistDropdown === track.id && (
                        <div className="playlist-select-popover" onClick={(e) => e.stopPropagation()} style={{ right: '0', left: 'auto', top: '30px' }}>
                          <div className="playlist-select-header">Add to Playlist</div>
                          {playlists.map(p => (
                            <div 
                              key={p.name} 
                              className="playlist-select-item"
                              onClick={() => handleAddTrackToPlaylist(track, p.name)}
                            >
                              {p.name}
                            </div>
                          ))}
                          <div 
                            className="playlist-select-item"
                            style={{ borderTop: '1px solid rgba(112,0,255,0.15)', color: 'var(--cyber-cyan)', fontWeight: '600' }}
                            onClick={() => {
                              setTrackForPlaylistDropdown(null);
                              setShowCreatePlaylistModal(true);
                            }}
                          >
                            + Create New
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {vault.length === 0 && (
                  <div style={{ color: 'var(--text-secondary)', marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
                    <span>Your vault is currently empty of harmonies.</span>
                    <button 
                      className="btn-arcane" 
                      onClick={() => { setCurrentView('home'); setTimeout(() => searchInputRef.current?.focus(), 50); }}
                    >
                      Summon Melodies
                    </button>
                  </div>
                )}
              </div>
          </div>

          {/* Playlists View */}
          <div className={`view-pane ${currentView === 'playlists' ? 'active' : ''}`}>
              {activePlaylist === null ? (
                <>
                  <div className="playlist-header-container">
                    <div className="panel-header" style={{ marginBottom: '0', borderBottom: 'none', paddingBottom: '0' }}>Your Playlists</div>
                    <button 
                      className="gradient-button"
                      onClick={() => setShowCreatePlaylistModal(true)}
                    >
                      <Plus size={16} style={{ stroke: '#ffffff', zIndex: 1, position: 'relative' }} />
                      <span className="gradient-text">Create Playlist</span>
                    </button>
                  </div>
                  
                  <div className="playlists-grid" style={{ marginTop: '20px' }}>
                    {playlists.map(p => (
                      <div 
                        key={p.name} 
                        className="playlist-card"
                        onClick={() => setActivePlaylist(p)}
                      >
                        <FolderPlus size={44} className="playlist-card-icon" />
                        <div className="playlist-card-name" title={p.name}>{p.name}</div>
                        <div className="playlist-card-count">{p.tracks ? p.tracks.length : 0} tracks</div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePlaylist(p.name);
                          }}
                          className="hover-text-glow"
                          style={{ color: 'var(--text-secondary)', marginTop: '8px' }}
                          title="Delete Playlist"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    {playlists.length === 0 && (
                      <div style={{ color: 'var(--text-secondary)', gridColumn: '1 / -1', marginTop: '20px' }}>
                        No playlists created yet. Click "Create Playlist" to start your first compilation.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <button 
                    className="playlist-back-btn"
                    onClick={() => setActivePlaylist(null)}
                  >
                    &larr; Back to Playlists
                  </button>
                  <div className="playlist-header-container">
                    <div className="panel-header" style={{ marginBottom: '0', borderBottom: 'none', paddingBottom: '0' }}>
                      Playlist: {activePlaylist.name}
                    </div>
                    <button 
                      className="hover-text-glow"
                      style={{ color: '#ff8ec2', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid rgba(254, 1, 154, 0.3)', padding: '6px 14px', borderRadius: '20px', fontSize: '0.85rem' }}
                      onClick={() => handleDeletePlaylist(activePlaylist.name)}
                    >
                      <Trash2 size={16} /> Delete Playlist
                    </button>
                  </div>
                  
                  <div className="track-list" style={{ marginTop: '20px' }}>
                    {activePlaylist.tracks && activePlaylist.tracks.map(track => (
                      <div 
                        key={track.id} 
                        className={`track-item hover-glow ${activeTrack?.id === track.id ? 'active' : ''}`}
                        onClick={() => handlePlayTrack(track, activePlaylist)}
                      >
                        <div className="track-info">
                          <div className="track-title">{track.title}</div>
                          <div className="track-meta">{track.uploader} • {formatTime(track.duration_seconds)}</div>
                        </div>
                        <div className="track-actions">
                          {/* Add to Queue inside Playlist */}
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddToQueue(track);
                            }} 
                            className="hover-text-glow"
                            style={{ color: 'var(--cyber-cyan)', marginRight: '8px' }}
                            title="Add to Queue"
                          >
                            <Plus size={18} />
                          </button>

                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveTrackFromPlaylist(track.id, activePlaylist.name);
                            }}
                            className="hover-text-glow"
                            style={{ color: '#ff8ec2' }}
                            title="Remove from Playlist"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {(!activePlaylist.tracks || activePlaylist.tracks.length === 0) && (
                      <div style={{ color: 'var(--text-secondary)', marginTop: '20px' }}>
                        This playlist is empty. Search tracks on Home and add them to this playlist.
                      </div>
                    )}
                  </div>
                </>
              )}
          </div>

          {/* Videos View */}
          <div className={`view-pane ${currentView === 'videos' ? 'active' : ''}`}>
            {videoDiscoveries.length === 0 ? (
              <div className="home-search-center">
                <div className="home-search-title" style={{ display: 'flex', alignItems: 'center', gap: '20px', justifyContent: 'center' }}>
                  <Video size={72} style={{ color: 'var(--cyber-cyan)', filter: 'drop-shadow(0 0 15px rgba(0, 242, 254, 0.7))' }} />
                  VIDEO SANCTUM
                </div>
                <div className="home-search-subtitle">Conjure ad-free visual projections from YouTube</div>
                <div className="omnibar-container center-bar">
                  <Search size={22} color="var(--text-secondary)" />
                  <div className="input-animation-wrapper">
                    <input 
                      ref={videoSearchInputRef}
                      type="text"
                      className="omnibar-input"
                      placeholder="Search ethereal videos..."
                      value={videoSearchQuery}
                      onChange={(e) => setVideoSearchQuery(e.target.value)}
                    />
                    {renderSearchGhost(videoSearchQuery, "Search ethereal videos...")}
                  </div>
                  {isVideoSearching && <span style={{ color: 'var(--cyber-cyan)', fontSize: '0.85rem' }}>Searching...</span>}
                </div>
              </div>
            ) : (
              <div className="home-search-results">
                <div className="results-header-bar">
                  <div className="results-header-brand" style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '1.25rem', fontWeight: '800', fontFamily: 'var(--font-fantasy)', letterSpacing: '2px', color: '#ffffff', textShadow: '0 0 10px rgba(0, 242, 254, 0.4)' }}>
                    <Video size={42} style={{ color: 'var(--cyber-cyan)', filter: 'drop-shadow(0 0 8px rgba(0, 242, 254, 0.5))' }} />
                    VIDEO SANCTUM
                  </div>
                  <div className="omnibar-container mini-bar">
                    <Search size={20} color="var(--text-secondary)" />
                    <div className="input-animation-wrapper">
                      <input 
                        ref={videoSearchInputRef}
                        type="text"
                        className="omnibar-input"
                        placeholder="Search ethereal videos..."
                        value={videoSearchQuery}
                        onChange={(e) => setVideoSearchQuery(e.target.value)}
                      />
                      {renderSearchGhost(videoSearchQuery, "Search ethereal videos...")}
                    </div>
                    {isVideoSearching && <span style={{ color: 'var(--cyber-cyan)', fontSize: '0.85rem' }}>Searching...</span>}
                  </div>
                  <div className="results-header-placeholder"></div>
                </div>
                
                <div className="track-grid video-grid">
                  {videoDiscoveries.map(video => (
                    <div 
                      key={video.id} 
                      className={`grid-card hover-glow video-card ${activeVideo?.id === video.id ? 'active' : ''}`}
                      onClick={() => handlePlayVideo(video)}
                    >
                      <div className="card-thumbnail-wrapper" style={{ position: 'relative' }}>
                        <img src={video.thumbnail} alt={video.title} className="card-thumbnail" />
                        <span className="card-duration">{formatTime(video.duration_seconds)}</span>
                        
                        {/* Download Video Button */}
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadVideo(video);
                          }} 
                          className={`card-download-btn ${downloadingVideos[video.id] ? 'downloading' : ''}`}
                          title="Download Video"
                          disabled={downloadingVideos[video.id]}
                        >
                          <Download size={16} />
                        </button>
                        
                        {/* Play Overlay Icon on Hover */}
                        <div className="card-play-overlay">
                          <Play size={36} fill="var(--cyber-cyan)" style={{ color: 'var(--cyber-cyan)' }} />
                        </div>
                      </div>
                      <div className="card-info">
                        <div className="card-title" title={video.title}>{video.title}</div>
                        <div className="card-uploader">{video.uploader}</div>
                        {downloadingVideos[video.id] && (
                          <div className="download-status-tag">Downloading...</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* History View */}
          <div className={`view-pane ${currentView === 'history' ? 'active' : ''}`}>
            <div className="playlist-header-container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div className="panel-header" style={{ marginBottom: '0', borderBottom: 'none', paddingBottom: '0' }}>Playback History</div>
              {history.length > 0 && (
                <button 
                  className="hover-text-glow" 
                  style={{ color: '#ff8ec2', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid rgba(254, 1, 154, 0.3)', padding: '6px 14px', borderRadius: '20px', fontSize: '0.85rem' }}
                  onClick={handleClearHistory}
                >
                  <Trash2 size={16} /> Clear History
                </button>
              )}
            </div>
            
            <div className="track-list">
              {history.map((track, idx) => (
                <div 
                  key={`${track.id}-${idx}`} 
                  className={`track-item hover-glow ${activeTrack?.id === track.id ? 'active' : ''}`}
                  onClick={() => handlePlayTrack(track)}
                >
                  <div className="track-info">
                    <div className="track-title">{track.title}</div>
                    <div className="track-meta">{track.uploader} • {formatTime(track.duration_seconds)}</div>
                  </div>
                  <div className="track-actions" style={{ position: 'relative' }}>
                    {/* Add to Queue inside History */}
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToQueue(track);
                      }} 
                      className="hover-text-glow"
                      style={{ color: 'var(--cyber-cyan)' }}
                      title="Add to Queue"
                    >
                      <Plus size={18} />
                    </button>

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setTrackForPlaylistDropdown(trackForPlaylistDropdown === track.id ? null : track.id);
                      }} 
                      className="hover-text-glow"
                      title="Add to Playlist"
                    >
                      <ListPlus size={18} />
                    </button>

                    <button 
                      onClick={(e) => toggleStar(track, e)} 
                      className={`hover-text-glow ${isStarred(track.id) ? 'active-star' : ''}`}
                      title="Star Melody"
                    >
                      <Star size={18} fill={isStarred(track.id) ? "var(--gold-shine)" : "none"} />
                    </button>

                    {/* Playlist Select Popover */}
                    {trackForPlaylistDropdown === track.id && (
                      <div className="playlist-select-popover" onClick={(e) => e.stopPropagation()} style={{ right: '0', left: 'auto', top: '30px' }}>
                        <div className="playlist-select-header">Add to Playlist</div>
                        {playlists.map(p => (
                          <div 
                            key={p.name} 
                            className="playlist-select-item"
                            onClick={() => handleAddTrackToPlaylist(track, p.name)}
                          >
                            {p.name}
                          </div>
                        ))}
                        <div 
                          className="playlist-select-item"
                          style={{ borderTop: '1px solid rgba(112,0,255,0.15)', color: 'var(--cyber-cyan)', fontWeight: '600' }}
                          onClick={() => {
                            setTrackForPlaylistDropdown(null);
                            setShowCreatePlaylistModal(true);
                          }}
                        >
                          + Create New
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {history.length === 0 && (
                <div style={{ color: 'var(--text-secondary)', marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
                  <span>No tracks have been played in this session yet.</span>
                  <button 
                    className="btn-arcane" 
                    onClick={() => { setCurrentView('home'); setTimeout(() => searchInputRef.current?.focus(), 50); }}
                  >
                    Summon Melodies
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Settings View */}
          <div className={`view-pane ${currentView === 'settings' ? 'active' : ''}`}>
            <div className="panel-header">System Settings</div>
            
            <div className="settings-container">
              <div className="settings-section glass-panel">
                <h3 className="settings-section-title">Video Settings</h3>
                
                <div className="setting-row">
                  <div className="setting-info">
                    <div className="setting-label">Video Streaming Quality</div>
                    <div className="setting-description">Select default projection resolution for video streaming.</div>
                  </div>
                  <div className="setting-control">
                    <select 
                      value={videoStreamQuality} 
                      onChange={(e) => handleVideoQualityChange(e.target.value)}
                      className="settings-select"
                    >
                      <option value="Auto">Auto (Best Match)</option>
                      <option value="1080p">1080p (FHD)</option>
                      <option value="720p">720p (HD)</option>
                      <option value="480p">480p (SD)</option>
                      <option value="360p">360p (Low)</option>
                    </select>
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-info">
                    <div className="setting-label">Video Download Quality</div>
                    <div className="setting-description">Select the resolution for downloaded videos.</div>
                  </div>
                  <div className="setting-control">
                    <select 
                      value={videoDownloadQuality} 
                      onChange={(e) => handleVideoDownloadQualityChange(e.target.value)}
                      className="settings-select"
                    >
                      <option value="Auto">Auto (Best Match)</option>
                      <option value="1080p">1080p (FHD)</option>
                      <option value="720p">720p (HD)</option>
                      <option value="480p">480p (SD)</option>
                      <option value="360p">360p (Low)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="settings-section glass-panel">
                <h3 className="settings-section-title">Audio Settings</h3>
                
                <div className="setting-row">
                  <div className="setting-info">
                    <div className="setting-label">Audio Download Quality</div>
                    <div className="setting-description">Configure the transcode bitrate for downloaded songs.</div>
                  </div>
                  <div className="setting-control">
                    <select 
                      value={audioDownloadQuality} 
                      onChange={(e) => handleAudioDownloadQualityChange(e.target.value)}
                      className="settings-select"
                    >
                      <option value="320k">320 kbps (High Fidelity)</option>
                      <option value="256k">256 kbps (High)</option>
                      <option value="192k">192 kbps (Standard)</option>
                      <option value="128k">128 kbps (Compact)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="settings-section glass-panel">
                <h3 className="settings-section-title">Headphone & Audio Diagnostics</h3>
                <div className="setting-description" style={{ marginBottom: '20px', fontSize: '0.88rem' }}>
                  Verify that your headphones are connected, audio levels are correct, and left/right stereo channels are separated properly.
                </div>
                
                <div className="setting-row" style={{ borderBottom: 'none', paddingTop: '0', paddingBottom: '20px', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                  <div className="setting-info" style={{ marginBottom: '12px' }}>
                    <div className="setting-label" style={{ fontSize: '0.9rem', color: '#ffffff' }}>Active Audio Output Devices</div>
                    <div className="setting-description" style={{ fontSize: '0.78rem' }}>Connected speakers and headphones detected by the system.</div>
                  </div>
                  <div className="audio-devices-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {audioOutputs.length > 0 ? (
                      audioOutputs.map(device => (
                        <div 
                          key={device.deviceId} 
                          className="audio-device-tag"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '8px 14px',
                            background: device.deviceId === 'default' ? 'rgba(0, 242, 254, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                            border: device.deviceId === 'default' ? '1px solid rgba(0, 242, 254, 0.25)' : '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: '8px',
                            fontSize: '0.85rem',
                            color: device.deviceId === 'default' ? 'var(--cyber-cyan)' : 'var(--text-secondary)'
                          }}
                        >
                          <span 
                            style={{ 
                              width: '6px', 
                              height: '6px', 
                              borderRadius: '50%', 
                              background: device.deviceId === 'default' ? 'var(--cyber-cyan)' : 'var(--text-secondary)',
                              boxShadow: device.deviceId === 'default' ? '0 0 8px var(--cyber-cyan)' : 'none'
                            }}
                          ></span>
                          {device.label || `Audio Output Device (${device.deviceId.slice(0, 6)}...)`}
                          {device.deviceId === 'default' && (
                            <span style={{ fontSize: '0.75rem', opacity: '0.8', marginLeft: 'auto', background: 'rgba(0, 242, 254, 0.15)', padding: '1px 6px', borderRadius: '4px' }}>
                              Primary
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                        No audio output devices detected.
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="diagnostic-buttons">
                  <button 
                    className={`btn-diagnostic ${runningDiagnostic === 'left' ? 'active left' : ''}`}
                    onClick={() => playDiagnosticTone('left')}
                  >
                    {runningDiagnostic === 'left' ? 'Playing Left...' : 'Test Left Channel'}
                  </button>
                  
                  <button 
                    className={`btn-diagnostic ${runningDiagnostic === 'center' ? 'active center' : ''}`}
                    onClick={() => playDiagnosticTone('center')}
                  >
                    {runningDiagnostic === 'center' ? 'Playing Center...' : 'Test Center/Both'}
                  </button>
                  
                  <button 
                    className={`btn-diagnostic ${runningDiagnostic === 'right' ? 'active right' : ''}`}
                    onClick={() => playDiagnosticTone('right')}
                  >
                    {runningDiagnostic === 'right' ? 'Playing Right...' : 'Test Right Channel'}
                  </button>
                  
                  {runningDiagnostic && (
                    <button 
                      className="btn-diagnostic stop"
                      onClick={stopDiagnosticTone}
                    >
                      Stop Test
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Playlist Creation Modal */}
      {showCreatePlaylistModal && (
        <div className="playlist-modal-overlay" onClick={() => setShowCreatePlaylistModal(false)}>
          <div className="playlist-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Create New Playlist</div>
            <input 
              type="text" 
              className="modal-input" 
              placeholder="Enter playlist name..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleCreatePlaylist(newPlaylistName);
                  setNewPlaylistName('');
                  setShowCreatePlaylistModal(false);
                }
              }}
              autoFocus
            />
            <div className="modal-actions">
              <button 
                className="playlist-back-btn" 
                style={{ marginBottom: '0' }}
                onClick={() => {
                  setShowCreatePlaylistModal(false);
                  setNewPlaylistName('');
                }}
              >
                Cancel
              </button>
              <button 
                className="btn-arcane"
                onClick={() => {
                  handleCreatePlaylist(newPlaylistName);
                  setNewPlaylistName('');
                  setShowCreatePlaylistModal(false);
                }}
              >
                Create
              </button>
            </div>
            </div>
          </div>
        )}

        {/* Video Player Modal */}
        {activeVideo && (
          <div className="video-player-modal-overlay" onClick={() => { setActiveVideo(null); setVideoStreamUrl(''); }}>
            <div className="video-player-modal" onClick={(e) => e.stopPropagation()}>
              <div className="video-modal-header">
                <div className="video-modal-title-info">
                  <span className="video-modal-title" title={activeVideo.title}>{activeVideo.title}</span>
                  <span className="video-modal-uploader">{activeVideo.uploader}</span>
                </div>
                <div className="video-modal-actions">
                  <select 
                    value={videoStreamQuality} 
                    onChange={(e) => handleVideoQualityChange(e.target.value)}
                    className="video-quality-select"
                    title="Change Streaming Quality"
                  >
                    <option value="Auto">Auto</option>
                    <option value="1080p">1080p</option>
                    <option value="720p">720p</option>
                    <option value="480p">480p</option>
                    <option value="360p">360p</option>
                  </select>
                  <button 
                    className="btn-circle-glow btn-download-in-player"
                    onClick={() => handleDownloadVideo(activeVideo)}
                    title="Download Video"
                    disabled={downloadingVideos[activeVideo.id]}
                    style={{ width: '36px', height: '36px' }}
                  >
                    <Download size={16} />
                  </button>
                  <button 
                    className="btn-circle-glow btn-close-player" 
                    onClick={() => { setActiveVideo(null); setVideoStreamUrl(''); }}
                    title="Close Projection"
                    style={{ width: '36px', height: '36px' }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              
              <div className="video-viewport">
                {!videoStreamUrl ? (
                  <div className="video-loading-screen">
                    <div className="video-spinner"></div>
                    <span>Channelling projection stream...</span>
                  </div>
                ) : (
                  <video 
                    ref={videoPlayerRef}
                    src={videoStreamUrl}
                    controls
                    className="video-element"
                    crossOrigin="anonymous"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Player Dock */}
      <div className={`glass-panel player-dock ${activeTrack ? 'visible' : ''}`}>
        <div className="player-top">
          <div className="now-playing-title" onClick={() => setShowReactor(!showReactor)} style={{ cursor: 'pointer' }} title="Toggle Audio Reactor">
            <Volume2 size={20} color="var(--cyber-cyan)" />
            {activeTrack?.title || 'Unknown'}
          </div>
          <div className="player-timeline">
            <span>{formatTime(progress)}</span>
            <div className="progress-bar" onClick={handleSeek}>
              <div className="progress-fill" style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }}></div>
            </div>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
        
        <canvas ref={canvasRef} className="visualizer-canvas" width="800" height="24"></canvas>

        <div className="player-controls">
          <button 
            className="btn-circle-glow" 
            onClick={togglePlay} 
            title={isPlaying ? "Pause Stream" : "Channell Stream"}
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button 
            className="btn-circle-glow" 
            onClick={handleNextTrack} 
            title="Next Track"
            disabled={!queue.length && (!currentPlaylist || !currentPlaylist.tracks)}
          >
            <SkipForward size={20} />
          </button>
          <button 
            className={`btn-circle-glow ${activeTrack && isStarred(activeTrack.id) ? 'active' : ''}`} 
            onClick={(e) => toggleStar(activeTrack, e)} 
            title="Star Melody"
          >
            <Star size={20} fill={activeTrack && isStarred(activeTrack.id) ? "var(--gold-shine)" : "none"} />
          </button>
          <button 
            className="btn-circle-glow" 
            onClick={handleDownload} 
            title="Download Arcane Copy"
          >
            <Download size={20} />
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast.visible && (
        <div className={`toast-notification ${toast.type}`}>
          <div className="toast-glow"></div>
          <div className="toast-content">
            <Volume2 className="toast-icon" size={18} />
            <span className="toast-message">{toast.message}</span>
          </div>
          <button className="toast-close" onClick={() => setToast(prev => ({ ...prev, visible: false }))}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Reactor Overlay */}
      {showReactor && activeTrack && (
        <div className="reactor-overlay" onClick={() => setShowReactor(false)}>
          <div className="reactor-container" onClick={(e) => e.stopPropagation()}>
            <button className="reactor-close-btn" onClick={() => setShowReactor(false)} title="Close Audio Reactor">
              <X size={18} />
            </button>

            <canvas ref={reactorCanvasRef} className="reactor-canvas" width="340" height="340"></canvas>
            
            <div className="reactor-thumbnail-ring" ref={reactorThumbRef}>
              <img src={activeTrack.thumbnail} alt={activeTrack.title} className="reactor-thumbnail" />
            </div>
            
            <div className="reactor-info">
              <div className="reactor-title-container">
                <h2 className="reactor-title" title={activeTrack.title}>{activeTrack.title}</h2>
              </div>
              <p className="reactor-uploader">{activeTrack.uploader}</p>
            </div>
          </div>
        </div>
      )}

      {/* Custom Dialog Modal */}
      {dialog.visible && (
        <div className="dialog-overlay" onClick={dialog.type === 'alert' ? dialog.onConfirm : undefined}>
          <div className="dialog-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-glow"></div>
            <div className="dialog-header">
              <AlertCircle size={20} className="dialog-header-icon" />
              <span className="dialog-title">{dialog.title}</span>
            </div>
            <div className="dialog-body">
              {dialog.message}
            </div>
            <div className="dialog-actions">
              {dialog.type === 'confirm' && (
                <button className="dialog-btn cancel" onClick={dialog.onCancel}>
                  CANCEL
                </button>
              )}
              <button className="dialog-btn confirm" onClick={dialog.onConfirm}>
                OK
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Floating Queue Controller */}
      {queue.length > 0 && (
        <div 
          className="floating-queue-icon"
          style={{
            top: `${floatPos.top}px`,
            right: `${floatPos.right}px`
          }}
          onMouseDown={handleFloatMouseDown}
          title="Queue Controller (Drag to move, Click to toggle)"
        >
          <div className="floating-queue-glow"></div>
          <div className="floating-queue-content">
            <ListMusic size={24} color="var(--cyber-cyan)" />
            <span className="queue-badge">{queue.length}</span>
          </div>
        </div>
      )}

      {/* Queue Drawer Overlay */}
      {showQueueDrawer && (
        <div className="queue-drawer glass-panel">
          <div className="queue-drawer-header">
            <div className="queue-drawer-title">
              <ListMusic size={20} color="var(--cyber-cyan)" />
              Active Queue ({queue.length})
            </div>
            <button className="queue-drawer-close" onClick={() => setShowQueueDrawer(false)}>
              <X size={18} />
            </button>
          </div>
          
          <div className="queue-drawer-content">
            {/* Currently Playing Section */}
            <div className="queue-currently-playing-section">
              <div className="queue-section-label">Currently Playing</div>
              {activeTrack ? (
                <div className="queue-item playing-locked">
                  <div className="queue-item-info">
                    <div className="queue-item-title">{activeTrack.title}</div>
                    <div className="queue-item-uploader">{activeTrack.uploader}</div>
                  </div>
                  <div className="queue-item-lock" title="Locked from edit">
                    <Lock size={16} color="var(--gold-shine)" />
                  </div>
                </div>
              ) : (
                <div className="queue-empty-text">No track playing</div>
              )}
            </div>
            
            {/* Queued Tracks Section */}
            <div className="queue-tracks-section">
              <div className="queue-section-label">Next Up (Drag to reorder)</div>
              <div className="queue-list-container">
                {queue.map((track, index) => (
                  <div
                    key={`${track.id}-${index}`}
                    className={`queue-item draggable-item ${draggedIndex === index ? 'dragging' : ''}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="drag-handle">
                      <Menu size={16} color="var(--text-secondary)" />
                    </div>
                    <div className="queue-item-info">
                      <div className="queue-item-title">{track.title}</div>
                      <div className="queue-item-uploader">{track.uploader}</div>
                    </div>
                    <button 
                      className="queue-item-remove"
                      onClick={() => handleRemoveFromQueue(index)}
                      title="Remove from queue"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
