import * as T from 'three'
import type { Box } from '../input/move'

export function bedsitter() {
  const group = new T.Group()
  const boxes: Box[] = []
  const cube = new T.BoxGeometry()
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    solid = false,
  ) {
    const part = new T.Mesh(cube, new T.MeshLambertMaterial({ color }))
    part.scale.set(w, h, d)
    part.position.set(x, y, z)
    group.add(part)
    if (solid) boxes.push({ x, z, w, h, d })
    return part
  }
  const cream = '#ffe2ad',
    teal = '#267e79',
    wood = '#90452c',
    blue = '#163952'
  box(25, -0.1, 17, 6.4, 0.2, 6.4, '#c2865b')
  for (let i = 0; i < 11; i++) box(25, 0.004, 14.5 + i * 0.5, 6, 0.007, 0.012, '#aa6549')
  box(25, 1.55, 13.9, 6.4, 3.1, 0.2, cream, true)
  box(25, 0.49, 14, 6, 0.98, 0.05, teal)
  for (const x of [21.9, 28.1]) {
    box(x, 1.55, 17, 0.2, 3.1, 6, teal, true)
    box(x, 3.12, 17, 0.25, 0.07, 6, wood)
  }
  box(25, 0.07, 20.1, 6, 0.14, 0.2, wood, true)
  box(25, 0.04, 19.65, 1.75, 0.07, 0.7, teal)
  for (const s of [-1, 1])
    box(25 + s * 0.14, 0.09, 19.65, 0.37, 0.025, 0.085, cream).rotation.y = s * 0.6
  // Woven mat and folded blanket.
  const mattress = box(23.3, 0.16, 16.5, 1.65, 0.3, 2.61, '#2e8d98')
  const bedding = group.children.length
  box(23.3, 0.04, 16.5, 1.58, 0.08, 2.52, '#f8bc51')
  for (let i = 0; i < 13; i++)
    box(23.3, 0.085, 15.3 + i * 0.2, 1.55, 0.012, 0.055, i % 3 ? wood : blue)
  box(23.3, 0.18, 15.57, 1.09, 0.21, 0.46, '#fffae5')
  box(23.3, 0.14, 17.35, 1.54, 0.12, 0.63, '#c6422d')
  const sheets = group.children.slice(bedding)
  mattress.visible = false
  for (const z of [17.12, 17.52]) box(23.3, 0.21, z, 1.55, 0.012, 0.07, cream)
  // Window with a hand-built skyline, curtains, and an exposed bulb.
  box(23.85, 1.93, 14.03, 2.5, 1.65, 0.09, wood)
  box(23.85, 1.93, 14.1, 2.33, 1.49, 0.08, '#9bdefb')
  for (let i = 0; i < 7; i++) {
    const h = 0.3 + (i % 3) * 0.15
    box(22.9 + i * 0.32, 1.2 + h / 2, 14.16, 0.31, h, 0.03, i % 2 ? teal : '#ef9860')
  }
  box(23.85, 1.93, 14.19, 0.08, 1.6, 0.08, wood)
  for (const x of [22.65, 25.05]) box(x, 1.93, 14.23, 0.42, 1.94, 0.13, '#e47839')
  box(25.57, 2.85, 14.5, 0.025, 0.7, 0.025, blue)
  const bulb = new T.Mesh(new T.SphereGeometry(0.14), new T.MeshBasicMaterial({ color: '#fff7db' }))
  bulb.position.set(25.57, 2.45, 14.5)
  group.add(bulb)
  const paper = document.createElement('canvas')
  paper.width = 256
  paper.height = 320
  const ctx = paper.getContext('2d')!
  ctx.fillStyle = cream
  ctx.fillRect(0, 0, 256, 320)
  ctx.fillStyle = '#be382b'
  ctx.fillRect(0, 0, 256, 76)
  ctx.textAlign = 'center'
  ctx.font = 'bold 38px Arial'
  ctx.fillStyle = 'white'
  ctx.fillText('RENT', 128, 52)
  const map = new T.CanvasTexture(paper)
  let lastDay = 0
  function calendar(day: number, rent: number) {
    if (day === lastDay) return
    lastDay = day
    ctx.fillStyle = cream
    ctx.fillRect(0, 76, 256, 244)
    ctx.fillStyle = blue
    ctx.font = 'bold 160px Arial'
    ctx.fillText(String(day), 128, 239, 230)
    ctx.font = 'bold 26px Arial'
    ctx.fillText('KSh ' + rent.toLocaleString('en-US'), 128, 293)
    map.needsUpdate = true
  }
  map.colorSpace = T.SRGBColorSpace
  const sheet = new T.Mesh(new T.PlaneGeometry(1.19, 1.49), new T.MeshBasicMaterial({ map }))
  sheet.position.set(26.6, 1.85, 14.09)
  group.add(sheet)
  box(27.27, 0.39, 17.54, 1.2, 0.78, 1.2, wood, true)
  box(27.27, 0.8, 17.54, 1.29, 0.08, 1.29, '#e99b53')
  box(27.27, 0.41, 18.16, 0.34, 0.06, 0.06, cream)
  const bucket = new T.Mesh(
    new T.CylinderGeometry(0.26, 0.2, 0.44, 12),
    new T.MeshLambertMaterial({ color: '#418ecc' }),
  )
  bucket.position.set(27.25, 1.07, 17.54)
  group.add(bucket)
  return {
    group,
    boxes,
    calendar,
    mattress: {
      set visible(on: boolean) {
        if (mattress.visible === on) return
        mattress.visible = on
        for (const item of sheets) item.position.y += on ? 0.31 : -0.31
      },
    },
  }
}
