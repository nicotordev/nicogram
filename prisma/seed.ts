import { PrismaLibSql } from "@prisma/adapter-libsql";
import "dotenv/config";
import { PrismaClient } from "../generated/prisma";
import { encryptCredential } from "../src/lib/crypto-password";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL no está definida");
}

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url }),
});

const demoPlainPassword = "cambiar-en-produccion";
const encDemo = encryptCredential(demoPlainPassword);

await prisma.instagramAccount.upsert({
  where: { username: "demo_cuenta" },
  create: {
    username: "demo_cuenta",
    passwordCipher: encDemo.passwordCipher,
    passwordIv: encDemo.passwordIv,
    passwordAuthTag: encDemo.passwordAuthTag,
    imageURL: "https://picsum.photos/seed/nicogram-demo1/128",
  },
  update: {
    imageURL: "https://picsum.photos/seed/nicogram-demo1/128",
  },
});

const encDemo2 = encryptCredential(demoPlainPassword);

await prisma.instagramAccount.upsert({
  where: { username: "otra_demo" },
  create: {
    username: "otra_demo",
    passwordCipher: encDemo2.passwordCipher,
    passwordIv: encDemo2.passwordIv,
    passwordAuthTag: encDemo2.passwordAuthTag,
    imageURL: "https://picsum.photos/seed/nicogram-demo2/128",
  },
  update: {
    imageURL: "https://picsum.photos/seed/nicogram-demo2/128",
  },
});

await prisma.$disconnect();

console.log("Seed: cuentas demo listas (demo_cuenta, otra_demo).");
