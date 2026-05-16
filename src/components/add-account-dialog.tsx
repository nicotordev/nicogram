"use client";

import { createInstagramAccountAction } from "@/actions/instagram-account";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export default function AddAccountDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <DialogTrigger
        nativeButton={false}
        render={
          <Button variant="outline" className="gap-2">
            <PlusIcon className="size-4" />
            Añadir cuenta
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>Nueva cuenta de Instagram</DialogTitle>
          <DialogDescription>
            Los datos se guardan en tu base de datos local. El workspace usará
            el mismo id que la fila creada.
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid gap-4"
          action={(formData) => {
            setError(null);
            startTransition(async () => {
              const toastId = toast.loading("Creando cuenta…");
              try {
                const result = await createInstagramAccountAction(formData);
                if (result.ok) {
                  toast.success("Cuenta creada", { id: toastId });
                  setOpen(false);
                  router.refresh();
                } else {
                  setError(result.error);
                }
              } catch (error) {
                toast.error("Error al crear la cuenta", { id: toastId });
              }
              toast.dismiss(toastId);
            });
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="add-account-username">Usuario</Label>
            <Input
              id="add-account-username"
              name="username"
              autoComplete="username"
              placeholder="usuario (sin @)"
              required
              disabled={isPending}
              aria-invalid={error ? true : undefined}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="add-account-password">Contraseña</Label>
            <Input
              id="add-account-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
              disabled={isPending}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="add-account-image-url">
              URL de imagen{" "}
              <span className="font-normal text-muted-foreground">
                (opcional)
              </span>
            </Label>
            <Input
              id="add-account-image-url"
              name="imageURL"
              type="url"
              inputMode="url"
              placeholder="https://…"
              disabled={isPending}
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter className="border-t-0 bg-transparent p-2 sm:justify-end">
            <DialogClose
              nativeButton={false}
              render={
                <Button type="button" variant="outline" disabled={isPending} />
              }
            >
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Creando…
                </>
              ) : (
                "Crear cuenta"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
