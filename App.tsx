
import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Noise, Vignette, ChromaticAberration } from '@react-three/postprocessing';
import { AppState, HandData, PhotoItem } from './types';
import { processHandLandmarks } from './services/gestureService';
import TreeVisuals from './components/TreeVisuals';
import { COLORS } from './constants';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.CLOSED);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [handData, setHandData] = useState<HandData | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [audioUrl, setAudioUrl] = useState("https://assets.mixkit.co/music/preview/mixkit-silent-night-lux-orchestra-version-2365.mp3");
  const [photos, setPhotos] = useState<PhotoItem[]>([
    { id: '1', url: 'https://picsum.photos/1000/1000?random=11' },
    { id: '2', url: 'https://picsum.photos/1000/1000?random=12' },
    { id: '3', url: 'https://picsum.photos/1000/1000?random=13' },
    { id: '4', url: 'https://picsum.photos/1000/1000?random=14' },
    { id: '5', url: 'https://picsum.photos/1000/1000?random=15' },
    { id: '6', url: 'https://picsum.photos/1000/1000?random=16' },
  ]);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    // @ts-ignore
    const hands = new window.Hands({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.7,
    });

    hands.onResults((results: any) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const processed = processHandLandmarks(results.multiHandLandmarks[0]);
        setHandData(processed);
        
        if (processed.isFist) {
          setAppState(AppState.CLOSED);
          setSelectedPhotoId(null);
        } else if (processed.isOpen) {
          setAppState(AppState.SCATTERED);
          setSelectedPhotoId(null);
        } else if (processed.isPinching) {
          if (appState !== AppState.ZOOMED && !isGalleryOpen) {
            setAppState(AppState.ZOOMED);
            if (!selectedPhotoId && photos.length > 0) setSelectedPhotoId(photos[0].id);
          }
        }
      } else {
        setHandData(null);
      }
    });

    // @ts-ignore
    const camera = new window.Camera(videoRef.current, {
      onFrame: async () => {
        if (videoRef.current) await hands.send({ image: videoRef.current });
      },
      width: 640,
      height: 480,
    });

    camera.start().then(() => setIsCameraReady(true));

    return () => {
      camera.stop();
      hands.close();
    };
  }, [appState, photos, selectedPhotoId, isGalleryOpen]);

  // 音频处理
  useEffect(() => {
    if (audioRef.current) {
      if (!isMuted) {
        audioRef.current.play().catch(() => {
          setIsMuted(true);
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isMuted, audioUrl]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newPhotos: PhotoItem[] = (Array.from(files) as File[]).map((file) => ({
        id: Math.random().toString(),
        url: URL.createObjectURL(file)
      }));
      setPhotos(prev => [...newPhotos, ...prev].slice(0, 30));
    }
  };

  const removePhoto = (id: string) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
    if (selectedPhotoId === id) {
      setSelectedPhotoId(null);
      if (appState === AppState.ZOOMED) setAppState(AppState.CLOSED);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
      setIsMuted(false); 
    }
  };

  const onPhotoClick = (id: string | null) => {
    if (!id || (selectedPhotoId === id && appState === AppState.ZOOMED)) {
      setSelectedPhotoId(null);
      setAppState(AppState.CLOSED);
    } else {
      setSelectedPhotoId(id);
      setAppState(AppState.ZOOMED);
      setIsGalleryOpen(false);
    }
  };

  const toggleMute = () => setIsMuted(!isMuted);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black select-none font-sans">
      <audio ref={audioRef} loop src={audioUrl} />

      <Canvas shadows camera={{ position: [0, 5, 35], fov: 38 }} dpr={[1, 2]}>
        <TreeVisuals 
          appState={appState} 
          handData={handData} 
          photos={photos} 
          selectedPhotoId={selectedPhotoId}
          onPhotoClick={onPhotoClick}
        />
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={0.2} luminanceSmoothing={0.9} height={700} intensity={2.8} mipmapBlur />
          <ChromaticAberration offset={new THREE.Vector2(0.0006, 0.0006)} />
          <Noise opacity={0.03} />
          <Vignette eskil={false} offset={0.02} darkness={1.1} />
        </EffectComposer>
      </Canvas>

      {/* UI Header */}
      <div className="absolute top-0 left-0 w-full p-8 pointer-events-none flex justify-between items-start z-10">
        <div className="space-y-2">
            <h1 className="text-4xl font-extralight tracking-[0.2em] text-white uppercase drop-shadow-xl" style={{ color: COLORS.SILVER_WHITE }}>
                Lumina <span className="font-semibold" style={{ color: COLORS.METALLIC_GOLD }}>Forest</span>
            </h1>
            <p className="text-[10px] opacity-40 tracking-[0.5em] font-thin uppercase">Atmospheric Neural Vision</p>
        </div>
        
        <div className="flex flex-col items-end space-y-4">
            <div className="flex space-x-3 pointer-events-auto items-center">
              <label className="glass w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/10 transition-all cursor-pointer border-white/10 group" title="Upload Custom Music">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-white/60 group-hover:text-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                <input type="file" className="hidden" onChange={handleAudioUpload} accept="audio/*" />
              </label>

              <button 
                onClick={toggleMute}
                className={`glass w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/10 transition-all ${!isMuted ? 'border-gold/50' : 'border-white/10'}`}
              >
                {isMuted ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-gold animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                )}
              </button>
              <div className={`glass px-5 py-2 rounded-full text-[10px] tracking-[0.3em] uppercase transition-all duration-700 ${isCameraReady ? 'text-cyan-300 border-cyan-400/20' : 'text-red-400 border-red-400/20'}`}>
                  {isCameraReady ? 'Neural Link Active' : 'Offline'}
              </div>
            </div>
            <div className="flex space-x-3 pointer-events-auto">
              <label className="glass px-6 py-3 rounded-full cursor-pointer hover:bg-white/10 transition-all active:scale-95 group">
                  <span className="text-[10px] uppercase tracking-widest text-white group-hover:text-gold">Upload Frame</span>
                  <input type="file" multiple className="hidden" onChange={handlePhotoUpload} accept="image/*" />
              </label>
              <button 
                onClick={() => setIsGalleryOpen(!isGalleryOpen)}
                className={`glass px-6 py-3 rounded-full hover:bg-white/10 transition-all active:scale-95 group ${isGalleryOpen ? 'border-gold/50 bg-white/10' : 'border-white/10'}`}
              >
                <span className="text-[10px] uppercase tracking-widest text-white">Vault</span>
              </button>
              {appState === AppState.ZOOMED && (
                <button 
                  onClick={() => onPhotoClick(null)}
                  className="glass px-6 py-3 rounded-full hover:bg-red-500/20 transition-all active:scale-95 text-white border-red-500/30"
                >
                  <span className="text-[10px] uppercase tracking-widest">Return</span>
                </button>
              )}
            </div>
        </div>
      </div>

      {/* Gallery */}
      <div className={`absolute right-8 top-32 bottom-32 w-80 glass rounded-3xl p-6 transition-all duration-700 ease-out z-20 flex flex-col ${isGalleryOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-20 pointer-events-none'}`}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xs uppercase tracking-[0.3em] text-white/60">Memory Vault</h2>
          <span className="text-[10px] text-white/30">{photos.length} items</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
          {photos.map(p => (
            <div key={p.id} className="group relative w-full aspect-video rounded-xl overflow-hidden glass border-white/5 hover:border-gold/30 transition-all cursor-pointer">
              <img src={p.url} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity" alt="Memory" onClick={() => onPhotoClick(p.id)} />
              
              {/* Overlay with View and Delete */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center space-y-3">
                <button 
                  onClick={() => onPhotoClick(p.id)}
                  className="px-4 py-1.5 glass rounded-full text-[9px] uppercase tracking-widest hover:bg-gold/20 text-white"
                >
                  Focus
                </button>
                <button 
                  onClick={() => removePhoto(p.id)}
                  className="px-4 py-1.5 glass rounded-full text-[9px] uppercase tracking-widest hover:bg-red-500/30 text-red-300 border-red-500/20"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Gesture Controls */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex space-x-20 text-[8px] tracking-[0.5em] uppercase opacity-40 z-10">
        <div className={`transition-all duration-500 flex flex-col items-center ${appState === AppState.CLOSED ? 'opacity-100 scale-110 text-white' : ''}`}>
          <div className="w-1.5 h-1.5 rounded-full bg-white mb-2 shadow-[0_0_12px_rgba(255,215,0,1)]" />
          <span>Fist (Coalesce)</span>
        </div>
        <div className={`transition-all duration-500 flex flex-col items-center ${appState === AppState.SCATTERED ? 'opacity-100 scale-110 text-white' : ''}`}>
          <div className="w-1.5 h-1.5 rounded-full bg-white mb-2 shadow-[0_0_12px_rgba(255,215,0,1)]" />
          <span>Open (Diffuse)</span>
        </div>
        <div className={`transition-all duration-500 flex flex-col items-center ${appState === AppState.ZOOMED ? 'opacity-100 scale-110 text-white' : ''}`}>
          <div className="w-1.5 h-1.5 rounded-full bg-white mb-2 shadow-[0_0_12px_rgba(255,215,0,1)]" />
          <span>Pinch (Immerse)</span>
        </div>
      </div>

      <div className="absolute bottom-8 right-8 flex flex-col items-end space-y-3 pointer-events-none">
        <video ref={videoRef} className="w-44 h-32 rounded-3xl object-cover glass opacity-20 border border-white/10 grayscale contrast-125" autoPlay playsInline muted />
        <span className="text-[7px] uppercase tracking-[0.4em] text-white/20 mr-2">Neural Link</span>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 3px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 215, 0, 0.2); border-radius: 10px; }
        .text-gold { color: #ffd700; }
        .glass { background: rgba(255, 255, 255, 0.05); backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.1); }
      `}</style>
    </div>
  );
};

export default App;
