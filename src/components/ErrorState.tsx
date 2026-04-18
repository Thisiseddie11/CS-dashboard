import { AlertTriangle } from 'lucide-react';

interface Props {
  message: string;
  onRetry?: () => void;
}

export default function ErrorState({ message, onRetry }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-dsat/10 flex items-center justify-center mb-4">
        <AlertTriangle size={28} className="text-dsat" />
      </div>
      <h3 className="text-lg font-semibold text-themed mb-1">Something went wrong</h3>
      <p className="text-sm text-themed-secondary max-w-md mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="accent-bg px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition"
        >
          Try again
        </button>
      )}
    </div>
  );
}
