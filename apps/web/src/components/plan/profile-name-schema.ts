import { DISPLAY_NAME_MAX_LENGTH, displayNameLength } from "@wydolni/data/profile";
import { z } from "zod";

/** Name from the form: trimmed, at most as long as `profiles.display_name`; empty = no name (null). */
export const profileName = z
  .string()
  .trim()
  .refine((name) => displayNameLength(name) <= DISPLAY_NAME_MAX_LENGTH)
  .transform((name) => name || null);
