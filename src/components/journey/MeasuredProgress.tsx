import { useEffect, useRef, useState } from "react";

export function MeasuredProgress({ value, target, unit }: { value: number; target: number; unit?: string | null }) {
  const previous = useRef(value);
  const [effect, setEffect] = useState("");
  useEffect(() => {
    if (value > previous.current) setEffect(value >= target && previous.current < target ? "target" : "advance");
    previous.current = value;
  }, [value, target]);
  const percent = target > 0 ? Math.min(1, Math.max(0, value / target)) : 0;
  const segments = Number.isInteger(target) && target > 0 && target <= 12 ? target : 1;
  return <div data-measure-effect={effect} onAnimationEnd={() => setEffect("")}>
    <p className="text-lg font-semibold"><span>{value}</span> / {target} {unit}</p>
    <div aria-hidden="true" className="measure-track">{Array.from({ length: segments }, (_, index) =>
      <i key={index}><b style={{ transform: `scaleX(${Math.max(0, Math.min(1, percent * segments - index))})` }} /></i>)}</div>
  </div>;
}
