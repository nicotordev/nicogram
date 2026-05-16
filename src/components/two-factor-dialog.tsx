"use client";

import { TwoFactorForm } from "@/components/two-factor-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
  username: string;
  statusReason: string | null;
};

export function TwoFactorDialog({
  open,
  onOpenChange,
  accountId,
  username,
  statusReason,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>Verificación en dos pasos</DialogTitle>
          <DialogDescription>
            Introduce el código para completar el acceso a @{username}.
          </DialogDescription>
        </DialogHeader>
        <TwoFactorForm
          accountId={accountId}
          username={username}
          statusReason={statusReason}
          variant="dialog"
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
