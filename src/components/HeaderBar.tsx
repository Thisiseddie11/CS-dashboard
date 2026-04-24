import { BarChart3, Calendar, Database, Clock, MonitorSmartphone, LayoutDashboard, Presentation, Users2, ClipboardCheck } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useFilteredData } from '../hooks/useFilteredData';
import { usePwa } from '../hooks/usePwa';
import ThemeSwitcher from './ThemeSwitcher';
import { formatDate } from '../utils/formatters';
import type { AppPage } from '../types';

export default function HeaderBar() {
  const rawData = useStore((s) => s.rawData);
  const uploadState = useStore((s) => s.uploadState);
  const currentPage = useStore((s) => s.currentPage);
  const setCurrentPage = useStore((s) => s.setCurrentPage);
  const filtered = useFilteredData();
  const { canInstall, install } = usePwa();

  const dateTimes = filtered.reduce<{ min: number; max: number } | null>((acc, r) => {
    if (!r.date) return acc;
    const t = r.date.getTime();
    if (!acc) return { min: t, max: t };
    return { min: t < acc.min ? t : acc.min, max: t > acc.max ? t : acc.max };
  }, null);
  const minDate = dateTimes ? new Date(dateTimes.min) : null;
  const maxDate = dateTimes ? new Date(dateTimes.max) : null;

  const tabs: { id: AppPage; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={14} /> },
    { id: 'team-performance', label: 'Team Performance', icon: <Users2 size={14} /> },
    { id: 'bd-report', label: 'BD Report', icon: <Presentation size={14} /> },
    { id: 'qa-dashboard', label: 'QA data', icon: <ClipboardCheck size={14} /> },
  ];

  return (
    <header className="sticky top-0 z-50 bg-themed-card border-b border-themed px-4 sm:px-6 py-3 sm:py-4 shadow-sm">
      <div className="max-w-[1600px] mx-auto w-full flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl accent-bg flex items-center justify-center shrink-0">
              <BarChart3 size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-themed truncate">CS Ops Dashboard</h1>
              <p className="text-xs text-themed-muted">by Noureddine Hassadi</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canInstall && (
              <button
                onClick={install}
                className="flex items-center gap-1.5 accent-bg px-3 py-1.5 rounded-lg text-xs font-semibold hover:opacity-90 transition"
              >
                <MonitorSmartphone size={14} />
                Install App
              </button>
            )}
            <ThemeSwitcher />
          </div>
        </div>

        <nav
          aria-label="Main pages"
          className="flex flex-wrap items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1 w-full"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCurrentPage(t.id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                currentPage === t.id
                  ? 'accent-bg'
                  : 'text-themed-muted hover:text-themed'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>

        {uploadState.status === 'success' && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-themed-secondary">
            <span className="flex items-center gap-1.5">
              <Calendar size={13} />
              {formatDate(minDate)} — {formatDate(maxDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Database size={13} />
              {filtered.length.toLocaleString()} / {rawData.length.toLocaleString()} records
            </span>
            <span className="flex items-center gap-1.5">
              <Clock size={13} />
              Updated {new Date().toLocaleTimeString()}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
