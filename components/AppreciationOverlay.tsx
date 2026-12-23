import React from 'react';
import PhotoShowOverlay from './PhotoShowOverlay';

interface AppreciationOverlayProps {
  durationSeconds: number | null;
  photoCount: number;
  showTitle: boolean;
  onClose: () => void;
}

const AppreciationOverlay: React.FC<AppreciationOverlayProps> = ({ durationSeconds, photoCount, showTitle, onClose }) => (
  <PhotoShowOverlay
    mode="appreciate"
    durationSeconds={durationSeconds}
    photoCount={photoCount}
    showTitle={showTitle}
    onClose={onClose}
  />
);

export default AppreciationOverlay;
