import { cn } from '@/lib/utils';

interface AudioReactiveWaveformProps {
  isActive: boolean;
  audioLevel?: number;
  className?: string;
  barCount?: number;
}

// Read the capture owner's meter; never open a competing microphone stream for decoration.
export function AudioReactiveWaveform({ isActive, audioLevel = 0, className, barCount = 7 }: AudioReactiveWaveformProps) {
  const count = Math.max(1, Math.min(32, Math.floor(barCount)));
  const level = isActive && Number.isFinite(audioLevel) ? Math.max(0, Math.min(1, audioLevel)) : 0;
  return <div aria-hidden="true" className={cn("flex h-8 items-center justify-center gap-1", className)}>
    {Array.from({ length: count }, (_, index) => <span key={index}
      className="w-1 rounded-full bg-current transition-[height] duration-75 motion-reduce:transition-none"
      style={{ height: 4 + 26 * level * (0.4 + 0.6 * Math.sin(Math.PI * (index + 1) / (count + 1))) }}/>) }
  </div>;
}
