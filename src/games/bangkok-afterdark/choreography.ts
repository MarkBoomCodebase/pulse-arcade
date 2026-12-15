import type { Action } from './performer';

export type Move = 'jab' | 'cross' | 'knee' | 'kick' | 'spin' | 'fly' | 'elbow';
type Beat = [at:number, move:Move];
type Sequence = { label:string; level:number; hits:Beat[] };

export const moves: Partial<Record<Action, Sequence>> = {
  small: { label:'หมัดนำ', level:0, hits:[[.41,'jab']] },
  cross: { label:'หมัดสวน', level:0, hits:[[.43,'cross']] },
  knee: { label:'เข่าลอย', level:1, hits:[[.48,'knee']] },
  sweep: { label:'เตะก้านกล้วย', level:1, hits:[[.47,'kick']] },
  big: { label:'BIG WIN  •  หางเสือ', level:1, hits:[[.21,'cross'],[.55,'kick']] },
  mega: { label:'MEGA WIN  •  จระเข้ฟาดหาง', level:2, hits:[[.16,'jab'],[.35,'knee'],[.65,'spin']] },
  afterdark: { label:'AFTERDARK  •  พยัคฆ์เหินเวหา', level:3,
    hits:[[.13,'cross'],[.29,'kick'],[.48,'elbow'],[.72,'fly']] },
  bonus: { label:'NIGHT RIDE  •  ศอกสายฟ้า', level:2, hits:[[.19,'kick'],[.52,'elbow']] },
};

export function smooth(v:number) {
  const a=Math.max(0,Math.min(1,v));
  return a*a*(3-2*a);
}
export const bell=(p:number,a:number,b:number,c:number,d:number)=>smooth((p-a)/(b-a))*(1-smooth((p-c)/(d-c)));
export function cue(action:Action, p:number) {
  const seq=moves[action];
  const hits=seq?.hits ?? [];
  let index=0;
  while (index+1<hits.length && p>(hits[index][0]+hits[index+1][0])/2) index++;
  const [at, move]=hits[index] ?? [0, 'jab'];
  const left=index ? (hits[index-1][0]+at)/2 : 0;
  const right=index+1<hits.length ? (at+hits[index+1][0])/2 : Math.min(1,at+.29);
  const phase=(p-at)/(p<at?at-left:right-at);
  const kick=move==='kick'||move==='spin';
  const jump=move==='fly'||move==='elbow';
  const knee=move==='fly'||move==='knee';
  const amount=seq?bell(phase,-.62,-.02,.16,.93):0;
  const prep=seq?bell(phase,-1,-.57,-.45,.02):0;
  const arc=jump?Math.max(0,1-((phase+.05)/.81)**2):0;
  const recoil=seq?bell(phase,0,.21,.28,1):0;
  const level=seq?.level ?? 0;
  const end=!!seq && level>0 && ['big','mega','afterdark','bonus'].includes(action) && index===hits.length-1;
  return { seq,level,index,at,move,phase,kick,jump,knee,amount,prep,arc,recoil,end };
}
export type Cue = ReturnType<typeof cue>;
