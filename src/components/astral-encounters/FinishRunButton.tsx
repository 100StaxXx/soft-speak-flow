export function FinishRunButton({onFinish,disabled=false}: {onFinish:()=>void;disabled?:boolean}) {
  return <button type="button" onClick={() => onFinish()} disabled={disabled} className="cosmiq-finish-run z-30 min-h-11 w-full shrink-0 rounded-xl border border-cyan-200/25 bg-cyan-300/10 text-sm font-semibold text-cyan-100 disabled:opacity-40">Finish run &amp; see scores</button>;
}
