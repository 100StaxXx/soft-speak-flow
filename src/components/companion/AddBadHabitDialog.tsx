import { memo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Sparkles } from 'lucide-react';
import { PRESET_BAD_HABITS } from '@/types/astralEncounters';

interface AddBadHabitDialogProps {
  onAdd: (params: { name: string; icon: string }) => Promise<unknown> | void;
  isLoading?: boolean;
}

export const AddBadHabitDialog = memo(({ onAdd, isLoading }: AddBadHabitDialogProps) => {
  const [open, setOpen] = useState(false);
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = pending || isLoading;
  const save = async (params: { name: string; icon: string }) => {
    if (saving.current || isLoading) return false;
    saving.current = true; setPending(true); setError(null);
    try { await onAdd(params); setOpen(false); return true; }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Please try again.'); return false; }
    finally { saving.current = false; setPending(false); }
  };
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [customName, setCustomName] = useState('');
  const [customIcon, setCustomIcon] = useState('🚫');

  const handlePresetSelect = async (preset: typeof PRESET_BAD_HABITS[0]) => {
    await save({ name: preset.name, icon: preset.icon });
  };

  const handleCustomSubmit = async () => {
    if (!customName.trim()) return;
    if (!await save({ name: customName.trim(), icon: customIcon || '🚫' })) return;
    setCustomName('');
    setCustomIcon('🚫');
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full gap-2">
          <Plus className="h-4 w-4" />
          Add Bad Habit
        </Button>
      </DialogTrigger>
      <DialogContent className="story-menu story-surface w-[calc(100%-1.5rem)] max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <p className="story-eyebrow">A little room to grow</p>
          <DialogTitle className="story-title flex items-center gap-2 text-2xl">
            <Sparkles className="h-5 w-5 text-primary" />
            Choose what to resist
          </DialogTitle>
          <DialogDescription className="text-slate-300">Name a habit you’d like to step away from. Your companion will be here when you need a pause.</DialogDescription>
        </DialogHeader>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {/* Mode Toggle */}
        <div className="flex gap-2 mb-4">
          <Button
            variant={mode === 'preset' ? 'default' : 'outline'}
            size="sm"
            aria-pressed={mode === 'preset'}
            onClick={() => setMode('preset')}
            className="story-choice min-h-11 flex-1"
          >
            Quick Select
          </Button>
          <Button
            variant={mode === 'custom' ? 'default' : 'outline'}
            size="sm"
            aria-pressed={mode === 'custom'}
            onClick={() => setMode('custom')}
            className="story-choice min-h-11 flex-1"
          >
            Custom
          </Button>
        </div>

        {mode === 'preset' ? (
          <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto">
            {PRESET_BAD_HABITS.map((preset) => (
              <button
                type="button" disabled={busy}
                key={preset.name}
                className="story-choice min-h-16 p-3 text-left disabled:opacity-50 transition-colors"
                onClick={() => handlePresetSelect(preset)}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xl">{preset.icon}</span>
                  <span className="text-sm font-medium">{preset.name}</span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="habit-name">Habit Name</Label>
              <Input
                id="habit-name"
                placeholder="e.g., Late night snacking"
                maxLength={80}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="habit-icon">Icon</Label>
                <Input
                  id="habit-icon"
                  placeholder="🚫"
                  value={customIcon}
                  onChange={(e) => setCustomIcon(e.target.value)}
                  maxLength={16}
                  className="text-center text-xl"
                />
              </div>


            </div>

            <Button
              className="story-action w-full"
              onClick={handleCustomSubmit}
              disabled={!customName.trim() || busy}
            >
              {busy ? "Saving…" : "Add Habit"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
});

AddBadHabitDialog.displayName = 'AddBadHabitDialog';
