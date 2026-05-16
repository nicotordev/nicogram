"use client";

import { deleteInstagramAccountAction } from "@/actions/instagram-account";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export function RemoveAccountButton({
  accountId,
  username,
  redirectHome = false,
  trigger = "icon",
}: {
  accountId: string;
  username: string;
  redirectHome?: boolean;
  trigger?: "icon" | "button";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteInstagramAccountAction(accountId);
      if (result.ok) {
        toast.success("Cuenta eliminada");
        setOpen(false);
        if (redirectHome) {
          router.push("/");
        }
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger === "icon" ? (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Eliminar cuenta @${username}`}
          onClick={() => setOpen(true)}
        >
          <Trash2Icon className="size-4" />
        </Button>
      ) : (
        <Button
          type="button"
          variant="destructive"
          className="w-full gap-2 sm:w-auto"
          onClick={() => setOpen(true)}
        >
          <Trash2Icon className="size-4" />
          Eliminar cuenta
        </Button>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminar cuenta</AlertDialogTitle>
          <AlertDialogDescription>
            Se borrará <span className="font-medium">@{username}</span> y todo
            lo asociado a este workspace en la base de datos local. No podrás
            deshacer esta acción.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="border-t-0 bg-transparent p-2 pt-2 sm:justify-end">
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={confirmDelete}
          >
            {isPending ? "Eliminando…" : "Eliminar"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
