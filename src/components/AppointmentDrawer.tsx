import { format, parseISO } from 'date-fns';
import { Phone, MessageSquare, X, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Appointment, AppointmentStatus, UserProfile } from '../types';
import { cn } from '../utils';

interface AppointmentDrawerProps {
  appointment: Appointment;
  patient?: UserProfile;
  doctorName: string;
  onClose: () => void;
  onStatusChange: (status: AppointmentStatus) => void;
  onOpenPatient360: () => void;
  onStartConsultation: () => void;
}

const STATUS_BUTTONS: Array<{ id: AppointmentStatus; label: string; activeCls: string }> = [
  { id: 'booked', label: 'Booked', activeCls: 'border-sky-500 bg-sky-50 text-sky-800' },
  { id: 'waiting', label: 'Checked In / Wait', activeCls: 'border-amber-500 bg-amber-50 text-amber-800' },
  { id: 'in_consultation', label: 'In Consult', activeCls: 'border-teal-700 bg-teal-700 text-white' },
  { id: 'at_reception', label: 'At Reception', activeCls: 'border-violet-500 bg-violet-50 text-violet-800' },
];

export function AppointmentDrawer({
  appointment,
  patient,
  doctorName,
  onClose,
  onStatusChange,
  onOpenPatient360,
  onStartConsultation,
}: AppointmentDrawerProps) {
  return (
    <div className="fixed inset-0 z-[1500] flex justify-end">
      <div className="fixed inset-0 bg-slate-950/30" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[390px] bg-white border-l border-slate-200 shadow-2xl flex flex-col h-full">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
              Appointment Details
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">{appointment.patientName}</h3>
            <div className="text-xs text-slate-500 tabular mt-0.5">
              {format(parseISO(appointment.startTime), 'MMM d, yyyy · h:mm a')}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close drawer">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 space-y-5 flex-1 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Visit Type</div>
              <div className="font-semibold text-slate-900 mt-0.5">{appointment.treatmentName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Duration</div>
              <div className="font-semibold text-slate-900 tabular mt-0.5">{appointment.durationMin} min</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Doctor</div>
              <div className="font-medium text-slate-700 mt-0.5">{doctorName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Current Status</div>
              <div className="mt-0.5">
                <Badge variant="teal" className="uppercase">
                  {appointment.status.replace('_', ' ')}
                </Badge>
              </div>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Update Status
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {STATUS_BUTTONS.map((s) => {
                const active = appointment.status === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onStatusChange(s.id)}
                    className={cn(
                      'py-2 px-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer',
                      active
                        ? s.activeCls
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {patient && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Quick Contact
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline" className="flex-1 h-9">
                  <a href={`tel:${patient.phone.replace(/\s+/g, '')}`}>
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                </Button>
                <Button asChild variant="subtle" className="flex-1 h-9">
                  <a
                    href={`https://wa.me/${patient.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-[#F8FAFC] flex gap-2">
          <Button variant="outline" size="lg" className="flex-1" onClick={onOpenPatient360}>
            Open 360°
          </Button>
          <Button size="lg" className="flex-1" onClick={onStartConsultation}>
            Start Consult
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </aside>
    </div>
  );
}
