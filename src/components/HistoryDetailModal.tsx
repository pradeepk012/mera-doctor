import { format, parseISO } from 'date-fns';
import { Printer } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Clinic, Consultation } from '../types';
import { formatCurrency, formatRegimenSummary } from '../utils';

interface HistoryDetailModalProps {
  clinic: Clinic;
  consultation: Consultation;
  onClose: () => void;
  onPrint?: (consultation: Consultation) => void;
}

export function HistoryDetailModal({ clinic, consultation, onClose, onPrint }: HistoryDetailModalProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col">
        <DialogHeader>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            Consultation Record
          </div>
          <DialogTitle className="mt-0.5">{consultation.treatmentName}</DialogTitle>
          <DialogDescription className="tabular">
            {consultation.patientName} · {format(parseISO(consultation.createdAt), 'MMM d, yyyy · h:mm a')}
          </DialogDescription>
        </DialogHeader>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="border border-slate-200 rounded-lg bg-slate-50/70 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Clinical Notes
            </div>
            <p className="text-slate-800 leading-relaxed">{consultation.doctorNotes || 'No notes recorded.'}</p>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Dose</TableHead>
                  <TableHead className="text-right">Fee</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consultation.prescriptions.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-slate-900">{p.medicineName}</TableCell>
                    <TableCell className="text-slate-500">
                      {p.category === 'procedure' ? p.duration : formatRegimenSummary(p)}
                    </TableCell>
                    <TableCell className="text-right tabular">
                      {p.isPayable ? formatCurrency(p.price, clinic.currency, clinic.locale) : 'Outside'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="rounded-lg bg-slate-900 text-white p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Total</div>
              <div className="text-lg font-bold tabular text-teal-400">
                {formatCurrency(consultation.totalFee, clinic.currency, clinic.locale)}
              </div>
            </div>
            <Badge
              variant={consultation.paymentStatus === 'paid' ? 'teal' : 'amber'}
              className="uppercase"
            >
              {consultation.paymentStatus}
              {consultation.paymentMethod ? ` · ${consultation.paymentMethod}` : ''}
            </Badge>
          </div>
        </div>

        <DialogFooter>
          {onPrint && (
            <Button variant="outline" onClick={() => onPrint(consultation)}>
              <Printer className="w-3.5 h-3.5" />
              Print
            </Button>
          )}
          <Button variant="dark" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
