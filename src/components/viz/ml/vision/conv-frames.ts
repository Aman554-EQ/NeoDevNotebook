import { conv2d, convOutSize, convParams, DUMOULIN_K, DUMOULIN_X } from "./model"

export type ConvFrame = {
  label: string
  narration: string
  readout: string
  n: number
  cIn: number
  k: number
  p: number
  s: number
  cOut: number
  /** Output position being computed (row, col), or null. */
  pos: [number, number] | null
}

const frame = (f: Omit<ConvFrame, "readout">): ConvFrame => {
  const out = convOutSize(f.n, f.k, f.p, f.s)
  return {
    ...f,
    readout: `n=${f.n}, k=${f.k}, p=${f.p}, s=${f.s}: ⌊(${f.n} + ${2 * f.p} − ${f.k})/${f.s}⌋ + 1 = ${out} · ${f.cOut} filter${f.cOut > 1 ? "s" : ""} of ${f.k}×${f.k}×${f.cIn} · ${convParams(f.k, f.cIn, f.cOut)} params`,
  }
}

export const WORKED = conv2d(DUMOULIN_X, DUMOULIN_K)

export const CONV_FRAMES: ConvFrame[] = [
  frame({
    label: "Input volume",
    narration:
      "An input of 6×6 pixels with 3 channels (red, green, blue): a 6×6×3 volume of numbers.",
    n: 6,
    cIn: 3,
    k: 3,
    p: 0,
    s: 1,
    cOut: 1,
    pos: null,
  }),
  frame({
    label: "One position",
    narration: `A 3×3 filter always spans all 3 input channels: 27 weights plus a bias. At the top-left position it multiplies the 27 values under it and sums them into ONE output number. (Lesson 41's single-channel worked example gives ${WORKED[0]![0]} here.)`,
    n: 6,
    cIn: 3,
    k: 3,
    p: 0,
    s: 1,
    cOut: 1,
    pos: [0, 0],
  }),
  frame({
    label: "Slide",
    narration:
      "Move the same filter one pixel at a time. Every position uses the same 28 parameters: weight sharing. With no padding it fits in 4 positions per row: a 4×4 output map.",
    n: 6,
    cIn: 3,
    k: 3,
    p: 0,
    s: 1,
    cOut: 1,
    pos: [1, 2],
  }),
  frame({
    label: "Stride 2",
    narration:
      "With stride 2 the filter jumps two pixels: only 2 positions per row fit, so the output shrinks to 2×2. Strided convolutions downsample.",
    n: 6,
    cIn: 3,
    k: 3,
    p: 0,
    s: 2,
    cOut: 1,
    pos: [1, 1],
  }),
  frame({
    label: "Padding 1",
    narration:
      "Pad the input with a ring of zeros (the outlined cells) and the filter can be centred on edge pixels: with padding 1 and stride 1 the output stays 6×6 ('same' padding).",
    n: 6,
    cIn: 3,
    k: 3,
    p: 1,
    s: 1,
    cOut: 1,
    pos: [0, 0],
  }),
  frame({
    label: "Two filters",
    narration:
      "A layer has many filters; each produces its own output channel. Two filters give a 6×6×2 output volume and twice the parameters. The output's depth is the number of filters, whatever the input's depth.",
    n: 6,
    cIn: 3,
    k: 3,
    p: 1,
    s: 1,
    cOut: 2,
    pos: [2, 3],
  }),
  frame({
    label: "1×1 convolution",
    narration:
      "A 1×1 filter looks at one pixel but all 3 channels: it mixes channels without looking at neighbours, like a dense layer applied at every pixel. Here 3 channels become 2.",
    n: 6,
    cIn: 3,
    k: 1,
    p: 0,
    s: 1,
    cOut: 2,
    pos: [3, 1],
  }),
]
