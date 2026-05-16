import Link from "next/link";

export default function WorkspaceNotFound() {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center bg-zinc-50 px-4 font-sans dark:bg-zinc-950">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Workspace no encontrado
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          No existe una cuenta de Instagram con ese id.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
