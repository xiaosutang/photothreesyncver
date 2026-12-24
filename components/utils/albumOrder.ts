import type { Album } from '../../types';

export const reorderAlbumByDrop = (albums: Album[], sourceId: string, targetId: string): Album[] => {
  if (sourceId === targetId) return albums;
  const fromIndex = albums.findIndex((album) => album.id === sourceId);
  const toIndex = albums.findIndex((album) => album.id === targetId);
  if (fromIndex < 0 || toIndex < 0) return albums;
  const insertIndex = fromIndex < toIndex ? toIndex - 1 : toIndex;
  const next = [...albums];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(insertIndex, 0, moved);
  return next;
};
