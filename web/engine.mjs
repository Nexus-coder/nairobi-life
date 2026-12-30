export const START = Object.freeze({cash: 6000, energy: 100, day: 1});
export const ACTIONS = Object.freeze([
  {name: 'Walk', detail: 'Free · tiring', id: 0},
  {name: 'Matatu', detail: 'KSh 100 · balanced', id: 1},
  {name: 'Boda', detail: 'KSh 220 · less tiring', id: 2},
  {name: 'Rest', detail: 'No pay · regain energy', id: 3},
]);
export async function initEngine(source) {
  const {instance} = await WebAssembly.instantiate(source, {});
  const e = instance.exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  if (e.nl_abi_version() !== 1) throw new Error('Unsupported Nairobi Life engine ABI');
  return {step(s, action) {
    if (![s.cash,s.energy,s.day,action].every(Number.isSafeInteger) || s.cash < 0 || s.cash > 1000000 || s.energy < 0 || s.energy > 100 || s.day < 1 || s.day > 31 || action < 0 || action > 3) throw new Error('Invalid simulation input');
    const result = e.nl_step(s.cash, s.energy, s.day, action);
    if (e.blood_last_trap_code && e.blood_last_trap_code() !== 0) throw new Error('Blood simulation trapped');
    return {cash:Number(result & 0xffffffffn), energy:Number((result >> 32n)&255n),day:Number((result>>40n)&255n),code:Number((result>>48n)&255n)};
  }};
}
