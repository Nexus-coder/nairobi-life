import * as T from 'three'
import { doors } from '../sim-port/places'
import { channel, type Box } from '../input/move'

// Batch repeated primitives by block, sharing geometry, colour attributes and lighting.
export function district(scene: T.Scene, lamps?: T.Group) {
  const boxes: Box[] = [...channel]
  const cube = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    leaf = new T.DodecahedronGeometry(0.5)
  const material = new T.MeshLambertMaterial({ flatShading: true })
  const batches = new Map<
    string,
    { geo: T.BufferGeometry; transforms: T.Matrix4[]; colors: T.Color[] }
  >()
  const dummy = new T.Object3D()
  function shape(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    geo: T.BufferGeometry = cube,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const key = geo.id + '-' + Math.floor(x / 60)
    if (!batches.has(key)) batches.set(key, { geo, transforms: [], colors: [] })
    const group = batches.get(key)!
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz)
    dummy.updateMatrix()
    group.transforms.push(dummy.matrix.clone())
    group.colors.push(new T.Color(color))
  }
  function solid(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: string,
    geo: T.BufferGeometry = cube,
  ) {
    boxes.push({ x, z, w, d, h })
    shape(x, h / 2, z, w, h, d, color, geo)
  }
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg = '#fff7cd',
    angle = 0,
  ) {
    if (typeof document === 'undefined') return // Collision tests need no sign textures.
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 96
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 96)
    ctx.strokeStyle = fg
    ctx.lineWidth = 3
    ctx.strokeRect(6, 6, 500, 84)
    ctx.fillStyle = fg
    ctx.font = '900 64px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(text, 256, 70, 470)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const board = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    board.position.set(x, y, z)
    board.rotation.y = angle
    scene.add(board)
  }
  const ink = '#293643',
    sand = '#e9ab72',
    pale = '#ffe1a4',
    teal = '#148982',
    red = '#b74431',
    gold = '#ffbd30'
  shape(120, -0.2, 50, 430, 0.36, 240, '#bd8556')
  for (const [x, w] of [
    [68.5, 137],
    [191.5, 97],
  ]) {
    shape(x, -0.1, 50, w, 0.2, 100, sand)
    shape(x, 0.01, 50, w, 0.025, 10, '#545460')
    for (const z of [45.4, 54.6]) shape(x, 0.03, z, w, 0.02, 0.14, pale)
    for (const z of [43.8, 56.2]) shape(x, 0.05, z, w, 0.1, 2.4, '#ceb299')
    for (const z of [24, 72, 92]) shape(x, 0.006, z, w, 0.01, 6, '#f2bc82')
  }
  for (let x = 3; x < 239; x += 6)
    if (Math.abs(x - 140) > 5) shape(x, 0.03, 50, 3, 0.02, 0.16, gold)
  shape(140, 0, 50, 6, 0.03, 100, '#418c9b')
  for (const x of [137, 143])
    for (const [z, d] of [
      [45, 90],
      [97, 6],
    ])
      shape(x, 0.09, z, 0.27, 0.2, d, '#997b63')
  for (let i = 0; i < 14; i++)
    shape(136.75 + i * 0.5, 0.07, 92, 0.48, 0.12, 4, i % 2 ? '#aa7549' : '#c08954')
  for (const z of [90, 94]) {
    shape(140, 0.95, z, 7, 0.11, 0.12, red)
    for (let x = 137; x <= 143; x++) shape(x, 0.5, z, 0.1, 1, 0.1, red)
  }

  function block(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    color: string,
    trim: string,
    side = 1,
  ) {
    const h = floors * 3,
      front = z + (side * d) / 2
    solid(x, z, w, d, h, color)
    shape(x, 0.28, z, w + 0.05, 0.56, d + 0.05, trim)
    shape(x, h, z, w + 0.65, 0.22, d + 0.72, trim)
    shape(x, h + 0.18, z, w + 0.34, 0.14, d + 0.38, '#797371')
    shape(x, 0.018, z + 1, w + 0.6, 0.02, d + 1.4, '#bb7d55')
    for (let floor = 0; floor < floors; floor++) {
      const y = 3 * floor
      for (let i = -1; i <= 1; i++) {
        const xx = x + i * w * 0.31,
          door = !floor && !i
        shape(
          xx,
          y + (door ? 1.1 : 1.6),
          front,
          door ? 1.45 : 1.65,
          door ? 2.2 : 1.35,
          0.12,
          door ? trim : ink,
        )
        if (!door) {
          shape(xx, y + 1.6, front, 1.48, 1.2, 0.14, '#486477')
          shape(xx, y + 1.6, front, 0.08, 1.26, 0.16, ink)
          shape(xx, y + 0.92, front, 1.84, 0.11, 0.28, pale)
        } else shape(x + 0.51, 0.96, front, 0.11, 0.12, 0.17, gold)
      }
      for (const s of [-1, 1])
        for (const a of [-1, 1])
          shape(x + (s * w) / 2, y + 1.6, z + a * d * 0.22, 0.08, 1.23, 1.36, ink)
      if (floor) {
        shape(x, y, front + side * 0.34, w, 0.18, 1.1, pale)
        shape(x, y + 0.94, front + side * 0.83, w, 0.075, 0.06, ink)
        for (let i = 0; i < 12; i++)
          shape(x + (i / 11 - 0.5) * w, y + 0.47, front + side * 0.83, 0.05, 0.93, 0.05, ink)
      }
    }
    if (floors >= 3) {
      shape(x - 2, h + 1, z, 2.1, 1.8, 2.1, ink, round)
      shape(x - 2, h + 1.96, z, 1.75, 0.14, 1.75, '#162934', round)
    }
  }
  const walls = ['#f4cf91', '#e9895b', '#80c2ae', '#ffc577', '#efae8a']
  const trims = [teal, red, '#406580', '#9a4437', '#267061']
  // Hand-placed streets leave the route, bridge approaches and road clear.
  for (const [x, z, w, d, n, i, s] of [
    [9, 14, 15, 12, 3, 1, 1],
    [25, 14, 14, 12, 2, 0, 1],
    [42, 14, 14, 10, 3, 2, 1],
    [57, 14, 12, 10, 1, 3, 1],
    [76, 13, 16, 13, 4, 1, 1],
    [96, 12, 16, 12, 2, 0, 1],
    [116, 14, 18, 14, 3, 3, 1],
    [11, 35, 18, 11, 2, 2, -1],
    [28, 35, 12, 10, 1, 1, -1],
    [44, 35, 12, 10, 1, 3, -1],
    [88, 35, 14, 10, 2, 4, -1],
    [107, 33, 16, 12, 1, 2, 1],
    [125, 35, 10, 11, 3, 1, 1],
    [17, 66, 18, 10, 3, 0, -1],
    [42, 64, 15, 9, 2, 3, -1],
    [100, 63, 12, 9, 1, 0, -1],
    [29, 84, 20, 10, 2, 1, 1],
    [59, 83, 16, 10, 3, 2, -1],
    [85, 83, 14, 9, 1, 0, -1],
    [121, 68, 14, 13, 2, 2, 1],
    [158, 16, 14, 14, 2, 0, 1],
    [179, 13, 14, 12, 3, 4, 1],
    [164, 34, 15, 10, 3, 2, 1],
    [222, 32, 12, 13, 2, 1, 1],
    [224, 13, 18, 12, 3, 3, 1],
    [185, 79, 16, 12, 3, 1, -1],
    [214, 70, 15, 12, 2, 2, -1],
    [231, 84, 13, 13, 1, 0, -1],
    [157, 63, 12, 10, 2, 4, 1],
  ])
    block(x, z, w, d, n, walls[i], trims[i], s)
  function stall(x: number, z: number, title: string, color: string, side: number) {
    block(x, z, 8, 5, 1, pale, color, side)
    const f = z + side * 2.5
    shape(x, 1.54, f, 6, 2, 0.22, ink)
    solid(x, f + side * 0.45, 6, 0.82, 0.92, color)
    for (let i = 0; i < 10; i++) {
      const xx = x - 3.6 + i * 0.8,
        c = i % 2 ? pale : color
      shape(xx, 2.58, f + side * 0.8, 0.8, 0.08, 1.9, c, cube, side * 0.18)
      shape(xx, 2.32, f + side * 1.72, 0.8, 0.25, 0.055, c)
      if (x !== 80)
        shape(
          xx * 0.7 + x * 0.3,
          1.08,
          f + side * 0.46,
          0.42,
          0.34,
          0.41,
          i % 3 ? gold : '#86b442',
          leaf,
        )
    }
    sign(
      title,
      x,
      x === 80 ? 2.89 : 3.14,
      f + side * (x === 80 ? 1.72 : 0.12),
      7,
      0.97,
      color,
      '#fff8cf',
      side > 0 ? 0 : Math.PI,
    )
  }
  stall(65, 35.5, 'WANJIRU  •  CHAI', red, -1)
  // Bench at the kibanda, open on both long sides.
  boxes.push({ x: 65, z: 30, w: 2.7, d: 0.52, h: 0.48 })
  shape(65, 0.45, 30, 2.7, 0.1, 0.52, '#934b2c')
  for (const x of [64, 66]) shape(x, 0.2, 30, 0.13, 0.4, 0.46, ink)
  stall(80, 69.5, 'BARAKA  DISPATCH', teal, -1)
  for (const { x, z, side, name, landmark, color } of Object.values(doors)) {
    shape(x, 1.1, z + side * 0.08, 1.46, 2.2, 0.09, color)
    shape(x + 0.54, 0.92, z + side * 0.16, 0.11, 0.11, 0.08, gold)
    sign(
      landmark.toUpperCase(),
      x,
      2.56,
      z + side * 0.15,
      4.35,
      0.61,
      color,
      pale,
      side === 1 ? 0 : Math.PI,
    )
    sign(
      name.toUpperCase(),
      x,
      1.65,
      z + side * 0.14,
      1.08,
      0.29,
      ink,
      pale,
      side === 1 ? 0 : Math.PI,
    )
  }
  stall(200, 24.5, 'SOKO  •  MARKET', red, 1)
  stall(190, 24.5, 'MATUNDA', teal, 1)
  stall(210, 24.5, 'MBOGA', '#5a7435', 1)
  // Rolled mattresses and rainwear at the market window.
  for (let i = 0; i < 3; i++) {
    shape(198 + i * 0.63, 1.58, 27.56, 0.59, 1.25, 0.59, i % 2 ? teal : gold, round)
    shape(198 + i * 0.63, 1.63, 27.56, 0.61, 0.16, 0.61, pale, round)
  }
  for (const s of [-1, 1])
    shape(201.25 + s * 0.38, 1.72, 27.5, 0.24, 0.68, 0.19, gold, cube, 0, 0, s * 0.45)
  shape(201.25, 1.66, 27.5, 0.65, 0.95, 0.18, gold)
  shape(201.25, 1.66, 27.61, 0.045, 0.95, 0.02, ink)
  shape(201.25, 2.1, 27.5, 0.48, 0.35, 0.29, gold, leaf)
  // A parked motorcycle at Kevo’s rank and a two-tone saloon by the market.
  for (const x of [42, 43.32]) {
    shape(x, 0.39, 41.4, 0.74, 0.19, 0.74, ink, round, Math.PI / 2)
    shape(x, 0.39, 41.4, 0.46, 0.21, 0.46, pale, round, Math.PI / 2)
  }
  shape(42.65, 0.63, 41.4, 1.42, 0.16, 0.19, teal)
  shape(42.64, 0.85, 41.4, 1.13, 0.37, 0.45, red, leaf)
  shape(42.3, 1.01, 41.4, 0.85, 0.16, 0.43, ink)
  shape(43.19, 0.93, 41.4, 0.08, 1.08, 0.1, ink, cube, 0, 0, 0.26)
  shape(43.07, 1.42, 41.4, 0.13, 0.09, 0.75, ink)
  shape(43.38, 1.13, 41.4, 0.31, 0.31, 0.32, pale, leaf)
  shape(42.15, 1.3, 41.4, 0.47, 0.47, 0.47, gold, leaf)
  boxes.push({ x: 42.65, z: 41.4, w: 2, d: 0.55, h: 1.3 })
  solid(211, 40, 4.7, 1.95, 0.87, '#d9583c')
  shape(211, 1.15, 40, 2.85, 0.68, 1.8, ink)
  shape(211, 1.52, 40, 3, 0.11, 1.87, pale)
  shape(211, 1.15, 40, 0.12, 0.7, 1.87, red)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      shape(211 + s * 1.52, 0.38, 40 + t, 0.73, 0.23, 0.73, ink, round, Math.PI / 2)
      shape(211 + s * 1.52, 0.38, 40 + t, 0.38, 0.26, 0.38, pale, round, Math.PI / 2)
      shape(211 + s * 2.35, 0.61, 40 + t * 0.6, 0.08, 0.23, 0.45, s > 0 ? pale : red)
    }
  sign('STIMA  COURT', 25, 2.59, 20.1, 5, 0.59, teal)
  sign('KINYOZI', 28, 2.48, 29.91, 5, 0.81, red, pale, Math.PI)
  sign('DUKA  LA  JUA', 44, 2.48, 29.91, 6, 0.82, teal, pale, Math.PI)
  sign('KARIBU  STIMA', 49.1, 4.34, 14, 7, 1, red, pale, Math.PI / 2)
  sign('STIMA', 37.9, 2.3, 35, 6, 1, red, pale, -Math.PI / 2)
  solid(38, 24, 0.97, 0.97, 1.32, '#2089d6', round)
  for (const y of [0.1, 0.66, 1.23, 1.34]) shape(38, y, 24, 1.02, 0.07, 1.02, '#16548b', round)
  for (const x of [36.8, 37.35]) {
    solid(x, 24.55, 0.34, 0.45, 0.5, gold)
    shape(x, 0.55, 24.55, 0.18, 0.12, 0.13, ink)
  }
  for (const [x, z] of [
    [50, 43],
    [180, 57],
  ]) {
    solid(x, z, 0.13, 0.13, 3, ink)
    for (const s of [-1, 1])
      sign(
        'K7  •  STAGE ' + (x === 50 ? 'A' : 'B'),
        x,
        2.75,
        z + s * 0.08,
        3.4,
        0.8,
        '#163d4e',
        gold,
        s === 1 ? 0 : Math.PI,
      )
  }
  // Road deck for K7. The pedestrian collider still spans the channel.
  shape(140, 0.04, 50, 6.4, 0.08, 10, '#545460')
  for (const z of [45, 55]) {
    shape(140, 0.57, z, 6.4, 0.16, 0.18, gold)
    for (let i = 137; i <= 143; i++) shape(i, 0.32, z, 0.13, 0.64, 0.13, ink)
  }
  function tree(x: number, z: number, size: number) {
    solid(x, z, 0.38, 0.38, size * 0.75, '#815236', round)
    shape(x + 0.38, 0.032, z + 0.25, size * 0.91, 0.02, size * 0.59, '#bf8650', round)
    for (const [dx, dy, dz, k, c] of [
      [0, 0.82, 0, 0.91, '#568537'],
      [-0.26, 0.94, 0.13, 0.58, '#8ca832'],
      [0.3, 0.83, -0.1, 0.71, '#689b35'],
      [0.03, 1.13, 0, 0.63, '#a4ba3c'],
    ] as const)
      shape(
        x + dx * size,
        dy * size,
        z + dz * size,
        k * size,
        k * size * 0.78,
        k * size,
        x % 3 === 0 ? (dx === 0 ? '#795492' : dx > 0 ? '#bc89d9' : '#9668c9') : c,
        leaf,
        0,
        x,
      )
    if (x % 3 === 0)
      for (let i = 0; i < 25; i++)
        shape(
          x + Math.cos(i * 13) * i * 0.12,
          0.028,
          z + Math.sin(i * 13) * i * 0.12,
          0.14,
          0.012,
          0.08,
          '#bb84df',
          cube,
          0,
          i,
        )
  }
  for (const [x, z, h] of [
    [17, 21, 6],
    [20, 28, 5],
    [33, 20, 5],
    [36, 29, 6],
    [51, 18, 6],
    [56, 31, 5],
    [69, 19, 7],
    [75, 38, 6],
    [87, 22, 5],
    [100, 40, 6],
    [115, 28, 5],
    [131, 18, 6],
    [130, 72, 6],
    [62, 61, 6],
    [74, 74, 4],
    [97, 77, 6],
    [52, 87, 6],
    [173, 65, 7],
    [199, 65, 6],
    [207, 36, 5],
    [181, 32, 5],
    [150, 40, 7],
    [225, 57, 5],
    [230, 20, 6],
  ])
    tree(x, z, h)
  const bulbs = new T.InstancedMesh(cube, new T.MeshBasicMaterial({ color: '#fff8af' }), 32)
  const pools = new T.InstancedMesh(
    round,
    new T.MeshBasicMaterial({
      color: '#ffb33e',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    32,
  )
  let lampCount = 0
  for (const z of [28, 41, 59]) {
    const end = z === 28 ? 74 : 132
    for (let x = 15; x < end; x += 20) {
      solid(x, z, 0.17, 0.17, 6.7, '#6d4936')
      shape(x, 6.31, z, 0.15, 0.13, 1.7, ink)
      shape(x, 5.63, z, 0.14, 0.12, 2.4, ink)
      shape(x, 5.55, z + 1, 0.49, 0.16, 0.46, ink)
      dummy.position.set(x, 5.4, z + 1)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(0.4, 0.14, 0.38)
      dummy.updateMatrix()
      bulbs.setMatrixAt(lampCount, dummy.matrix)
      dummy.position.set(x, 0.034, z + 1)
      dummy.scale.set(6, 0.008, 5)
      dummy.updateMatrix()
      pools.setMatrixAt(lampCount++, dummy.matrix)
      if (x + 20 >= end) continue
      for (const a of [-0.72, 0.72])
        for (let i = 0; i < 4; i++) {
          const y = (t: number) => 6.4 - 0.78 * Math.sin((t * Math.PI) / 4)
          shape(
            x + 2.5 + i * 5,
            (y(i) + y(i + 1)) / 2,
            z + a,
            5.06,
            0.034,
            0.034,
            ink,
            cube,
            0,
            0,
            Math.atan((y(i + 1) - y(i)) / 5),
          )
        }
    }
  }
  // Clotheslines, roadside grass, and painted stones.
  bulbs.count = pools.count = lampCount
  lamps?.add(bulbs, pools)
  for (const x of [26, 41, 61]) {
    shape(x, 4.7, 24, 0.038, 0.038, 11, ink)
    for (let i = 0; i < 12; i++)
      shape(
        x,
        4.43,
        19 + i * 0.88,
        0.07,
        0.57,
        0.61,
        [red, teal, gold, pale, '#3d74a4'][i % 5],
        cube,
        0,
        0,
        0.17,
      )
  }
  for (let i = 0; i < 180; i++) {
    const x = ((i * 37) % 237) + 1,
      z = [21, 27, 42, 58, 75, 89][i % 6] + Math.sin(i) * 0.49
    if (Math.abs(x - 140) < 4) continue
    shape(x, 0.04, z, 0.74, 0.14, 0.5, '#cf9155', leaf)
    for (let s = -1; s <= 1; s++)
      shape(
        x + s * 0.12,
        0.15,
        z,
        0.09,
        0.36,
        0.1,
        s ? '#949232' : '#638239',
        cube,
        0,
        0,
        -s * 0.52,
      )
  }
  for (let i = 0; i < 48; i++) {
    const x = ((i * 23) % 300) - 25,
      z = i % 2 ? 114 : -16,
      h = 7 + ((i * 13) % 24)
    shape(x, h / 2, z, 11, h, 11, '#aa9c90')
    shape(x + 3, h + 1, z, 4, 3, 4, '#9c978b')
  }
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 3; j++)
      shape(
        120 + 145 * Math.cos(i) + j * 8,
        25 + (i % 4) * 6 + (j % 2) * 2,
        50 + 125 * Math.sin(i),
        23,
        j === 1 ? 10 : 5,
        17,
        '#fffbef',
        leaf,
      )
  for (const { geo, transforms, colors } of batches.values()) {
    const mesh = new T.InstancedMesh(geo, material, transforms.length)
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, colors[i])
    })
    scene.add(mesh)
  }
  return boxes
}
