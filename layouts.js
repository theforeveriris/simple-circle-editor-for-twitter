// Layout presets. Every algorithm returns the same shape:
//   {u, x, y, d}  member, centre coordinates and diameter in a 600x600 box.
//
// The circle is the subject of the page, so the layouts trade strict
// geometry for legibility: faces never overlap, and the whole group stays
// inside the square.

const SIZE = 600
const CENTER = SIZE / 2

// Distributes members over rings, closest to the centre first.
function rings(members, {rings: ringCount, radius, size, gap}) {
  const out = []
  const per = Math.ceil(members.length / ringCount)
  let index = 0
  for (let r = 0; r < ringCount && index < members.length; r++) {
    const take = Math.min(per, members.length - index)
    const distance = radius * ((r + 1) / ringCount)
    for (let i = 0; i < take; i++) {
      const angle = (2 * Math.PI * (i + (take % 2 ? 0.5 : 0))) / take - Math.PI / 2
      out.push({
        u: members[index++],
        x: CENTER + Math.cos(angle) * distance,
        y: CENTER + Math.sin(angle) * distance,
        d: size - gap,
        ring: r,
      })
    }
  }
  return out
}

// A spiral along the golden angle. Radius grows with the square root of the
// rank, so the spacing stays even instead of clumping at the centre.
function sunflower(members, {radius, size, gap}) {
  const golden = Math.PI * (3 - Math.sqrt(5))
  const out = []
  const count = members.length
  const step = count > 1 ? radius / Math.sqrt(count) : radius
  members.forEach((u, i) => {
    const distance = Math.sqrt(i + 0.6) * step
    const angle = i * golden - Math.PI / 2
    out.push({
      u,
      x: CENTER + Math.cos(angle) * distance,
      y: CENTER + Math.sin(angle) * distance,
      d: size - gap,
      ring: 0,
    })
  })
  return out
}

// Four quadrants by the strongest interaction type, ranked inside each.
function starburst(members, {radius, size, gap}) {
  const order = ['reply', 'quote', 'mention', 'repost']
  const groups = new Map(order.map(type => [type, []]))
  for (const u of members) {
    const type = order.includes(u.mainType) ? u.mainType : 'mention'
    groups.get(type).push(u)
  }
  const quadrants = [...groups.values()].filter(g => g.length)
  const out = []
  quadrants.forEach((group, q) => {
    const base = (q / quadrants.length) * 2 * Math.PI - Math.PI / 2
    const spread = (2 * Math.PI) / quadrants.length
    group.forEach((u, i) => {
      const tier = Math.floor(i / 8)
      const within = i % 8
      const perTier = Math.min(8, group.length - tier * 8)
      const angle = base + (within / perTier) * spread + spread / 2
      const distance = radius * (0.42 + (tier + 1) * 0.29)
      out.push({
        u,
        x: CENTER + Math.cos(angle) * distance,
        y: CENTER + Math.sin(angle) * distance,
        d: size - gap,
        ring: tier,
      })
    })
  })
  return out
}

// A tight core of the closest members, then one wide outer ring.
function core(members, {radius, size, gap}) {
  const coreCount = Math.min(members.length, Math.max(3, Math.round(members.length * 0.2)))
  const coreMembers = members.slice(0, coreCount)
  const outerMembers = members.slice(coreCount)
  const out = []
  coreMembers.forEach((u, i) => {
    const angle = (2 * Math.PI * i) / coreMembers.length - Math.PI / 2
    out.push({u, x: CENTER + Math.cos(angle) * radius * 0.3, y: CENTER + Math.sin(angle) * radius * 0.3, d: size - gap, ring: 0})
  })
  if (outerMembers.length) {
    const distance = radius * 0.86
    outerMembers.forEach((u, i) => {
      const angle = (2 * Math.PI * (i + (outerMembers.length % 2 ? 0.5 : 0))) / outerMembers.length - Math.PI / 2
      out.push({u, x: CENTER + Math.cos(angle) * distance, y: CENTER + Math.sin(angle) * distance, d: size - gap, ring: 1})
    })
  }
  return out
}

// The presets, in the order they appear in the picker.
export const LAYOUTS = [
  {id: 'rings', name: '同心圆环|Rings'},
  {id: 'sunflower', name: '向日葵花序|Sunflower'},
  {id: 'starburst', name: '放射星芒|Starburst'},
  {id: 'core', name: '核心圈＋外圈|Core'},
]

export function layoutName(id) {
  return LAYOUTS.find(l => l.id === id)?.name || LAYOUTS[0].name
}

// Builds the layout for the given members and returns the placed items plus
// the ring guides the page draws behind the faces.
export function buildLayout(id, members, {size = 50, gap = 5} = {}) {
  const list = members || []
  if (!list.length) return {items: [], rings: []}

  // Face size shrinks as the circle gets crowded, so nothing overlaps.
  const count = list.length
  const faceSize = count <= 8 ? 128 : count <= 24 ? 96 : count <= 50 ? 72 : 60
  const radius = CENTER - faceSize / 2 - 6

  let items
  if (id === 'sunflower') items = sunflower(list, {radius, size: faceSize, gap})
  else if (id === 'starburst') items = starburst(list, {radius, size: faceSize, gap})
  else if (id === 'core') items = core(list, {radius, size: faceSize, gap})
  else {
    const ringCount = count <= 8 ? 1 : count <= 24 ? 2 : 3
    items = rings(list, {rings: ringCount, radius, size: faceSize, gap})
  }

  // Keep every face inside the square and stop any two from touching.
  items = items.map(item => ({...item, d: Math.max(18, item.d - gap)}))
  items = resolveOverlaps(items)
  const guides = id === 'sunflower' || id === 'starburst' ? [] : ringGuides(items, faceSize)
  return {items, rings: guides, faceSize}
}

// Pushes faces apart until none of them overlaps, then clamps them back
// inside the box. Cheap and good enough for the sizes involved.
function resolveOverlaps(items) {
  const min = Math.min(...items.map(i => i.d)) * 0.92
  for (let pass = 0; pass < 60; pass++) {
    let moved = false
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j]
        const dx = b.x - a.x, dy = b.y - a.y
        const distance = Math.hypot(dx, dy)
        const wanted = (a.d + b.d) / 2 + 2
        if (distance >= wanted) continue
        const angle = distance < 0.001 ? Math.random() * Math.PI * 2 : Math.atan2(dy, dx)
        const push = (wanted - distance) / 2
        a.x -= Math.cos(angle) * push
        a.y -= Math.sin(angle) * push
        b.x += Math.cos(angle) * push
        b.y += Math.sin(angle) * push
        moved = true
      }
    }
    if (!moved) break
  }
  const limit = CENTER - min / 2
  for (const item of items) {
    item.x = Math.max(min / 2, Math.min(SIZE - min / 2, item.x))
    item.y = Math.max(min / 2, Math.min(SIZE - min / 2, item.y))
  }
  return items
}

// The circles the faces sit on, for the faint guides behind them.
function ringGuides(items, faceSize) {
  const rings = new Map()
  for (const item of items) {
    const distance = Math.round(Math.hypot(item.x - CENTER, item.y - CENTER))
    const list = rings.get(distance) || []
    list.push(item)
    rings.set(distance, list)
  }
  const guides = []
  for (const [distance, list] of rings) {
    if (list.length < 3) continue
    const radius = (distance + faceSize / 2) * 2
    guides.push({radius: Math.min(radius, CENTER * 2 - 8)})
  }
  return [...new Set(guides.map(g => Math.round(g.radius)))].map(radius => ({radius}))
}
