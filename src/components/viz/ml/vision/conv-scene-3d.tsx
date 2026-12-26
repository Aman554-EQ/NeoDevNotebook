"use client"

import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { CONV_FRAMES } from "./conv-frames"
import { convOutSize } from "./model"

/** Cell size; rows go down (three −y), columns right (three x), channels into depth (three −z). */
const U = 0.32
const GAP = 0.04

function Cell({
  x,
  y,
  z,
  color,
  opacity = 1,
  wire = false,
}: {
  x: number
  y: number
  z: number
  color: string
  opacity?: number
  wire?: boolean
}) {
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[U - GAP, U - GAP, U - GAP]} />
      {wire ? (
        <meshBasicMaterial color={color} wireframe transparent opacity={opacity} />
      ) : (
        <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
      )}
    </mesh>
  )
}

export default function ConvScene3D() {
  const { step } = useViz()
  const f = CONV_FRAMES[step]!
  const c = useThemeColors()
  const full = f.n + 2 * f.p
  const out = convOutSize(f.n, f.k, f.p, f.s)
  const inX = (j: number) => -3.2 + j * U
  const inY = (i: number) => 1.2 - i * U
  const inZ = (ch: number) => -ch * U
  const outX = (j: number) => 1.2 + j * U
  const cells = []
  for (let ch = 0; ch < f.cIn; ch++)
    for (let i = 0; i < full; i++)
      for (let j = 0; j < full; j++) {
        const pad = i < f.p || j < f.p || i >= full - f.p || j >= full - f.p
        const inWindow =
          f.pos !== null &&
          i >= f.pos[0] * f.s &&
          i < f.pos[0] * f.s + f.k &&
          j >= f.pos[1] * f.s &&
          j < f.pos[1] * f.s + f.k
        cells.push(
          <Cell
            key={`i${ch}-${i}-${j}`}
            x={inX(j)}
            y={inY(i)}
            z={inZ(ch)}
            color={inWindow ? c.hard : pad ? c.muted : c.accent}
            opacity={pad ? 0.35 : inWindow ? 0.95 : 0.4}
            wire={pad && !inWindow}
          />,
        )
      }
  const outputs = []
  if (step > 0)
    for (let o = 0; o < f.cOut; o++)
      for (let i = 0; i < out; i++)
        for (let j = 0; j < out; j++) {
          const hot = f.pos !== null && f.pos[0] === i && f.pos[1] === j
          outputs.push(
            <Cell
              key={`o${o}-${i}-${j}`}
              x={outX(j)}
              y={inY(i + (full - out) / 2)}
              z={-o * U}
              color={hot ? c.hard : o === 0 ? c.easy : c.medium}
              opacity={hot ? 1 : 0.55}
            />,
          )
        }
  return (
    <SceneStage
      code={f.readout}
      camera={[1.6, 2.2, 6]}
      fit={{ width: 7.6, height: 3.2, center: [0, 0.4] }}
      height="h-72 sm:h-80"
    >
      {cells}
      {outputs}
    </SceneStage>
  )
}
