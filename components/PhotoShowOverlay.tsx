import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Album } from '../types';
import { STORAGE_KEYS, getActiveIdentity } from './utils/backup';
import { loadAuth } from './utils/cloud';
import { CloseIcon } from './icons/CloseIcon';

export interface PhotoShowOverlayProps {
  mode: 'splash' | 'appreciate';
  durationSeconds: number | null;
  photoCount: number;
  showTitle: boolean;
  onClose: () => void;
}

const CURATED_LANDSCAPES = [
  'photo-1506905925346-21bda4d32df4',
  'photo-1470071459604-3b5ec3a7fe05',
  'photo-1441974231531-c6227db76b6e',
  'photo-1501785888041-af3ef285b470',
  'photo-1472214103451-9374bd1c798e',
  'photo-1500530855697-b586d89ba3ee',
  'photo-1469474968028-56623f02e42e',
  'photo-1447752875215-b2761acb3c5d',
  'photo-1507525428034-b723cf961d3e',
  'photo-1519681393784-d120267933ba',
  'photo-1500534314209-a25ddb2bd429',
  'photo-1433086966358-54859d0ed716',
  'photo-1439066615861-d1af74d74000',
  'photo-1475924156734-496f6cac6ec1',
  'photo-1502082553048-f009c37129b9',
  'photo-1505765050516-f72dcac9c60e',
  'photo-1465146344425-f00d5f5c8f07',
  'photo-1501854140801-50d01698950b',
  'photo-1493246507139-91e8fad9978e',
  'photo-1500534623283-312aade485b7',
  'photo-1511497584788-876760111969',
  'photo-1426604966848-d7adac402bff',
  'photo-1444927714506-8492d94b4e3d',
  'photo-1504198453319-5ce911bafcde',
  'photo-1506744038136-46273834b3fb',
  'photo-1464822759023-fed622ff2c3b',
  'photo-1482938289607-e9573fc25ebb',
  'photo-1470770841072-f978cf4d019e',
  'photo-1454496522488-7a8e488e8606',
  'photo-1497436072909-f5e4be1713c0',
  'photo-1476514525535-07fb3b4ae5f1',
  'photo-1519904981063-b0cf448d479e',
  'photo-1483728642387-6c3bdd6c93e5',
  'photo-1464278533981-50106e6176b1',
  'photo-1472396961693-142e6e269027',
  'photo-1465101162946-4377e57745c3',
  'photo-1509316785289-025f5b846b35',
  'photo-1518837695005-2083093ee35b',
  'photo-1470252649378-9c29740c9fa8',
  'photo-1494548162494-384bba4ab999',
  'photo-1490750967868-88aa4486c946',
  'photo-1444703686981-a3abbc4d4fe3',
  'photo-1473448912268-2022ce9509d8',
  'photo-1494500764479-0c8f2919a3d8',
  'photo-1520962922320-2038eebab146',
  'photo-1494783367193-149034c05e8f',
].map((id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=70`);

const STAR_COLORS = ['#f7d58b', '#f2b8c6', '#a9d6e5', '#c9b8f0', '#b8e0c2', '#ffffff'];

interface RowConfig {
  width: string;
  wideWidth: string;
  duration: number;
  direction: 'left' | 'right';
  blur: number;
  opacity: number;
}

const MOBILE_ROWS: RowConfig[] = [
  { width: 'w-32', wideWidth: 'w-44', duration: 96, direction: 'left', blur: 2.5, opacity: 0.42 },
  { width: 'w-36', wideWidth: 'w-48', duration: 110, direction: 'right', blur: 2, opacity: 0.38 },
  { width: 'w-28', wideWidth: 'w-40', duration: 102, direction: 'left', blur: 3, opacity: 0.34 },
  { width: 'w-36', wideWidth: 'w-52', duration: 118, direction: 'right', blur: 2.5, opacity: 0.42 },
];

const DESKTOP_ROWS: RowConfig[] = [
  { width: 'w-44', wideWidth: 'w-64', duration: 104, direction: 'right', blur: 3, opacity: 0.4 },
  { width: 'w-52', wideWidth: 'w-72', duration: 84, direction: 'left', blur: 2.5, opacity: 0.36 },
  { width: 'w-40', wideWidth: 'w-60', duration: 118, direction: 'right', blur: 3.5, opacity: 0.34 },
  { width: 'w-56', wideWidth: 'w-72', duration: 78, direction: 'left', blur: 2.5, opacity: 0.38 },
  { width: 'w-44', wideWidth: 'w-64', duration: 126, direction: 'left', blur: 3, opacity: 0.34 },
  { width: 'w-52', wideWidth: 'w-72', duration: 88, direction: 'right', blur: 2.5, opacity: 0.4 },
];

const useIsMobile = (): boolean => {
  const [mobile, setMobile] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(max-width: 639px)');
    const handleChange = () => setMobile(query.matches);
    handleChange();
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return mobile;
};

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const accountAlbumsKey = (userId: string): string =>
  `gallery-a-${userId.replace(/[^A-Za-z0-9_-]/g, '_')}-data`;

const collectImageUrls = (raw: string | null): string[] => {
  if (!raw) return [];
  try {
    const albums = JSON.parse(raw) as Album[];
    if (!Array.isArray(albums)) return [];
    const urls: string[] = [];
    albums.forEach((album) => {
      if (!album || !Array.isArray(album.images)) return;
      album.images.forEach((image) => {
        if (!image || typeof image.url !== 'string' || !image.url.trim()) return;
        if (image.mediaType === 'video') return;
        if (/\.(mp4|webm|mov|m3u8)(\?|$)/i.test(image.url)) return;
        urls.push(image.url);
      });
    });
    return Array.from(new Set(urls));
  } catch {
    return [];
  }
};

const readLibraryImageUrls = (requireAccount: boolean): string[] => {
  const auth = loadAuth();
  const identity = getActiveIdentity();
  const isAccount = identity.kind === 'account' || !!auth;
  if (requireAccount && !isAccount) return [];

  const candidateKeys = new Set<string>();
  if (isAccount) {
    if (auth?.user?.id) candidateKeys.add(accountAlbumsKey(auth.user.id));
    if (identity.kind === 'account' && identity.userId) candidateKeys.add(accountAlbumsKey(identity.userId));
  }
  candidateKeys.add(STORAGE_KEYS.albums);
  candidateKeys.add('gallery-data');

  for (const key of candidateKeys) {
    const urls = collectImageUrls(window.localStorage.getItem(key));
    if (urls.length > 0) return urls;
  }
  return [];
};

const buildLandscapePool = (count: number): string[] => {
  const curatedCount = Math.min(CURATED_LANDSCAPES.length, Math.max(1, Math.ceil(count / 2)));
  const curated = shuffle(CURATED_LANDSCAPES).slice(0, curatedCount);
  const remaining = Math.max(0, count - curated.length);
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const fresh = Array.from(
    { length: remaining },
    (_, index) => `https://picsum.photos/seed/reverie-${stamp}-${index}/640/420`
  );
  return shuffle([...curated, ...fresh]);
};

interface BuiltRow {
  items: string[];
  config: RowConfig;
  rowIndex: number;
}

const buildRows = (pool: string[], configs: RowConfig[], minRepeat: number): BuiltRow[] => {
  if (pool.length === 0) return [];
  const rowCount = configs.length;
  const buckets: string[][] = Array.from({ length: rowCount }, () => []);
  pool.forEach((url, index) => buckets[index % rowCount].push(url));
  buckets.forEach((bucket, index) => {
    if (bucket.length === 0) bucket.push(pool[index % pool.length]);
  });

  return buckets.map((bucket, rowIndex) => {
    const config = configs[rowIndex % configs.length];
    const repeatCount = Math.max(bucket.length, minRepeat);
    const items = Array.from({ length: repeatCount }, (_, index) => bucket[index % bucket.length]);
    return { items, config, rowIndex };
  });
};

const PhotoShowCell: React.FC<{
  url: string;
  index: number;
  widthClass: string;
  eager: boolean;
}> = ({ url, index, widthClass, eager }) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const starColor = STAR_COLORS[index % STAR_COLORS.length];

  return (
    <div className={`relative h-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] shadow-[0_14px_34px_-18px_rgba(0,0,0,0.9)] sm:rounded-2xl ${widthClass}`}>
      <div className="absolute inset-0 flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          className="photo-show-star h-6 w-6 sm:h-7 sm:w-7"
          style={{ color: starColor, animationDelay: `${(index % 7) * 0.22}s` }}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 1.6l2.6 7.1 7.1 2.6-7.1 2.6L12 21l-2.6-7.1-7.1-2.6 7.1-2.6L12 1.6z" />
        </svg>
      </div>
      {status !== 'error' && (
        <img
          src={url}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            status === 'loaded' ? 'photo-show-image opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};

const PhotoShowOverlay: React.FC<PhotoShowOverlayProps> = ({
  mode,
  durationSeconds,
  photoCount,
  showTitle,
  onClose,
}) => {
  const isMobile = useIsMobile();
  const [leaving, setLeaving] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [slideToken, setSlideToken] = useState(0);
  const leavingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const controlsTimerRef = useRef<number | null>(null);
  const activeIndexRef = useRef(0);
  const remainingRef = useRef<number | null>(null);
  const lastDurationRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const duration = durationSeconds === null
    ? null
    : Math.max(1, Math.round(durationSeconds));
  const targetCount = Math.max(1, Math.round(photoCount));
  const active = !hidden && !userPaused;

  const pool = useMemo(() => {
    const libraryUrls = readLibraryImageUrls(mode === 'splash');
    return libraryUrls.length > 0
      ? shuffle(libraryUrls).slice(0, targetCount)
      : buildLandscapePool(targetCount);
  }, [mode, targetCount]);

  const rows = useMemo(() => {
    const configs = isMobile ? MOBILE_ROWS : DESKTOP_ROWS;
    return buildRows(pool, configs, isMobile ? 8 : 10);
  }, [pool, isMobile]);

  const particles = useMemo(() => Array.from({ length: 24 }, (_, index) => ({
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
    size: 2 + Math.random() * 4.5,
    delay: `${Math.random() * 6}s`,
    duration: `${2.8 + Math.random() * 3.4}s`,
    color: STAR_COLORS[index % STAR_COLORS.length],
    opacity: 0.22 + Math.random() * 0.45,
  })), []);

  const requestClose = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    closeTimerRef.current = window.setTimeout(onClose, 450);
  }, [onClose]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (controlsTimerRef.current !== null) window.clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = window.setTimeout(() => setControlsVisible(false), 2600);
  }, []);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    if (controlsTimerRef.current !== null) window.clearTimeout(controlsTimerRef.current);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setHidden(document.visibilityState === 'hidden');
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [requestClose]);

  useEffect(() => {
    showControls();
    const handleActivity = () => showControls();
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, [showControls]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (!active || pool.length <= 1) return;
    const interval = window.setInterval(() => {
      const previous = activeIndexRef.current;
      const next = (previous + 1) % pool.length;
      activeIndexRef.current = next;
      setPreviousIndex(previous);
      setActiveIndex(next);
      setSlideToken((token) => token + 1);
    }, 4800);
    return () => window.clearInterval(interval);
  }, [active, pool.length]);

  useEffect(() => {
    if (duration === null) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      remainingRef.current = null;
      lastDurationRef.current = null;
      startedAtRef.current = 0;
      return;
    }

    if (lastDurationRef.current !== duration || remainingRef.current === null) {
      remainingRef.current = duration * 1000;
      lastDurationRef.current = duration;
      startedAtRef.current = 0;
    }

    if (active) {
      startedAtRef.current = Date.now();
      timerRef.current = window.setTimeout(requestClose, Math.max(0, remainingRef.current));
    } else if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (startedAtRef.current > 0) {
        remainingRef.current = Math.max(0, (remainingRef.current ?? 0) - (Date.now() - startedAtRef.current));
        startedAtRef.current = 0;
      }
    };
  }, [active, duration, requestClose]);

  const currentUrl = pool[activeIndex] || pool[0];
  const previousUrl = previousIndex !== null ? pool[previousIndex] : null;

  return (
    <div
      className={`photo-show-root fixed inset-0 z-[300] h-screen h-[100dvh] w-screen overflow-hidden bg-[#07080a] text-white ${active ? '' : 'photo-show-paused'} ${leaving ? 'photo-show-outro' : ''}`}
      onClick={mode === 'splash' ? requestClose : () => setUserPaused((paused) => !paused)}
      role={mode === 'appreciate' ? 'dialog' : 'presentation'}
      aria-modal={mode === 'appreciate' ? true : undefined}
      aria-label={mode === 'appreciate' ? '沉浸欣赏' : undefined}
    >
      <div className="absolute inset-0 z-0 flex flex-col gap-2 py-2 sm:gap-3 sm:py-3">
        {rows.map(({ items, config, rowIndex }) => {
          const directionClass = config.direction === 'left' ? 'photo-show-row-left' : 'photo-show-row-right';
          return (
            <div
              key={rowIndex}
              className="min-h-0 flex-1 overflow-hidden"
              style={{
                maskImage: 'linear-gradient(90deg, transparent, black 7%, black 93%, transparent)',
                WebkitMaskImage: 'linear-gradient(90deg, transparent, black 7%, black 93%, transparent)',
              }}
            >
              <div
                className={`photo-show-row ${directionClass}`}
                style={{
                  ['--row-duration' as string]: `${config.duration}s`,
                  opacity: config.opacity,
                  filter: `blur(${config.blur}px) brightness(0.62) saturate(0.85)`,
                }}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex h-full shrink-0 gap-2.5 pr-2.5 sm:gap-3 sm:pr-3" aria-hidden={copy === 1 ? true : undefined}>
                    {items.map((url, itemIndex) => (
                      <PhotoShowCell
                        key={`${rowIndex}-${copy}-${itemIndex}-${url}`}
                        url={url}
                        index={itemIndex + rowIndex * 3}
                        widthClass={itemIndex % 5 === 2 ? config.wideWidth : config.width}
                        eager={rowIndex < 2 && copy === 0 && itemIndex < 4}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="photo-show-vignette pointer-events-none absolute inset-0 z-10" />
      <div className="photo-show-grain pointer-events-none absolute inset-0 z-10" />

      <div className="pointer-events-none absolute inset-0 z-[12] overflow-hidden">
        {particles.map((particle, index) => (
          <svg
            key={index}
            viewBox="0 0 24 24"
            className="photo-show-particle"
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              color: particle.color,
              opacity: particle.opacity,
              animationDelay: particle.delay,
              ['--particle-duration' as string]: particle.duration,
            }}
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 1.6l2.6 7.1 7.1 2.6-7.1 2.6L12 21l-2.6-7.1-7.1-2.6 7.1-2.6L12 1.6z" />
          </svg>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 sm:px-10">
        <div className="relative w-full max-w-[min(94vw,1060px)]">
          <div className="relative h-[54dvh] w-full overflow-hidden rounded-[22px] border border-white/15 bg-[#0a0b0d] shadow-[0_36px_90px_-32px_rgba(0,0,0,0.95)] sm:h-[64dvh] sm:rounded-[28px]">
            {previousUrl && (
              <div key={`prev-${previousIndex}-${slideToken}`} className="absolute inset-0">
                <img src={previousUrl} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl" aria-hidden="true" />
                <img src={previousUrl} alt="" className="relative h-full w-full object-contain" />
              </div>
            )}
            <div key={`cur-${activeIndex}-${slideToken}`} className="photo-show-main-slide absolute inset-0">
              <img src={currentUrl} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl" aria-hidden="true" />
              <img src={currentUrl} alt="" className="photo-show-kenburns relative h-full w-full object-contain" />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-black/25" />

            {showTitle && (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <p className="photo-show-reveal text-[10px] font-medium uppercase tracking-[0.62em] text-white/60 sm:text-[11px]" style={{ animationDelay: '120ms' }}>
                  Reverie
                </p>
                <div className="photo-show-reveal mt-4 flex items-center gap-3 sm:mt-5" style={{ animationDelay: '220ms' }}>
                  <span className="h-px w-9 bg-white/35 sm:w-14" />
                  <svg viewBox="0 0 24 24" className="h-3 w-3 text-white/80" fill="currentColor" aria-hidden="true">
                    <path d="M12 1.6l2.6 7.1 7.1 2.6-7.1 2.6L12 21l-2.6-7.1-7.1-2.6 7.1-2.6L12 1.6z" />
                  </svg>
                  <span className="h-px w-9 bg-white/35 sm:w-14" />
                </div>
                <h1
                  className="photo-show-reveal mt-4 font-display text-4xl font-medium tracking-[0.08em] text-white drop-shadow-[0_6px_40px_rgba(0,0,0,0.7)] sm:text-6xl lg:text-7xl"
                  style={{ animationDelay: '320ms' }}
                >
                  时光集
                </h1>
                <p className="photo-show-reveal mt-4 text-[11px] tracking-[0.42em] text-white/70 sm:mt-5 sm:text-xs" style={{ animationDelay: '460ms' }}>
                  珍藏每一刻
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {!showTitle && !userPaused && (
        <div className="pointer-events-none absolute left-5 top-[calc(1.5rem+var(--safe-top))] z-30 flex items-center gap-2 text-white/55 sm:left-8 sm:top-[calc(2.25rem+var(--safe-top))]">
          <span className="font-display text-sm font-medium tracking-[0.2em]">时光集</span>
          <span className="h-1 w-1 rounded-full bg-white/40" />
          <span className="text-[10px] uppercase tracking-[0.3em]">Reverie</span>
        </div>
      )}

      {userPaused && (
        <div className="pointer-events-none absolute left-5 top-[calc(1.25rem+var(--safe-top))] z-30 flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-3 text-white/80 backdrop-blur-md sm:left-8 sm:top-[calc(2rem+var(--safe-top))]">
          <span className="h-3 w-[3px] rounded-full bg-current" />
          <span className="h-3 w-[3px] rounded-full bg-current" />
          <span className="text-[10px] uppercase tracking-[0.25em]">Paused</span>
        </div>
      )}

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          requestClose();
        }}
        className={`photo-show-close flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/25 text-white/75 backdrop-blur-md transition-all duration-300 hover:bg-black/45 hover:text-white ${controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-label="退出全屏"
      >
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>
  );
};

export default PhotoShowOverlay;
