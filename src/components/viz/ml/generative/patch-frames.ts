import { GRID, PATCH, PATCH_IMAGE, patchTokens, vitTokens } from "./model"

export type PatchStage = "image" | "split" | "tokens" | "project" | "cls" | "pos" | "encoder"
export type PatchFrame = { label: string; narration: string; readout: string; stage: PatchStage }

export const TOKENS = patchTokens()
export const N_PATCHES = TOKENS.length
const H = PATCH_IMAGE.length
const B16 = vitTokens(224, 16, 3)
const MNIST = vitTokens(28, 7, 1)
/** Embedding width drawn per token (the tiny ViT uses 64; 8 cubes stand for it). */
export const D_DRAWN = 8

export const PATCH_FRAMES: PatchFrame[] = [
  {
    label: "The image",
    narration: `A ${H}×${H} image of a 7 (lesson 42's digit). A ViT never sees it as a grid of pixels in the encoder; it first turns it into a sequence.`,
    readout: `image ${H}×${H}×1`,
    stage: "image",
  },
  {
    label: "Cut into patches",
    narration: `Cut it into ${PATCH}×${PATCH} patches: a ${GRID}×${GRID} grid, N = ${H}²/${PATCH}² = ${N_PATCHES} patches, the same count as the lesson's 28×28 MNIST image with 7×7 patches (N = ${MNIST.patches}).`,
    readout: `N = HW/P² = ${H}·${H}/${PATCH}² = ${N_PATCHES}`,
    stage: "split",
  },
  {
    label: "Flatten",
    narration: `Read the patches row by row, like words in a sentence, and flatten each into a column of P²·C = ${PATCH * PATCH} numbers. Patch 1 is the top-left corner; patch ${GRID} the top-right one.`,
    readout: `${N_PATCHES} tokens × ${PATCH * PATCH} numbers (ViT-B/16 at 224: ${B16.patches} × ${B16.patchLength})`,
    stage: "tokens",
  },
  {
    label: "Linear projection",
    narration:
      "Multiply every flattened patch by the same matrix E: each becomes a D-dimensional token. This is exactly a convolution with kernel P and stride P, which is how every ViT implements it.",
    readout: `token = patch · E, E is (P²·C) × D · the tiny ViT: D = 64`,
    stage: "project",
  },
  {
    label: "[CLS] token",
    narration: `Put one extra learned vector, [CLS], in front: ${N_PATCHES + 1} tokens. After the encoder, its output summarises the image and feeds the classifier.`,
    readout: `${N_PATCHES} + 1 = ${N_PATCHES + 1} tokens (ViT-B/16: ${B16.withCls})`,
    stage: "cls",
  },
  {
    label: "Position embeddings",
    narration:
      "Add a learned position vector to every token (green). Attention treats its input as a set; without these, the model couldn't tell where a patch came from, and shuffling the patches wouldn't change its output.",
    readout: "z₀ = [x_cls; x₁E; …; x_N E] + E_pos",
    stage: "pos",
  },
  {
    label: "Transformer encoder",
    narration:
      "The sequence goes through the encoder blocks (attention + MLP, with residuals); every token attends to every other token from the first layer. The [CLS] output goes to a linear head for the class logits.",
    readout: `encoder: (${N_PATCHES + 1}, D) → (${N_PATCHES + 1}, D) · logits = head([CLS])`,
    stage: "encoder",
  },
]
