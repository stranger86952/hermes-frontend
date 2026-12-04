// File: src/components/ui/Spinner.tsx
import "./Spinner.css";

export type SpinnerSize = "sm" | "md" | "lg";

export interface SpinnerProps {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}

export function Spinner({
  size = "md",
  label = "読み込み中",
  className = "",
}: SpinnerProps) {
  return (
    <span
      className={`ui-spinner ui-spinner--${size} ${className}`.trim()}
      role="status"
      aria-label={label}
    />
  );
}

export interface LoadingStateProps {
  message?: string;
  inline?: boolean;
}

export function LoadingState({
  message = "読み込み中...",
  inline = false,
}: LoadingStateProps) {
  return (
    <div
      className={`ui-loading-state ${inline ? "ui-loading-state--inline" : ""}`.trim()}
      role="status"
    >
      <Spinner size={inline ? "sm" : "md"} label={message} />
      <span>{message}</span>
    </div>
  );
}