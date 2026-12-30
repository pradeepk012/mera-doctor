import { useState } from 'react';
import { Stethoscope, ClipboardList, Smartphone, ArrowRight } from 'lucide-react';
import { StoreProvider, useStore } from './store';
import type { UserRole } from './types';
import { cn } from './utils';
import { DoctorDashboard } from './components/DoctorDashboard';
import { ReceptionistDashboard } from './components/ReceptionistDashboard';
import { PatientDashboard } from './components/PatientDashboard';

function AppShell() {
  const { activeClinic, state, setActiveRole } = useStore();
  const [entered, setEntered] = useState(false);

  const enterAs = (role: UserRole) => {
    setActiveRole(role);
    setEntered(true);
  };

  if (!entered) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-7 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
            <div className="w-10 h-10 rounded-lg bg-teal-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {activeClinic.monogram}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                Mera Doctor
              </div>
              <h1 className="text-lg font-semibold text-slate-900 leading-tight">{activeClinic.name}</h1>
              <p className="text-xs text-slate-500">{activeClinic.subtitle}</p>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => enterAs('doctor')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Stethoscope className="w-4 h-4" />
                Doctor Workspace
              </span>
              <ArrowRight className="w-4 h-4 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => enterAs('receptionist')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <ClipboardList className="w-4 h-4" />
                Reception Desk
              </span>
              <ArrowRight className="w-4 h-4 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => enterAs('patient')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-slate-500" />
                Patient Mobile View
              </span>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </button>
          </div>

          <div className="text-[11px] text-slate-400 text-center pt-1">
            Local prototype · Changes saved automatically in browser
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Slim Demo Role Bar — zero overlap with CTAs, tables, or mobile nav */}
      <div className="no-print h-8 shrink-0 bg-slate-900 text-slate-300 px-3 flex items-center justify-between text-[11px] z-[900]">
        <span className="font-medium text-slate-400 truncate hidden sm:inline">
          Mera Doctor · Demo View
        </span>
        <div className="flex items-center gap-1 mx-auto sm:mx-0">
          {(
            [
              { id: 'doctor', label: 'Doctor' },
              { id: 'receptionist', label: 'Reception Desk' },
              { id: 'patient', label: 'Patient Mobile' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRole(item.id)}
              className={cn(
                'px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer',
                state.activeRole === item.id
                  ? 'bg-teal-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {state.activeRole === 'doctor' && <DoctorDashboard onExit={() => setEntered(false)} />}
        {state.activeRole === 'receptionist' && <ReceptionistDashboard onExit={() => setEntered(false)} />}
        {state.activeRole === 'patient' && <PatientDashboard onExit={() => setEntered(false)} />}
      </div>
    </div>
  );
}

export function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
