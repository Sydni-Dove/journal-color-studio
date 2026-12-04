/** The loaded Feeler Journal pack (words and images), shared by every page component. */
import { createContext, useContext } from "react";
import type { FeelerPack } from "../../presets/feelerJournal/pack";

export const FeelerPackContext = createContext<FeelerPack | null>(null);

export function useFeeler(): FeelerPack {
  const pack = useContext(FeelerPackContext);
  if (!pack) throw new Error("The Feeler Journal pages need the pack (FeelerPackContext).");
  return pack;
}
