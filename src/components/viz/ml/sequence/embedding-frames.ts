import { CAPITAL_PAIRS, cosine, EMBED_VARIANCE, GENDER_PAIRS, offset } from "./model"

export type EmbedFrame = {
  label: string
  narration: string
  readout: string
  /** Which word groups are lit, and which arrows are drawn. */
  groups: ("people" | "places")[]
  arrows: [string, string][]
}

const pairCos = (pairs: [string, string][]) => cosine(offset(...pairs[0]!), offset(...pairs[1]!))

export const GENDER_COS = pairCos(GENDER_PAIRS.slice(0, 2))
export const CAPITAL_COS = pairCos(CAPITAL_PAIRS.slice(0, 2))

export const EMBED_FRAMES: EmbedFrame[] = [
  {
    label: "Twelve words",
    narration: `Twelve of lesson 48's skip-gram vectors, projected from 100 dimensions to 3 with PCA (${Math.round(EMBED_VARIANCE * 100)}% of their variance). Drag to rotate.`,
    readout: "100-dimensional vectors → 3 principal components",
    groups: ["people", "places"],
    arrows: [],
  },
  {
    label: "People",
    narration:
      "The six words about people sit together on one side: they occur in similar contexts. Similar usage becomes nearby points.",
    readout: "man, woman, king, queen, boy, girl",
    groups: ["people"],
    arrows: [],
  },
  {
    label: "Countries and capitals",
    narration:
      "Countries and their capitals sit on the other side, countries a little apart from cities.",
    readout: "france, italy, germany · paris, rome, berlin",
    groups: ["places"],
    arrows: [],
  },
  {
    label: "Gender offsets",
    narration: `Arrows from each male word to its female counterpart. man→woman and king→queen point in similar but not identical directions (cosine ${GENDER_COS.toFixed(2)} in this 3D view), which is why analogies work only approximately.`,
    readout: `cos(man→woman, king→queen) = ${GENDER_COS.toFixed(2)}`,
    groups: ["people"],
    arrows: GENDER_PAIRS,
  },
  {
    label: "Capital offsets",
    narration: `Country→capital arrows: france→paris and italy→rome have cosine ${CAPITAL_COS.toFixed(2)}. On this small corpus the analogy test answered "venice" and "bologna" for Italy's capital: close to the right direction, not exactly on it.`,
    readout: `cos(france→paris, italy→rome) = ${CAPITAL_COS.toFixed(2)}`,
    groups: ["places"],
    arrows: CAPITAL_PAIRS,
  },
]
