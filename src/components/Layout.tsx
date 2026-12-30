import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { LogOut, RotateCcw } from 'lucide-react';
import type { Clinic, UserProfile } from '../types';
import { cn } from '../utils';

interface LayoutProps {
  clinic: Clinic;
  user: UserProfile;
  onLogout: () => void;
  onResetDemo: () => void;
  maxWidth?: 'md' | '7xl';
  children: ReactNode;
}

export function Layout({ clinic, user, onLogout, onResetDemo, maxWidth = '7xl', children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-[#F5F5F0] text-stone-900">
      <header className="no-print sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-stone-200/80">
        <div className={cn('mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4', maxWidth === 'md' ? 'max-w-md' : 'max-w-7xl')}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#5A5A40] text-white flex items-center justify-center font-serif font-semibold text-sm tracking-wide shrink-0 shadow-sm">
              {clinic.monogram}
            </div>
            <div className="min-w-0">
              <div className="font-serif text-base sm:text-lg leading-tight font-medium text-stone-900 truncate">
                {clinic.name}
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-stone-500 truncate">
                {clinic.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {maxWidth !== 'md' && (
              <div className="hidden sm:block text-right mr-2">
                <div className="text-sm font-medium text-stone-900 leading-tight">{user.name}</div>
                <div className="text-[10px] uppercase tracking-widest text-stone-500 capitalize">
                  {user.role}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset demo data"
              className="p-2 rounded-full text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Switch entry"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </header>

      <main
        className={cn(
          'mx-auto px-4 sm:px-6 py-6',
          maxWidth === 'md' ? 'max-w-md pb-32' : 'max-w-7xl pb-24'
        )}
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
