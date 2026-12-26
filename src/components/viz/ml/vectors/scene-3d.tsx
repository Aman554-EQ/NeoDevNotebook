"use client"

import { Line } from "@react-three/drei"
import { NameTag3D, SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { Arrow3D } from "../three/arrow"
import { VECTOR_FRAMES } from "./model"

/** World axes: math x → three x, math y → three −z (into the screen), math z → three y (up). */
const w = ([x, y, z]: [number, number, number]): [number, number, number] => [x, z, -y]

export default function VectorScene3D() {
  const { step } = useViz()
  const f = VECTOR_FRAMES[step]!
  const c = useThemeColors()
  const tone = { a: c.accent, b: c.medium, result: c.easy, ghost: c.muted }
  return (
    <SceneStage
      code={f.readout}
      camera={[4.2, 3.4, 5.4]}
      fit={{ width: 5.4, height: 4.4, center: [0.6, 0.8] }}
      height="h-72 sm:h-80"
    >
      {(
        [
          [[3, 0, 0], "x"],
          [[0, 3, 0], "y"],
          [[0, 0, 2.2], "z"],
        ] as const
      ).map(([to, name]) => (
        <group key={name}>
          <Line
            points={[[0, 0, 0], w(to as [number, number, number])]}
            color={c.rule}
            lineWidth={1.5}
          />
          <group position={w(to as [number, number, number])}>
            <NameTag3D text={name} colors={c} scale={0.5} />
          </group>
        </group>
      ))}
      {f.arrows.map((a) => (
        <group key={a.name}>
          <Arrow3D
            from={w(a.from ?? [0, 0, 0])}
            to={w(a.to)}
            color={tone[a.tone]}
            dashed={a.tone === "ghost" || a.name === "proj"}
          />
          <group position={w([a.to[0] * 1.08, a.to[1] * 1.08, a.to[2] * 1.08 + 0.25])}>
            <NameTag3D text={a.name} colors={c} scale={0.55} />
          </group>
        </group>
      ))}
    </SceneStage>
  )
}
