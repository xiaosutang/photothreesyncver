import React, { useEffect, useRef, useState } from 'react';
import { STORAGE_KEYS, DEFAULT_INTRO_ENABLED, DEFAULT_INTRO_DURATION, INTRO_DURATION_MIN, INTRO_DURATION_MAX } from './utils/backup';
import { consumeSkipSplash } from './utils/accounts';
import { useLocalStorage } from './hooks/useLocalStorage';
import PhotoShowOverlay from './PhotoShowOverlay';

const SplashIntro: React.FC = () => {
  const [enabled] = useLocalStorage<boolean>(STORAGE_KEYS.introEnabled, DEFAULT_INTRO_ENABLED);
  const [durationSetting] = useLocalStorage<number>(STORAGE_KEYS.introDuration, DEFAULT_INTRO_DURATION);
  const [visible, setVisible] = useState(false);
  const initializedRef = useRef(false);

  const durationSeconds = Math.min(
    INTRO_DURATION_MAX,
    Math.max(INTRO_DURATION_MIN, Math.round(Number.isFinite(durationSetting) ? durationSetting : DEFAULT_INTRO_DURATION))
  );

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (consumeSkipSplash()) return;
    if (!enabled) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setVisible(true);
  }, [enabled]);

  if (!visible) return null;

  return (
    <PhotoShowOverlay
      mode="splash"
      durationSeconds={durationSeconds}
      photoCount={48}
      showTitle
      onClose={() => setVisible(false)}
    />
  );
};

export default SplashIntro;
