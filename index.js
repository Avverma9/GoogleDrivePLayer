import express from 'express';
import fetch from 'node-fetch';

const app = express();
const PORT = process.env.PORT || 3000;

// Route to serve the frontend HTML page
const frontendHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Advanced Video Streamer</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
      input[type=range].slider-thumb::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 1rem;
        height: 1rem;
        background: #3b82f6;
        cursor: pointer;
        border-radius: 50%;
        margin-top: -5px; /* Adjust thumb position */
      }
      @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      .animate-fade-in { animation: fadeIn 0.5s ease-out forwards; }
    </style>
</head>
<body class="bg-gray-900 text-white font-sans">
    <div id="root"></div>

    <script type="text/babel">
        const { useState, useRef, useEffect, memo, useCallback } = React;

        // --- SVG Icons ---
        const PlayIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>);
        const PauseIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path></svg>);
        const VolumeHighIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"></path></svg>);
        const VolumeMuteIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"></path></svg>);
        const RewindIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"></path></svg>);
        const ForwardIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"></path></svg>);
        const FullscreenEnterIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"></path></svg>);
        const FullscreenExitIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"></path></svg>);

        const CustomVideoPlayer = memo(({ src }) => {
            const videoRef = useRef(null);
            const playerContainerRef = useRef(null);
            const lastMeasurement = useRef({ time: 0, buffered: 0 });
            const networkSpeedTimeout = useRef(null);

            const [isPlaying, setIsPlaying] = useState(false);
            const [isMuted, setIsMuted] = useState(false);
            const [volume, setVolume] = useState(1);
            const [progress, setProgress] = useState(0);
            const [duration, setDuration] = useState(0);
            const [currentTime, setCurrentTime] = useState(0);
            const [isBuffering, setIsBuffering] = useState(true);
            const [isFullscreen, setIsFullscreen] = useState(false);
            const [playbackRate, setPlaybackRate] = useState(1);
            const [networkSpeed, setNetworkSpeed] = useState(0); // In bytes/sec

            // --- Player Control Functions ---
            const togglePlayPause = useCallback(() => videoRef.current && (videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause()), []);
            const handleRewind = useCallback(() => { if(videoRef.current) videoRef.current.currentTime -= 10; }, []);
            const handleForward = useCallback(() => { if(videoRef.current) videoRef.current.currentTime += 10; }, []);
            const toggleMute = useCallback(() => { if(videoRef.current) { videoRef.current.muted = !videoRef.current.muted; setIsMuted(!isMuted); }}, [isMuted]);
            const handleVolumeChange = (e) => {
                const newVolume = parseFloat(e.target.value);
                setVolume(newVolume);
                setIsMuted(newVolume === 0);
                if(videoRef.current) videoRef.current.volume = newVolume;
            };
            const handleProgressChange = (e) => { if(videoRef.current && duration > 0) videoRef.current.currentTime = (e.target.value / 100) * duration; };
            const toggleFullscreen = useCallback(() => {
                if (!document.fullscreenElement) {
                    playerContainerRef.current?.requestFullscreen().catch(err => console.error(err.message));
                } else {
                    document.exitFullscreen().catch(err => console.error(err.message));
                }
            }, []);
            const handlePlaybackRateChange = (rate) => {
                setPlaybackRate(rate);
                if(videoRef.current) videoRef.current.playbackRate = rate;
            };

            // --- Core Video Event Listeners ---
            useEffect(() => {
                const video = videoRef.current;
                if (!video) return;
                const onCanPlay = () => setIsBuffering(false);
                const onWaiting = () => setIsBuffering(true);
                const onPlaying = () => { setIsBuffering(false); setIsPlaying(true); };
                const onPause = () => setIsPlaying(false);
                const onTimeUpdate = () => {
                    if (video.duration) {
                        setCurrentTime(video.currentTime);
                        setProgress((video.currentTime / video.duration) * 100);
                    }
                };
                const onLoadedMetadata = () => setDuration(video.duration);
                const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
                
                video.addEventListener('loadedmetadata', onLoadedMetadata);
                video.addEventListener('canplay', onCanPlay);
                video.addEventListener('waiting', onWaiting);
                video.addEventListener('playing', onPlaying);
                video.addEventListener('timeupdate', onTimeUpdate);
                video.addEventListener('pause', onPause);
                document.addEventListener('fullscreenchange', onFullscreenChange);
                
                video.play().catch(() => {});
                
                return () => {
                    video.removeEventListener('loadedmetadata', onLoadedMetadata);
                    video.removeEventListener('canplay', onCanPlay);
                    video.removeEventListener('waiting', onWaiting);
                    video.removeEventListener('playing', onPlaying);
                    video.removeEventListener('timeupdate', onTimeUpdate);
                    video.removeEventListener('pause', onPause);
                    document.removeEventListener('fullscreenchange', onFullscreenChange);
                };
            }, [src]);

            // --- Network Speed Calculation Effect ---
            useEffect(() => {
              const video = videoRef.current;
              if (!video) return;

              const onProgress = () => {
                if (!video || video.buffered.length === 0) return;

                const currentTime = Date.now();
                const currentBuffered = video.buffered.end(video.buffered.length - 1);
                
                const timeDiff = (currentTime - lastMeasurement.current.time) / 1000;
                const bufferedDiff = currentBuffered - lastMeasurement.current.buffered;

                if (timeDiff > 0.5 && bufferedDiff > 0) {
                    setNetworkSpeed(bufferedDiff / timeDiff);
                    lastMeasurement.current = { time: currentTime, buffered: currentBuffered };
                }

                if (networkSpeedTimeout.current) clearTimeout(networkSpeedTimeout.current);
                networkSpeedTimeout.current = setTimeout(() => setNetworkSpeed(0), 2000);
              };

              video.addEventListener('progress', onProgress);
              return () => {
                video.removeEventListener('progress', onProgress);
                if (networkSpeedTimeout.current) clearTimeout(networkSpeedTimeout.current);
              };
            }, [src]);

            // --- Keyboard Shortcuts ---
            useEffect(() => {
                const handleKeyDown = (e) => {
                    if (e.target.tagName === 'INPUT') return;
                    switch(e.key) {
                        case ' ': e.preventDefault(); togglePlayPause(); break;
                        case 'ArrowRight': e.preventDefault(); handleForward(); break;
                        case 'ArrowLeft': e.preventDefault(); handleRewind(); break;
                        case 'f': e.preventDefault(); toggleFullscreen(); break;
                        case 'm': e.preventDefault(); toggleMute(); break;
                    }
                };
                window.addEventListener('keydown', handleKeyDown);
                return () => window.removeEventListener('keydown', handleKeyDown);
            }, [togglePlayPause, handleForward, handleRewind, toggleFullscreen, toggleMute]);

            const formatTime = (time) => !isFinite(time) || time < 0 ? '00:00' : \`\${String(Math.floor(time/60)).padStart(2,'0')}:\${String(Math.floor(time%60)).padStart(2,'0')}\`;
            const formatSpeed = (speed) => {
                if (speed === 0) return '';
                // Assuming video bitrate is ~2.5 Mbps to convert time-based speed to bits
                const speedInBps = speed * 2.5 * 1024 * 1024; 
                if (speedInBps < 1024 * 1024) return \`\${(speedInBps / 1024).toFixed(0)} KB/s\`;
                return \`\${(speedInBps / (1024 * 1024)).toFixed(2)} MB/s\`;
            };

            return (
                <div ref={playerContainerRef} className="relative w-full aspect-video bg-black rounded-lg overflow-hidden group">
                    <video ref={videoRef} src={src} className="w-full h-full" onClick={togglePlayPause} preload="auto" crossOrigin="anonymous"/>
                    
                    {isBuffering && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-60 z-20 transition-opacity">
                            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-400"></div>
                        </div>
                    )}

                    <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300 pointer-events-none">
                        {/* Center Controls */}
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-10 pointer-events-auto">
                            <button onClick={handleRewind} title="Rewind 10s" className="p-3 rounded-full hover:bg-white/10 transition-colors"><RewindIcon /></button>
                            <button onClick={handleForward} title="Forward 10s" className="p-3 rounded-full hover:bg-white/10 transition-colors"><ForwardIcon /></button>
                        </div>

                        {/* Bottom Controls */}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pointer-events-auto">
                            <input type="range" min="0" max="100" value={progress||0} onChange={handleProgressChange} className="slider-thumb w-full h-2 bg-gray-700/50 rounded-lg appearance-none cursor-pointer range-sm accent-blue-500" style={{background:\`linear-gradient(to right, #3b82f6 \${progress || 0}%, #4b5563 \${progress || 0}%)\`}} />
                            <div className="flex items-center justify-between text-white mt-2">
                                <div className="flex items-center gap-4">
                                    <button onClick={togglePlayPause} title="Play/Pause" className="hover:text-blue-300 transition-colors">{isPlaying ? <PauseIcon/> : <PlayIcon/>}</button>
                                    <div className="flex items-center group/volume">
                                        <button onClick={toggleMute} title="Mute" className="hover:text-blue-300 transition-colors">{isMuted || volume === 0 ? <VolumeMuteIcon/> : <VolumeHighIcon/>}</button>
                                        <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolumeChange} className="w-0 group-hover/volume:w-24 transition-all duration-300 ml-2 accent-blue-500" />
                                    </div>
                                    <span className="text-sm font-mono">{formatTime(currentTime)} / {formatTime(duration)}</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="text-sm font-mono w-24 text-center">{formatSpeed(networkSpeed)}</span>
                                    <div className="relative group/speed">
                                        <button className="text-sm font-semibold w-12 text-center">{playbackRate}x</button>
                                        <div className="absolute bottom-full mb-2 right-1/2 translate-x-1/2 bg-gray-800 rounded-md p-1 scale-0 opacity-0 group-hover/speed:scale-100 group-hover/speed:opacity-100 transition-all origin-bottom flex flex-col gap-1 shadow-lg">
                                            {[0.5, 1, 1.5, 2].map(r => <button key={r} onClick={() => handlePlaybackRateChange(r)} className={\`px-3 py-1 text-xs rounded w-full \${playbackRate === r ? 'bg-blue-600' : 'hover:bg-gray-700'}\`}>{r}x</button>)}
                                        </div>
                                    </div>
                                    <button onClick={toggleFullscreen} title="Fullscreen" className="hover:text-blue-300 transition-colors">{isFullscreen ? <FullscreenExitIcon /> : <FullscreenEnterIcon />}</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            );
        });

        function App() {
            const [inputValue, setInputValue] = useState('');
            const [videoSrc, setVideoSrc] = useState('');
            const [error, setError] = useState('');
            const [showPlayer, setShowPlayer] = useState(false);

            const getStreamableLink = (url) => {
                const regex = /drive\\.google\\.com\\/(?:file\\/d\\/|open\\?id=)([a-zA-Z0-9_-]+)/;
                const match = url.match(regex);
                if (!match || !match[1]) return null;
                return \`/stream/\${match[1]}\`;
            };

            const handleProcessLink = () => {
                setError(''); setVideoSrc(''); setShowPlayer(false);
                if (!inputValue.trim()) {
                    setError('Please paste a link first.');
                    return;
                }
                const streamableLink = getStreamableLink(inputValue);
                if (streamableLink) {
                    setVideoSrc(streamableLink);
                    setShowPlayer(true);
                } else {
                    setError('Invalid or unsupported Google Drive link.');
                }
            };
            
            return (
                <div className="min-h-screen flex items-center justify-center p-4 animate-fade-in">
                    <div className="w-full max-w-4xl bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-6 md:p-8 space-y-6">
                        <div className="text-center">
                            <h1 className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">Advanced Video Streamer</h1>
                            <p className="text-gray-400 mt-2">Stream Google Drive videos with a feature-rich player.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <input type="text" value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleProcessLink()} placeholder="Paste a Google Drive video link..." className="w-full bg-gray-900 border border-gray-700 rounded-lg py-3 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"/>
                            <button onClick={handleProcessLink} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg transition-transform transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-blue-500">Play Video</button>
                        </div>
                        {error && <p className="text-center bg-red-900/50 border border-red-500 text-red-300 px-4 py-2 rounded-lg animate-fade-in">{error}</p>}
                        <div className="w-full min-h-[200px] flex items-center justify-center">
                          {showPlayer ? <CustomVideoPlayer key={videoSrc} src={videoSrc} /> : <div className="text-gray-500 text-center py-10">Your video will appear here.</div>}
                        </div>
                    </div>
                </div>
            );
        }

        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
    </script>
</body>
</html>
`;

// --- Frontend Route ---
app.get('/', (req, res) => {
    res.send(frontendHtml);
});
// Backend proxy endpoint to stream the video from Google Drive
app.get('/stream/:videoId', async (req, res) => {
    const { videoId } = req.params;
    const googleDriveUrl = `https://drive.google.com/uc?export=download&id=${videoId}`;
    
    try {
        const { range } = req.headers;
        const fetchOptions = {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        };

        if (range) {
            fetchOptions.headers.Range = range;
        }

        const response = await fetch(googleDriveUrl, fetchOptions);

        // Handle Google's virus scan/confirmation page for large files
        if (response.headers.get('content-type')?.includes('text/html')) {
            const bodyText = await response.text();
            const confirmLinkRegex = /href="([^"]+uc\?export=download[^"]+)"/;
            const match = bodyText.match(confirmLinkRegex);
            
            if (match && match[1]) {
                const finalUrl = match[1].replace(/&amp;/g, '&');
                const finalResponse = await fetch(finalUrl, fetchOptions);

                if (!finalResponse.ok) throw new Error(`Final fetch failed: ${finalResponse.statusText}`);
                
                // Proxy all headers from the final response to our client
                res.writeHead(finalResponse.status, Object.fromEntries(finalResponse.headers.entries()));
                finalResponse.body.pipe(res);
                return;
            } else {
                 throw new Error('Could not parse Google Drive confirmation page.');
            }
        }

        if (!response.ok) throw new Error(`Initial fetch failed: ${response.statusText}`);

        // If no confirmation was needed, proxy headers and body from the first response
        res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
        response.body.pipe(res);

    } catch (error) {
        console.error('Streaming error:', error);
        res.status(500).send(`Error streaming video: ${error.message}`);
    }
});

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
