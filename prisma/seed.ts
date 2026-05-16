import { PrismaLibSql } from "@prisma/adapter-libsql";
import "dotenv/config";
import { PrismaClient } from "../generated/prisma";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL no está definida");
}

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url }),
});

await prisma.instagramAccount.upsert({
  where: { username: "demo_cuenta" },
  create: {
    username: "demo_cuenta",
    password: "cambiar-en-produccion",
    imageURL: "https://picsum.photos/seed/nicogram-demo1/128",
  },
  update: {
    imageURL: "https://picsum.photos/seed/nicogram-demo1/128",
  },
});

await prisma.instagramAccount.upsert({
  where: { username: "otra_demo" },
  create: {
    username: "otra_demo",
    password: "cambiar-en-produccion",
    imageURL: "https://picsum.photos/seed/nicogram-demo2/128",
  },
  update: {
    imageURL: "https://picsum.photos/seed/nicogram-demo2/128",
  },
});

await prisma.$disconnect();

console.log("Seed: cuentas demo listas (demo_cuenta, otra_demo).");
