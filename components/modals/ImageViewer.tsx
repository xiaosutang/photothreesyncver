
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Image } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import { RotateIcon } from '../icons/RotateIcon';
import { LinkIcon } from '../icons/LinkIcon';
import { resolveMediaType } from '../utils/media';
import { copyTextToClipboard } from '../utils/clipboard';

interface ImageViewerProps {
    image: Image;
    albumName: string;
    onClose: () => void;
    onNext?: () => void;
    onPrev?: () => void;
    hasNext?: boolean;
    hasPrev?: boolean;
    onToast?: (msg: string) => void;
}

const ImageViewer: React.FC<ImageViewerProps> = ({ image, albumName, onClose, onNext, onPrev, hasNext, hasPrev, onToast }) => {
    const [showControls, setShowControls] = useState(true);
    const [isGesturing, setIsGesturing] = useState(false);
    
    // Zoom & Pan & Rotate states
    const [scale, setScale] = useState(1);
    const [translate, setTranslate] = useState({ x: 0, y: 0 });
    const [rotation, setRotation] = useState(0); 
    const isVideo = resolveMediaType(image) === 'video';
    
    // Refs
    const imgRef = useRef<HTMLImageElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const stateRef = useRef({ scale: 1, translate: { x: 0, y: 0 }, rotation: 0 });
    const baseScaleRef = useRef(1); // The scale at which the image fits the screen fully
    
    // Gesture Refs
    const startTouch = useRef<{ x: number; y: number } | null>(null);
    const startDistance = useRef<number | null>(null);
    const startScale = useRef<number>(1);
    const startTranslate = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const lastTap = useRef<number>(0);
    const wasPinching = useRef<boolean>(false);
    const isAnimating = useRef(false);

    // Image transition states
    const [activeImage, setActiveImage] = useState(image);
    
    // Sync ref with state
    useEffect(() => {
        stateRef.current = { scale, translate, rotation };
    }, [scale, translate, rotation]);

    // Calculate the scale needed to fit the image to the screen based on rotation
    const calculateFitScale = useCallback((rot: number, nw: number, nh: number) => {
        if (rot % 180 === 0) return 1; // Portrait/Standard orientation: fit is natural (CSS handles max-width/height)
        
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        
        if (!nw || !nh) return 1;

        // Rendered dimensions at scale 1 (contain)
        const imgRatio = nw / nh;
        const screenRatio = vw / vh;
        let rw, rh; // Rendered width/height at scale 1
        
        if (imgRatio > screenRatio) {
            rw = vw;
            rh = vw / imgRatio;
        } else {
            rh = vh;
            rw = vh * imgRatio;
        }

        // We want to fit RenderedHeight (rh) into ScreenWidth (vw) 
        // and RenderedWidth (rw) into ScreenHeight (vh)
        const scaleX = vw / rh;
        const scaleY = vh / rw;
        
        // Use the smaller scale to ensure it fits completely
        return Math.min(scaleX, scaleY);
    }, []);

    // Handle Image Change
    useEffect(() => {
        if (image.id !== activeImage.id) {
            setActiveImage(image);
            setTranslate({ x: 0, y: 0 });
            setRotation(0);
            setScale(1);
            baseScaleRef.current = 1;
            stateRef.current = { scale: 1, translate: { x: 0, y: 0 }, rotation: 0 };
            setShowControls(true);
            setIsGesturing(false);
            startTouch.current = null;
            startDistance.current = null;
            wasPinching.current = false;
            lastTap.current = 0;
            isAnimating.current = true;
            const timer = window.setTimeout(() => {
                isAnimating.current = false;
            }, 400);
            return () => window.clearTimeout(timer);
        }
    }, [image]);

    const updateBaseScale = useCallback((width: number, height: number, rotationOverride?: number) => {
        const rotationValue = rotationOverride ?? stateRef.current.rotation;
        const bs = calculateFitScale(rotationValue, width, height);
        baseScaleRef.current = bs;
        setScale(bs);
    }, [calculateFitScale]);

    const handleImageLoad = () => {
        if (imgRef.current) {
            updateBaseScale(imgRef.current.naturalWidth, imgRef.current.naturalHeight);
        }
    };

    const handleVideoLoadedMetadata = () => {
        if (videoRef.current) {
            updateBaseScale(videoRef.current.videoWidth, videoRef.current.videoHeight);
        }
    };

    useEffect(() => {
        const handleResize = () => {
             const width = imgRef.current?.naturalWidth || videoRef.current?.videoWidth;
             const height = imgRef.current?.naturalHeight || videoRef.current?.videoHeight;
             if (width && height) {
                 const bs = calculateFitScale(stateRef.current.rotation, width, height);
                 baseScaleRef.current = bs;
                 if (stateRef.current.scale < bs || Math.abs(stateRef.current.scale - bs) < 0.1 || isVideo) {
                     setScale(bs);
                 }
             }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [calculateFitScale, isVideo]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight') handleNext();
            else if (e.key === 'ArrowLeft') handlePrev();
        };
        window.addEventListener('keydown', handleKeyDown);
        document.body.style.overflow = 'hidden'; 
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [onClose, onNext, onPrev, hasNext, hasPrev]); 

    const handleNext = () => {
        if (onNext && hasNext && !isAnimating.current) {
            onNext();
        }
    };

    const handlePrev = () => {
        if (onPrev && hasPrev && !isAnimating.current) {
            onPrev();
        }
    };

    const handleRotate = () => {
        const newRotation = (rotation + 90) % 360;
        setRotation(newRotation);
        setTranslate({ x: 0, y: 0 }); 

        if (imgRef.current) {
            updateBaseScale(imgRef.current.naturalWidth, imgRef.current.naturalHeight, newRotation);
        } else if (videoRef.current) {
            updateBaseScale(videoRef.current.videoWidth, videoRef.current.videoHeight, newRotation);
        } else {
             setScale(1);
        }
    };

    const handleCopyLink = async () => {
        const copied = await copyTextToClipboard(activeImage.url);
        if (copied) {
            if (onToast) onToast('链接已复制');
            else alert('链接已复制');
        } else if (onToast) {
            onToast('复制失败');
        }
    };

    // --- Gesture Logic ---

    const handleTouchStart = (e: React.TouchEvent) => {
        setIsGesturing(true);
        if (e.touches.length === 2) {
            if (isVideo) return;
            wasPinching.current = true;
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            startDistance.current = dist;
            startScale.current = stateRef.current.scale;
        } else if (e.touches.length === 1) {
            startTouch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            startTranslate.current = { x: stateRef.current.translate.x, y: stateRef.current.translate.y };
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (e.touches.length === 2 && startDistance.current) {
            if (isVideo) return;
            e.preventDefault(); 
            wasPinching.current = true;
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const newScale = startScale.current * (dist / startDistance.current);
            setScale(Math.max(0.5, Math.min(newScale, 10))); 
        } else if (e.touches.length === 1 && startTouch.current) {
            const dx = e.touches[0].clientX - startTouch.current.x;
            const dy = e.touches[0].clientY - startTouch.current.y;
            if (!isVideo && stateRef.current.scale > baseScaleRef.current * 1.1) {
                e.preventDefault();
                const currentScale = stateRef.current.scale;
                setTranslate({
                    x: startTranslate.current.x + dx / currentScale, 
                    y: startTranslate.current.y + dy / currentScale
                });
            }
        }
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (e.touches.length === 0) setIsGesturing(false);
        if (wasPinching.current) {
            if (e.touches.length === 0) {
                wasPinching.current = false;
                startDistance.current = null;
                if (stateRef.current.scale < baseScaleRef.current) {
                    setScale(baseScaleRef.current);
                }
            }
            return;
        }

        const now = Date.now();
        if (!isVideo && e.changedTouches.length === 1 && now - lastTap.current < 300) {
            const bs = baseScaleRef.current;
            if (stateRef.current.scale > bs * 1.1) {
                setScale(bs);
                setTranslate({ x: 0, y: 0 });
            } else {
                setScale(bs * 2.5);
            }
            lastTap.current = 0;
            return;
        } 
        
        if (e.changedTouches.length === 1) {
            lastTap.current = now;
        }

        const isAtBaseScale = isVideo || stateRef.current.scale <= baseScaleRef.current * 1.1;
        if (isAtBaseScale && startTouch.current && e.changedTouches.length > 0) {
            const dx = e.changedTouches[0].clientX - startTouch.current.x;
            const dy = e.changedTouches[0].clientY - startTouch.current.y;
            if (Math.abs(dx) > 50 && Math.abs(dy) < 60) {
                if (dx > 0) handlePrev();
                else handleNext();
            }
        }

        if (e.touches.length === 0) {
             startDistance.current = null;
             startTouch.current = null;
             if (stateRef.current.scale < baseScaleRef.current) setScale(baseScaleRef.current);
        }
    };
    
    // --- Render ---

    const formatDateTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div
            className="fixed inset-0 bg-black z-[100] flex flex-col items-center justify-center overflow-hidden touch-none"
            onClick={() => setShowControls(!showControls)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
             <style>{`
                .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
            `}</style>

            <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                <div 
                    className={`w-full h-full flex items-center justify-center will-change-transform ${isGesturing ? 'transition-none' : 'transition-transform duration-200 ease-out'}`}
                    style={{
                        transform: `scale(${scale}) translate(${translate.x}px, ${translate.y}px) rotate(${rotation}deg)`,
                    }}
                >
                    {resolveMediaType(activeImage) === 'video' ? (
                        <video
                            ref={videoRef}
                            key={activeImage.id}
                            src={activeImage.url}
                            onLoadedMetadata={handleVideoLoadedMetadata}
                            className="max-w-full max-h-full object-contain animate-fade-in shadow-2xl bg-black"
                            controls
                            playsInline
                            preload="metadata"
                        />
                    ) : (
                        <img
                            ref={imgRef}
                            key={activeImage.id}
                            src={activeImage.url}
                            alt={activeImage.title}
                            onLoad={handleImageLoad}
                            className="max-w-full max-h-full object-contain animate-fade-in shadow-2xl"
                            draggable={false}
                            decoding="async"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                    )}
                </div>
            </div>

            <div 
                className={`absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-black/70 to-transparent transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            >
                <div className="flex items-center space-x-2">
                     <button
                        onClick={(e) => { e.stopPropagation(); onClose(); }}
                        className="p-2 text-white bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-colors"
                    >
                        <CloseIcon className="w-6 h-6" />
                    </button>
                    <div className="text-white font-medium drop-shadow-md px-3 py-1 bg-white/10 rounded-full backdrop-blur-md max-w-[150px] truncate hidden sm:block">
                        {albumName}
                    </div>                </div>

                <div className="flex items-center space-x-2">
                     <button
                        onClick={(e) => { e.stopPropagation(); handleCopyLink(); }}
                        className="p-2 text-white bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-colors"
                        title="复制媒体链接"
                    >
                        <LinkIcon className="w-6 h-6" />
                    </button>
                     <button
                        onClick={(e) => { e.stopPropagation(); handleRotate(); }}
                        className="p-2 text-white bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-colors"
                        title="旋转并适应屏幕"
                    >
                        <RotateIcon className="w-6 h-6" />
                    </button>
                </div>
            </div>

            <div 
                className={`absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white transition-all duration-300 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}
                onClick={(e) => e.stopPropagation()} 
            >
                <div className="max-w-4xl mx-auto">
                    <h3 className="text-lg font-semibold drop-shadow-md">{activeImage.title || '无标题'} {resolveMediaType(activeImage) === 'video' ? '· 视频' : ''}</h3>
                    {activeImage.description && <p className="mt-1 text-sm text-white/70">{activeImage.description}</p>}
                    <div className="mt-3 flex items-center space-x-3 text-xs text-white/50">
                        <span>{formatDateTime(activeImage.dateAdded)}</span>
                    </div>
                </div>
            </div>

            {scale <= baseScaleRef.current * 1.1 && (
                <>
                    {hasPrev && (
                        <button
                            className={`hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-opacity ${showControls ? 'opacity-100' : 'opacity-0'}`}
                            onClick={(e) => { e.stopPropagation(); handlePrev(); }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                    )}
                    {hasNext && (
                        <button
                            className={`hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-opacity ${showControls ? 'opacity-100' : 'opacity-0'}`}
                            onClick={(e) => { e.stopPropagation(); handleNext(); }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    )}
                </>
            )}
        </div>
    );
};

export default ImageViewer;
