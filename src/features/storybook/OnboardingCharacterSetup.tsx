import { useState } from 'react';
import { CharacterClassSelection } from './CharacterClassSelection';
import { StoryCharacterSetup } from './StoryCharacterSetup';
import type { CharacterClassId } from '@/shared/characterClass';

export function OnboardingCharacterSetup({ initialClass, saveClass, onBack, onDone, initialConsent }: {
  initialClass?: CharacterClassId;
  saveClass: (id: CharacterClassId) => Promise<void>;
  onBack: () => void;
  onDone: () => void;
  initialConsent: boolean;
}) {
  const [selectedClass, setSelectedClass] = useState(initialClass);
  const [choosing, setChoosing] = useState(!initialClass);
  return choosing || !selectedClass
    ? <CharacterClassSelection initialClass={selectedClass} onBack={onBack} onChoose={async id => {
      await saveClass(id); setSelectedClass(id); setChoosing(false);
    }} />
    : <StoryCharacterSetup characterClass={selectedClass} initialConsent={initialConsent}
      onBack={() => setChoosing(true)} backLabel="Change class" onDone={onDone} />;
}
