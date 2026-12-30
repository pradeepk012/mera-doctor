export type UserRole = 'doctor' | 'receptionist' | 'patient';

export type Specialty = 'dermatology' | 'dental' | 'general';

export interface Clinic {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  monogram: string;
  specialty: Specialty;
  phone: string;
  address: string;
  currency: string;
  locale: string;
  defaultConsultationFee: number;
  reportingBufferMin: number;
  printFooter: string;
}

export interface UserProfile {
  id: string;
  clinicId: string;
  name: string;
  email?: string;
  phone: string;
  role: UserRole;
  age?: number;
  gender?: 'F' | 'M' | 'Other';
  createdAt: string; // ISO string
}

export interface TreatmentCatalogItem {
  id: string;
  clinicId: string;
  name: string;
  durationMin: number;
  defaultPrice: number;
  typicalSessions: number;
  intervalDays: number;
  notes?: string;
  isConsultation?: boolean;
}

export type MedicineCategory =
  | 'tablet'
  | 'capsule'
  | 'supplement'
  | 'serum'
  | 'cream'
  | 'shampoo'
  | 'facewash'
  | 'sunscreen'
  | 'procedure';

export interface Medicine {
  id: string;
  clinicId: string;
  name: string;
  category: MedicineCategory;
  price: number;
  stock: number;
  lowStockThreshold: number;
  alternatives: string[];
  isPayable: boolean;
}

export interface DosageSchedule {
  m: boolean; // Morning
  a: boolean; // Afternoon
  e: boolean; // Evening
  n: boolean; // Night
}

export type FoodTiming = 'before' | 'after';

export type AppointmentStatus =
  | 'booked'
  | 'waiting'
  | 'in_consultation'
  | 'at_reception'
  | 'completed'
  | 'cancelled';

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  treatmentId: string;
  treatmentName: string;
  sittingNumber?: number;
  totalSittings?: number;
  durationMin: number;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  status: AppointmentStatus;
  createdAt: string; // ISO string
}

export interface PrescriptionItem {
  id: string;
  medicineId?: string;
  medicineName: string;
  category: MedicineCategory;
  schedule: DosageSchedule;
  foodTiming?: FoodTiming;
  quantity: string; // e.g. "1 tab", "1 ml", "1st Sitting"
  frequencyNote?: string; // e.g. "M, W, F" or "Alternate nights"
  duration: string; // e.g. "15 days", "1 month", "Ongoing"
  isPayable: boolean; // false = buy outside
  dispensed?: boolean;
  price: number;
}

export interface MedicineTrailChange {
  trailId: string;
  medicineName: string;
  action: 'modified' | 'stopped' | 'started';
  summary: string;
  reason?: string;
}

export interface MedicineTrail {
  id: string;
  clinicId: string;
  patientId: string;
  medicineName: string;
  category: MedicineCategory;
  schedule: DosageSchedule;
  foodTiming?: FoodTiming;
  quantity: string;
  frequencyNote?: string;
  startDate: string; // YYYY-MM-DD or ISO
  endDate?: string;
  reasonForStopping?: string;
  status: 'active' | 'discontinued';
}

export type ConsultationStatus =
  | 'draft'
  | 'sent_to_reception'
  | 'printed'
  | 'completed';

export type PaymentStatus = 'pending' | 'paid';
export type PaymentMethod = 'qr' | 'online' | 'cash';

export interface Consultation {
  id: string;
  clinicId: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  treatmentName: string;
  doctorNotes: string;
  prescriptions: PrescriptionItem[];
  regimenChanges: MedicineTrailChange[];
  consultationFee: number;
  discount: number;
  totalFee: number;
  status: ConsultationStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  followUpDate?: string; // YYYY-MM-DD
  sentAt?: string;
  printedAt?: string;
  paidAt?: string;
  createdAt: string; // ISO string
}

export interface StopReasonOption {
  label: string;
}

export const STOP_REASON_OPTIONS: string[] = [
  'Alternative medicine given',
  'Reduced dosage',
  'Not comfortable for patient',
  'Course completed',
];

export interface ClinicStoreState {
  version: number;
  activeClinicId: string;
  activeRole: UserRole;
  activePatientId: string;
  clinics: Clinic[];
  users: UserProfile[];
  treatments: TreatmentCatalogItem[];
  medicines: Medicine[];
  appointments: Appointment[];
  consultations: Consultation[];
  medicineTrails: MedicineTrail[];
}
