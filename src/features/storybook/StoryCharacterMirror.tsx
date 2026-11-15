import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { CompanionHabitatVideo } from '@/components/companion/CompanionHabitatVideo';

/** A shared, silent mirror scene. The photo stays local until Create preview. */
export function StoryCharacterMirror({ photo }: { photo?: string }) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(document.visibilityState !== 'hidden');
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return <div className="relative mx-auto w-[210px] max-w-[70%] overflow-hidden rounded-[2rem]" style={{ aspectRatio: '3 / 4' }} data-testid="story-character-mirror">
    <CompanionHabitatVideo stage={0} src="/onboarding-cinema/story-mirror.mp4"
      poster="/onboarding-cinema/story-mirror.webp" active={visible && !reducedMotion} />
    {photo && <img src={photo} alt="Selected photo preview" className="absolute object-cover"
      style={{ left: '26%', top: '18%', width: '48%', height: '65%', borderRadius: '50%', objectPosition: '50% 35%' }} />}
  </div>;
}
