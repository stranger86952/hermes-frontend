// File: src/components/ui/Input.tsx
import { useId } from "react";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import "./Input.css";

interface FieldBaseProps {
  label?: string;
  optionalLabel?: string;
  hideRequiredLabel?: boolean;
  hint?: string;
  error?: string;
  tabularNums?: boolean;
}

export type InputProps = FieldBaseProps &
  InputHTMLAttributes<HTMLInputElement>;

export function Input({
  label,
  optionalLabel,
  hideRequiredLabel = false,
  hint,
  error,
  tabularNums = false,
  required,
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
          <span>{label}</span>
          {required && !hideRequiredLabel ? (
            <span className="ui-field__required">必須</span>
          ) : optionalLabel ? (
            <span className="ui-field__optional">{optionalLabel}</span>
          ) : null}
        </label>
      ) : null}
      <input
        id={fieldId}
        required={required}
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
  hideRequiredLabel = false,
  hint,
  error,
  tabularNums = false,
  required,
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
          <span>{label}</span>
          {required && !hideRequiredLabel ? (
            <span className="ui-field__required">必須</span>
          ) : optionalLabel ? (
            <span className="ui-field__optional">{optionalLabel}</span>
          ) : null}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        required={required}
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