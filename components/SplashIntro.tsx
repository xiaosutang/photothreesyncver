import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Album } from '../types';
import { STORAGE_KEYS, DEFAULT_INTRO_ENABLED, DEFAULT_INTRO_DURATION, getActiveIdentity } from './utils/backup';
import { loadAuth } from './utils/cloud';
import { consumeSkipSplash } from './utils/accounts';
import { useLocalStorage } from './hooks/useLocalStorage';

const LANDSCAPE_PHOTOS = [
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

const ROW_COUNT = 4;
const ITEMS_PER_ROW = 10;
const ROW_DURATIONS = [58, 72, 64, 80];
const ROW_HEIGHTS = [
  'h-28 sm:h-36',
  'h-36 sm:h-44',
  'h-24 sm:h-32',
  'h-32 sm:h-40',
];
const STAR_COLORS = ['#f7d58b', '#f2b8c6', '#a9d6e5', '#c9b8f0', '#b8e0c2', '#ffffff'];

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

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

const accountAlbumsKey = (userId: string): string =>
  `gallery-a-${userId.replace(/[^A-Za-z0-9_-]/g, '_')}-data`;

const readAccountImageUrls = (): string[] => {
  const auth = loadAuth();
  const identity = getActiveIdentity();
  if (!auth && identity.kind !== 'account') return [];
  try {
    const candidateKeys = new Set<string>([STORAGE_KEYS.albums]);
    if (auth?.user?.id) candidateKeys.add(accountAlbumsKey(auth.user.id));
    if (identity.kind === 'account' && identity.userId) candidateKeys.add(accountAlbumsKey(identity.userId));
    candidateKeys.add('gallery-data');
    for (const key of candidateKeys) {
      const urls = collectImageUrls(window.localStorage.getItem(key));
      if (urls.length > 0) return shuffle(urls).slice(0, 48);
    }
    return [];
  } catch {
    return [];
  }
};

const buildLandscapePool = (): string[] => {
  const curated = shuffle(LANDSCAPE_PHOTOS).slice(0, 28);
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const fresh = Array.from({ length: 12 }, (_, index) =>
    `https://picsum.photos/seed/reverie-${stamp}-${index}/640/420`
  );
  return [...curated, ...fresh];
};

const buildRows = (pool: string[]): string[][] => {
  if (pool.length === 0) return [];
  const total = ROW_COUNT * ITEMS_PER_ROW;
  const items = pool.length >= total
    ? pool.slice(0, total)
    : Array.from({ length: total }, (_, index) => pool[index % pool.length]);
  const rows: string[][] = [];
  for (let row = 0; row < ROW_COUNT; row += 1) {
    rows.push(items.slice(row * ITEMS_PER_ROW, (row + 1) * ITEMS_PER_ROW));
  }
  return rows;
};

const SplashCell: React.FC<{ url: string; index: number; className: string }> = ({ url, index, className }) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const starColor = STAR_COLORS[index % STAR_COLORS.length];

  return (
    <div className={`relative shrink-0 overflow-hidden rounded-2xl bg-white/[0.04] ${className}`}>
      <div className="absolute inset-0 flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          className="splash-star h-6 w-6 sm:h-7 sm:w-7"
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
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            status === 'loaded' ? 'splash-image opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};

const SplashIntro: React.FC = () => {
  const [enabled] = useLocalStorage<boolean>(STORAGE_KEYS.introEnabled, DEFAULT_INTRO_ENABLED);
  const [durationSetting] = useLocalStorage<number>(STORAGE_KEYS.introDuration, DEFAULT_INTRO_DURATION);
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const timersRef = useRef<number[]>([]);
  const initializedRef = useRef(false);

  const rows = useMemo(() => {
    if (!visible) return [];
    const accountUrls = readAccountImageUrls();
    const pool = accountUrls.length > 0 ? accountUrls : buildLandscapePool();
    return buildRows(pool);
  }, [visible]);

  const durationSeconds = useMemo(() => {
    const value = Number.isFinite(durationSetting) ? durationSetting : DEFAULT_INTRO_DURATION;
    return Math.min(8, Math.max(1, Math.round(value)));
  }, [durationSetting]);

  const finish = useCallback(() => {
    setLeaving(true);
    const timer = window.setTimeout(() => setVisible(false), 450);
    timersRef.current.push(timer);
  }, []);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (consumeSkipSplash()) return;
    if (!enabled) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setVisible(true);
  }, [enabled]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(finish, durationSeconds * 1000);
    timersRef.current.push(timer);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    const handleVisibility = () => setPaused(document.visibilityState === 'hidden');
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [visible, durationSeconds, finish]);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[300] overflow-hidden bg-[#08090b] text-white ${paused ? 'splash-paused' : ''} ${leaving ? 'splash-outro' : ''}`}
      onClick={finish}
      role="presentation"
    >
      <div className="absolute inset-0 flex flex-col justify-center gap-3 py-10">
        {rows.map((row, rowIndex) => {
          const direction = rowIndex % 2 === 0 ? 'splash-row-left' : 'splash-row-right';
          return (
            <div key={rowIndex} className="overflow-hidden" style={{ maskImage: 'linear-gradient(90deg, transparent, black 8%, black 92%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, black 8%, black 92%, transparent)' }}>
              <div
                className={`splash-row ${direction}`}
                style={{ ['--row-duration' as string]: `${ROW_DURATIONS[rowIndex % ROW_DURATIONS.length]}s` }}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex shrink-0 gap-3 pr-3" aria-hidden={copy === 1 ? true : undefined}>
                    {row.map((url, itemIndex) => (
                      <SplashCell
                        key={`${rowIndex}-${copy}-${itemIndex}-${url}`}
                        url={url}
                        index={itemIndex + rowIndex * 3}
                        className={`w-40 sm:w-56 ${ROW_HEIGHTS[rowIndex % ROW_HEIGHTS.length]}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-black/25 to-black/80" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <p className="text-[10px] font-medium uppercase tracking-[0.5em] text-white/55">Reverie</p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium tracking-[0.06em] text-white drop-shadow-[0_2px_24px_rgba(0,0,0,0.55)]">
          时光集
        </h1>
        <p className="mt-4 text-xs sm:text-sm tracking-[0.22em] text-white/70">珍藏每一刻</p>
      </div>

      <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-[11px] tracking-[0.2em] text-white/45">
        点击任意处进入
      </div>
    </div>
  );
};

export default SplashIntro;
