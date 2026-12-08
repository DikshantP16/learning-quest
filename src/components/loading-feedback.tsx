"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

export function LoadingSpinner() {
  return <span className="loading-spinner" aria-hidden="true" />;
}

export function DelayedFeedback({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...props} className={`delayed-loading-feedback ${className}`}>{children}</span>;
}

export function PendingLabel({
  pending,
  label,
  children,
  iconOnly = false,
}: {
  pending: boolean;
  label: string;
  children: ReactNode;
  iconOnly?: boolean;
}) {
  return (
    <span className={`pending-label${pending ? " is-pending" : ""}`}>
      <span className="pending-label-rest">{children}</span>
      <span className="pending-label-feedback" aria-hidden="true">
        <LoadingSpinner />
        {!iconOnly && <span>{label}</span>}
      </span>
    </span>
  );
}

type PendingSubmitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type"> & {
  children: ReactNode;
  pendingLabel: string;
  pendingMode?: "label" | "icon";
};

export function PendingSubmitButton({
  children,
  pendingLabel,
  pendingMode = "label",
  ...props
}: PendingSubmitButtonProps) {
  const { pending } = useFormStatus();
  const accessibleName = pending ? pendingLabel : props["aria-label"];

  return (
    <button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      aria-busy={pending || undefined}
      aria-label={accessibleName}
    >
      <PendingLabel pending={pending} label={pendingLabel} iconOnly={pendingMode === "icon"}>{children}</PendingLabel>
    </button>
  );
}
