// Sudoku Bahçesi — tek çözümlü bulmacalar üretir
import { writeFileSync } from 'fs';
function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const PEERS=[];for(let i=0;i<81;i++){const r=(i/9)|0,c=i%9,s=new Set();for(let k=0;k<9;k++){s.add(r*9+k);s.add(k*9+c);}const br=r-r%3,bc=c-c%3;for(let a=0;a<3;a++)for(let b=0;b<3;b++)s.add((br+a)*9+bc+b);s.delete(i);PEERS.push([...s]);}
function solve(g,limit,R){ // g: Int8Array, returns count (up to limit), fills sol in first found
  let count=0,first=null;
  const rec=()=>{let best=-1,bm=null,bc=10;
    for(let i=0;i<81;i++)if(!g[i]){let m=0x3fe;for(const p of PEERS[i])m&=~(1<<g[p]);let c=0;for(let v=1;v<=9;v++)if(m>>v&1)c++;if(c<bc){bc=c;best=i;bm=m;if(c<=1)break;}}
    if(best<0){count++;if(!first)first=g.slice();return count>=limit;}
    if(bc===0)return false;
    let vals=[];for(let v=1;v<=9;v++)if(bm>>v&1)vals.push(v);
    if(R)vals.sort(()=>R()-.5);
    for(const v of vals){g[best]=v;if(rec()){g[best]=0;return true;}g[best]=0;}
    return false;};
  rec();return {count,first};}
function full(R){const g=new Int8Array(81);return solve(g,1,R).first;}
function make(R,target){const sol=full(R);const g=sol.slice();let clues=81;
  for(let pass=0;pass<4&&clues>target;pass++){
    const order=[...Array(81).keys()].sort(()=>R()-.5);
    for(const i of order){if(clues<=target)break;const j=80-i;const sym=pass<2;
      if(!g[i]||(sym&&!g[j]))continue;
      const a=g[i],b=g[j];g[i]=0;if(sym)g[j]=0;
      if(solve(g.slice(),2).count!==1){g[i]=a;if(sym)g[j]=b;}else clues-=(sym&&i!==j)?2:1;}
  }
  return {p:Array.from(g).join(''),s:Array.from(sol).join(''),c:clues};}
const DIFF=[['easy',38,150],['medium',31,150],['hard',27,150],['expert',23,150]];
const out={};let seed=1;
for(const [name,target,n] of DIFF){out[name]=[];for(let k=0;k<n;k++){const R=rng(seed++*7919);const z=make(R,target);out[name].push(z.p+z.s);}
  const cs=out[name].map(x=>81-[...x.slice(0,81)].filter(ch=>ch==='0').length);console.log(name,'clues avg',(cs.reduce((a,b)=>a+b)/cs.length).toFixed(1),'min',Math.min(...cs),'max',Math.max(...cs));}
writeFileSync(new URL('../public/puzzles.json',import.meta.url),JSON.stringify(out));
