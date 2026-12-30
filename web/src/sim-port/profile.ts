export const shirts = ['#ffad18', '#0eaba2', '#d54360', '#536dda']
export const tones = ['#88442a', '#5c3023', '#ae6242', '#cc8658']
export const dreams = ['Own a matatu', 'Run a market stall', 'Build a home']
export const backgrounds = ['From upcountry', 'Moving across Nairobi', 'Fresh graduate']
export const contacts = ['Kevo', 'Amina', 'Baraka']
export const intro = 'arrival/'
export function validName(name: string) {
  return (
    !!name &&
    name.trim() === name &&
    /^[\p{L}\p{M} ’'-]+$/u.test(name) &&
    new TextEncoder().encode(name).length <= 32
  )
}
export function appearance(option: number) {
  return {
    shirt: option & 3,
    skin: (option >> 2) & 3,
    hair: (option >> 4) & 3,
    body: (option >> 6) & 3,
    dream: (option >> 8) & 3,
    origin: (option >> 10) & 3,
  }
}
export function validLook(option: number) {
  return (
    Number.isInteger(option) &&
    option >= 0 &&
    option < 4096 &&
    [4, 6, 8, 10].every((bit) => ((option >> bit) & 3) !== 3)
  )
}
export class Profile {
  name = ''
  look = 0
  tutorial = 0
  gear = 0
  water = 0
  helped = 0
  fields() {
    const bytes = new Uint8Array(32)
    bytes.set(new TextEncoder().encode(this.name))
    const view = new DataView(bytes.buffer)
    return [
      this.gear,
      this.water,
      this.helped,
      this.look,
      this.tutorial,
      ...Array.from({ length: 8 }, (_, i) => view.getUint32(i * 4, true)),
    ]
  }
  restore(data: number[], day: number) {
    ;[this.gear, this.water, this.helped, this.look, this.tutorial] = data
    const view = new DataView(new ArrayBuffer(32))
    data.slice(5).forEach((word, i) => view.setUint32(i * 4, word, true))
    this.name = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
      .decode(view.buffer)
      .replace(/\0+$/, '')
    if (
      this.gear > 3 ||
      this.water > 2 ||
      this.helped > day ||
      (this.water === 2 && this.helped === day) ||
      !validLook(this.look) ||
      this.tutorial > 4 ||
      (this.name ? !validName(this.name) : this.look || this.tutorial)
    )
      throw Error('Invalid profile save')
  }
  snapshot() {
    return {
      name: this.name,
      ...appearance(this.look),
      tutorial: this.tutorial,
      mattress: !!(this.gear & 1),
      coat: !!(this.gear & 2),
      water: this.water,
      helped: this.helped,
    }
  }
}
