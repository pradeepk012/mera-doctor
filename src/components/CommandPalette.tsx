import { useMemo, useState } from 'react';
import { Search, Plus, Stethoscope, Calendar, Users, Package } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import type { UserProfile } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patients: UserProfile[];
  onNewAppointment: () => void;
  onSelectView: (view: 'consultations' | 'schedule' | 'patients' | 'inventory') => void;
  onSelectPatient: (patientId: string) => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  patients,
  onNewAppointment,
  onSelectView,
  onSelectPatient,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const matchedPatients = useMemo(() => {
    if (!q) return patients;
    return patients.filter(
      (p) => p.name.toLowerCase().includes(q) || p.phone.toLowerCase().includes(q)
    );
  }, [patients, q]);

  const closeAnd = (fn: () => void) => {
    setQuery('');
    onOpenChange(false);
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="max-w-lg top-[22%] translate-y-0 p-0">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a patient name, action, or page..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 outline-none bg-transparent"
          />
          <kbd className="text-[10px] border border-slate-200 bg-slate-50 px-1.5 py-0.5 rounded text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto space-y-2 text-xs">
          <div>
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Actions
            </div>
            <button
              type="button"
              onClick={() => closeAnd(onNewAppointment)}
              className="w-full text-left px-3 py-2 rounded-md hover:bg-teal-50 hover:text-teal-800 font-medium flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-teal-700" />
              New Appointment / Walk-In
            </button>
          </div>

          <div>
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Patients ({matchedPatients.length})
            </div>
            {matchedPatients.length === 0 ? (
              <div className="px-3 py-2 text-slate-400">No matching patients.</div>
            ) : (
              matchedPatients.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => closeAnd(() => onSelectPatient(p.id))}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-medium text-slate-900">{p.name}</span>
                  <Badge variant="default" className="tabular">
                    {p.age ? `${p.age}${p.gender ?? ''}` : p.phone}
                  </Badge>
                </button>
              ))
            )}
          </div>

          <div>
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Views
            </div>
            {(
              [
                { id: 'consultations', label: 'Consultations Workspace', icon: Stethoscope },
                { id: 'schedule', label: 'Schedule & Waiting Room', icon: Calendar },
                { id: 'patients', label: 'Patients 360°', icon: Users },
                { id: 'inventory', label: 'Clinic Inventory', icon: Package },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => closeAnd(() => onSelectView(item.id))}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center gap-2 text-slate-700 cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
