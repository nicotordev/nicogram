import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

export default function WorkspaceNotFound() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle>Workspace no encontrado</CardTitle>
          <CardDescription>
            No existe una cuenta de Instagram con ese id en Nicogram.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button render={<Link href="/" />} className="gap-2">
            <ArrowLeftIcon className="size-4" />
            Volver al inicio
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
