import { useState } from 'react';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  STOP_REASON_OPTIONS,
  type DosageSchedule,
  type FoodTiming,
  type MedicineTrail,
} from '../types';
import { cn, getCategoryLabel, isOralCategory, isTopicalCategory } from '../utils';

interface MedicineModificationModalProps {
  trail: MedicineTrail;
  onClose: () => void;
  onUpdate: (
    trailId: string,
    updates: { schedule: DosageSchedule; foodTiming?: FoodTiming; quantity: string; frequencyNote?: string }
  ) => void;
  onStop: (trailId: string, reason: string) => void;
}

const SLOTS: Array<{ key: keyof DosageSchedule; short: string; label: string }> = [
  { key: 'm', short: 'M', label: 'Morning' },
  { key: 'a', short: 'A', label: 'Afternoon' },
  { key: 'e', short: 'E', label: 'Evening' },
  { key: 'n', short: 'N', label: 'Night' },
];

export function MedicineModificationModal({
  trail,
  onClose,
  onUpdate,
  onStop,
}: MedicineModificationModalProps) {
  const isOral = isOralCategory(trail.category);
  const isTopical = isTopicalCategory(trail.category);

  const [schedule, setSchedule] = useState<DosageSchedule>(trail.schedule);
  const [foodTiming, setFoodTiming] = useState<FoodTiming>(trail.foodTiming ?? 'after');
  const [quantity, setQuantity] = useState(trail.quantity || (isOral ? '1 tab' : '1 ml'));
  const [frequencyNote, setFrequencyNote] = useState(trail.frequencyNote ?? '');

  const [showStopReason, setShowStopReason] = useState(false);
  const [selectedChip, setSelectedChip] = useState('');
  const [customReason, setCustomReason] = useState('');

  const finalStopReason = [selectedChip, customReason.trim()].filter(Boolean).join(' — ');

  const handleSave = () => {
    onUpdate(trail.id, {
      schedule,
      foodTiming: isOral ? foodTiming : undefined,
      quantity: quantity.trim() || (isOral ? '1 tab' : '1 ml'),
      frequencyNote: frequencyNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            {showStopReason ? 'Discontinue Medication' : `${getCategoryLabel(trail.category)} Regimen`}
          </div>
          <DialogTitle className="mt-0.5">{trail.medicineName}</DialogTitle>
          <DialogDescription>
            {showStopReason
              ? 'Select clinical reasoning to log in patient history.'
              : 'Adjust dosage schedule or discontinue this medication.'}
          </DialogDescription>
        </DialogHeader>

        <div className="p-5">
          {!showStopReason ? (
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Schedule (M-A-E-N)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {SLOTS.map((slot) => {
                    const active = schedule[slot.key];
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => setSchedule((prev) => ({ ...prev, [slot.key]: !prev[slot.key] }))}
                        className={cn(
                          'rounded-lg py-2.5 border text-center transition-colors cursor-pointer',
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                        )}
                      >
                        <div className="text-sm font-bold">{slot.short}</div>
                        <div className={cn('text-[10px]', active ? 'text-teal-100' : 'text-slate-400')}>
                          {slot.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isOral && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Food Timing
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
                    {(['before', 'after'] as FoodTiming[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFoodTiming(opt)}
                        className={cn(
                          'py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer',
                          foodTiming === opt ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-500'
                        )}
                      >
                        {opt === 'before' ? 'Before Food' : 'After Food'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {isTopical ? 'Quantity to Apply' : 'Amount'}
                  </label>
                  <Input
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder={isTopical ? 'e.g. 1 ml' : 'e.g. 1 tab'}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Frequency Note
                  </label>
                  <Input
                    value={frequencyNote}
                    onChange={(e) => setFrequencyNote(e.target.value)}
                    placeholder="e.g. Alt nights"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <Button onClick={handleSave} size="lg" className="w-full">
                  <Check className="w-3.5 h-3.5" />
                  Save Changes
                </Button>
                <Button
                  onClick={() => setShowStopReason(true)}
                  variant="destructiveOutline"
                  className="w-full h-9"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  Stop Using Medicine
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {STOP_REASON_OPTIONS.map((reason) => {
                  const active = selectedChip === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedChip(active ? '' : reason)}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer',
                        active
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-rose-300'
                      )}
                    >
                      {reason}
                    </button>
                  );
                })}
              </div>

              <Textarea
                rows={3}
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Additional clinical notes (optional)..."
                className="resize-none bg-white border-slate-300"
              />

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 h-9" onClick={() => setShowStopReason(false)}>
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1 h-9"
                  disabled={!finalStopReason}
                  onClick={() => {
                    onStop(trail.id, finalStopReason);
                    onClose();
                  }}
                >
                  Confirm Stop
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
