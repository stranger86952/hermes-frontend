// File: src/components/ui/Input.tsx
import { useId } from "react";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import "./Input.css";

interface FieldBaseProps {
  label?: string;
  optionalLabel?: string;
  hint?: string;
  error?: string;
  tabularNums?: boolean;
}

export type InputProps = FieldBaseProps &
  InputHTMLAttributes<HTMLInputElement>;

export function Input({
  label,
  optionalLabel,
  hint,
  error,
  tabularNums = false,
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const controlClasses = [
    "ui-field__control",
    error ? "ui-field__control--error" : "",
    tabularNums ? "tabular-nums" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="ui-field">
      {label ? (
        <label className="ui-field__label" htmlFor={fieldId}>
          {label}
          {optionalLabel ? (
            <span className="ui-field__optional">{optionalLabel}</span>
          ) : null}
        </label>
      ) : null}
      <input
        id={fieldId}
        className={controlClasses}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error ? (
        <span className="ui-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="ui-field__hint">{hint}</span>
      ) : null}
    </div>
  );
}

export type TextareaProps = FieldBaseProps &
  TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({
  label,
  optionalLabel,
  hint,
  error,
  tabularNums = false,
  id,
  className = "",
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const controlClasses = [
    "ui-field__control",
    "ui-field__control--textarea",
    error ? "ui-field__control--error" : "",
    tabularNums ? "tabular-nums" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="ui-field">
      {label ? (
        <label className="ui-field__label" htmlFor={fieldId}>
          {label}
          {optionalLabel ? (
            <span className="ui-field__optional">{optionalLabel}</span>
          ) : null}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        className={controlClasses}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error ? (
        <span className="ui-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="ui-field__hint">{hint}</span>
      ) : null}
    </div>
  );
}