import { memo, useId } from 'react';
import { interpolateSerpent, splitSerpentAtWrap, type SerpentPoint, type SerpentDirection } from './serpentGeometry';

export const SerpentAvatar = memo(({ previousSnake, snake, direction, interpolation, cellSize, gridSize }: {
  previousSnake: SerpentPoint[]; snake: SerpentPoint[]; direction: SerpentDirection; interpolation: number; cellSize: number; gridSize: number;
}) => {
  const id = useId().replace(/:/g, '');
  const points = interpolateSerpent(previousSnake, snake, interpolation, gridSize);
  const sections = splitSerpentAtWrap(points);
  const head = points[0];
  if (!head) return null;
  const angle = { right: 0, down: 90, left: 180, up: -90 }[direction];
  const pixels = gridSize * cellSize;
  const path = (section: SerpentPoint[]) => section.map((point, i) => `${i ? 'L' : 'M'}${point.x * cellSize},${point.y * cellSize}`).join(' ');
  return <svg aria-label="Celestial serpent" role="img" className="absolute inset-0 pointer-events-none" width={pixels} height={pixels} viewBox={`0 0 ${pixels} ${pixels}`}>
    <defs>
      <linearGradient id={`${id}-body`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={pixels} y2={pixels}><stop stopColor="#b7ffe0"/><stop offset=".45" stopColor="#40d9b9"/><stop offset="1" stopColor="#1689ac"/></linearGradient>
      <radialGradient id={`${id}-head`} cx="35%" cy="25%" r="85%"><stop stopColor="#d5ffdf"/><stop offset=".45" stopColor="#67edc2"/><stop offset="1" stopColor="#1a9b9b"/></radialGradient>
    </defs>
    {sections.map((section, index) => <g key={index}>
      {section.length > 1 ? <>
        <path d={path(section)} fill="none" stroke="#073b50" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round"/>
        <path d={path(section)} fill="none" stroke={`url(#${id}-body)`} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round"/>
        <path d={path(section)} fill="none" stroke="#e4ffd7" strokeOpacity=".45" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"/>
      </> : <circle cx={section[0].x * cellSize} cy={section[0].y * cellSize} r={9} fill={`url(#${id}-body)`} stroke="#073b50" strokeWidth={2}/>}
    </g>)}
    {points.slice(1).map((point, index) => <g key={index} transform={`translate(${point.x * cellSize} ${point.y * cellSize})`}>
      <path d="M0 -5L3 0L0 5L-3 0Z" fill="#e9ffc9" opacity=".75"/>
    </g>)}
    {/* Duplicate only the head at edges, so its face wraps without popping. */}
    {[-pixels, 0, pixels].flatMap(dx => [-pixels, 0, pixels].map(dy => <g key={`${dx}:${dy}`} transform={`translate(${head.x * cellSize + dx} ${head.y * cellSize + dy}) rotate(${angle})`}>
      <path d="M-7 -7Q-18 -18 -18 -5L-10 0Q-19 8 -15 14L-4 8" fill="#42b9c0" stroke="#103e57" strokeWidth="1.5"/>
      <path d="M-9 -5Q-15 -9 -15 -1Q-14 6 -8 7" fill="#8ff0cc"/>
      <ellipse rx="14" ry="11" fill={`url(#${id}-head)`} stroke="#073b50" strokeWidth="2"/>
      <ellipse cx="8" cy="1" rx="6" ry="7" fill="#b3f7d3" opacity=".7"/>
      <path d="M-6 -7L-2 -14L2 -8L6 -12L7 -5" fill="#ffe5a1" stroke="#9d7643" strokeWidth="1"/>
      {[-5, 5].map(y => <g key={y}>
        <ellipse cx="4" cy={y} rx="4" ry="3.6" fill="#fcf9e7"/>
        <ellipse cx="5.4" cy={y} rx="2.1" ry="2.8" fill="#142d47"/>
        <circle cx="5.8" cy={y - 1} r=".9" fill="white"/>
      </g>)}
      <path d="M11 -2Q14 0 11 2" fill="none" stroke="#196575" strokeWidth="1" strokeLinecap="round"/>
      <path d="M-7 -6Q-4 -9 -1 -7" fill="none" stroke="#f0ffe2" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
    </g>))}
  </svg>;
});
SerpentAvatar.displayName = 'SerpentAvatar';
