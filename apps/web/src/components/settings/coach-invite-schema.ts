// Granice zaproszenia trenera (Zod): adres z formularza i token z adresu strony. Baza sprawdza je jeszcze raz.
import { isCoachInviteToken, normalizeCoachEmail } from "@wydolni/core/strength-coach-invite";
import { z } from "zod";

/** Adres e-mail trenera: przycięty, małe litery, do 254 znaków. */
export const coachInviteEmail = z
  .string()
  .transform(normalizeCoachEmail)
  .pipe(z.email().max(254));

/** Token z `/app/zaproszenie/[token]`: dokładnie 64 znaki hex (inaczej strona nie pyta serwera). */
export const coachInviteToken = z.string().refine(isCoachInviteToken);
