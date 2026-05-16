"use client";

import {
  retryInstagramLoginAction,
  submitTwoFactorCodeAction,
} from "@/actions/instagram-two-factor";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type Props = {
  accountId: string;
  username: string;
  statusReason: string | null;
  variant?: "overlay" | "dialog";
  onSuccess?: () => void;
};

export function TwoFactorForm({
  accountId,
  username,
  statusReason,
  variant = "overlay",
  onSuccess,
}: Props) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pending, startTransition] = useTransition();
  const [retrying, startRetry] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await submitTwoFactorCodeAction(accountId, code);
      if (result.ok) {
        toast.success("Código enviado. Completando login…");
        setCode("");
        onSuccess?.();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleRetry(resetProfile: boolean) {
    startRetry(async () => {
      const result = await retryInstagramLoginAction(accountId, {
        resetBrowserProfile: resetProfile,
      });
      if (result.ok) {
        toast.success(
          resetProfile
            ? "Reiniciando login (perfil del navegador limpio)…"
            : "Reiniciando login…",
        );
        setCode("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const busy = pending || retrying;

  return (
    <form
      onSubmit={handleSubmit}
      className={
        variant === "dialog"
          ? "flex w-full flex-col gap-3"
          : "relative z-20 flex w-full max-w-xs flex-col items-center gap-3 rounded-xl bg-white/95 px-4 py-4 shadow-lg dark:bg-zinc-900/95"
      }
      onClick={variant === "overlay" ? (e) => e.stopPropagation() : undefined}
    >
      {variant === "overlay" ? (
        <p className="text-center text-sm font-medium text-zinc-900 dark:text-zinc-50">
          Código 2FA para @{username}
        </p>
      ) : null}
      {statusReason ? (
        <p className="text-center text-xs text-amber-700 dark:text-amber-400">
          {statusReason}
        </p>
      ) : (
        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          Código de tu app de autenticación (6 dígitos).
        </p>
      )}
      <InputOTP
        maxLength={6}
        value={code}
        onChange={setCode}
        disabled={busy}
        containerClassName="justify-center"
      >
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>
      <Button
        type="submit"
        size="sm"
        className="w-full"
        disabled={busy || code.length < 6}
      >
        {pending ? (
          <>
            <Spinner className="mr-2 size-4" />
            Enviando…
          </>
        ) : (
          "Verificar y activar"
        )}
      </Button>
      <div className="flex w-full flex-col gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-700">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          disabled={busy}
          onClick={() => handleRetry(false)}
        >
          {retrying ? <Spinner className="size-4" /> : "Reintentar login"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full text-xs"
          disabled={busy}
          onClick={() => handleRetry(true)}
        >
          Reintentar y limpiar sesión del navegador
        </Button>
      </div>
    </form>
  );
}
