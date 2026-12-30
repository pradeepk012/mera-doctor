import { useState } from 'react';
import {
  differenceInCalendarDays,
  eachMonthOfInterval,
  endOfMonth,
  format,
  isValid,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { Info } from 'lucide-react';
import type { MedicineTrail } from '../types';
import { cn, getTrailDisplayDosage } from '../utils';

export function MedicineHistory({ trails }: { trails: MedicineTrail[] }) {
  const [selectedInfoId, setSelectedInfoId] = useState<string | null>(null);

  if (!trails.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
        No medication history recorded yet.
      </div>
    );
  }

  const now = new Date();
  const parsedDates: Date[] = [];
  for (const trail of trails) {
    const start = parseISO(trail.startDate);
    if (isValid(start)) parsedDates.push(start);
    const end = trail.endDate ? parseISO(trail.endDate) : now;
    if (isValid(end)) parsedDates.push(end);
  }
  if (!parsedDates.length) return null;

  const minDate = startOfMonth(new Date(Math.min(...parsedDates.map((d) => d.getTime()))));
  let maxDate = endOfMonth(new Date(Math.max(...parsedDates.map((d) => d.getTime()))));
  if (differenceInCalendarDays(maxDate, minDate) < 1) maxDate = endOfMonth(now);

  const months = eachMonthOfInterval({ start: minDate, end: maxDate });
  const totalDays = Math.max(1, differenceInCalendarDays(maxDate, minDate));

  return (
    <div className="space-y-3 overflow-x-auto pb-1">
      <div className="min-w-[340px] space-y-2.5">
        <div className="flex border-b border-slate-200 pb-1.5">
          {months.map((m) => (
            <div
              key={m.toISOString()}
              style={{ width: `${100 / months.length}%` }}
              className="text-[10px] font-medium uppercase tracking-wider text-slate-400"
            >
              {format(m, 'MMM yy')}
            </div>
          ))}
        </div>

        {trails.map((trail) => {
          const start = parseISO(trail.startDate);
          const end = trail.endDate ? parseISO(trail.endDate) : now;
          if (!isValid(start) || !isValid(end)) return null;

          const leftPct = Math.max(0, Math.min(95, (differenceInCalendarDays(start, minDate) / totalDays) * 100));
          const widthPct = Math.max(6, Math.min(100 - leftPct, (Math.max(3, differenceInCalendarDays(end, start)) / totalDays) * 100));
          const isActive = trail.status === 'active';
          const open = selectedInfoId === trail.id;

          return (
            <div key={trail.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 truncate">{trail.medicineName}</span>
                <span
                  className={cn(
                    'text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0',
                    isActive ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  {isActive ? 'Active' : 'Stopped'}
                </span>
              </div>
              <div className="relative h-5 rounded bg-slate-100">
                <div
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={cn(
                    'absolute top-0.5 bottom-0.5 rounded flex items-center justify-end pr-1',
                    isActive ? 'bg-teal-600' : 'bg-slate-300'
                  )}
                >
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => setSelectedInfoId(open ? null : trail.id)}
                      className="text-slate-700 hover:text-slate-900 bg-white/90 rounded-full p-0.5"
                      title={trail.reasonForStopping ?? 'Discontinued'}
                    >
                      <Info className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 tabular">
                <span className="truncate">{getTrailDisplayDosage(trail)}</span>
                <span className="shrink-0 ml-2">
                  {format(start, 'MMM d')} – {isActive ? 'Now' : format(end, 'MMM d')}
                </span>
              </div>
              {!isActive && open && (
                <div className="rounded-md bg-slate-900 text-white px-2.5 py-1.5 text-[11px]">
                  {trail.reasonForStopping || 'Stopped by doctor'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
