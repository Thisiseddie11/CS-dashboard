import { BarChart3 } from 'lucide-react';

export default function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
      <div className="w-20 h-20 rounded-3xl bg-themed-surface flex items-center justify-center mb-6">
        <BarChart3 size={36} className="text-themed-muted" />
      </div>
      <h2 className="text-2xl font-bold text-themed mb-2">Welcome to CS Ops Dashboard</h2>
      <p className="text-themed-secondary max-w-md mb-8">
        Upload your customer support CSV file to generate real-time KPIs,
        trends, agent analytics, and operational insights.
      </p>
      <div className="bg-themed-card border border-themed rounded-2xl p-6 max-w-lg w-full text-left">
        <h3 className="text-sm font-semibold text-themed mb-3">Getting started</h3>
        <ol className="text-xs text-themed-secondary space-y-2 list-decimal list-inside">
          <li>Use the upload area above to drop your CSV file</li>
          <li>The dashboard will auto-detect columns and map them</li>
          <li>Apply filters, drill into agents, and explore trends</li>
          <li>Switch themes or export data as needed</li>
        </ol>
        <div className="mt-4 pt-3 border-t border-themed">
          <p className="text-[11px] text-themed-muted">
            Expected columns: Date, Operator, Question_0 (CSAT/DSAT/Neutral),
            Speed of Answer, Waiting Time, Handle Time, Service Level, Country, City,
            Language, Contact Category, Contact Reason, Vertical, Status, and more.
          </p>
        </div>
      </div>
    </div>
  );
}
