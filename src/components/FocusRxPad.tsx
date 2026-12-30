import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Menu, X, ArrowRight, Plus, Trash2, Sparkles, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useStore } from '../store';
import type {
  Appointment,
  DosageSchedule,
  FoodTiming,
  Medicine,
  MedicineTrail,
  MedicineTrailChange,
  PrescriptionItem,
} from '../types';
import { calculateConsultationTotal, cn, createId, formatCurrency, isOralCategory } from '../utils';
import { MedicineModificationModal } from './MedicineModificationModal';

const COMPLAINTS = ['Hair fall', 'Acne vulgaris', 'Pigmentation', 'Dandruff', 'Dry barrier', 'Review'];

interface FocusRxPadProps {
  appointment: Appointment;
  queue: Appointment[];
  onSwitchAppointment: (appt: Appointment) => void;
  onSentToReception: (patientName: string) => void;
  onOpenPatient360: () => void;
}

function formatMaen(s: DosageSchedule): string {
  return `${s.m ? 1 : 0}-${s.a ? 1 : 0}-${s.e ? 1 : 0}-${s.n ? 1 : 0}`;
}

export function FocusRxPad({
  appointment,
  queue,
  onSwitchAppointment,
  onSentToReception,
  onOpenPatient360,
}: FocusRxPadProps) {
  const {
    activeClinic,
    clinicPatients,
    clinicMedicines,
    clinicTreatments,
    clinicConsultations,
    clinicMedicineTrails,
    modifyMedicineTrail,
    stopMedicineTrail,
    sendConsultationToReception,
  } = useStore();

  const patient = clinicPatients.find((p) => p.id === appointment.patientId);
  const trails = useMemo(
    () => clinicMedicineTrails.filter((t) => t.patientId === appointment.patientId),
    [clinicMedicineTrails, appointment.patientId]
  );
  const activeTrails = trails.filter((t) => t.status === 'active');
  const stoppedTrails = trails.filter((t) => t.status === 'discontinued');
  const pastConsults = clinicConsultations.filter((c) => c.patientId === appointment.patientId);

  const [drawer, setDrawer] = useState<'queue' | 'history' | null>(null);
  const [complaints, setComplaints] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([]);
  const [regimenChanges, setRegimenChanges] = useState<MedicineTrailChange[]>([]);
  const [showPicker, setShowPicker] = useState<'med' | 'proc' | null>(null);
  const [selectedTrail, setSelectedTrail] = useState<MedicineTrail | null>(null);

  const matchedTreatment = clinicTreatments.find((t) => t.id === appointment.treatmentId);
  const consultationFee = matchedTreatment?.isConsultation
    ? matchedTreatment.defaultPrice
    : activeClinic.defaultConsultationFee;
  const totalFee = calculateConsultationTotal(consultationFee, prescriptions, 0);

  const addMedicine = (med: Medicine) => {
    const isOral = isOralCategory(med.category);
    setPrescriptions((prev) => [
      ...prev,
      {
        id: createId('rx'),
        medicineId: med.id,
        medicineName: med.name,
        category: med.category,
        schedule: { m: true, a: false, e: false, n: true },
        foodTiming: isOral ? 'after' : undefined,
        quantity: isOral ? '1 tab' : '1 ml',
        duration: '15 days',
        isPayable: med.stock > 0,
        dispensed: false,
        price: med.price,
      },
    ]);
    setShowPicker(null);
  };

  const addProcedure = (t: { id: string; name: string; defaultPrice: number }) => {
    setPrescriptions((prev) => [
      ...prev,
      {
        id: createId('rx'),
        medicineName: t.name,
        category: 'procedure',
        schedule: { m: false, a: false, e: false, n: false },
        quantity: '1 session',
        duration: '1 sitting',
        isPayable: true,
        dispensed: false,
        price: t.defaultPrice,
      },
    ]);
    setShowPicker(null);
  };

  const handleModify = (
    trailId: string,
    updates: { schedule: DosageSchedule; foodTiming?: FoodTiming; quantity: string; frequencyNote?: string }
  ) => {
    const updated = modifyMedicineTrail(trailId, updates);
    if (updated) {
      setRegimenChanges((prev) => [
        ...prev,
        { trailId, medicineName: updated.medicineName, action: 'modified', summary: formatMaen(updated.schedule) },
      ]);
      toast.success(`Updated ${updated.medicineName}`);
    }
  };

  const handleStop = (trailId: string, reason: string) => {
    const updated = stopMedicineTrail(trailId, reason);
    if (updated) {
      setRegimenChanges((prev) => [
        ...prev,
        { trailId, medicineName: updated.medicineName, action: 'stopped', summary: 'Stopped', reason },
      ]);
      toast.success(`Discontinued ${updated.medicineName}`);
    }
  };

  const handleSend = () => {
    const combinedNotes = [
      complaints.length ? `Complaints: ${complaints.join(', ')}.` : '',
      notes.trim(),
    ]
      .filter(Boolean)
      .join(' ');

    sendConsultationToReception({
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      treatmentName: appointment.treatmentName,
      doctorNotes: combinedNotes,
      prescriptions,
      regimenChanges,
      consultationFee,
      discount: 0,
      followUpDate: followUpDate || undefined,
    });
    setComplaints([]);
    setNotes('');
    setPrescriptions([]);
    setRegimenChanges([]);
    onSentToReception(appointment.patientName);
  };

  return (
    <div className="flex-1 bg-[#F8FAFC] flex flex-col relative overflow-hidden">
      {/* Minimal Focus Top Bar */}
      <div className="h-12 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-3 shrink-0">
        <Button variant="outline" size="sm" onClick={() => setDrawer(drawer === 'queue' ? null : 'queue')}>
          <Menu className="w-3.5 h-3.5" />
          Queue ({queue.length})
        </Button>

        <div className="text-center min-w-0">
          <div className="text-xs font-bold text-slate-900 truncate">
            {appointment.patientName} {patient?.age ? `· ${patient.age}${patient.gender ?? ''}` : ''}
          </div>
          <div className="text-[11px] text-teal-700 font-medium truncate">
            {appointment.treatmentName}
            {appointment.sittingNumber && appointment.totalSittings
              ? ` · Sitting ${appointment.sittingNumber}/${appointment.totalSittings}`
              : ''}{' '}
            · Focus Rx
          </div>
        </div>

        <Button variant="subtle" size="sm" onClick={() => setDrawer(drawer === 'history' ? null : 'history')}>
          History &amp; 360° →
        </Button>
      </div>

      {/* Centered Smart Prescription Pad */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex justify-center">
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6 h-fit">
          <div className="flex items-end justify-between border-b-2 border-slate-900 pb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">
                Smart Prescription Pad
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{activeClinic.name}</h2>
            </div>
            <div className="text-right text-xs text-slate-500 tabular">
              {format(new Date(), 'MMM d, yyyy')}
            </div>
          </div>

          {/* Complaints */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Complaints
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMPLAINTS.map((c) => {
                const active = complaints.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setComplaints((prev) =>
                        prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                      )
                    }
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-400'
                    )}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rx Active + New */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Rx · Active Regimen
            </div>
            <div className="divide-y divide-slate-100 border-t border-b border-slate-200 text-xs">
              {activeTrails.length === 0 && prescriptions.length === 0 && (
                <div className="py-4 text-slate-400">No items yet — add a medicine or procedure below.</div>
              )}
              {activeTrails.map((t, idx) => (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">
                      {idx + 1}. {t.medicineName}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {t.frequencyNote || formatMaen(t.schedule)}
                      {t.foodTiming ? ` · ${t.foodTiming} food` : ''} · {t.quantity}
                    </div>
                  </div>
                  <Button size="sm" variant="subtle" onClick={() => setSelectedTrail(t)}>
                    Edit / Stop
                  </Button>
                </div>
              ))}
              {prescriptions.map((p, idx) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">
                      {activeTrails.length + idx + 1}. {p.medicineName}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {p.isPayable ? formatCurrency(p.price, activeClinic.currency, activeClinic.locale) : 'Buy outside'} · {p.duration}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={p.isPayable ? 'sky' : 'amber'}>
                      {p.isPayable ? 'Added' : 'Outside'}
                    </Badge>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-slate-400 hover:text-rose-600"
                      onClick={() => setPrescriptions((prev) => prev.filter((x) => x.id !== p.id))}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 mt-3">
              <Button size="sm" variant="outline" onClick={() => setShowPicker(showPicker === 'med' ? null : 'med')}>
                <Plus className="w-3.5 h-3.5" />
                Add Medicine
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPicker(showPicker === 'proc' ? null : 'proc')}>
                <Sparkles className="w-3.5 h-3.5" />
                Add Procedure
              </Button>
            </div>

            {showPicker === 'med' && (
              <div className="grid sm:grid-cols-2 gap-1.5 mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                {clinicMedicines.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => addMedicine(m)}
                    className="text-left rounded-md bg-white border border-slate-200 hover:border-teal-600 px-2.5 py-2 flex justify-between items-center text-xs cursor-pointer"
                  >
                    <span className="truncate font-medium">{m.name}</span>
                    <Badge variant={m.stock > 0 ? 'teal' : 'amber'}>{m.stock > 0 ? m.stock : 'Out'}</Badge>
                  </button>
                ))}
              </div>
            )}

            {showPicker === 'proc' && (
              <div className="grid sm:grid-cols-2 gap-1.5 mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                {clinicTreatments
                  .filter((t) => !t.isConsultation)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => addProcedure(t)}
                      className="text-left rounded-md bg-white border border-slate-200 hover:border-teal-600 px-2.5 py-2 flex justify-between items-center text-xs cursor-pointer"
                    >
                      <span className="truncate font-medium">{t.name}</span>
                      <span className="tabular font-semibold text-teal-700">
                        {formatCurrency(t.defaultPrice, activeClinic.currency, activeClinic.locale)}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Doctor Advice / Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write crisp advice for the patient..."
              className="w-full text-sm border-b border-slate-300 focus:border-teal-700 outline-none py-1 text-slate-800 resize-none"
            />
          </div>

          {/* Footer CTA */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Follow-Up
              </span>
              <Input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-36 h-8"
              />
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Bill</div>
                <div className="text-lg font-bold text-slate-900 tabular">
                  {formatCurrency(totalFee, activeClinic.currency, activeClinic.locale)}
                </div>
              </div>
              <Button size="lg" onClick={handleSend}>
                Send to Reception
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Slide-out Left Queue Drawer */}
      {drawer === 'queue' && (
        <>
          <div className="absolute inset-0 bg-slate-950/20 z-20" onClick={() => setDrawer(null)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white border-r border-slate-200 shadow-2xl p-4 space-y-2 z-30 overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-900">Today&apos;s Queue</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDrawer(null)}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            {queue.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  onSwitchAppointment(a);
                  setDrawer(null);
                }}
                className={cn(
                  'w-full text-left rounded-lg border p-3 text-xs cursor-pointer',
                  a.id === appointment.id
                    ? 'border-teal-600 bg-teal-50 font-semibold'
                    : 'border-slate-200 hover:bg-slate-50'
                )}
              >
                <div className="text-slate-900">{a.patientName}</div>
                <div className="text-[11px] text-slate-500 font-normal mt-0.5 tabular">
                  {a.treatmentName} · {format(parseISO(a.startTime), 'h:mm a')}
                </div>
              </button>
            ))}
          </aside>
        </>
      )}

      {/* Slide-out Right History Drawer */}
      {drawer === 'history' && (
        <>
          <div className="absolute inset-0 bg-slate-950/20 z-20" onClick={() => setDrawer(null)} />
          <aside className="absolute right-0 top-0 bottom-0 w-80 bg-white border-l border-slate-200 shadow-2xl p-5 space-y-4 z-30 overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="font-bold text-slate-900">History &amp; Course</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDrawer(null)}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>

            {stoppedTrails.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 space-y-1">
                <div className="flex items-center gap-1 font-semibold text-rose-900">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Discontinued Meds
                </div>
                {stoppedTrails.map((t) => (
                  <div key={t.id} className="text-rose-700">
                    <span className="font-medium">{t.medicineName}:</span> {t.reasonForStopping}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Past Visits
              </div>
              {pastConsults.length === 0 ? (
                <div className="text-slate-400">No previous visits.</div>
              ) : (
                pastConsults.map((c) => (
                  <div key={c.id} className="border border-slate-200 rounded-lg p-3">
                    <div className="font-semibold text-slate-900">{c.treatmentName}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {format(parseISO(c.createdAt), 'MMM d, yyyy')} · {c.doctorNotes || 'No notes'}
                    </div>
                  </div>
                ))
              )}
            </div>

            <Button variant="outline" className="w-full" onClick={onOpenPatient360}>
              Open Full Patient 360° →
            </Button>
          </aside>
        </>
      )}

      {selectedTrail && (
        <MedicineModificationModal
          trail={selectedTrail}
          onClose={() => setSelectedTrail(null)}
          onUpdate={handleModify}
          onStop={handleStop}
        />
      )}
    </div>
  );
}
