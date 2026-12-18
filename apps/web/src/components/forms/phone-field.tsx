"use client";

import {
  clampIndianMobileInput,
  isValidIndianMobile,
} from "@docbook/validation";

type PhoneFieldProps = {
  id?: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  /** When true, show a fixed +91 prefix and store only 10 national digits. */
  withCountryPrefix?: boolean;
  placeholder?: string;
  hint?: string;
  error?: string | null;
};

/**
 * Indian mobile input: clamps to 10 digits (6–9…) and supports optional +91 UI.
 */
export function PhoneField({
  id,
  name,
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  className = "uv-field",
  withCountryPrefix = false,
  placeholder = "9876543210",
  hint,
  error,
}: PhoneFieldProps) {
  const inputId = id ?? name ?? "phone";
  const display = withCountryPrefix ? clampIndianMobileInput(value) : value;

  function handleChange(raw: string) {
    onChange(withCountryPrefix ? clampIndianMobileInput(raw) : raw);
  }

  const input = withCountryPrefix ? (
    <div className="flex h-11 items-stretch overflow-hidden rounded-xl border border-border bg-card/70 transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/20">
      <span
        aria-hidden
        className="flex items-center border-r border-border bg-muted px-3 text-sm font-medium text-muted-foreground"
      >
        +91
      </span>
      <input
        id={inputId}
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={10}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        value={display}
        onChange={(e) => handleChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none"
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-hint` : undefined}
      />
    </div>
  ) : (
    <input
      id={inputId}
      name={name}
      type="tel"
      inputMode="numeric"
      autoComplete="tel"
      maxLength={16}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      value={display}
      onChange={(e) => handleChange(e.target.value)}
      className={className}
      aria-invalid={error ? true : undefined}
      aria-describedby={hint || error ? `${inputId}-hint` : undefined}
    />
  );

  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label ? <span>{label}</span> : null}
      {input}
      {error ? (
        <span id={`${inputId}-hint`} className="text-xs text-destructive" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={`${inputId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export function phoneFieldError(
  value: string,
  opts: { required?: boolean; blankOk?: boolean } = {},
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    if (opts.required) return "Mobile number is required.";
    return null;
  }
  if (!isValidIndianMobile(trimmed)) {
    return "Enter a valid 10-digit Indian mobile (starts with 6–9).";
  }
  return null;
}
