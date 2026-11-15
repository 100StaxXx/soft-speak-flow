import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const LOADING_PHRASES = [
  "Channeling wisdom...",
  "Consulting the stars...",
  "Gathering insights...",
  "Aligning thoughts...",
  "Seeking clarity...",
];

interface MentorResponseLoaderProps {
  mentorName: string;
}

export const MentorResponseLoader = ({ mentorName }: MentorResponseLoaderProps) => {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % LOADING_PHRASES.length);
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="guide-chat__speaker">{mentorName}</div>
      
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 py-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-[#efd58e]"
              animate={reducedMotion ? {} : { opacity: [0.35, 1, 0.35], y: [0, -3, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.18 }}
            />
          ))}
        </div>

        {/* Loading phrase */}
        <motion.span
          key={phraseIndex}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="text-sm text-muted-foreground italic"
        >
          {LOADING_PHRASES[phraseIndex]}
        </motion.span>
      </div>
    </div>
  );
};
