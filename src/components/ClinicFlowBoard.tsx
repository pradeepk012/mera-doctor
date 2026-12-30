import { differenceInMinutes, format, parseISO } from 'date-fns';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Appointment, AppointmentStatus, Consultation } from '../types';
import { cn, formatCurrency } from '../utils';

interface ClinicFlowBoardProps {
  appointments: Appointment[];
  consultations: Consultation[];
  currency: string;
  locale: string;
  onCardClick: (appointment: Appointment) => void;
  onNewAppointment: () => void;
}

const COLUMNS: Array<{
  id: AppointmentStatus;
  title: string;
  badgeVariant: 'sky' | 'amber' | 'teal' | 'violet' | 'default';
  accent: string;
}> = [
  { id: 'booked', title: 'Booked', badgeVariant: 'sky', accent: 'border-t-sky-500' },
  { id: 'waiting', title: 'Waiting Room', badgeVariant: 'amber', accent: 'border-t-amber-500' },
  { id: 'in_consultation', title: 'In Consult', badgeVariant: 'teal', accent: 'border-t-teal-700' },
  { id: 'at_reception', title: 'At Reception', badgeVariant: 'violet', accent: 'border-t-violet-500' },
  { id: 'completed', title: 'Completed', badgeVariant: 'default', accent: 'border-t-slate-400' },
];

export function ClinicFlowBoard({
  appointments,
  consultations,
  currency,
  locale,
  onCardClick,
  onNewAppointment,
}: ClinicFlowBoardProps) {
  const collected = consultations
    .filter((c) => c.paymentStatus === 'paid')
    .reduce((sum, c) => sum + c.totalFee, 0);

  return (
    <div className="flex-1 overflow-y-auto p-5 bg-[#F1F5F9] flex flex-col gap-4">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-slate-900">
            Live Clinic Floorboard · {format(new Date(), 'EEE, MMM d')}
          </h1>
          <p className="text-xs text-slate-500">
            Click any patient card to update status, open 360°, or start consulting
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="teal" className="px-2.5 py-1 text-[11px] tabular">
            {formatCurrency(collected, currency, locale)} collected
          </Badge>
          <Button size="sm" onClick={onNewAppointment}>
            <Plus className="w-3.5 h-3.5" />
            Walk-In
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 flex-1 items-start">
        {COLUMNS.map((col) => {
          const cards = appointments.filter((a) => a.status === col.id);
          return (
            <div
              key={col.id}
              className={cn(
                'bg-white/85 border border-slate-200 border-t-2 rounded-xl p-3 space-y-2.5 min-h-[240px]',
                col.accent
              )}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800 truncate">{col.title}</span>
                <Badge variant={col.badgeVariant} className="tabular">
                  {cards.length}
                </Badge>
              </div>

              {cards.length === 0 ? (
                <div className="py-6 text-center text-[11px] text-slate-400">No patients</div>
              ) : (
                cards.map((appt) => {
                  const waitMins = Math.max(0, differenceInMinutes(new Date(), parseISO(appt.createdAt)));
                  const consult = consultations.find((c) => c.appointmentId === appt.id);
                  const chipText =
                    col.id === 'waiting'
                      ? waitMins > 120
                        ? 'Checked in'
                        : `Wait ${waitMins}m`
                      : col.id === 'at_reception' && consult
                      ? `${formatCurrency(consult.totalFee, currency, locale)} due`
                      : col.id === 'completed' && consult
                      ? `Paid · ${formatCurrency(consult.totalFee, currency, locale)}`
                      : `${appt.durationMin} min`;

                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => onCardClick(appt)}
                      className="w-full text-left bg-white border border-slate-200 hover:border-teal-600 rounded-lg p-3 shadow-xs transition-colors space-y-1.5 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {appt.patientName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate tabular">
                        {appt.treatmentName}
                        {appt.sittingNumber && appt.totalSittings
                          ? ` (${appt.sittingNumber}/${appt.totalSittings})`
                          : ''}{' '}
                        · {format(parseISO(appt.startTime), 'h:mm a')}
                      </div>
                      <Badge variant={col.badgeVariant} className="tabular">
                        {chipText}
                      </Badge>
                    </button>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
