import type { ReactNode } from "react";
import { Label } from "src/shared/ui/label";

type FormFieldProps = {
  label: string;
  hideLabel?: boolean;
  error?: string;
  children: ReactNode;
};

export function FormField({
  label,
  hideLabel,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className={hideLabel ? "sr-only" : undefined}>{label}</Label>
      {children}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
