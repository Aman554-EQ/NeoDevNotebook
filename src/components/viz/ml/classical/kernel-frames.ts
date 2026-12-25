import { discAndRing, phi2, polyKernel } from "./model"

export const KERNEL_POINTS = discAndRing(48)
/** The separating plane z = 0.85 lies between the disc (r ≤ 0.7, z ≤ 0.49) and the ring (z ≥ 1.21). */
export const KERNEL_PLANE = 0.85

const a: [number, number] = [1, 2]
const b: [number, number] = [3, -1]
const explicit = phi2(a).reduce((s, v, i) => s + v * phi2(b)[i]!, 0)
export const KERNEL_CHECK = { kernel: polyKernel(a, b), explicit }

export type KernelFrame = {
  label: string
  narration: string
  readout: string
  lift: number
  plane: boolean
  circle: boolean
}

export const KERNEL_FRAMES: KernelFrame[] = [
  {
    label: "Flat data",
    narration:
      "Circles fill a disc, squares surround it. In the plane no straight line can separate them: any line leaves squares on both sides.",
    readout: "features (x, y): not linearly separable",
    lift: 0,
    plane: false,
    circle: false,
  },
  {
    label: "Lift",
    narration:
      "Add a third feature z = x² + y² (the squared distance from the centre) and plot it as height. The disc's points stay low (z ≤ 0.49), the ring's rise high (z ≥ 1.21).",
    readout: "φ(x, y) = (x, y, x² + y²)",
    lift: 1,
    plane: false,
    circle: false,
  },
  {
    label: "A flat plane separates",
    narration:
      "In 3D a flat plane, z = 0.85, now separates them perfectly: a linear classifier works in the lifted space.",
    readout: "linear in 3D: z = 0.85",
    lift: 1,
    plane: true,
    circle: false,
  },
  {
    label: "Back in 2D: a circle",
    narration:
      "Where the plane meets the lift is the circle x² + y² = 0.85. A straight boundary in the lifted space is a curved boundary in the original one.",
    readout: "boundary in 2D: x² + y² = 0.85",
    lift: 0,
    plane: false,
    circle: true,
  },
  {
    label: "The trick",
    narration: `SVMs only ever need dot products between points. A kernel computes the dot product in the lifted space without building it: for (1, 2) and (3, −1), (x·z + 1)² = ${KERNEL_CHECK.kernel}, exactly the dot product of the 6-feature lifts (${KERNEL_CHECK.explicit.toFixed(0)}). The RBF kernel does this for an infinite-dimensional lift.`,
    readout: `(x·z + 1)² = ${KERNEL_CHECK.kernel} = φ(x)·φ(z)`,
    lift: 1,
    plane: true,
    circle: false,
  },
]
