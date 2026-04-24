import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function Methodology() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-themed bg-themed-surface/30 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-themed hover:bg-themed-surface/50 transition"
      >
        <span>Methodology</span>
        {open ? <ChevronUp size={14} className="text-themed-muted" /> : <ChevronDown size={14} className="text-themed-muted" />}
      </button>
      {open && (
        <div className="px-4 pb-3 text-[10px] text-themed-muted space-y-2 border-t border-themed/60 leading-relaxed">
          <p>
            <strong className="text-themed">Repeat contact</strong> uses <strong>User ID</strong> and{' '}
            <strong>Creation Time</strong> (fallback: Date). Rows are ordered per user; a contact counts as a repeat
            within W hours if the gap from the <em>previous</em> contact by the same user is in (0, W]. Repeat rate =
            repeats / contacts with non-empty User ID.
          </p>
          <p>
            <strong className="text-themed">FCR proxy</strong> is <strong>100% − Repeat@72h</strong> (percentage
            points), a directional proxy for first-contact resolution, not a formal FCR definition.
          </p>
          <p>
            <strong className="text-themed">Bot vs human</strong>: <strong>empty Operator</strong> = bot-handled;
            non-empty = human agent. Bot escalation = same User ID has a human-handled row within 2 hours after a bot
            row. Containment is the complement among bot rows.
          </p>
          <p>
            <strong className="text-themed">Normalized CSAT</strong> compares each agent’s raw CSAT% to the{' '}
            <em>expected</em> rate from the team’s category+language strata (indirect standardization), then rescales
            toward the team CSAT% for readability. Use alongside raw CSAT and volume.
          </p>
          <p>
            <strong className="text-themed">Correlations</strong> use Pearson on human rows with non-null time metrics;
            service level is coded 1 = In SL else 0; CSAT/DSAT are 0/1; repeat is repeat-within-72h flag.
          </p>
        </div>
      )}
    </div>
  );
}
