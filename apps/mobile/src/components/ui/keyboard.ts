import { useRef, type ComponentRef } from "react";
import { Platform, type KeyboardTypeOptions, type TextInput, type TextInputProps } from "react-native";

/**
 * Pola z cyframi i znakami „-” / „:” (data RRRR-MM-DD, godzina gg:mm). iOS ma klawiaturę cyfr z interpunkcją;
 * Android nie ma takiej, a `decimal-pad` nie ma „-” ani „:”, więc zostaje klawiatura domyślna.
 */
export const DIGITS_WITH_PUNCTUATION: KeyboardTypeOptions = Platform.OS === "ios" ? "numbers-and-punctuation" : "default";

type ChainInput = ComponentRef<typeof TextInput>;

/** Props spread onto a `Field` that is part of a keyboard chain (see `useFieldChain`). */
export type FieldChainProps = Pick<TextInputProps, "returnKeyType" | "submitBehavior" | "onSubmitEditing"> & { inputRef: (el: ChainInput | null) => void };

/**
 * Return-key chain for a form of `count` fields: "next" moves the focus to the following field and keeps the keyboard
 * open, "done" on the last one calls `onLast` (save or show validation). Android shows the Return key on decimal pads,
 * so without a chain it stays a bare key. Fields that are not mounted are skipped by the caller through `count`.
 */
export function useFieldChain(count: number, onLast: () => void): (index: number) => FieldChainProps {
  const refs = useRef<(ChainInput | null)[]>([]);
  return (index) => {
    const last = index >= count - 1;
    return {
      inputRef: (el) => {
        refs.current[index] = el;
      },
      returnKeyType: last ? "done" : "next",
      submitBehavior: last ? "blurAndSubmit" : "submit",
      onSubmitEditing: () => {
        if (last) onLast();
        else refs.current[index + 1]?.focus();
      },
    };
  };
}
