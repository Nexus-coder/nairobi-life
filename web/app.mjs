import {initEngine, START, ACTIONS} from './engine.mjs';
const $ = id=>document.getElementById(id);
const money=n=>`KSh ${n.toLocaleString('en-KE')}`;
const saveKey='nairobi-life-v1';
const initialLog=['Day 1 · Received starting wallet.'];
let s={...START}, history=[...initialLog], engine;
try {
  const old=JSON.parse(localStorage.getItem(saveKey));
  if(old && Number.isInteger(old.state?.cash)&&old.state.cash>=0&&old.state.cash<=1000000&&Number.isInteger(old.state.energy)&&old.state.energy>=0&&old.state.energy<=100&&Number.isInteger(old.state.day)&&old.state.day>=1&&old.state.day<=31&&Array.isArray(old.history)) {s=old.state;history=old.history.filter(x=>typeof x==='string').slice(0,8);}
} catch {}
const persist=()=>{try{localStorage.setItem(saveKey,JSON.stringify({state:s,history}));}catch{}};
function redraw(){
  $('day').textContent=s.day===31?'MONTH COMPLETE':`DAY ${String(s.day).padStart(2,'0')}`;
  $('cash').textContent=money(s.cash);$('energy').textContent=`${s.energy}%`;$('energybar').style.width=`${s.energy}%`;
  for(const b of $('choices').children) b.disabled=!engine||s.day===31;
  $('history').replaceChildren(...history.map(line=>{const li=document.createElement('li');li.textContent=line;return li;}));
}
function event(msg){$('event').textContent=msg;}
function next(a){
  if(!engine)return;
  let result;try{result=engine.step(s,a.id);}catch(e){event(e.message);return;}
  const errors={1:'Not enough cash to cover today’s expenses. Restart if you cannot afford any option.',2:'Too tired for that commute. Rest today or consider a less tiring route.',3:'Invalid state. Restart the month.',4:'You have completed the month.'};
  if(result.code!==0){event(errors[result.code]||'Unknown simulator response');return;}
  const delta=result.cash-s.cash;
  history.unshift(`Day ${s.day} · ${a.name} · ${delta>=0?'+':'−'}${money(Math.abs(delta))} · Energy ${s.energy}% → ${result.energy}%`);history=history.slice(0,8);
  s={cash:result.cash,energy:result.energy,day:result.day};persist();redraw();
  event(s.day===31?'You made it through the month!':s.day%5===0?'An unexpected KSh 450 expense is due today.':'A new day, a new choice.');
}
for(const a of ACTIONS){const b=document.createElement('button');b.textContent=a.name;const d=document.createElement('span');d.textContent=a.detail;b.appendChild(d);b.disabled=true;b.addEventListener('click',()=>next(a));$('choices').appendChild(b);}
$('reset').addEventListener('click',()=>{s={...START};history=[...initialLog];persist();redraw();event('Rent is due today. Choose carefully.');});
redraw();
try {
  const response=await fetch('./nairobi.wasm');if(!response.ok)throw new Error('WASM file not found');
  engine=await initEngine(await response.arrayBuffer());$('engine').textContent='BLOOD / WASM ONLINE';redraw();
  event(s.day===31?'You made it through the month!':s.day===1?'Rent is due today. Choose carefully.':s.day%5===0?'An unexpected KSh 450 expense is due today.':'A new day, a new choice.');
} catch(e){$('engine').textContent='ENGINE OFFLINE';event('Start a local HTTP server from the project root (see README). '+e.message);}
