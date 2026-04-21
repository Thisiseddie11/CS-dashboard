import { BarChart3, Calendar, Database, Clock, MonitorSmartphone, LayoutDashboard, Presentation, Users2 } from 'lucide-react';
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
  ];

  return (
    <header className="bg-themed-card border-b border-themed px-6 py-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl accent-bg flex items-center justify-center">
            <BarChart3 size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-themed">CS Ops Dashboard</h1>
            <p className="text-xs text-themed-muted">by Noureddine</p>
          </div>

          <nav className="ml-4 flex items-center gap-1 bg-themed-surface border border-themed rounded-lg p-1">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setCurrentPage(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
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
        </div>

        {uploadState.status === 'success' && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-themed-secondary">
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

        <div className="flex items-center gap-2">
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
    </header>
  );
}
