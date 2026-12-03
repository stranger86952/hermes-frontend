// File: src/components/ui/Toast.tsx
import { CloseIcon } from "./Icons";
import "./Toast.css";

export type ToastTone = "default" | "success" | "danger";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="ui-toast-stack" role="region" aria-live="polite" aria-label="通知">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`ui-toast ui-toast--${toast.tone}`}
          role="status"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            className="ui-toast__close"
            onClick={() => onDismiss(toast.id)}
            aria-label="通知を閉じる"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}