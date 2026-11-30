"use client";

import type { ReactNode } from "react";
import { Button, Modal } from "@/components/ui";
import { FormError } from "@/components/auth/form-helpers";
import type { ApiFetchError } from "@/lib/client/api-error";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Extra content between the description and the buttons (e.g. a required note). */
  children?: ReactNode;
  onConfirm: () => void | Promise<void>;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` for destructive actions. */
  variant?: "primary" | "danger";
  pending?: boolean;
  /** The confirm button is unavailable until the form in `children` is valid. */
  disabled?: boolean;
  error?: ApiFetchError | null;
  size?: "sm" | "md" | "lg";
}

/** Modal that asks for confirmation before an action is sent. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  children,
  onConfirm,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "primary",
  pending = false,
  disabled = false,
  error,
  size = "sm",
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      dismissible={!pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={pending} disabled={disabled}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <FormError error={error ?? null} />
      </div>
    </Modal>
  );
}
