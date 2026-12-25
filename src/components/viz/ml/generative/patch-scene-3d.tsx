"use client"

import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { GRID, PATCH, PATCH_IMAGE } from "./model"
import { D_DRAWN, N_PATCHES, PATCH_FRAMES, TOKENS } from "./patch-frames"

const U = 0.26 // pixel cube size
const GAP = 0.03
const SPLIT = 0.22 // extra space between patches once the image is cut
const STEP = 0.44 // distance between tokens in the sequence

function Cube({
  p,
  color,
  opacity = 1,
  size = U - GAP,
}: {
  p: [number, number, number]
  color: string
  opacity?: number
  size?: number
}) {
  return (
    <mesh position={p}>
      <boxGeometry args={[size, size, size]} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  )
}

export default function PatchScene3D() {
  const { step } = useViz()
  const f = PATCH_FRAMES[step]!
  const c = useThemeColors()
  const H = PATCH_IMAGE.length
  const order = ["image", "split", "tokens", "project", "cls", "pos", "encoder"]
  const at = order.indexOf(f.stage)
  const cubes: React.ReactNode[] = []
  const tokenX = (k: number) => (k - (N_PATCHES - 1) / 2) * STEP + (at >= 4 ? STEP / 2 : 0)
  if (at <= 1) {
    const extra = at === 1 ? SPLIT : 0
    const width = H * U + (GRID - 1) * extra
    for (let i = 0; i < H; i++)
      for (let j = 0; j < H; j++) {
        const x = j * U + Math.floor(j / PATCH) * extra - width / 2 + U / 2
        const y = -(i * U + Math.floor(i / PATCH) * extra) + width / 2 - U / 2 + 0.3
        const on = PATCH_IMAGE[i]![j]! > 0
        cubes.push(
          <Cube
            key={`${i}-${j}`}
            p={[x, y, 0]}
            color={on ? c.ink : c.muted}
            opacity={on ? 1 : 0.18}
          />,
        )
      }
  } else {
    TOKENS.forEach((token, k) => {
      const x = tokenX(k)
      if (at === 2)
        token.forEach((v, idx) =>
          cubes.push(
            <Cube
              key={`${k}-${idx}`}
              p={[x, 1.3 - idx * U, 0]}
              color={v > 0 ? c.ink : c.muted}
              opacity={v > 0 ? 1 : 0.18}
            />,
          ),
        )
      else
        for (let d = 0; d < D_DRAWN; d++) {
          // a fixed pattern of shades stands for the learned embedding values
          const shade =
            0.35 +
            0.6 * Math.abs(Math.sin(1.7 * k + 2.3 * d + token.reduce((s, v, i) => s + v * i, 0)))
          cubes.push(
            <Cube key={`${k}-e${d}`} p={[x, 1.1 - d * U, 0]} color={c.accent} opacity={shade} />,
          )
        }
      if (at >= 5) cubes.push(<Cube key={`${k}-pos`} p={[x, 1.1 + U * 1.2, 0]} color={c.easy} />)
    })
    if (at >= 4) {
      const x = tokenX(-1)
      for (let d = 0; d < D_DRAWN; d++)
        cubes.push(<Cube key={`cls-${d}`} p={[x, 1.1 - d * U, 0]} color={c.hard} />)
      if (at >= 5) cubes.push(<Cube key="cls-pos" p={[x, 1.1 + U * 1.2, 0]} color={c.easy} />)
    }
  }
  return (
    <SceneStage
      code={f.readout}
      camera={[1.2, 1.4, 6]}
      fit={{ width: 8.2, height: 3.8, center: [0, 0.2] }}
      height="h-72 sm:h-80"
    >
      {cubes}
      {at === 6 && (
        // a panel behind the tokens (not a box around them, whose transparent faces would hide them)
        <mesh position={[0, 1.1 - ((D_DRAWN - 2) * U) / 2, -0.3]}>
          <planeGeometry args={[(N_PATCHES + 1) * STEP + 0.3, (D_DRAWN + 2) * U + 0.4]} />
          <meshBasicMaterial color={c.medium} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}
    </SceneStage>
  )
}
