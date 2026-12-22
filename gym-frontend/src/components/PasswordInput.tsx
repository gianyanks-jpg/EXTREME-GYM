"use client";

import { useState, type ComponentProps } from "react";

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  label: string;
  labelClassName?: string;
  inputClassName?: string;
};

export default function PasswordInput({
  label,
  labelClassName,
  inputClassName,
  ...inputProps
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label className={labelClassName}>
      {label}
      <span className="relative mt-2 block">
        <input
          {...inputProps}
          type={visible ? "text" : "password"}
          className={`${inputClassName ?? ""} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 transition hover:text-emerald-700"
        >
          {visible ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="M3 3l18 18" />
              <path d="M10.6 10.6a2 2 0 002.8 2.8" />
              <path d="M9.9 4.2A10.8 10.8 0 0112 4c5.5 0 9.5 5.3 9.5 8a9 9 0 01-2.1 3.8M6.2 6.2A10.5 10.5 0 002.5 12c0 2.7 4 8 9.5 8a9.5 9.5 0 004.3-1" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
              <path d="M2.5 12c0-2.7 4-8 9.5-8s9.5 5.3 9.5 8-4 8-9.5 8-9.5-5.3-9.5-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </span>
    </label>
  );
}
