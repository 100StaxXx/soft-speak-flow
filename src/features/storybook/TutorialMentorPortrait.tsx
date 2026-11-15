import { useState } from 'react';
import { resolveMentorSlugAlias } from '@/lib/mentorRoster';
import './tutorialMentorPortrait.css';

/** Bundled alpha artwork keeps this guide present even before the network loads. */
export function TutorialMentorPortrait({ slug }: { slug?: string | null }) {
  const resolved = resolveMentorSlugAlias(slug) ?? 'sage';
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div aria-hidden="true" className="tutorial-mentor-portrait" data-mentor={resolved}>
      <img
        src={`/tutorial-mentors/${resolved}.png`}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
