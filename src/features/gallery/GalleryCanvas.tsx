import { useEffect, useRef } from 'react';
import { createGallery, type GalleryHandle } from './createGallery';
import { galleryConfig, galleryResponsive } from '../../config/gallery';
import { GALLERY } from '../../config/images';

interface Props {
  className?: string;
  onReady?: (handle: GalleryHandle) => void;
}

/** React wrapper. Mounts once; never re-renders the WebGL scene through React. */
export function GalleryCanvas({ className, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = canvas.parentElement!;
    let handle: GalleryHandle | null = null;
    let cancelled = false;
    // Index labels are drawn to canvas: wait (bounded) for the mono font.
    Promise.race([document.fonts.load('500 34px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 1000))])
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        handle = createGallery(canvas, container, GALLERY, galleryConfig, galleryResponsive);
        readyRef.current?.(handle);
      });
    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
