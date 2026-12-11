"use client";

import { useId } from "react";
import type { Field } from "@/lib/ops/types";

export type Values = Record<string, unknown>;

/** Empty boxes mean "use the default", so they are left out. */
export function cleanValues(values: Values): Values {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "" && value !== undefined));
}

export function OptionFields({
  fields,
  values,
  onChange,
}: {
  fields: Field[];
  values: Values;
  onChange: (values: Values) => void;
}) {
  const prefix = useId();
  const visible = fields.filter((field) => !field.when || field.when(values));
  if (visible.length === 0) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {visible.map((field) => {
        const id = `${prefix}-${field.key}`;
        const value = values[field.key];
        const set = (next: unknown) => onChange({ ...values, [field.key]: next });

        if (field.type === "checkbox") {
          return (
            <label key={field.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-primary" checked={Boolean(value)} onChange={(e) => set(e.target.checked)} />
              {field.label}
            </label>
          );
        }
        return (
          <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
            <label htmlFor={id} className="label">
              {field.label}
              {field.type === "range" && <span className="ml-2 font-normal text-muted">{String(value)}</span>}
            </label>
            {field.type === "select" ? (
              <select id={id} className="input" value={String(value ?? "")} onChange={(e) => set(e.target.value)}>
                {field.choices?.map((choice) => (
                  <option key={choice.value} value={choice.value}>{choice.label}</option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea id={id} className="input min-h-24" placeholder={field.placeholder} value={String(value ?? "")} onChange={(e) => set(e.target.value)} />
            ) : (
              <input
                id={id}
                type={field.type}
                className={field.type === "range" ? "w-full accent-primary" : "input"}
                min={field.min}
                max={field.max}
                placeholder={field.placeholder}
                value={String(value ?? "")}
                onChange={(e) => set(e.target.value)}
              />
            )}
            {field.help && <p className="mt-1 text-xs text-muted">{field.help}</p>}
          </div>
        );
      })}
    </div>
  );
}
