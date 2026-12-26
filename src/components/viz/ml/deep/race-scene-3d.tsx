"use client"

import { useMemo } from "react"
import { Line } from "@react-three/drei"
import { DoubleSide, PlaneGeometry } from "three"
import { SceneStage, useThemeColors } from "../../_shared/three/toolkit"
import { useViz } from "../../_shared/viz-frame"
import { raceF } from "./model"
import { PATHS, RACE_FRAMES, SH, SX, SZ, TONES, X_RANGE, Y_RANGE } from "./race-frames"

const at = (x: number, y: number, lift = 0): [number, number, number] => [
  x * SX,
  raceF(x, y) * SH + lift,
  -y * SZ,
]

export default function RaceScene3D() {
  const { step } = useViz()
  const f = RACE_FRAMES[step]!
  const c = useThemeColors()
  const geometry = useMemo(() => {
    const [x0, x1] = X_RANGE
    const [y0, y1] = Y_RANGE
    const g = new PlaneGeometry((x1 - x0) * SX, (y1 - y0) * SZ, 48, 24)
    g.rotateX(-Math.PI / 2)
    g.translate(((x0 + x1) / 2) * SX, 0, (-(y0 + y1) / 2) * SZ)
    const pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, raceF(pos.getX(i) / SX, -pos.getZ(i) / SZ) * SH)
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <SceneStage
      code={f.readout}
      camera={[1.2, 3.6, 4.2]}
      fit={{ width: 5, height: 3, center: [-0.8, 0.6] }}
      height="h-72 sm:h-80"
    >
      <mesh geometry={geometry}>
        <meshStandardMaterial color={c.accent} transparent opacity={0.22} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={c.muted} wireframe transparent opacity={0.3} />
      </mesh>
      <mesh position={at(0, 0, 0.05)}>
        <sphereGeometry args={[0.07, 14, 14]} />
        <meshStandardMaterial color={c.ink} />
      </mesh>
      <mesh position={at(-4, 1, 0.06)}>
        <sphereGeometry args={[0.09, 14, 14]} />
        <meshStandardMaterial color={c.ink} />
      </mesh>
      {f.show.map((k) => {
        const colour = c[TONES[k]]
        const pts = PATHS[k].map((p) => at(p.x, p.y, 0.05))
        return (
          <group key={k}>
            <Line points={pts} color={colour} lineWidth={3} />
            <mesh position={pts.at(-1)!}>
              <sphereGeometry args={[0.1, 16, 16]} />
              <meshStandardMaterial color={colour} />
            </mesh>
          </group>
        )
      })}
    </SceneStage>
  )
}
