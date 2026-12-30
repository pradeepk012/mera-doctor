import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import {
  Printer,
  UserPlus,
  Package,
  Search,
  Plus,
  LogOut,
  RotateCcw,
  ClipboardList,
} from 'lucide-react';
import { useStore } from '../store';
import type { Consultation, MedicineCategory, PaymentMethod } from '../types';
import { cn, formatCurrency, getCategoryLabel } from '../utils';
import { PrintPrescriptionModal } from './PrintPrescriptionModal';

type DeskTab = 'queue' | 'checkin' | 'inventory';

export function ReceptionistDashboard({ onExit }: { onExit: () => void }) {
  const {
    activeClinic,
    clinicUsers,
    clinicPatients,
    clinicTreatments,
    clinicMedicines,
    clinicAppointments,
    clinicConsultations,
    updateAppointmentStatus,
    bookAppointment,
    addPatient,
    markConsultationPrinted,
    updateConsultationBilling,
    collectPayment,
    addMedicine,
    updateMedicineStock,
    resetDemoData,
  } = useStore();

  const doctorName = clinicUsers.find((u) => u.role === 'doctor')?.name ?? 'Doctor';

  const [tab, setTab] = useState<DeskTab>('queue');
  const [selectedConsultId, setSelectedConsultId] = useState<string | null>(null);
  const [printConsult, setPrintConsult] = useState<Consultation | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');

  // Walk-in form
  const [walkInMode, setWalkInMode] = useState<'existing' | 'new'>('existing');
  const [walkInPatientId, setWalkInPatientId] = useState(clinicPatients[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAge, setNewAge] = useState('');
  const [walkInTreatmentId, setWalkInTreatmentId] = useState(clinicTreatments[0]?.id ?? '');

  // Inventory form
  const [stockSearch, setStockSearch] = useState('');
  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medCat, setMedCat] = useState<MedicineCategory>('cream');
  const [medPrice, setMedPrice] = useState('450');
  const [medStock, setMedStock] = useState('20');
  const [medAlts, setMedAlts] = useState('');

  const pendingQueue = useMemo(
    () =>
      clinicConsultations.filter(
        (c) => c.paymentStatus === 'pending' || c.status === 'sent_to_reception' || c.status === 'printed'
      ),
    [clinicConsultations]
  );

  const paidHistory = useMemo(
    () => clinicConsultations.filter((c) => c.paymentStatus === 'paid'),
    [clinicConsultations]
  );

  const selectedConsult = useMemo(
    () => pendingQueue.find((c) => c.id === selectedConsultId) ?? pendingQueue[0] ?? null,
    [pendingQueue, selectedConsultId]
  );

  const todayAppointments = useMemo(
    () => clinicAppointments.filter((a) => a.status !== 'cancelled'),
    [clinicAppointments]
  );

  const filteredMedicines = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    if (!q) return clinicMedicines;
    return clinicMedicines.filter((m) => m.name.toLowerCase().includes(q));
  }, [clinicMedicines, stockSearch]);

  const showToast = (msg: string) => {
    toast.success(msg);
  };

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let pId = walkInPatientId;
    let pName = clinicPatients.find((p) => p.id === walkInPatientId)?.name ?? '';

    if (walkInMode === 'new') {
      if (!newName.trim() || !newPhone.trim()) return;
      const created = addPatient({
        name: newName,
        phone: newPhone,
        age: newAge ? Number(newAge) : undefined,
      });
      pId = created.id;
      pName = created.name;
      setNewName('');
      setNewPhone('');
      setNewAge('');
    }

    if (!pId || !walkInTreatmentId) return;
    bookAppointment({
      patientId: pId,
      patientName: pName,
      treatmentId: walkInTreatmentId,
      startTime: new Date().toISOString(),
      initialStatus: 'waiting',
    });
    showToast(`${pName} checked in to waiting queue.`);
  };

  const handleAddMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    addMedicine({
      name: medName,
      category: medCat,
      price: Number(medPrice) || 0,
      stock: Number(medStock) || 0,
      alternatives: medAlts.split(','),
    });
    setMedName('');
    setMedAlts('');
    setShowAddMed(false);
    showToast(`Added ${medName} to inventory.`);
  };

  return (
    <div className="min-h-[calc(100vh-2rem)] lg:h-[calc(100vh-2rem)] flex flex-col bg-white lg:overflow-hidden">
      {/* Slim Desk Header */}
      <header className="no-print h-12 border-b border-slate-200 px-4 flex items-center justify-between gap-4 bg-[#F8FAFC] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-7 h-7 rounded-md bg-teal-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
            {activeClinic.monogram}
          </div>
          <span className="text-sm font-semibold text-slate-900 truncate">
            Reception Desk · Print & Checkout
          </span>
          {pendingQueue.length > 0 && (
            <span className="text-[11px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded tabular shrink-0">
              {pendingQueue.length} To Print
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-md bg-slate-200/70 p-0.5 text-xs">
            {[
              { id: 'queue' as DeskTab, label: 'Print & Checkout', icon: ClipboardList },
              { id: 'checkin' as DeskTab, label: 'Check-In', icon: UserPlus },
              { id: 'inventory' as DeskTab, label: 'Inventory', icon: Package },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors',
                    active ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={resetDemoData}
            className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
            title="Reset demo data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onExit}
            className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
            title="Exit"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* TAB 1: Print & Checkout Split Pane */}
      {tab === 'queue' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Queue list */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-[#FAFBFC] lg:overflow-y-auto divide-y divide-slate-200">
            <div className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-[#FAFBFC] border-b border-slate-200 sticky top-0">
              Pending Checkout ({pendingQueue.length})
            </div>

            {pendingQueue.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">All prescriptions printed & settled.</div>
            ) : (
              pendingQueue.map((c) => {
                const active = selectedConsult?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedConsultId(c.id)}
                    className={cn(
                      'w-full text-left p-4 border-l-2 transition-colors',
                      active
                        ? 'bg-teal-50/50 border-l-teal-700'
                        : 'bg-white border-l-transparent hover:bg-slate-50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">{c.patientName}</span>
                      <span
                        className={cn(
                          'text-[10px] font-semibold px-2 py-0.5 rounded shrink-0',
                          c.status === 'printed'
                            ? 'bg-teal-50 text-teal-800'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {c.status === 'printed' ? 'Printed' : 'To Print'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {c.treatmentName} · {c.prescriptions.length} items · {format(parseISO(c.createdAt), 'h:mm a')}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 tabular mt-2">
                      {formatCurrency(c.totalFee, activeClinic.currency, activeClinic.locale)}
                    </div>
                  </button>
                );
              })
            )}

            {paidHistory.length > 0 && (
              <>
                <div className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-t border-b border-slate-200">
                  Settled ({paidHistory.length})
                </div>
                {paidHistory.map((c) => (
                  <div key={c.id} className="p-4 bg-white opacity-75">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-medium text-slate-800">{c.patientName}</span>
                      <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">
                        Paid
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {formatCurrency(c.totalFee, activeClinic.currency, activeClinic.locale)} ·{' '}
                      <span className="uppercase">{c.paymentMethod ?? 'cash'}</span>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Active print + billing sheet */}
          <div className="lg:col-span-8 p-6 lg:overflow-y-auto space-y-5 bg-white">
            {!selectedConsult ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                When the doctor clicks <strong className="mx-1 text-slate-700">Send to Reception</strong>, the prescription appears here immediately.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {selectedConsult.patientName} — Prescription & Bill
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Sent by {doctorName} at {format(parseISO(selectedConsult.createdAt), 'h:mm a')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintConsult(selectedConsult)}
                    className="flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {selectedConsult.status === 'printed' ? 'Reprint A4 Sheet' : 'Print A4 Prescription'}
                  </button>
                </div>

                {/* Hairline Dispense Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="text-left font-medium py-2.5 px-3">Item</th>
                        <th className="text-left font-medium py-2.5 px-3">Category</th>
                        <th className="text-left font-medium py-2.5 px-3">Dispense</th>
                        <th className="text-right font-medium py-2.5 px-3">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedConsult.prescriptions.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{p.medicineName}</td>
                          <td className="py-2.5 px-3 text-slate-500">{getCategoryLabel(p.category)}</td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateConsultationBilling(selectedConsult.id, { togglePayableId: p.id })
                              }
                              className={cn(
                                'px-2 py-0.5 rounded font-medium text-[11px] transition-colors',
                                p.isPayable
                                  ? 'text-teal-800 bg-teal-50 hover:bg-teal-100'
                                  : 'text-amber-800 bg-amber-50 hover:bg-amber-100'
                              )}
                            >
                              {p.isPayable ? 'In stock (clinic)' : 'Buy outside'}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular font-medium text-slate-900">
                            {p.isPayable
                              ? formatCurrency(p.price, activeClinic.currency, activeClinic.locale)
                              : '₹0'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Settlement Bar */}
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-end gap-6">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Total Due
                      </div>
                      <div className="text-2xl font-bold text-slate-900 tabular">
                        {formatCurrency(selectedConsult.totalFee, activeClinic.currency, activeClinic.locale)}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                        Discount
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={selectedConsult.discount}
                        onChange={(e) =>
                          updateConsultationBilling(selectedConsult.id, {
                            discount: Number(e.target.value) || 0,
                          })
                        }
                        className="w-24 bg-white border border-slate-300 rounded px-2 py-1 text-xs tabular"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'qr', label: 'UPI / QR' },
                        { id: 'online', label: 'Card' },
                        { id: 'cash', label: 'Cash' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={cn(
                          'px-3 py-2 rounded-md border text-xs font-medium transition-colors',
                          paymentMethod === m.id
                            ? 'border-teal-700 bg-teal-50 text-teal-800 font-semibold'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        collectPayment(selectedConsult.id, paymentMethod);
                        showToast(
                          `Collected ${formatCurrency(
                            selectedConsult.totalFee,
                            activeClinic.currency,
                            activeClinic.locale
                          )} via ${paymentMethod.toUpperCase()} & deducted stock.`
                        );
                      }}
                      className="ml-1 px-4 py-2 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                    >
                      Mark Paid & Complete
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Check-In & Walk-In */}
      {tab === 'checkin' && (
        <div className="flex-1 overflow-y-auto p-5 grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8">
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Appointments
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100">
                  {todayAppointments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 tabular text-slate-500">{format(parseISO(a.startTime), 'h:mm a')}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{a.patientName}</td>
                      <td className="py-3 px-4 text-slate-600">{a.treatmentName}</td>
                      <td className="py-3 px-4">
                        <span className="text-[10px] font-semibold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                          {a.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {a.status === 'booked' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateAppointmentStatus(a.id, 'waiting');
                              showToast(`${a.patientName} checked in.`);
                            }}
                            className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold"
                          >
                            Check In
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleWalkInSubmit}
            className="lg:col-span-4 border border-slate-200 rounded-lg bg-[#FAFBFC] p-4 space-y-3.5 self-start"
          >
            <h2 className="text-sm font-semibold text-slate-900">Add Walk-In Patient</h2>
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 rounded-md text-xs">
              {(['existing', 'new'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWalkInMode(mode)}
                  className={cn(
                    'py-1 rounded capitalize font-medium',
                    walkInMode === mode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>

            {walkInMode === 'existing' ? (
              <select
                value={walkInPatientId}
                onChange={(e) => setWalkInPatientId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {clinicPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.phone})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-2">
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder="Age (optional)"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            )}

            <select
              value={walkInTreatmentId}
              onChange={(e) => setWalkInTreatmentId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {clinicTreatments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.durationMin} min)
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="w-full py-2 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              Send to Waiting Queue
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Inventory */}
      {tab === 'inventory' && (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Search inventory..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddMed(!showAddMed)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>

          {showAddMed && (
            <form
              onSubmit={handleAddMedicine}
              className="border border-slate-200 rounded-lg bg-[#FAFBFC] p-4 grid sm:grid-cols-5 gap-2.5"
            >
              <input
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder="Product name"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <select
                value={medCat}
                onChange={(e) => setMedCat(e.target.value as MedicineCategory)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {(['tablet', 'capsule', 'supplement', 'serum', 'cream', 'shampoo', 'facewash', 'sunscreen'] as MedicineCategory[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {getCategoryLabel(c)}
                    </option>
                  )
                )}
              </select>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={medPrice}
                  onChange={(e) => setMedPrice(e.target.value)}
                  placeholder="Price"
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  value={medStock}
                  onChange={(e) => setMedStock(e.target.value)}
                  placeholder="Qty"
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
              </div>
              <button type="submit" className="rounded-md bg-teal-700 text-white text-xs font-semibold py-1.5">
                Save
              </button>
            </form>
          )}

          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="text-left font-medium py-2.5 px-4">Product</th>
                  <th className="text-left font-medium py-2.5 px-4">Category</th>
                  <th className="text-right font-medium py-2.5 px-4">Price</th>
                  <th className="text-left font-medium py-2.5 px-4">Stock</th>
                  <th className="text-right font-medium py-2.5 px-4">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{m.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{getCategoryLabel(m.category)}</td>
                    <td className="py-2.5 px-4 text-right tabular text-slate-700">
                      {formatCurrency(m.price, activeClinic.currency, activeClinic.locale)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={cn(
                          'tabular text-[11px] font-semibold px-2 py-0.5 rounded',
                          m.stock < m.lowStockThreshold
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-teal-50 text-teal-800'
                        )}
                      >
                        {m.stock} units
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => updateMedicineStock(m.id, m.stock - 1)}
                        className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100"
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMedicineStock(m.id, m.stock + 10)}
                        className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100"
                      >
                        +10
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {printConsult && (
        <PrintPrescriptionModal
          clinic={activeClinic}
          consultation={printConsult}
          patient={clinicPatients.find((p) => p.id === printConsult.patientId)}
          doctorName={doctorName}
          onClose={() => setPrintConsult(null)}
          onPrinted={() => markConsultationPrinted(printConsult.id)}
        />
      )}
    </div>
  );
}
