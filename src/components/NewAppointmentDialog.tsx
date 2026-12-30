import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStore } from '../store';
import type { AppointmentStatus } from '../types';

interface NewAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPatientId?: string;
  defaultTime?: string;
}

export function NewAppointmentDialog({
  open,
  onOpenChange,
  defaultPatientId,
  defaultTime = '15:00',
}: NewAppointmentDialogProps) {
  const { clinicPatients, clinicTreatments, bookAppointment, addPatient } = useStore();

  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [patientId, setPatientId] = useState(defaultPatientId ?? clinicPatients[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [treatmentId, setTreatmentId] = useState(clinicTreatments[0]?.id ?? '');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [time, setTime] = useState(defaultTime);
  const [initialStatus, setInitialStatus] = useState<AppointmentStatus>('booked');

  const isValid =
    mode === 'existing'
      ? Boolean(patientId && treatmentId && date && time)
      : Boolean(newName.trim() && newPhone.trim() && treatmentId && date && time);

  const handleSubmit = () => {
    if (!isValid) return;
    let pId = patientId;
    let pName = clinicPatients.find((p) => p.id === patientId)?.name ?? '';

    if (mode === 'new') {
      const created = addPatient({ name: newName, phone: newPhone });
      pId = created.id;
      pName = created.name;
    }

    const start = new Date(`${date}T${time}:00`);
    const startIso = Number.isNaN(start.getTime()) ? new Date().toISOString() : start.toISOString();

    bookAppointment({
      patientId: pId,
      patientName: pName,
      treatmentId,
      startTime: startIso,
      initialStatus,
    });
    toast.success(`Scheduled ${pName} (${initialStatus === 'waiting' ? 'Waiting Room' : 'Booked'})`);
    setNewName('');
    setNewPhone('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            New Booking
          </div>
          <DialogTitle className="mt-0.5">Schedule Appointment / Walk-In</DialogTitle>
          <DialogDescription>
            Submit stays disabled until required fields are filled.
          </DialogDescription>
        </DialogHeader>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-slate-100 border border-slate-200">
            {(['existing', 'new'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`py-1.5 rounded text-xs font-medium capitalize cursor-pointer ${
                  mode === m ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-500'
                }`}
              >
                {m} patient
              </button>
            ))}
          </div>

          {mode === 'existing' ? (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Patient *</label>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                {clinicPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.phone})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name *</label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Patient name" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phone *</label>
                <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+91 ..." />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Treatment *</label>
            <select
              value={treatmentId}
              onChange={(e) => setTreatmentId(e.target.value)}
              className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
            >
              {clinicTreatments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.durationMin} min)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date *</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Time *</label>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as AppointmentStatus)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="booked">Booked</option>
                <option value="waiting">Waiting</option>
              </select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!isValid} onClick={handleSubmit}>
            Schedule Visit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
