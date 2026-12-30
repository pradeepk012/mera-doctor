import { format, parseISO } from 'date-fns';
import { Printer, X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Clinic, Consultation, UserProfile } from '../types';
import { formatCurrency, formatRegimenSummary, formatScheduleChips } from '../utils';

interface PrintPrescriptionModalProps {
  clinic: Clinic;
  consultation: Consultation;
  patient?: UserProfile;
  doctorName: string;
  onClose: () => void;
  onPrinted?: () => void;
}

export function PrintPrescriptionModal({
  clinic,
  consultation,
  patient,
  doctorName,
  onClose,
  onPrinted,
}: PrintPrescriptionModalProps) {
  const stoppedItems = consultation.regimenChanges.filter((c) => c.action === 'stopped');

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent hideClose className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="no-print px-5 py-3 bg-slate-900 text-white flex items-center justify-between gap-4">
          <div className="text-xs font-medium">Print Preview — {consultation.patientName}</div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                onPrinted?.();
                window.print();
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} className="text-slate-300 hover:text-white hover:bg-slate-800 h-7 w-7">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="print-sheet p-7 space-y-5 text-slate-900 bg-white text-xs">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-700 text-white font-bold text-sm flex items-center justify-center">
                {clinic.monogram}
              </div>
              <div>
                <h1 className="text-xl font-bold leading-tight">{clinic.name}</h1>
                <p className="text-[11px] uppercase tracking-wider text-slate-500">{clinic.subtitle}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{clinic.address}</p>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-600">
              <div className="font-semibold text-slate-900">{doctorName}</div>
              <div>{clinic.phone}</div>
              <div className="mt-1 tabular">Date: {format(parseISO(consultation.createdAt), 'MMM d, yyyy')}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Patient</div>
              <div className="font-semibold text-slate-900">{consultation.patientName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Age / Gender</div>
              <div className="font-medium text-slate-800">{patient?.age ?? '—'} yrs / {patient?.gender ?? '—'}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Visit</div>
              <div className="font-medium text-slate-800">{consultation.treatmentName}</div>
            </div>
          </div>

          {consultation.doctorNotes && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Notes</div>
              <p className="text-slate-800 leading-relaxed">{consultation.doctorNotes}</p>
            </div>
          )}

          <div>
            <div className="text-sm font-bold mb-2">Rx</div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-2">Medicine / Procedure</th>
                  <th className="py-2 px-2">Schedule</th>
                  <th className="py-2 px-2">Instructions</th>
                  <th className="py-2 px-2">Duration</th>
                  <th className="py-2 pl-2 text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consultation.prescriptions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-2 font-medium text-slate-900">{p.medicineName}</td>
                    <td className="py-2 px-2 text-slate-600">
                      {p.category === 'procedure' ? 'In-clinic' : p.frequencyNote || formatScheduleChips(p.schedule)}
                    </td>
                    <td className="py-2 px-2 text-slate-600">{formatRegimenSummary(p)}</td>
                    <td className="py-2 px-2 text-slate-700">{p.duration}</td>
                    <td className="py-2 pl-2 text-right tabular">
                      {p.isPayable ? formatCurrency(p.price, clinic.currency, clinic.locale) : 'Buy outside'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {stoppedItems.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
              <div className="font-semibold text-rose-800 uppercase tracking-wider text-[10px] mb-1">Stop Using</div>
              <ul className="space-y-0.5 text-rose-900">
                {stoppedItems.map((item, i) => (
                  <li key={`${item.trailId}-${i}`}>
                    <span className="font-medium">{item.medicineName}</span>
                    {item.reason ? ` — ${item.reason}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-end justify-between border-t border-slate-200 pt-4">
            <div>
              {consultation.followUpDate && (
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Follow-Up</span>
                  <span className="font-semibold text-slate-900">
                    {format(parseISO(consultation.followUpDate), 'MMMM d, yyyy')}
                  </span>
                </div>
              )}
              <p className="text-[10px] text-slate-400 mt-3 max-w-sm">{clinic.printFooter}</p>
            </div>
            <div className="text-right space-y-1 min-w-[160px] tabular">
              <div className="flex justify-between gap-4 text-slate-500">
                <span>Consultation</span>
                <span>{formatCurrency(consultation.consultationFee, clinic.currency, clinic.locale)}</span>
              </div>
              <div className="flex justify-between gap-4 text-sm font-bold text-slate-900 border-t border-slate-200 pt-1">
                <span>Total</span>
                <span>{formatCurrency(consultation.totalFee, clinic.currency, clinic.locale)}</span>
              </div>
              <div className="text-[10px] uppercase text-slate-500">
                {consultation.paymentStatus === 'paid' ? `Paid (${consultation.paymentMethod ?? 'cash'})` : 'Pending'}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
