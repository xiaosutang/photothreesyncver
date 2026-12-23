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
  height: string;
  width: string;
  duration: number;
  direction: 'left' | 'right';
  back: boolean;
}

const ROW_CONFIGS: RowConfig[] = [
  { height: 'h-20 sm:h-32', width: 'w-32 sm:w-52', duration: 96, direction: 'right', back: true },
  { height: 'h-24 sm:h-44', width: 'w-36 sm:w-64', duration: 68, direction: 'left', back: false },
  { height: 'h-20 sm:h-36', width: 'w-32 sm:w-52', duration: 108, direction: 'right', back: true },
  { height: 'h-28 sm:h-48', width: 'w-40 sm:w-64', duration: 60, direction: 'left', back: false },
  { height: 'h-20 sm:h-32', width: 'w-32 sm:w-52', duration: 116, direction: 'left', back: true },
  { height: 'h-24 sm:h-40', width: 'w-36 sm:w-60', duration: 76, direction: 'right', back: false },
];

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

const buildRows = (pool: string[]): BuiltRow[] => {
  if (pool.length === 0) return [];
  const rowCount = Math.min(ROW_CONFIGS.length, Math.max(1, pool.length));
  const buckets: string[][] = Array.from({ length: rowCount }, () => []);
  pool.forEach((url, index) => buckets[index % rowCount].push(url));

  return buckets.map((bucket, rowIndex) => {
    const config = ROW_CONFIGS[rowIndex % ROW_CONFIGS.length];
    const repeatCount = Math.max(bucket.length, config.back ? 10 : 8);
    const items = Array.from({ length: repeatCount }, (_, index) => bucket[index % bucket.length]);
    return { items, config, rowIndex };
  });
};

const PhotoShowCell: React.FC<{
  url: string;
  index: number;
  widthClass: string;
  heightClass: string;
  eager: boolean;
}> = ({ url, index, widthClass, heightClass, eager }) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const starColor = STAR_COLORS[index % STAR_COLORS.length];

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] shadow-[0_14px_34px_-18px_rgba(0,0,0,0.9)] sm:rounded-2xl ${widthClass} ${heightClass}`}>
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
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const leavingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const duration = durationSeconds === null
    ? null
    : Math.max(1, Math.round(durationSeconds));
  const targetCount = Math.max(1, Math.round(photoCount));

  const rows = useMemo(() => {
    const libraryUrls = readLibraryImageUrls(mode === 'splash');
    const pool = libraryUrls.length > 0
      ? shuffle(libraryUrls).slice(0, targetCount)
      : buildLandscapePool(targetCount);
    return buildRows(pool);
  }, [mode, targetCount]);

  const particles = useMemo(() => Array.from({ length: 26 }, (_, index) => ({
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
    size: 2 + Math.random() * 4.5,
    delay: `${Math.random() * 6}s`,
    duration: `${2.8 + Math.random() * 3.4}s`,
    color: STAR_COLORS[index % STAR_COLORS.length],
    opacity: 0.25 + Math.random() * 0.5,
  })), []);

  const requestClose = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    closeTimerRef.current = window.setTimeout(onClose, 450);
  }, [onClose]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setPaused(document.visibilityState === 'hidden');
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
    if (duration === null) return;
    let timer: number | null = null;
    let remaining = duration * 1000;
    let startedAt = Date.now();

    const schedule = () => {
      startedAt = Date.now();
      timer = window.setTimeout(requestClose, remaining);
    };

    const handleVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      setPaused(hidden);
      if (hidden) {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        remaining = Math.max(0, remaining - (Date.now() - startedAt));
      } else if (timer === null) {
        if (remaining <= 0) requestClose();
        else schedule();
      }
    };

    schedule();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [duration, requestClose]);

  return (
    <div
      className={`fixed inset-0 z-[300] overflow-hidden bg-[#07080a] text-white ${paused ? 'photo-show-paused' : ''} ${leaving ? 'photo-show-outro' : ''}`}
      onClick={mode === 'splash' ? requestClose : undefined}
      role={mode === 'appreciate' ? 'dialog' : 'presentation'}
      aria-modal={mode === 'appreciate' ? true : undefined}
      aria-label={mode === 'appreciate' ? '沉浸欣赏' : undefined}
    >
      <div className="absolute inset-0 flex flex-col justify-center gap-2.5 py-10 sm:gap-3">
        {rows.map(({ items, config, rowIndex }) => {
          const directionClass = config.direction === 'left' ? 'photo-show-row-left' : 'photo-show-row-right';
          return (
            <div
              key={rowIndex}
              className="overflow-hidden"
              style={{
                maskImage: 'linear-gradient(90deg, transparent, black 7%, black 93%, transparent)',
                WebkitMaskImage: 'linear-gradient(90deg, transparent, black 7%, black 93%, transparent)',
              }}
            >
              <div
                className={`photo-show-row ${directionClass} ${config.back ? 'photo-show-row-back' : ''}`}
                style={{ ['--row-duration' as string]: `${config.duration}s` }}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex shrink-0 gap-2.5 pr-2.5 sm:gap-3 sm:pr-3" aria-hidden={copy === 1 ? true : undefined}>
                    {items.map((url, itemIndex) => (
                      <PhotoShowCell
                        key={`${rowIndex}-${copy}-${itemIndex}-${url}`}
                        url={url}
                        index={itemIndex + rowIndex * 3}
                        widthClass={config.width}
                        heightClass={config.height}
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

      <div className="photo-show-vignette pointer-events-none absolute inset-0" />
      <div className="photo-show-grain pointer-events-none absolute inset-0" />

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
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

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          requestClose();
        }}
        className="photo-show-close flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/25 text-white/75 backdrop-blur-md transition-colors hover:bg-black/45 hover:text-white"
        aria-label="退出全屏"
      >
        <CloseIcon className="h-5 w-5" />
      </button>

      {showTitle ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="photo-show-reveal text-[10px] font-medium uppercase tracking-[0.62em] text-white/55 sm:text-[11px]" style={{ animationDelay: '120ms' }}>
            Reverie
          </p>
          <div className="photo-show-reveal mt-5 flex items-center gap-3" style={{ animationDelay: '220ms' }}>
            <span className="h-px w-10 bg-white/30 sm:w-14" />
            <svg viewBox="0 0 24 24" className="h-3 w-3 text-white/75" fill="currentColor" aria-hidden="true">
              <path d="M12 1.6l2.6 7.1 7.1 2.6-7.1 2.6L12 21l-2.6-7.1-7.1-2.6 7.1-2.6L12 1.6z" />
            </svg>
            <span className="h-px w-10 bg-white/30 sm:w-14" />
          </div>
          <h1
            className="photo-show-reveal mt-4 font-display text-5xl font-medium tracking-[0.08em] text-white drop-shadow-[0_6px_40px_rgba(0,0,0,0.65)] sm:text-7xl lg:text-8xl"
            style={{ animationDelay: '320ms' }}
          >
            时光集
          </h1>
          <p className="photo-show-reveal mt-5 text-[11px] tracking-[0.42em] text-white/65 sm:text-xs" style={{ animationDelay: '460ms' }}>
            珍藏每一刻
          </p>
        </div>
      ) : (
        <div className="pointer-events-none absolute left-5 top-[calc(1.5rem+var(--safe-top))] flex items-center gap-2 text-white/50 sm:left-8 sm:top-[calc(2.25rem+var(--safe-top))]">
          <span className="font-display text-sm tracking-[0.2em]">时光集</span>
          <span className="h-1 w-1 rounded-full bg-white/40" />
          <span className="text-[10px] uppercase tracking-[0.3em]">Reverie</span>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-6 pb-[calc(1.75rem+var(--safe-bottom))] sm:px-10">
        {duration !== null && (
          <div className="mx-auto mb-4 h-[2px] w-full max-w-md overflow-hidden rounded-full bg-white/15">
            <div
              className="photo-show-progress h-full rounded-full bg-white/85"
              style={{ animationDuration: `${duration}s` }}
            />
          </div>
        )}
        <p className="text-center text-[10px] uppercase tracking-[0.32em] text-white/40">
          {mode === 'splash'
            ? '点击任意处跳过'
            : (duration === null ? '按 Esc 或右上角退出' : `${duration} 秒后自动退出 · Esc 可提前退出`)}
        </p>
      </div>
    </div>
  );
};

export default PhotoShowOverlay;
