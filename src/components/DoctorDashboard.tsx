import { useEffect, useMemo, useState } from 'react';
import { differenceInMinutes, format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Stethoscope,
  Calendar,
  Users,
  Package,
  Search,
  Plus,
  Trash2,
  RotateCcw,
  LogOut,
  ArrowRight,
  Clock,
  FileText,
  Sparkles,
  Pill,
  AlertTriangle,
  Zap,
  Check,
  Phone,
  MessageSquare,
  Kanban,
} from 'lucide-react';
import { useStore } from '../store';
import type {
  Appointment,
  Consultation,
  DosageSchedule,
  FoodTiming,
  Medicine,
  MedicineTrail,
  MedicineTrailChange,
  PrescriptionItem,
} from '../types';
import {
  calculateConsultationTotal,
  cn,
  createId,
  formatCurrency,
  getCategoryLabel,
  isOralCategory,
} from '../utils';
import { MedicineHistory } from './MedicineHistory';
import { MedicineModificationModal } from './MedicineModificationModal';
import { HistoryDetailModal } from './HistoryDetailModal';
import { PrintPrescriptionModal } from './PrintPrescriptionModal';
import { CommandPalette } from './CommandPalette';
import { NewAppointmentDialog } from './NewAppointmentDialog';
import { AppointmentDrawer } from './AppointmentDrawer';
import { ClinicFlowBoard } from './ClinicFlowBoard';
import { FocusRxPad } from './FocusRxPad';

type DoctorTab = 'board' | 'consultations' | 'schedule' | 'patients' | 'inventory';
type ConsultMode = 'split' | 'focus';
type Patient360Tab = 'overview' | 'timeline' | 'visits' | 'billing';

const DAY_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17]; // 9 AM – 5 PM (13 = lunch)

const CHIEF_COMPLAINTS = [
  'Hair fall',
  'Acne vulgaris',
  'Pigmentation',
  'Dandruff',
  'Acne scars',
  'Dry / sensitive barrier',
  'Sun damage',
  'Post-procedure review',
];

const PROTOCOL_KITS = [
  {
    id: 'kit-hairfall',
    label: 'Hair Fall Kit',
    subtitle: 'Logihair + Checkfall + Mintop',
    medicineNames: ['Logihair Tablet', 'Checkfall F Serum', 'Mintop 2.5mg Tablet'],
  },
  {
    id: 'kit-acne',
    label: 'Acne Care Kit',
    subtitle: 'Niacinamide + Tretinoin + SPF 50',
    medicineNames: ['Niacinamide 10% Serum', 'Tretinoin 0.025% Cream', 'Deconstruct Sunscreen SPF 50'],
  },
  {
    id: 'kit-pigment',
    label: 'Pigment Kit',
    subtitle: 'Azelaic + Hydroquinone + SPF 50',
    medicineNames: ['Azelaic Acid 15% Cream', 'Hydroquinone 4% Cream', 'Deconstruct Sunscreen SPF 50'],
  },
];

const PATIENT_TAGS: Record<string, { skinType: string; allergies: string[]; tags: string[] }> = {
  'patient-1': {
    skinType: 'Fitzpatrick IV · Combination',
    allergies: ['Fragrance sensitivity'],
    tags: ['Acne-prone', 'Barrier recovery'],
  },
  'patient-2': {
    skinType: 'Scalp · Norwood II',
    allergies: ['None recorded'],
    tags: ['PRP course', 'Pattern hair loss'],
  },
  'patient-3': {
    skinType: 'Fitzpatrick III · Oily',
    allergies: ['None recorded'],
    tags: ['Active acne', 'Follow-up'],
  },
  'patient-pradeep': {
    skinType: 'Scalp · Diffuse thinning',
    allergies: ['None recorded'],
    tags: ['GFC course', 'Supplement regimen'],
  },
};

function formatMaenCode(s: DosageSchedule): string {
  return `${s.m ? 1 : 0}-${s.a ? 1 : 0}-${s.e ? 1 : 0}-${s.n ? 1 : 0}`;
}

const STATUS_STYLE: Record<
  Appointment['status'],
  { label: string; variant: 'sky' | 'amber' | 'teal' | 'violet' | 'default' | 'rose'; border: string }
> = {
  booked: { label: 'Booked', variant: 'sky', border: 'border-l-sky-500' },
  waiting: { label: 'Waiting', variant: 'amber', border: 'border-l-amber-500' },
  in_consultation: { label: 'Active', variant: 'teal', border: 'border-l-teal-700' },
  at_reception: { label: 'Desk', variant: 'violet', border: 'border-l-violet-500' },
  completed: { label: 'Done', variant: 'default', border: 'border-l-slate-400' },
  cancelled: { label: 'Cancelled', variant: 'rose', border: 'border-l-rose-500' },
};

export function DoctorDashboard({ onExit }: { onExit: () => void }) {
  const {
    activeClinic,
    activeUser,
    clinicPatients,
    clinicMedicines,
    clinicTreatments,
    clinicAppointments,
    clinicConsultations,
    clinicMedicineTrails,
    updateAppointmentStatus,
    updateMedicineStock,
    resetDemoData,
  } = useStore();

  const [tab, setTab] = useState<DoctorTab>('board');
  const [consultMode, setConsultMode] = useState<ConsultMode>('split');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [newApptOpen, setNewApptOpen] = useState(false);
  const [newApptTime, setNewApptTime] = useState('15:00');
  const [newApptPatientId, setNewApptPatientId] = useState<string | undefined>(undefined);
  const [drawerApptId, setDrawerApptId] = useState<string | null>(null);
  const [selectedPatient360Id, setSelectedPatient360Id] = useState<string>(clinicPatients[0]?.id ?? '');
  const [inventorySearch, setInventorySearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const defaultApptId = useMemo(
    () =>
      clinicAppointments.find((a) => a.status === 'in_consultation')?.id ??
      clinicAppointments.find((a) => a.status === 'waiting')?.id ??
      clinicAppointments.find((a) => a.status === 'booked')?.id ??
      clinicAppointments[0]?.id ??
      null,
    [clinicAppointments]
  );

  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(defaultApptId);

  const selectedAppointment = useMemo(
    () =>
      clinicAppointments.find((a) => a.id === selectedAppointmentId) ??
      clinicAppointments.find((a) => a.id === defaultApptId) ??
      null,
    [clinicAppointments, selectedAppointmentId, defaultApptId]
  );

  const drawerAppt = useMemo(
    () => clinicAppointments.find((a) => a.id === drawerApptId) ?? null,
    [clinicAppointments, drawerApptId]
  );

  const waitingCount = clinicAppointments.filter((a) => a.status === 'waiting').length;
  const consultCount = clinicAppointments.filter((a) => a.treatmentName === 'Consultation').length;
  const procedureCount = clinicAppointments.filter((a) => a.treatmentName !== 'Consultation').length;
  const deskCount = clinicAppointments.filter((a) => a.status === 'at_reception').length;
  const cancelledCount = clinicAppointments.filter((a) => a.status === 'cancelled').length;
  const lowStockCount = clinicMedicines.filter((m) => m.stock < m.lowStockThreshold).length;
  const collectedRevenue = clinicConsultations
    .filter((c) => c.paymentStatus === 'paid')
    .reduce((sum, c) => sum + c.totalFee, 0);

  const startConsultation = (appt: Appointment) => {
    setSelectedAppointmentId(appt.id);
    if (appt.status === 'waiting' || appt.status === 'booked') {
      updateAppointmentStatus(appt.id, 'in_consultation');
    }
    setDrawerApptId(null);
    setTab('consultations');
  };

  const openBookModal = (opts?: { patientId?: string; time?: string }) => {
    setNewApptPatientId(opts?.patientId);
    setNewApptTime(opts?.time ?? '15:00');
    setNewApptOpen(true);
  };

  const activePatient360 =
    clinicPatients.find((p) => p.id === selectedPatient360Id) ?? clinicPatients[0] ?? null;

  const waitingRoomList = useMemo(
    () =>
      clinicAppointments.filter((a) =>
        ['waiting', 'in_consultation', 'at_reception'].includes(a.status)
      ),
    [clinicAppointments]
  );

  const filteredMedicines = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return clinicMedicines;
    return clinicMedicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.alternatives.some((alt) => alt.toLowerCase().includes(q))
    );
  }, [clinicMedicines, inventorySearch]);

  return (
    <div className="min-h-[calc(100vh-2rem)] lg:h-[calc(100vh-2rem)] flex flex-col lg:flex-row bg-white lg:overflow-hidden">
      {/* Compact Left Rail */}
      <aside className="no-print w-full lg:w-[216px] shrink-0 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between p-3">
        <div className="space-y-4">
          <div className="flex items-center justify-between lg:justify-start gap-2.5 px-2 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-teal-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {activeClinic.monogram}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">{activeUser.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{activeClinic.name}</div>
              </div>
            </div>
            <div className="flex lg:hidden items-center gap-1">
              <Button variant="ghost" size="icon" onClick={resetDemoData} title="Reset demo data">
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={onExit} title="Exit">
                <LogOut className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto text-xs">
            {(
              [
                {
                  id: 'board' as DoctorTab,
                  label: 'Flow Board',
                  icon: Kanban,
                  badge: String(clinicAppointments.length),
                  badgeCls: tab === 'board' ? 'bg-teal-700 text-white' : 'text-slate-400',
                },
                {
                  id: 'consultations' as DoctorTab,
                  label: 'Consultations',
                  icon: Stethoscope,
                },
                {
                  id: 'schedule' as DoctorTab,
                  label: 'Schedule',
                  icon: Calendar,
                  badge: waitingCount ? `${waitingCount} wait` : undefined,
                  badgeCls: 'text-amber-700 bg-amber-100',
                },
                {
                  id: 'patients' as DoctorTab,
                  label: 'Patients 360°',
                  icon: Users,
                  badge: String(clinicPatients.length),
                  badgeCls: 'text-slate-400',
                },
                {
                  id: 'inventory' as DoctorTab,
                  label: 'Inventory',
                  icon: Package,
                  badge: lowStockCount ? `${lowStockCount} low` : undefined,
                  badgeCls: 'text-rose-600 font-semibold',
                },
              ]
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 px-2.5 py-2 rounded-md whitespace-nowrap transition-colors cursor-pointer',
                    active
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className={cn('tabular text-[10px] px-1.5 py-0.5 rounded', item.badgeCls)}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block border-t border-slate-200 pt-3 px-2 space-y-2.5">
          <div className="text-[11px]">
            <div className="font-medium text-slate-700">Today · {format(new Date(), 'MMM d')}</div>
            <div className="tabular text-slate-500 mt-0.5">
              {formatCurrency(collectedRevenue, activeClinic.currency, activeClinic.locale)} collected
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="flex-1" onClick={resetDemoData}>
              <RotateCcw className="w-3 h-3" />
              Reset
            </Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={onExit}>
              <LogOut className="w-3 h-3" />
              Exit
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:overflow-hidden">
        {/* Thin Command Bar */}
        <header className="no-print h-12 shrink-0 border-b border-slate-200 px-4 flex items-center justify-between gap-4 bg-white">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="text-xs text-slate-400 bg-slate-50 hover:bg-white border border-slate-200 rounded-md px-3 py-1.5 w-80 max-w-full flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              Search patient, phone, action...
            </span>
            <kbd className="hidden sm:inline-block text-[10px] border border-slate-200 bg-white px-1.5 rounded text-slate-400">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <Badge variant="amber" className="hidden md:inline-flex gap-1.5 px-2 py-1 text-[11px] tabular">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {waitingCount} Waiting
            </Badge>
            <Badge variant="violet" className="hidden md:inline-flex gap-1.5 px-2 py-1 text-[11px] tabular">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
              {deskCount} At Reception
            </Badge>
            <Button size="sm" onClick={() => openBookModal()}>
              <Plus className="w-3.5 h-3.5" />
              New Appointment
            </Button>
          </div>
        </header>

        {/* TAB 0: Live Clinic Flow Board (Concept 3) */}
        {tab === 'board' && (
          <ClinicFlowBoard
            appointments={clinicAppointments}
            consultations={clinicConsultations}
            currency={activeClinic.currency}
            locale={activeClinic.locale}
            onCardClick={(appt) => setDrawerApptId(appt.id)}
            onNewAppointment={() => openBookModal()}
          />
        )}

        {/* TAB 1: Ember-inspired Hourly Schedule + Live Waiting Room */}
        {tab === 'schedule' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="text-[11px] text-slate-500">Today&apos;s Total</div>
                <div className="text-2xl font-bold tabular text-slate-900">{clinicAppointments.length}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="text-[11px] text-slate-500">Consultations</div>
                <div className="text-2xl font-bold tabular text-teal-700">{consultCount}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="text-[11px] text-slate-500">Procedures (PRP/GFC)</div>
                <div className="text-2xl font-bold tabular text-sky-700">{procedureCount}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="text-[11px] text-slate-500">Cancelled</div>
                <div className="text-2xl font-bold tabular text-rose-600">{cancelledCount}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Day Schedule (2/3 width) */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-900">
                    Day Schedule · {format(new Date(), 'EEE, MMM d')}
                  </div>
                  <span className="text-[11px] text-slate-500">Click any visit for details drawer →</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {DAY_HOURS.map((hour) => {
                    const label = format(new Date(2026, 0, 1, hour, 0), 'hh:00 a');
                    if (hour === 13) {
                      return (
                        <div key={hour} className="flex items-center px-4 py-3 bg-slate-50/80 text-xs">
                          <span className="w-20 tabular text-slate-400 shrink-0">{label}</span>
                          <span className="text-[11px] text-slate-400 italic">Lunch break / Clinic buffer</span>
                        </div>
                      );
                    }
                    const slotAppts = clinicAppointments.filter((a) => {
                      const h = parseISO(a.startTime).getHours();
                      return h === hour;
                    });
                    if (slotAppts.length === 0) {
                      const time24 = `${String(hour).padStart(2, '0')}:00`;
                      return (
                        <div key={hour} className="flex items-center px-4 py-3.5 text-xs">
                          <span className="w-20 tabular text-slate-400 shrink-0">{label}</span>
                          <button
                            type="button"
                            onClick={() => openBookModal({ time: time24 })}
                            className="text-[11px] text-teal-700 hover:underline font-medium cursor-pointer"
                          >
                            + Available slot — click to book
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div key={hour} className="flex items-start gap-3 px-4 py-2.5 text-xs">
                        <span className="w-20 tabular font-medium text-slate-500 pt-2.5 shrink-0">{label}</span>
                        <div className="flex-1 space-y-1.5">
                          {slotAppts.map((a) => {
                            const st = STATUS_STYLE[a.status];
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => setDrawerApptId(a.id)}
                                className={cn(
                                  'w-full text-left border border-slate-200 border-l-4 hover:border-teal-600 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white transition-colors cursor-pointer',
                                  st.border
                                )}
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">{a.patientName}</div>
                                  <div className="text-[11px] text-slate-500 tabular">
                                    {a.treatmentName}
                                    {a.sittingNumber && a.totalSittings ? ` (${a.sittingNumber}/${a.totalSittings})` : ''} · {a.durationMin} min · {format(parseISO(a.startTime), 'h:mm a')}
                                  </div>
                                </div>
                                <Badge variant={st.variant}>{st.label}</Badge>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Waiting Room (1/3 width) */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden self-start">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Waiting Room</span>
                  <Badge variant="amber" className="tabular">{waitingRoomList.length} active</Badge>
                </div>
                <div className="p-3 space-y-2 text-xs">
                  {waitingRoomList.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">Waiting room is clear.</div>
                  ) : (
                    waitingRoomList.map((a) => {
                      const waitMins = Math.max(0, differenceInMinutes(new Date(), parseISO(a.createdAt)));
                      const cardTone =
                        a.status === 'waiting'
                          ? 'border-amber-200 bg-amber-50/40 hover:border-amber-400'
                          : a.status === 'in_consultation'
                          ? 'border-teal-200 bg-teal-50/40 hover:border-teal-400'
                          : 'border-violet-200 bg-violet-50/40 hover:border-violet-400';
                      const labelText =
                        a.status === 'waiting'
                          ? waitMins > 120 ? 'Waiting' : `${waitMins} min wait`
                          : a.status === 'in_consultation'
                          ? 'In room'
                          : 'At Desk';

                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setDrawerApptId(a.id)}
                          className={cn('w-full text-left border rounded-lg p-3 transition-colors cursor-pointer', cardTone)}
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-semibold text-slate-900 truncate">{a.patientName}</span>
                            <span className="tabular text-[11px] font-semibold text-slate-700 shrink-0">{labelText}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular">
                            {a.treatmentName} · {format(parseISO(a.startTime), 'h:mm a')}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Consultations — Switch freely between Split Pad (1) & Focus Rx (2) */}
        {tab === 'consultations' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="h-10 shrink-0 bg-[#F8FAFC] border-b border-slate-200 px-4 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Consultation Layout</span>
              <div className="inline-flex rounded-md bg-slate-200/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setConsultMode('split')}
                  className={cn(
                    'px-2.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer',
                    consultMode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  )}
                >
                  Split Pad
                </button>
                <button
                  type="button"
                  onClick={() => setConsultMode('focus')}
                  className={cn(
                    'px-2.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer',
                    consultMode === 'focus' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600'
                  )}
                >
                  Focus Rx
                </button>
              </div>
            </div>

            {!selectedAppointment ? (
              <div className="flex-1 flex items-center justify-center p-12 text-sm text-slate-500">
                Select a patient from Flow Board or Schedule to start consultation.
              </div>
            ) : consultMode === 'focus' ? (
              <FocusRxPad
                key={`focus-${selectedAppointment.id}`}
                appointment={selectedAppointment}
                queue={clinicAppointments}
                onSwitchAppointment={startConsultation}
                onOpenPatient360={() => {
                  setSelectedPatient360Id(selectedAppointment.patientId);
                  setTab('patients');
                }}
                onSentToReception={(name) =>
                  toast.success(`${name}'s prescription sent to Reception Desk for printing & billing.`)
                }
              />
            ) : (
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
                <ConsultationSplitPane
                  key={`split-${selectedAppointment.id}`}
                  appointment={selectedAppointment}
                  queue={clinicAppointments}
                  onSwitchAppointment={startConsultation}
                  doctorName={activeUser.name}
                  medicines={clinicMedicines}
                  treatments={clinicTreatments}
                  onOpenPatient360={() => {
                    setSelectedPatient360Id(selectedAppointment.patientId);
                    setTab('patients');
                  }}
                  onSentToReception={(name) =>
                    toast.success(`${name}'s prescription sent to Reception Desk for printing & billing.`)
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Tabbed Patient 360° */}
        {tab === 'patients' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 bg-[#FAFBFC] lg:overflow-y-auto divide-y divide-slate-200">
              <div className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 sticky top-0 bg-[#FAFBFC]">
                Patients ({clinicPatients.length})
              </div>
              {clinicPatients.map((p) => {
                const active = activePatient360?.id === p.id;
                const activeMeds = clinicMedicineTrails.filter(
                  (t) => t.patientId === p.id && t.status === 'active'
                ).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPatient360Id(p.id)}
                    className={cn(
                      'w-full text-left px-4 py-3 border-l-2 transition-colors cursor-pointer',
                      active ? 'bg-white border-l-teal-700' : 'border-l-transparent hover:bg-white'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">{p.name}</span>
                      <Badge variant="teal">{activeMeds} active</Badge>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular">
                      {p.age ? `${p.age}${p.gender ?? ''} · ` : ''}{p.phone}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-9 p-5 lg:overflow-y-auto bg-[#F8FAFC]">
              {activePatient360 && (
                <Patient360Panel
                  key={activePatient360.id}
                  patientId={activePatient360.id}
                  patientName={activePatient360.name}
                  phone={activePatient360.phone}
                  age={activePatient360.age}
                  gender={activePatient360.gender}
                  onBookNext={() => openBookModal({ patientId: activePatient360.id })}
                  onOpenDrawer={(id) => setDrawerApptId(id)}
                  onStartConsultation={startConsultation}
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Inventory */}
        {tab === 'inventory' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-sm font-semibold text-slate-900">Clinic Inventory</h1>
                <p className="text-xs text-slate-500">Out-of-stock items auto-route to &quot;Buy outside&quot; with alternatives</p>
              </div>
              <div className="relative w-full max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Search medicine or alternative..."
                  className="pl-8 bg-white"
                />
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Medicine / Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Alternatives</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right px-4">Restock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMedicines.map((m) => (
                    <TableRow key={m.id} className="hover:bg-slate-50">
                      <TableCell className="px-4 font-semibold text-slate-900">{m.name}</TableCell>
                      <TableCell className="text-slate-600">{getCategoryLabel(m.category)}</TableCell>
                      <TableCell className="text-slate-500">{m.alternatives.join(', ') || '—'}</TableCell>
                      <TableCell className="text-right tabular font-medium text-slate-800">
                        {formatCurrency(m.price, activeClinic.currency, activeClinic.locale)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={m.stock < m.lowStockThreshold ? 'rose' : 'teal'} className="tabular">
                          {m.stock === 0 ? 'Out of stock' : `${m.stock} units`}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right px-4">
                        <Button size="sm" variant="outline" onClick={() => updateMedicineStock(m.id, m.stock + 10)}>
                          +10
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Modals & Drawers */}
      <CommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        patients={clinicPatients}
        onNewAppointment={() => openBookModal()}
        onSelectView={(v) => setTab(v)}
        onSelectPatient={(id) => {
          setSelectedPatient360Id(id);
          setTab('patients');
        }}
      />

      <NewAppointmentDialog
        open={newApptOpen}
        onOpenChange={setNewApptOpen}
        defaultPatientId={newApptPatientId}
        defaultTime={newApptTime}
      />

      {drawerAppt && (
        <AppointmentDrawer
          appointment={drawerAppt}
          patient={clinicPatients.find((p) => p.id === drawerAppt.patientId)}
          doctorName={activeUser.name}
          onClose={() => setDrawerApptId(null)}
          onStatusChange={(status) => {
            updateAppointmentStatus(drawerAppt.id, status);
            toast.success(`${drawerAppt.patientName} → ${status.replace('_', ' ')}`);
          }}
          onOpenPatient360={() => {
            setSelectedPatient360Id(drawerAppt.patientId);
            setDrawerApptId(null);
            setTab('patients');
          }}
          onStartConsultation={() => startConsultation(drawerAppt)}
        />
      )}
    </div>
  );
}

function Patient360Panel({
  patientId,
  patientName,
  phone,
  age,
  gender,
  onBookNext,
  onOpenDrawer,
  onStartConsultation,
}: {
  patientId: string;
  patientName: string;
  phone: string;
  age?: number;
  gender?: string;
  onBookNext: () => void;
  onOpenDrawer: (appointmentId: string) => void;
  onStartConsultation: (appt: Appointment) => void;
}) {
  const { activeClinic, clinicAppointments, clinicConsultations, clinicMedicineTrails } = useStore();
  const [pTab, setPTab] = useState<Patient360Tab>('overview');

  const meta = PATIENT_TAGS[patientId] ?? {
    skinType: 'Not recorded',
    allergies: ['None recorded'],
    tags: [],
  };

  const trails = clinicMedicineTrails.filter((t) => t.patientId === patientId);
  const activeTrails = trails.filter((t) => t.status === 'active');
  const stoppedTrails = trails.filter((t) => t.status === 'discontinued');
  const appts = clinicAppointments.filter((a) => a.patientId === patientId);
  const consults = clinicConsultations.filter((c) => c.patientId === patientId);
  const totalSpent = consults.filter((c) => c.paymentStatus === 'paid').reduce((s, c) => s + c.totalFee, 0);
  const latestAppt = appts.sort((a, b) => b.startTime.localeCompare(a.startTime))[0];
  const courseAppt = appts.find((a) => a.sittingNumber && a.totalSittings);

  return (
    <div className="space-y-4">
      {/* Patient Hero Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-teal-700 text-white font-bold text-lg flex items-center justify-center shrink-0">
              {patientName.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{patientName}</h2>
                <Badge variant="teal">Active Care</Badge>
              </div>
              <div className="text-xs text-slate-500 tabular mt-0.5">
                {age ? `${age} yrs · ` : ''}{gender ? `${gender} · ` : ''}{phone}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Badge variant="default">{meta.skinType}</Badge>
                {meta.tags.map((tag) => (
                  <Badge key={tag} variant="teal">{tag}</Badge>
                ))}
                {meta.allergies[0] !== 'None recorded' && (
                  <Badge variant="rose" className="gap-1">
                    <AlertTriangle className="w-2.5 h-2.5" />
                    Allergy: {meta.allergies.join(', ')}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={`tel:${phone.replace(/\s+/g, '')}`}>
                <Phone className="w-3.5 h-3.5" />
                Call
              </a>
            </Button>
            <Button asChild variant="subtle" size="sm">
              <a href={`https://wa.me/${phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </Button>
            <Button size="sm" onClick={onBookNext}>
              + Book Next Sitting
            </Button>
          </div>
        </div>

        {/* 4 Clean Tabs */}
        <div className="flex flex-wrap gap-1 border-t border-slate-100 pt-3">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'timeline', label: 'Timeline' },
              { id: 'visits', label: `Visits (${appts.length})` },
              { id: 'billing', label: `Billing (${consults.length})` },
            ] as const
          ).map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={pTab === item.id ? 'dark' : 'ghost'}
              onClick={() => setPTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {pTab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {courseAppt && courseAppt.sittingNumber && courseAppt.totalSittings && (
              <div className="border border-sky-200 bg-sky-50/40 rounded-lg p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sky-900">
                    {courseAppt.treatmentName} Course Tracker
                  </span>
                  <span className="text-sky-700 font-semibold tabular">
                    Sitting {courseAppt.sittingNumber} of {courseAppt.totalSittings}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: courseAppt.totalSittings }).map((_, idx) => {
                    const num = idx + 1;
                    const done = num < courseAppt.sittingNumber!;
                    const current = num === courseAppt.sittingNumber!;
                    return (
                      <div
                        key={num}
                        className={cn(
                          'flex-1 h-7 rounded-md text-[11px] font-semibold flex items-center justify-center border gap-1',
                          done
                            ? 'bg-teal-700 text-white border-teal-700'
                            : current
                            ? 'bg-white text-sky-800 border-sky-400'
                            : 'bg-white/60 text-slate-400 border-slate-200'
                        )}
                      >
                        {done && <Check className="w-3 h-3" />}S{num}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Regimen ({activeTrails.length})
                </div>
                {latestAppt && (
                  <button
                    type="button"
                    onClick={() => onStartConsultation(latestAppt)}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Modify in Consult →
                  </button>
                )}
              </div>
              {activeTrails.length === 0 ? (
                <div className="text-xs text-slate-400">No active medications.</div>
              ) : (
                activeTrails.map((t) => (
                  <div
                    key={t.id}
                    className="border border-slate-200 rounded-lg px-3.5 py-2.5 flex justify-between items-center text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{t.medicineName}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.quantity}
                        {t.foodTiming ? ` · ${t.foodTiming} food` : ''}
                        {t.frequencyNote ? ` · ${t.frequencyNote}` : ''}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] bg-teal-50 text-teal-800 px-2 py-0.5 rounded font-semibold">
                      {formatMaenCode(t.schedule)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Medication History Timeline
              </div>
              <MedicineHistory trails={trails} />
            </div>
          </div>

          <div className="xl:col-span-4 space-y-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Total Paid</div>
              <div className="text-2xl font-bold text-teal-700 tabular mt-0.5">
                {formatCurrency(totalSpent, activeClinic.currency, activeClinic.locale)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Total Consultations</div>
              <div className="text-2xl font-bold text-slate-900 tabular mt-0.5">{consults.length}</div>
            </div>
            {stoppedTrails.length > 0 && (
              <div className="bg-white border border-rose-200 rounded-xl p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  Discontinued Notes
                </div>
                {stoppedTrails.map((t) => (
                  <div key={t.id}>
                    <div className="font-semibold text-rose-900">{t.medicineName}</div>
                    <div className="text-rose-700">{t.reasonForStopping || 'Stopped by doctor'}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {pTab === 'timeline' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
          <div className="border-l-2 border-slate-200 pl-4 space-y-4">
            {stoppedTrails.map((t) => (
              <div key={t.id}>
                <div className="font-semibold text-rose-900">Stopped {t.medicineName}</div>
                <div className="text-[11px] text-slate-500">
                  {t.endDate ? format(parseISO(t.endDate), 'MMM d, yyyy') : 'Recent'} · {t.reasonForStopping}
                </div>
              </div>
            ))}
            {consults.map((c) => (
              <div key={c.id}>
                <div className="font-semibold text-slate-900">{c.treatmentName}</div>
                <div className="text-[11px] text-slate-500">
                  {format(parseISO(c.createdAt), 'MMM d, yyyy')} · {c.doctorNotes || 'No clinical notes'}
                </div>
              </div>
            ))}
            {stoppedTrails.length === 0 && consults.length === 0 && (
              <div className="text-slate-400">No clinical events recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {pTab === 'visits' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Date & Time</TableHead>
                <TableHead>Visit Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right px-4">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appts.map((a) => {
                const st = STATUS_STYLE[a.status];
                return (
                  <TableRow key={a.id} className="hover:bg-slate-50">
                    <TableCell className="px-4 tabular">{format(parseISO(a.startTime), 'MMM d, yyyy · h:mm a')}</TableCell>
                    <TableCell className="font-semibold text-slate-900">{a.treatmentName}</TableCell>
                    <TableCell><Badge variant={st.variant}>{st.label}</Badge></TableCell>
                    <TableCell className="text-right px-4">
                      <Button size="sm" variant="subtle" onClick={() => onOpenDrawer(a.id)}>
                        View →
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {pTab === 'billing' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right px-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {consults.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-6 text-slate-400">
                    No invoices yet.
                  </TableCell>
                </TableRow>
              ) : (
                consults.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="px-4 tabular">{format(parseISO(c.createdAt), 'MMM d, yyyy')}</TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {c.treatmentName} · {c.prescriptions.length} items
                    </TableCell>
                    <TableCell className="uppercase text-slate-500">{c.paymentMethod ?? '—'}</TableCell>
                    <TableCell className="text-right tabular font-semibold text-slate-900">
                      {formatCurrency(c.totalFee, activeClinic.currency, activeClinic.locale)}
                    </TableCell>
                    <TableCell className="text-right px-4">
                      <Badge variant={c.paymentStatus === 'paid' ? 'teal' : 'amber'} className="uppercase">
                        {c.paymentStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function ConsultationSplitPane({
  appointment,
  queue,
  onSwitchAppointment,
  doctorName,
  medicines,
  treatments,
  onOpenPatient360,
  onSentToReception,
}: {
  appointment: Appointment;
  queue: Appointment[];
  onSwitchAppointment: (appt: Appointment) => void;
  doctorName: string;
  medicines: Medicine[];
  treatments: Array<{ id: string; name: string; defaultPrice: number; isConsultation?: boolean }>;
  onOpenPatient360: () => void;
  onSentToReception: (patientName: string) => void;
}) {
  const {
    activeClinic,
    clinicPatients,
    clinicConsultations,
    clinicMedicineTrails,
    modifyMedicineTrail,
    stopMedicineTrail,
    sendConsultationToReception,
  } = useStore();

  const patient = clinicPatients.find((p) => p.id === appointment.patientId);
  const meta = PATIENT_TAGS[appointment.patientId];
  const patientTrails = useMemo(
    () => clinicMedicineTrails.filter((t) => t.patientId === appointment.patientId),
    [clinicMedicineTrails, appointment.patientId]
  );
  const activeTrails = useMemo(
    () => patientTrails.filter((t) => t.status === 'active'),
    [patientTrails]
  );
  const stoppedTrails = useMemo(
    () => patientTrails.filter((t) => t.status === 'discontinued'),
    [patientTrails]
  );
  const patientHistory = useMemo(
    () => clinicConsultations.filter((c) => c.patientId === appointment.patientId),
    [clinicConsultations, appointment.patientId]
  );

  const [selectedComplaints, setSelectedComplaints] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([]);
  const [regimenChanges, setRegimenChanges] = useState<MedicineTrailChange[]>([]);
  const [discount, setDiscount] = useState(0);
  const [followUpDate, setFollowUpDate] = useState('');
  const [showAddMed, setShowAddMed] = useState(false);
  const [showAddProc, setShowAddProc] = useState(false);
  const [showTrailDrawer, setShowTrailDrawer] = useState(false);

  const [selectedTrail, setSelectedTrail] = useState<MedicineTrail | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<Consultation | null>(null);
  const [printTarget, setPrintTarget] = useState<Consultation | null>(null);

  const matchedTreatment = treatments.find((t) => t.id === appointment.treatmentId);
  const consultationFee = matchedTreatment?.isConsultation
    ? matchedTreatment.defaultPrice
    : activeClinic.defaultConsultationFee;
  const totalFee = calculateConsultationTotal(consultationFee, prescriptions, discount);

  const applyProtocolKit = (kitId: string) => {
    const kit = PROTOCOL_KITS.find((k) => k.id === kitId);
    if (!kit) return;
    const toAdd: PrescriptionItem[] = [];
    for (const name of kit.medicineNames) {
      const med = medicines.find((m) => m.name === name);
      if (!med) continue;
      const isOral = isOralCategory(med.category);
      toAdd.push({
        id: createId('rx'),
        medicineId: med.id,
        medicineName: med.name,
        category: med.category,
        schedule: { m: true, a: false, e: false, n: true },
        foodTiming: isOral ? 'after' : undefined,
        quantity: isOral ? '1 tab' : '1 ml',
        duration: '1 month',
        isPayable: med.stock > 0,
        dispensed: false,
        price: med.price,
      });
    }
    setPrescriptions((prev) => [...prev, ...toAdd]);
    toast.success(`Added ${kit.label} (${toAdd.length} items)`);
  };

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
    setShowAddMed(false);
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
    setShowAddProc(false);
  };

  const handleModify = (
    trailId: string,
    updates: { schedule: DosageSchedule; foodTiming?: FoodTiming; quantity: string; frequencyNote?: string }
  ) => {
    const updated = modifyMedicineTrail(trailId, updates);
    if (updated) {
      setRegimenChanges((prev) => [
        ...prev,
        {
          trailId,
          medicineName: updated.medicineName,
          action: 'modified',
          summary: `${formatMaenCode(updated.schedule)} · ${updated.quantity}`,
        },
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
      selectedComplaints.length ? `Complaints: ${selectedComplaints.join(', ')}.` : '',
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
      discount,
      followUpDate: followUpDate || undefined,
    });
    setSelectedComplaints([]);
    setNotes('');
    setPrescriptions([]);
    setRegimenChanges([]);
    setDiscount(0);
    onSentToReception(appointment.patientName);
  };

  return (
    <>
      <div className="lg:col-span-8 p-6 space-y-5 lg:overflow-y-auto bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">{appointment.patientName}</h2>
              <span className="text-xs text-slate-500">
                {patient?.age ? `${patient.age}${patient.gender ?? ''}` : ''}{' '}
                {patient?.phone ? `· ${patient.phone}` : ''}
              </span>
              {meta?.allergies[0] && meta.allergies[0] !== 'None recorded' && (
                <Badge variant="rose" className="gap-1">
                  <AlertTriangle className="w-2.5 h-2.5" />
                  {meta.allergies[0]}
                </Badge>
              )}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <span>{appointment.treatmentName}</span>
              {appointment.sittingNumber && appointment.totalSittings && (
                <Badge variant="sky">
                  Sitting {appointment.sittingNumber}/{appointment.totalSittings}
                </Badge>
              )}
              <span>·</span>
              <Clock className="w-3 h-3" />
              <span className="tabular">{format(parseISO(appointment.startTime), 'h:mm a')}</span>
            </div>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={onOpenPatient360}>
              Patient 360°
            </Button>
            <Button size="sm" variant="subtle" onClick={() => setShowTrailDrawer(!showTrailDrawer)}>
              {showTrailDrawer ? 'Hide History' : 'Timeline'}
            </Button>
          </div>
        </div>

        {showTrailDrawer && (
          <div className="border border-slate-200 rounded-lg p-4 bg-[#FAFBFC] space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Medication History Timeline
            </div>
            <MedicineHistory trails={patientTrails} />
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Chief Complaints (1-Tap)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CHIEF_COMPLAINTS.map((c) => {
              const active = selectedComplaints.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    setSelectedComplaints((prev) =>
                      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                    )
                  }
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer',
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

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Current Regimen ({activeTrails.length} Active)
            </div>
            <span className="text-[11px] text-slate-400">Click row to modify or stop</span>
          </div>
          {activeTrails.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-400">
              No active medications prescribed yet.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Dose</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeTrails.map((trail) => (
                    <TableRow
                      key={trail.id}
                      onClick={() => setSelectedTrail(trail)}
                      className="hover:bg-teal-50/40 cursor-pointer"
                    >
                      <TableCell className="font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <Pill className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>{trail.medicineName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {trail.frequencyNote ? (
                          <span className="text-slate-600">{trail.frequencyNote}</span>
                        ) : (
                          <>
                            <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                              {formatMaenCode(trail.schedule)}
                            </span>
                            {trail.foodTiming && (
                              <span className="text-slate-500 ml-1.5 capitalize">{trail.foodTiming} food</span>
                            )}
                          </>
                        )}
                      </TableCell>
                      <TableCell className="text-slate-600">{trail.quantity}</TableCell>
                      <TableCell className="text-right text-teal-700 font-semibold">Modify</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Clinical Notes
          </label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Document skin/scalp progress, side effects, and care instructions..."
            className="resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Zap className="w-3.5 h-3.5 text-teal-600" />
            1-Click Protocol Kits
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            {PROTOCOL_KITS.map((kit) => (
              <button
                key={kit.id}
                type="button"
                onClick={() => applyProtocolKit(kit.id)}
                className="text-left border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-lg px-3 py-2 transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900">{kit.label}</div>
                <div className="text-[10px] text-slate-500 truncate">{kit.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              New Prescription / Procedure
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="dark"
                onClick={() => {
                  setShowAddMed(!showAddMed);
                  setShowAddProc(false);
                }}
              >
                <Plus className="w-3 h-3" />
                Add Medicine
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setShowAddProc(!showAddProc);
                  setShowAddMed(false);
                }}
              >
                <Sparkles className="w-3 h-3" />
                Procedure
              </Button>
            </div>
          </div>

          {showAddMed && (
            <div className="grid sm:grid-cols-2 gap-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              {medicines.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => addMedicine(m)}
                  className="text-left rounded-md bg-white border border-slate-200 hover:border-teal-600 px-2.5 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate">{m.name}</div>
                    {m.stock === 0 && m.alternatives.length > 0 && (
                      <div className="text-[10px] text-amber-700 truncate">Alt: {m.alternatives.join(', ')}</div>
                    )}
                  </div>
                  <Badge variant={m.stock > 0 ? 'teal' : 'amber'} className="tabular shrink-0">
                    {m.stock > 0 ? m.stock : 'Out'}
                  </Badge>
                </button>
              ))}
            </div>
          )}

          {showAddProc && (
            <div className="grid sm:grid-cols-2 gap-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              {treatments
                .filter((t) => !t.isConsultation)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => addProcedure(t)}
                    className="text-left rounded-md bg-white border border-slate-200 hover:border-teal-600 px-2.5 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <span className="font-medium text-slate-800 truncate">{t.name}</span>
                    <span className="tabular font-semibold text-teal-700 shrink-0">
                      {formatCurrency(t.defaultPrice, activeClinic.currency, activeClinic.locale)}
                    </span>
                  </button>
                ))}
            </div>
          )}

          {prescriptions.map((p) => {
            const medInfo = p.medicineId ? medicines.find((m) => m.id === p.medicineId) : undefined;
            return (
              <div
                key={p.id}
                className={cn(
                  'border rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs',
                  p.isPayable ? 'border-slate-200 bg-slate-50/60' : 'border-amber-200 bg-amber-50/50'
                )}
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{p.medicineName}</span>
                  {!p.isPayable && (
                    <span className="text-amber-700 ml-2 font-medium">
                      Buy outside
                      {medInfo?.alternatives.length ? ` · Alt: ${medInfo.alternatives.join(', ')}` : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={p.quantity}
                    onChange={(e) =>
                      setPrescriptions((prev) =>
                        prev.map((x) => (x.id === p.id ? { ...x, quantity: e.target.value } : x))
                      )
                    }
                    className="w-20 h-7 text-[11px]"
                  />
                  <Input
                    value={p.duration}
                    onChange={(e) =>
                      setPrescriptions((prev) =>
                        prev.map((x) => (x.id === p.id ? { ...x, duration: e.target.value } : x))
                      )
                    }
                    className="w-20 h-7 text-[11px]"
                  />
                  <span className="tabular font-semibold text-slate-900 w-14 text-right">
                    {p.isPayable ? formatCurrency(p.price, activeClinic.currency, activeClinic.locale) : '₹0'}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-rose-600"
                    onClick={() => setPrescriptions((prev) => prev.filter((x) => x.id !== p.id))}
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {patientHistory.length > 0 && (
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Past Consultations
            </div>
            {patientHistory.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedHistory(h)}
                className="w-full text-left border border-slate-200 hover:border-teal-600 rounded-md px-3 py-2 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-medium text-slate-800 shrink-0">{h.treatmentName}</span>
                  <span className="text-slate-400 truncate min-w-0">— {h.doctorNotes || 'No notes'}</span>
                </span>
                <span className="tabular text-slate-500 shrink-0 ml-2">
                  {format(parseISO(h.createdAt), 'MMM d')}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-[#F8FAFC] p-5 flex flex-col justify-between gap-5 lg:overflow-y-auto">
        <div className="space-y-5">
          {/* Compact Queue Switcher (replaces rigid 3rd column) */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              <span>Today&apos;s Queue</span>
              <span className="tabular">{queue.length} visits</span>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
              {queue.map((appt) => {
                const active = appt.id === appointment.id;
                const badge = STATUS_STYLE[appt.status];
                return (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => onSwitchAppointment(appt)}
                    className={cn(
                      'w-full text-left rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer',
                      active
                        ? 'bg-teal-50 border-teal-600 text-slate-900 font-semibold'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{appt.patientName}</div>
                      <div className="text-[10px] text-slate-500 font-normal truncate tabular">
                        {appt.treatmentName} · {format(parseISO(appt.startTime), 'h:mm a')}
                      </div>
                    </div>
                    <Badge variant={badge.variant} className="shrink-0">{badge.label}</Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Handoff Summary
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Consultation</span>
                <span className="tabular">{formatCurrency(consultationFee, activeClinic.currency, activeClinic.locale)}</span>
              </div>
              {prescriptions
                .filter((p) => p.isPayable)
                .map((p) => (
                  <div key={p.id} className="flex justify-between text-slate-600 gap-2">
                    <span className="truncate">{p.medicineName}</span>
                    <span className="tabular">{formatCurrency(p.price, activeClinic.currency, activeClinic.locale)}</span>
                  </div>
                ))}
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <Input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-20 h-6 text-right tabular text-xs"
                />
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between font-semibold text-slate-900 text-sm">
                <span>Total</span>
                <span className="tabular text-teal-700">
                  {formatCurrency(totalFee, activeClinic.currency, activeClinic.locale)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Follow-Up Date
            </label>
            <Input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="tabular"
            />
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Discontinued Log
            </div>
            {stoppedTrails.length === 0 ? (
              <div className="text-[11px] text-slate-400">No discontinued items.</div>
            ) : (
              <div className="space-y-1.5">
                {stoppedTrails.map((t) => (
                  <div key={t.id} className="bg-white border border-rose-200 rounded-lg p-2.5 text-[11px]">
                    <div className="font-medium text-rose-900">{t.medicineName}</div>
                    <div className="text-rose-700 mt-0.5">{t.reasonForStopping || 'Stopped by doctor'}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1.5 pt-2">
          <Button type="button" size="lg" onClick={handleSend} className="w-full">
            Send to Reception
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
          <div className="text-[11px] text-center text-slate-500">
            Opens on Desk for print & payment
          </div>
        </div>
      </div>

      {selectedTrail && (
        <MedicineModificationModal
          trail={selectedTrail}
          onClose={() => setSelectedTrail(null)}
          onUpdate={handleModify}
          onStop={handleStop}
        />
      )}

      {selectedHistory && (
        <HistoryDetailModal
          clinic={activeClinic}
          consultation={selectedHistory}
          onClose={() => setSelectedHistory(null)}
          onPrint={(c) => setPrintTarget(c)}
        />
      )}

      {printTarget && (
        <PrintPrescriptionModal
          clinic={activeClinic}
          consultation={printTarget}
          patient={clinicPatients.find((p) => p.id === printTarget.patientId)}
          doctorName={doctorName}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </>
  );
}
