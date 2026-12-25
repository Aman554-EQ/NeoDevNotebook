"use client"

import { useMemo } from "react"
import { Line } from "@react-three/drei"
import { Quaternion, Vector3 } from "three"

/** A 3D arrow from `from` to `to` (shaft line + cone head). Imported only by lazy scene files. */
export function Arrow3D({
  from = [0, 0, 0],
  to,
  color,
  width = 3,
  dashed = false,
}: {
  from?: [number, number, number]
  to: [number, number, number]
  color: string
  width?: number
  dashed?: boolean
}) {
  const { tip, quaternion, len } = useMemo(() => {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const dir = b.clone().sub(a)
    const length = dir.length()
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize())
    return {
      tip: b.clone().sub(dir.clone().normalize().multiplyScalar(0.12)),
      quaternion: q,
      len: length,
    }
  }, [from, to])
  if (len < 1e-6) return null
  return (
    <group>
      <Line
        points={[from, tip.toArray() as [number, number, number]]}
        color={color}
        lineWidth={width}
        dashed={dashed}
        dashSize={0.12}
        gapSize={0.08}
      />
      <mesh position={tip} quaternion={quaternion}>
        <coneGeometry args={[0.08, 0.24, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  )
}
