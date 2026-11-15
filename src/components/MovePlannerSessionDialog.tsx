import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";

interface Props {
  title: string;
  from: string;
  onClose: () => void;
  onMove: (date: string) => Promise<void>;
}

export function MovePlannerSessionDialog({ title, from, onClose, onMove }: Props) {
  const [date, setDate] = useState(() => format(addDays(parseISO(from), 1), "yyyy-MM-dd"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    setSaving(true);
    setError("");
    try {
      await onMove(date);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t confirm the move.");
      setSaving(false);
    }
  }
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Move just this session</DialogTitle>
        <DialogDescription>{title} · {format(parseISO(from), "MMM d")}</DialogDescription>
      </DialogHeader>
      <label>New date<Input type="date" value={date} disabled={saving} onChange={event => setDate(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
        <Button disabled={saving || !date || date === from} onClick={submit}>{saving ? "Moving…" : "Move session"}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
