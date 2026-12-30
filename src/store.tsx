import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addMinutes } from 'date-fns';
import { createInitialState } from './seedData';
import type {
  Appointment,
  AppointmentStatus,
  Clinic,
  ClinicStoreState,
  Consultation,
  DosageSchedule,
  FoodTiming,
  Medicine,
  MedicineCategory,
  MedicineTrail,
  MedicineTrailChange,
  PaymentMethod,
  PrescriptionItem,
  TreatmentCatalogItem,
  UserProfile,
  UserRole,
} from './types';
import { calculateConsultationTotal, createId, formatRegimenSummary } from './utils';

const STORAGE_KEY = 'mera-doctor-state-v1';

function loadState(): ClinicStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as ClinicStoreState;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.clinics) && parsed.clinics.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to clean seed
  }
  return createInitialState();
}

interface BookAppointmentInput {
  patientId: string;
  patientName: string;
  treatmentId: string;
  startTime: string; // ISO
  sittingNumber?: number;
  totalSittings?: number;
  initialStatus?: AppointmentStatus;
}

interface SendConsultationInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  treatmentName: string;
  doctorNotes: string;
  prescriptions: PrescriptionItem[];
  regimenChanges: MedicineTrailChange[];
  consultationFee: number;
  discount: number;
  followUpDate?: string;
}

interface StoreContextValue {
  state: ClinicStoreState;
  activeClinic: Clinic;
  activeUser: UserProfile;
  clinicUsers: UserProfile[];
  clinicPatients: UserProfile[];
  clinicTreatments: TreatmentCatalogItem[];
  clinicMedicines: Medicine[];
  clinicAppointments: Appointment[];
  clinicConsultations: Consultation[];
  clinicMedicineTrails: MedicineTrail[];

  setActiveRole: (role: UserRole) => void;
  setActivePatientId: (patientId: string) => void;
  resetDemoData: () => void;

  // Appointments
  bookAppointment: (input: BookAppointmentInput) => Appointment;
  updateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) => void;

  // Patients
  addPatient: (input: { name: string; phone: string; age?: number; gender?: 'F' | 'M' | 'Other' }) => UserProfile;

  // Medicine Trails (active regimen modifications)
  modifyMedicineTrail: (
    trailId: string,
    updates: { schedule: DosageSchedule; foodTiming?: FoodTiming; quantity: string; frequencyNote?: string }
  ) => MedicineTrail | undefined;
  stopMedicineTrail: (trailId: string, reason: string) => MedicineTrail | undefined;

  // Doctor → Reception handoff
  sendConsultationToReception: (input: SendConsultationInput) => Consultation;

  // Receptionist actions
  markConsultationPrinted: (consultationId: string) => void;
  updateConsultationBilling: (
    consultationId: string,
    updates: { discount?: number; togglePayableId?: string; toggleDispensedId?: string }
  ) => void;
  collectPayment: (consultationId: string, method: PaymentMethod) => void;

  // Inventory actions
  addMedicine: (input: {
    name: string;
    category: MedicineCategory;
    price: number;
    stock: number;
    alternatives: string[];
  }) => void;
  updateMedicineStock: (medicineId: string, newStock: number) => void;
  updateMedicine: (medicineId: string, updates: Partial<Pick<Medicine, 'name' | 'price' | 'stock' | 'alternatives' | 'category'>>) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ClinicStoreState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const activeClinic = useMemo(
    () => state.clinics.find((c) => c.id === state.activeClinicId) ?? state.clinics[0],
    [state.clinics, state.activeClinicId]
  );

  const clinicUsers = useMemo(
    () => state.users.filter((u) => u.clinicId === activeClinic.id),
    [state.users, activeClinic.id]
  );

  const clinicPatients = useMemo(
    () => clinicUsers.filter((u) => u.role === 'patient'),
    [clinicUsers]
  );

  const clinicTreatments = useMemo(
    () => state.treatments.filter((t) => t.clinicId === activeClinic.id),
    [state.treatments, activeClinic.id]
  );

  const clinicMedicines = useMemo(
    () => state.medicines.filter((m) => m.clinicId === activeClinic.id),
    [state.medicines, activeClinic.id]
  );

  const clinicAppointments = useMemo(
    () => state.appointments.filter((a) => a.clinicId === activeClinic.id),
    [state.appointments, activeClinic.id]
  );

  const clinicConsultations = useMemo(
    () => state.consultations.filter((c) => c.clinicId === activeClinic.id),
    [state.consultations, activeClinic.id]
  );

  const clinicMedicineTrails = useMemo(
    () => state.medicineTrails.filter((t) => t.clinicId === activeClinic.id),
    [state.medicineTrails, activeClinic.id]
  );

  const activeUser = useMemo(() => {
    if (state.activeRole === 'patient') {
      return (
        clinicPatients.find((p) => p.id === state.activePatientId) ??
        clinicPatients[0] ??
        clinicUsers[0]
      );
    }
    return clinicUsers.find((u) => u.role === state.activeRole) ?? clinicUsers[0];
  }, [clinicUsers, clinicPatients, state.activeRole, state.activePatientId]);

  const setActiveRole = (role: UserRole) => {
    setState((prev) => ({ ...prev, activeRole: role }));
  };

  const setActivePatientId = (patientId: string) => {
    setState((prev) => ({ ...prev, activePatientId: patientId }));
  };

  const resetDemoData = () => {
    const fresh = createInitialState();
    setState(fresh);
  };

  const bookAppointment = (input: BookAppointmentInput): Appointment => {
    const treatment =
      state.treatments.find((t) => t.id === input.treatmentId && t.clinicId === activeClinic.id) ??
      clinicTreatments[0];
    const start = new Date(input.startTime);
    const end = addMinutes(start, treatment.durationMin);
    const appt: Appointment = {
      id: createId('apt'),
      clinicId: activeClinic.id,
      patientId: input.patientId,
      patientName: input.patientName,
      treatmentId: treatment.id,
      treatmentName: treatment.name,
      sittingNumber: input.sittingNumber,
      totalSittings: input.totalSittings ?? (treatment.typicalSessions > 1 ? treatment.typicalSessions : undefined),
      durationMin: treatment.durationMin,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      status: input.initialStatus ?? 'booked',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, appointments: [appt, ...prev.appointments] }));
    return appt;
  };

  const updateAppointmentStatus = (appointmentId: string, status: AppointmentStatus) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status } : a
      ),
    }));
  };

  const addPatient = (input: { name: string; phone: string; age?: number; gender?: 'F' | 'M' | 'Other' }) => {
    const patient: UserProfile = {
      id: createId('pat'),
      clinicId: activeClinic.id,
      name: input.name.trim(),
      phone: input.phone.trim(),
      role: 'patient',
      age: input.age,
      gender: input.gender,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, users: [...prev.users, patient] }));
    return patient;
  };

  const modifyMedicineTrail = (
    trailId: string,
    updates: { schedule: DosageSchedule; foodTiming?: FoodTiming; quantity: string; frequencyNote?: string }
  ) => {
    let updated: MedicineTrail | undefined;
    setState((prev) => ({
      ...prev,
      medicineTrails: prev.medicineTrails.map((t) => {
        if (t.id !== trailId) return t;
        updated = { ...t, ...updates };
        return updated;
      }),
    }));
    return updated;
  };

  const stopMedicineTrail = (trailId: string, reason: string) => {
    let updated: MedicineTrail | undefined;
    const todayIso = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      medicineTrails: prev.medicineTrails.map((t) => {
        if (t.id !== trailId) return t;
        updated = {
          ...t,
          status: 'discontinued',
          endDate: todayIso,
          reasonForStopping: reason.trim() || 'Stopped by doctor',
        };
        return updated;
      }),
    }));
    return updated;
  };

  const sendConsultationToReception = (input: SendConsultationInput): Consultation => {
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);
    const totalFee = calculateConsultationTotal(input.consultationFee, input.prescriptions, input.discount);

    const consultation: Consultation = {
      id: createId('cons'),
      clinicId: activeClinic.id,
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      patientName: input.patientName,
      treatmentName: input.treatmentName,
      doctorNotes: input.doctorNotes,
      prescriptions: input.prescriptions,
      regimenChanges: input.regimenChanges,
      consultationFee: input.consultationFee,
      discount: input.discount,
      totalFee,
      status: 'sent_to_reception',
      paymentStatus: 'pending',
      followUpDate: input.followUpDate,
      sentAt: nowIso,
      createdAt: nowIso,
    };

    // Add newly prescribed non-procedure medicines to the patient's active regimen trails
    const newTrails: MedicineTrail[] = input.prescriptions
      .filter((p) => p.category !== 'procedure')
      .map((p) => ({
        id: createId('tr'),
        clinicId: activeClinic.id,
        patientId: input.patientId,
        medicineName: p.medicineName,
        category: p.category,
        schedule: p.schedule,
        foodTiming: p.foodTiming,
        quantity: p.quantity,
        frequencyNote: p.frequencyNote,
        startDate: todayDate,
        status: 'active',
      }));

    if (newTrails.length > 0) {
      consultation.regimenChanges = [
        ...consultation.regimenChanges,
        ...newTrails.map((t) => ({
          trailId: t.id,
          medicineName: t.medicineName,
          action: 'started' as const,
          summary: formatRegimenSummary(t),
        })),
      ];
    }

    setState((prev) => ({
      ...prev,
      consultations: [consultation, ...prev.consultations],
      medicineTrails: [...prev.medicineTrails, ...newTrails],
      appointments: prev.appointments.map((a) =>
        a.id === input.appointmentId ? { ...a, status: 'at_reception' } : a
      ),
    }));

    return consultation;
  };

  const markConsultationPrinted = (consultationId: string) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((c) =>
        c.id === consultationId
          ? {
              ...c,
              status: c.status === 'sent_to_reception' ? 'printed' : c.status,
              printedAt: c.printedAt ?? new Date().toISOString(),
            }
          : c
      ),
    }));
  };

  const updateConsultationBilling = (
    consultationId: string,
    updates: { discount?: number; togglePayableId?: string; toggleDispensedId?: string }
  ) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((c) => {
        if (c.id !== consultationId) return c;
        const prescriptions = c.prescriptions.map((p) => {
          if (updates.togglePayableId && p.id === updates.togglePayableId) {
            return { ...p, isPayable: !p.isPayable };
          }
          if (updates.toggleDispensedId && p.id === updates.toggleDispensedId) {
            return { ...p, dispensed: !p.dispensed };
          }
          return p;
        });
        const discount = updates.discount !== undefined ? Math.max(0, updates.discount) : c.discount;
        const totalFee = calculateConsultationTotal(c.consultationFee, prescriptions, discount);
        return { ...c, prescriptions, discount, totalFee };
      }),
    }));
  };

  const collectPayment = (consultationId: string, method: PaymentMethod) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.consultations.find((c) => c.id === consultationId);
      if (!target) return prev;

      // Deduct stock once for payable clinic medicines when transitioning from pending -> paid
      const shouldDeduct = target.paymentStatus === 'pending';
      const nextMedicines = shouldDeduct
        ? prev.medicines.map((m) => {
            const qtyUsed = target.prescriptions.filter(
              (p) => p.isPayable && p.medicineId === m.id
            ).length;
            if (qtyUsed === 0) return m;
            return { ...m, stock: Math.max(0, m.stock - qtyUsed) };
          })
        : prev.medicines;

      return {
        ...prev,
        medicines: nextMedicines,
        consultations: prev.consultations.map((c) =>
          c.id === consultationId
            ? {
                ...c,
                paymentStatus: 'paid',
                paymentMethod: method,
                status: 'completed',
                paidAt: nowIso,
                prescriptions: c.prescriptions.map((p) =>
                  p.isPayable ? { ...p, dispensed: true } : p
                ),
              }
            : c
        ),
        appointments: prev.appointments.map((a) =>
          a.id === target.appointmentId ? { ...a, status: 'completed' } : a
        ),
      };
    });
  };

  const addMedicine = (input: {
    name: string;
    category: MedicineCategory;
    price: number;
    stock: number;
    alternatives: string[];
  }) => {
    const med: Medicine = {
      id: createId('med'),
      clinicId: activeClinic.id,
      name: input.name.trim(),
      category: input.category,
      price: Math.max(0, input.price),
      stock: Math.max(0, input.stock),
      lowStockThreshold: 10,
      alternatives: input.alternatives.map((a) => a.trim()).filter(Boolean),
      isPayable: true,
    };
    setState((prev) => ({ ...prev, medicines: [med, ...prev.medicines] }));
  };

  const updateMedicineStock = (medicineId: string, newStock: number) => {
    setState((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) =>
        m.id === medicineId ? { ...m, stock: Math.max(0, newStock) } : m
      ),
    }));
  };

  const updateMedicine = (
    medicineId: string,
    updates: Partial<Pick<Medicine, 'name' | 'price' | 'stock' | 'alternatives' | 'category'>>
  ) => {
    setState((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) => (m.id === medicineId ? { ...m, ...updates } : m)),
    }));
  };

  return (
    <StoreContext.Provider
      value={{
        state,
        activeClinic,
        activeUser,
        clinicUsers,
        clinicPatients,
        clinicTreatments,
        clinicMedicines,
        clinicAppointments,
        clinicConsultations,
        clinicMedicineTrails,
        setActiveRole,
        setActivePatientId,
        resetDemoData,
        bookAppointment,
        updateAppointmentStatus,
        addPatient,
        modifyMedicineTrail,
        stopMedicineTrail,
        sendConsultationToReception,
        markConsultationPrinted,
        updateConsultationBilling,
        collectPayment,
        addMedicine,
        updateMedicineStock,
        updateMedicine,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
