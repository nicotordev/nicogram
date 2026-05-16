/** Tipos y parseo compartidos; la sincronización usa el navegador automatizado. */
export type {
  InstagramMediaSyncItem,
  InstagramProfileSync,
} from "@/lib/instagram-profile";

export {
  mapUserToProfile,
  parseProfileFromApiJson,
  parseProfileFromHtml,
} from "@/lib/instagram-profile";
