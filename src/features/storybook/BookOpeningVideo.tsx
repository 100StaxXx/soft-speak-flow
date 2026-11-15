import { useEffect, useRef, useState } from 'react';
import { videoFrameHasAlpha } from '@/shared/companionForegroundVideo';
import './bookOpening.css';

export const BOOK_OPENING_POSTER = '/storybook-motion/book-opening-alpha-v3.webp';

/** Smooth device-rendered light stays separate from compressed video edges. */
export function BookOpeningAtmosphere({ playing = false }: { playing?: boolean }) {
  return <div className="storybook-opening-atmosphere" data-playing={playing} aria-hidden="true">
    <div className="storybook-opening-halo" />
    <div className="storybook-opening-light" />
    {[0, 1, 2, 3, 4, 5].map(index => <span key={index} className={`storybook-opening-mote storybook-opening-mote-${index}`} />)}
  </div>;
}

/** Keep the transparent poster visible until an alpha-aware decoded frame is ready. */
export function BookOpeningVideo({ onFinish }: { onFinish: () => void }) {
  const [format, setFormat] = useState<'mov' | 'webm'>('mov');
  const [presented, setPresented] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let disposed = false;
    let pendingFrame: number | undefined;
    setPresented(false);
    const fallback = () => {
      if (disposed) return;
      disposed = true;
      setPresented(false);
      if (format === 'mov') setFormat('webm');
      else onFinish();
    };
    const accept = () => {
      if (disposed) return;
      pendingFrame = undefined;
      if (videoFrameHasAlpha(video)) setPresented(true);
      else fallback();
    };
    const playing = () => {
      if (disposed || pendingFrame !== undefined) return;
      if (video.requestVideoFrameCallback) pendingFrame = video.requestVideoFrameCallback(accept);
      else accept();
    };
    video.addEventListener('playing', playing);
    video.addEventListener('error', fallback);
    void video.play()?.catch((error: DOMException) => {
      if (disposed) return;
      if (error.name === 'NotSupportedError') fallback();
      else onFinish();
    });
    return () => {
      disposed = true;
      video.removeEventListener('playing', playing);
      video.removeEventListener('error', fallback);
      if (pendingFrame !== undefined) video.cancelVideoFrameCallback?.(pendingFrame);
      video.pause();
    };
  }, [format, onFinish]);
  return <>
    <BookOpeningAtmosphere playing={presented} />
    <img src={BOOK_OPENING_POSTER} alt="" className="storybook-opening-media absolute inset-0 h-full w-full object-contain" style={{ opacity: presented ? 0 : 1 }} />
    <video key={format} ref={ref} aria-label="A magical hardcover book opening"
      className="storybook-opening-media absolute inset-0 h-full w-full object-contain" style={{ opacity: presented ? 1 : 0 }}
      src={`/storybook-motion/book-opening-alpha-v3.${format}`} muted playsInline preload="auto"
      disablePictureInPicture onEnded={onFinish} />
  </>;
}
