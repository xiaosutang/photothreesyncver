import React, { useEffect, useRef } from 'react';
import PhotoShowOverlay from './PhotoShowOverlay';

interface AppreciationOverlayProps {
  durationSeconds: number | null;
  photoCount: number;
  showTitle: boolean;
  onClose: () => void;
}

const AppreciationOverlay: React.FC<AppreciationOverlayProps> = ({ durationSeconds, photoCount, showTitle, onClose }) => {
  const enteredFullscreenRef = useRef(false);

  useEffect(() => {
    if (document.fullscreenElement) enteredFullscreenRef.current = true;
    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        enteredFullscreenRef.current = true;
      } else if (enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        onClose();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [onClose]);

  return (
    <PhotoShowOverlay
      mode="appreciate"
      durationSeconds={durationSeconds}
      photoCount={photoCount}
      showTitle={showTitle}
      onClose={onClose}
    />
  );
};

export default AppreciationOverlay;
