import { useEffect, useMemo, useState } from 'react';
import { addMinutes, differenceInMinutes, format, parseISO, subMinutes } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Home,
  Calendar,
  Pill,
  Plus,
  LogOut,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  QrCode,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { useStore } from '../store';
import type { Consultation, DosageSchedule, PaymentMethod } from '../types';
import { cn, formatCurrency } from '../utils';
import { MedicineHistory } from './MedicineHistory';
import { HistoryDetailModal } from './HistoryDetailModal';

type PatientTab = 'home' | 'appointment' | 'medicine';

function formatMaenCode(s: DosageSchedule): string {
  return `${s.m ? 1 : 0}-${s.a ? 1 : 0}-${s.e ? 1 : 0}-${s.n ? 1 : 0}`;
}

export function PatientDashboard({ onExit }: { onExit: () => void }) {
  const {
    activeClinic,
    activeUser,
    clinicPatients,
    clinicAppointments,
    clinicConsultations,
    clinicMedicineTrails,
    setActivePatientId,
    bookAppointment,
    collectPayment,
  } = useStore();

  const [tab, setTab] = useState<PatientTab>('home');
  const [isBooking, setIsBooking] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<Consultation | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<Consultation | null>(null);

  const myAppointments = useMemo(
    () =>
      clinicAppointments
        .filter((a) => a.patientId === activeUser.id)
        .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    [clinicAppointments, activeUser.id]
  );

  const myConsultations = useMemo(
    () =>
      clinicConsultations
        .filter((c) => c.patientId === activeUser.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [clinicConsultations, activeUser.id]
  );

  const myTrails = useMemo(
    () => clinicMedicineTrails.filter((t) => t.patientId === activeUser.id),
    [clinicMedicineTrails, activeUser.id]
  );

  const activeMedicines = useMemo(
    () => myTrails.filter((t) => t.status === 'active'),
    [myTrails]
  );

  const upcomingVisits = useMemo(
    () => myAppointments.filter((a) => ['booked', 'waiting', 'in_consultation', 'at_reception'].includes(a.status)),
    [myAppointments]
  );

  const nextVisit = upcomingVisits[upcomingVisits.length - 1] ?? null;
  const completedVisits = myAppointments.filter((a) => a.status === 'completed').length;
  const pendingBills = myConsultations.filter((c) => c.paymentStatus === 'pending');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Crisp Mobile Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-teal-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {activeClinic.monogram}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{activeUser.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{activeClinic.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={activeUser.id}
              onChange={(e) => setActivePatientId(e.target.value)}
              className="text-[11px] border border-slate-200 bg-slate-50 rounded-md px-2 py-1 text-slate-700"
              aria-label="Switch demo patient"
            >
              {clinicPatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.split(' ')[0]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onExit}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              title="Exit"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-4 pb-28 space-y-4">
        {pendingBills.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-900">Payment Pending</div>
                <div className="text-[11px] text-amber-700 tabular">
                  {formatCurrency(pendingBills[0].totalFee, activeClinic.currency, activeClinic.locale)} due at desk
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPaymentTarget(pendingBills[0])}
              className="px-3 py-1.5 rounded-md bg-amber-600 text-white text-xs font-semibold shrink-0"
            >
              Pay
            </button>
          </div>
        )}

        {tab === 'home' && (
          <div className="space-y-4">
            {nextVisit ? (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">Next Visit</span>
                  <span className="font-medium text-teal-700">{nextVisit.treatmentName}</span>
                </div>
                <CountdownBlock
                  startTime={nextVisit.startTime}
                  status={nextVisit.status}
                  bufferMin={activeClinic.reportingBufferMin}
                />
              </div>
            ) : (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-center space-y-2.5">
                <Calendar className="w-7 h-7 text-slate-300 mx-auto" />
                <div className="text-sm font-semibold text-slate-800">No upcoming visits</div>
                <button
                  type="button"
                  onClick={() => setIsBooking(true)}
                  className="px-4 py-2 rounded-md bg-teal-700 text-white text-xs font-semibold"
                >
                  Book Appointment
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTab('medicine')}
                className="bg-white border border-slate-200 rounded-xl p-3.5 text-left hover:border-teal-600 transition-colors"
              >
                <div className="text-xl font-bold text-slate-900 tabular">{activeMedicines.length}</div>
                <div className="text-[11px] text-slate-500">Active Meds</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('appointment')}
                className="bg-white border border-slate-200 rounded-xl p-3.5 text-left hover:border-teal-600 transition-colors"
              >
                <div className="text-xl font-bold text-slate-900 tabular">{completedVisits}</div>
                <div className="text-[11px] text-slate-500">Total Visits</div>
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Regimen
              </div>
              {activeMedicines.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{m.medicineName}</div>
                    <div className="text-[11px] text-slate-500">
                      {m.quantity}
                      {m.foodTiming ? ` · ${m.foodTiming} food` : ''}
                      {m.frequencyNote ? ` · ${m.frequencyNote}` : ''}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] bg-teal-50 text-teal-800 px-2 py-1 rounded font-semibold shrink-0">
                    {formatMaenCode(m.schedule)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'appointment' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-sm font-semibold text-slate-900">Appointments</h1>
              <button
                type="button"
                onClick={() => setIsBooking(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-teal-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Book New
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Upcoming</div>
              {upcomingVisits.length === 0 ? (
                <div className="text-xs text-slate-500 bg-white border border-dashed border-slate-200 rounded-xl p-4">
                  No upcoming visits.
                </div>
              ) : (
                upcomingVisits.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{a.treatmentName}</div>
                      <div className="text-[11px] text-slate-500 tabular mt-0.5">
                        {format(parseISO(a.startTime), 'MMM d, yyyy · h:mm a')}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                      {a.status.replace('_', ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Past Visits</div>
              {myConsultations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedHistory(c)}
                  className="w-full text-left bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-3.5 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{c.treatmentName}</div>
                    <div className="text-[11px] text-slate-500">{format(parseISO(c.createdAt), 'MMM d, yyyy')}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <div className="text-xs font-semibold text-slate-900 tabular">
                        {formatCurrency(c.totalFee, activeClinic.currency, activeClinic.locale)}
                      </div>
                      <div className={cn('text-[10px] font-semibold uppercase', c.paymentStatus === 'paid' ? 'text-teal-700' : 'text-amber-600')}>
                        {c.paymentStatus}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'medicine' && (
          <div className="space-y-4">
            <h1 className="text-sm font-semibold text-slate-900">Current Regimen</h1>
            {activeMedicines.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">{m.medicineName}</div>
                  <div className="text-[11px] text-slate-500">
                    {m.quantity}
                    {m.foodTiming ? ` · ${m.foodTiming} food` : ''} · Since {format(parseISO(m.startDate), 'MMM d')}
                  </div>
                </div>
                <span className="font-mono text-[10px] bg-teal-50 text-teal-800 px-2 py-1 rounded font-semibold shrink-0">
                  {formatMaenCode(m.schedule)}
                </span>
              </div>
            ))}

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                History Trail
              </div>
              <MedicineHistory trails={myTrails} />
            </div>
          </div>
        )}
      </main>

      {/* Crisp Fixed Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-[500] bg-white border-t border-slate-200">
        <div className="max-w-md mx-auto grid grid-cols-3">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'appointment', label: 'Visits', icon: Calendar },
              { id: 'medicine', label: 'Medicines', icon: Pill },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'py-2.5 flex flex-col items-center gap-0.5 text-[11px] transition-colors',
                  active ? 'text-teal-700 font-semibold' : 'text-slate-400 hover:text-slate-700'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {isBooking && (
        <BookingModal
          onClose={() => setIsBooking(false)}
          onConfirm={(tId, iso) => {
            bookAppointment({
              patientId: activeUser.id,
              patientName: activeUser.name,
              treatmentId: tId,
              startTime: iso,
            });
            setIsBooking(false);
            setTab('appointment');
          }}
        />
      )}

      {paymentTarget && (
        <PaymentModal
          consultation={paymentTarget}
          onClose={() => setPaymentTarget(null)}
          onConfirm={(method) => {
            collectPayment(paymentTarget.id, method);
            setPaymentTarget(null);
          }}
        />
      )}

      {selectedHistory && (
        <HistoryDetailModal
          clinic={activeClinic}
          consultation={selectedHistory}
          onClose={() => setSelectedHistory(null)}
        />
      )}
    </div>
  );
}

function CountdownBlock({ startTime, status, bufferMin }: { startTime: string; status: string; bufferMin: number }) {
  const [timeLeft, setTimeLeft] = useState(() =>
    Math.max(0, differenceInMinutes(parseISO(startTime), new Date()))
  );

  useEffect(() => {
    const tick = () => setTimeLeft(Math.max(0, differenceInMinutes(parseISO(startTime), new Date())));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [startTime]);

  if (status === 'at_reception') {
    return (
      <div className="flex items-center gap-2.5 text-violet-800 bg-violet-50 border border-violet-200 rounded-lg p-3 text-xs font-medium">
        <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0" />
        Prescription ready — please collect at reception.
      </div>
    );
  }

  if (status === 'in_consultation' || timeLeft <= 0) {
    return (
      <div className="flex items-center gap-2.5 text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3 text-xs font-medium">
        <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
        In Progress — please proceed to the consultation room.
      </div>
    );
  }

  const pct = Math.max(8, Math.min(100, ((60 - Math.min(timeLeft, 60)) / 60) * 100));
  const reportBy = subMinutes(parseISO(startTime), bufferMin);

  return (
    <div className="space-y-2.5">
      <div>
        <div className="text-2xl font-bold text-slate-900 tabular">{timeLeft} min left</div>
        <div className="text-xs text-slate-500 mt-0.5 tabular">
          Today, {format(parseISO(startTime), 'h:mm a')} · Report by {format(reportBy, 'h:mm a')}
        </div>
      </div>
      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-teal-700 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function BookingModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (treatmentId: string, startIso: string) => void;
}) {
  const { activeClinic, clinicTreatments } = useStore();
  const [treatmentId, setTreatmentId] = useState(clinicTreatments[0]?.id ?? '');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [time, setTime] = useState('11:00');
  const start = new Date(`${date}T${time}:00`);
  const report = Number.isNaN(start.getTime()) ? null : subMinutes(start, activeClinic.reportingBufferMin);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            Schedule Visit
          </div>
          <DialogTitle className="mt-0.5">Book Appointment</DialogTitle>
          <DialogDescription>
            Choose your treatment and preferred time slot.
          </DialogDescription>
        </DialogHeader>
        <div className="p-5 space-y-3 text-xs">
          <select
            value={treatmentId}
            onChange={(e) => setTreatmentId(e.target.value)}
            className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          >
            {clinicTreatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.durationMin} min)
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2.5">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          {report && (
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 tabular">
              Report by <span className="font-semibold text-slate-900">{format(report, 'h:mm a')}</span>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => onConfirm(treatmentId, Number.isNaN(start.getTime()) ? addMinutes(new Date(), 60).toISOString() : start.toISOString())}
          >
            Confirm Booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentModal({
  consultation,
  onClose,
  onConfirm,
}: {
  consultation: Consultation;
  onClose: () => void;
  onConfirm: (method: PaymentMethod) => void;
}) {
  const { activeClinic } = useStore();
  const [method, setMethod] = useState<PaymentMethod>('qr');

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="text-[10px] uppercase tracking-wider text-teal-700 font-semibold">Amount Due</div>
          <DialogTitle className="text-xl font-bold tabular mt-0.5">
            {formatCurrency(consultation.totalFee, activeClinic.currency, activeClinic.locale)}
          </DialogTitle>
          <DialogDescription>Select a payment method to settle your bill.</DialogDescription>
        </DialogHeader>
        <div className="p-5 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'qr', label: 'UPI / QR', icon: QrCode },
                { id: 'online', label: 'Card', icon: CreditCard },
                { id: 'cash', label: 'Cash', icon: Banknote },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = method === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={cn(
                    'py-2.5 rounded-md border text-xs font-medium flex flex-col items-center gap-1 cursor-pointer',
                    active ? 'border-teal-700 bg-teal-50 text-teal-800 font-semibold' : 'border-slate-200 text-slate-600'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {m.label}
                </button>
              );
            })}
          </div>
          <Badge variant="default" className="w-full justify-center py-1.5 font-normal">
            Receipt updates immediately after confirmation
          </Badge>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onConfirm(method)}>Confirm Payment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
