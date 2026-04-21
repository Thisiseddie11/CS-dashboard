import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  labelledBy?: string;
  /** Optional label for debug logs to distinguish multiple modals. */
  debugLabel?: string;
}

export default function DeepDiveModal({ open, onClose, children, labelledBy, debugLabel }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    // Lock body scroll while modal is open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // #region agent log
    fetch('http://127.0.0.1:7705/ingest/1c2da882-55b5-497c-8e8e-239686cdb4f5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'9a1453'},body:JSON.stringify({sessionId:'9a1453',hypothesisId:'H1,H2,H3',location:'DeepDiveModal.tsx:effect-setup',message:'modal effect setup',data:{label:debugLabel||'?',open,prevOverflow,bodyAfterSet:document.body.style.overflow,dialogsInDom:document.querySelectorAll('[role="dialog"]').length},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
    return () => {
      window.removeEventListener('keydown', onKey);
      const bodyBeforeRestore = document.body.style.overflow;
      document.body.style.overflow = prevOverflow;
      // #region agent log
      fetch('http://127.0.0.1:7705/ingest/1c2da882-55b5-497c-8e8e-239686cdb4f5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'9a1453'},body:JSON.stringify({sessionId:'9a1453',hypothesisId:'H1,H2,H3',location:'DeepDiveModal.tsx:effect-cleanup',message:'modal effect cleanup',data:{label:debugLabel||'?',prevRestored:prevOverflow,bodyBeforeRestore,bodyAfterRestore:document.body.style.overflow,dialogsInDom:document.querySelectorAll('[role="dialog"]').length},timestamp:Date.now()})}).catch(()=>{});
      // #endregion
    };
  }, [open, onClose, debugLabel]);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative bg-themed-card border border-themed rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 p-1.5 rounded-full text-themed-muted hover:text-themed hover:bg-themed-surface transition z-10"
        >
          <X size={16} />
        </button>
        <div className="overflow-auto flex-1">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
