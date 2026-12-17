/* LAST ROOM: independent survivor economy and encounter simulation. No network required. */
(function (root) {
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const move=(p,to,speed,dt)=>{const d=dist(p,to);if(d<speed*dt||d<.01){p.x=to.x;p.y=to.y;return true}p.x+=(to.x-p.x)*speed*dt/d;p.y+=(to.y-p.y)*speed*dt/d;return false};
const WORLD={w:1400,h:680};
const MAPS=[{key:'hospital',count:12,health:100,enemy:'surgeon',tone:'#58756e'}, {key:'prison',count:14,health:110,enemy:'warden',tone:'#796048'}];
const HEROES=[{income:1,door:1,repair:1,gun:1},{income:1,door:1,repair:1.5,gun:1},{income:1,door:1,repair:1,gun:.75},{income:1.2,door:1,repair:1,gun:1},{income:1,door:1.25,repair:1,gun:1},{income:1,door:1,repair:1,gun:1}];
const LIMITS={bed:8,door:8,building:4,weapon:5,generator:4,trap:3};
const ITEMS=['bed','door','gun','weapon','generator','trap','repair'];
function layout(map){
 const n=MAPS[map].count/2,w=(WORLD.w-92)/n;
 return Array.from({length:n*2},(_,i)=>{let col=i%n,top=i<n,x=46+col*w,y=top?40:414,h=226;
 return {id:i,x,y,w:w-5,h,top,cx:x+(w-5)/2,cy:y+h/2,doorX:x+(w-5)*.58,doorY:top?y+h:y,bedX:x+43,bedY:top?y+62:y+h-64,col};});
}
class Game {
 constructor({map=0,mode=0,hero=0,mine=0,seed=Date.now()}={}){
  this.map=map;this.mode=mode;this.hero=hero;this.playerMonster=mode===3;this.mine=this.playerMonster?-1:mine;this.seed=seed>>>0||1;this.clock=0;this.prep=12;this.duration=240;this.done=false;this.paused=false;this.result=null;this.target=-1;this.wave=1;this.kills=0;this.eliminations=0;this.ghostUntil=0;this.ghostReady=0;this.rageUntil=0;this.rageReady=0;this.event=null;this.eventUntil=0;this.nextEvent=42;this.targetAge=0;this.respawn=0;this.shots=[];this.fx=[];this.events=[];this.earned=0;this.upgrades=0;this.rooms=layout(map).map(p=>({...p,used:false,dead:false,hero:0,door:100,max:100,doorLv:1,bed:1,gun:0,weapon:1,generator:0,trap:0,gold:45,energy:0,entry:0,person:{x:700,y:340},spent:0,botTimer:1+this.rand()*2}));
  let ids=this.rooms.map(r=>r.id).filter(i=>i!==this.mine);
  for(let i=ids.length-1;i>0;i--){let j=Math.floor(this.rand()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  if(this.mine>=0)this.occupy(this.mine,hero,true);
  ids.slice(0,this.playerMonster?6:5).forEach((i,k)=>this.occupy(i,k%6,false));
  this.monster={x:WORLD.w-25,y:340,hp:400,max:400,attack:0,angle:Math.PI,flash:0};this.economyTick=0;this.attackTick=0;
 }
 rand(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296}
 occupy(i,hero,player){const r=this.rooms[i];r.used=true;r.hero=hero;r.max=r.door=Math.round(MAPS[this.map].health*HEROES[hero].door);r.person={x:player?700:45+this.rand()*1300,y:340};r.entry=0}
 get room(){return this.rooms[this.mine]}
 get alive(){return this.rooms.filter(r=>r.used&&!r.dead)}
 get phase(){return this.clock<this.prep?'prep':this.respawn>0?'respawn':'hunt'}
 get remaining(){return Math.max(0,this.duration-Math.max(0,this.clock-this.prep))}
 get income(){const r=this.room;return r?this.rate(r):0}
 rate(r){return r.bed*3*HEROES[r.hero].income*(this.event==='surge'?1.5:1)}
 cost(r,key){
  switch(key){
   case 'bed':return [Math.round(28*Math.pow(1.65,r.bed-1)),0,r.bed>=LIMITS.bed];
   case 'door':return [Math.round(38*Math.pow(1.5,r.doorLv-1)),0,r.doorLv>=LIMITS.door];
   case 'gun':return [Math.ceil((42+r.gun*34)*HEROES[r.hero].gun),0,r.gun>=LIMITS.building];
   case 'weapon':return [Math.round(45*Math.pow(1.5,r.weapon-1)),r.weapon*3,!r.gun||r.weapon>=LIMITS.weapon];
   case 'generator':return [45+r.generator*55,0,r.generator>=LIMITS.generator];
   case 'trap':return [25+r.trap*25,5+r.trap*5,r.trap>=LIMITS.trap];
   case 'repair':return [14+Math.max(0,r.doorLv-1)*4,0,r.door>=r.max-.1];
   default:return [Infinity,Infinity,true];
  }
 }
 canBuy(r,key){if(!r||!r.used||r.dead||this.done)return false;const [g,e,locked]=this.cost(r,key);return !locked&&r.gold>=g&&r.energy>=e}
 buy(key,id=this.mine){const r=this.rooms[id];if(!this.canBuy(r,key))return false;const [g,e]=this.cost(r,key);r.gold-=g;r.energy-=e;r.spent+=g;
  switch(key){case 'bed':r.bed++;break;case 'door':{r.doorLv++;let gain=Math.round((45+10*r.doorLv)*HEROES[r.hero].door);r.max+=gain;r.door+=gain;break}case 'gun':r.gun++;break;case 'weapon':r.weapon++;break;case 'generator':r.generator++;break;case 'trap':r.trap++;break;case 'repair':r.door=Math.min(r.max,r.door+(32+5*r.doorLv)*HEROES[r.hero].repair);break}
  if(id===this.mine){this.upgrades++;this.fx.push({x:r.cx,y:r.cy,age:.75,type:'upgrade'});this.events.push('upgrade')}return true;
 }
 ghost(){if(this.playerMonster||this.hero!==5||this.clock<this.ghostReady||this.done)return false;this.ghostUntil=this.clock+8;this.ghostReady=this.clock+45;if(this.target===this.mine)this.target=-1;this.events.push('ghost');return true}
 rage(){if(!this.playerMonster||this.clock<this.rageReady||this.phase!=='hunt'||this.done)return false;this.rageUntil=this.clock+7;this.rageReady=this.clock+25;this.events.push('rage');return true}
 setTarget(i){if(!this.playerMonster||this.done||!this.rooms[i]||!this.rooms[i].used||this.rooms[i].dead)return false;this.target=i;this.targetAge=0;return true}
 chooseTarget(){let a=this.alive.filter(r=>!(r.id===this.mine&&this.clock<this.ghostUntil));if(!a.length)return -1;if(this.mode===3)return a[Math.floor(this.rand()*a.length)].id;
  // Prefer rooms that the creature can threaten, but periodically change focus.
  a.sort((r,s)=>(r.door/(r.gun+1))-(s.door/(s.gun+1)));return a[Math.floor(this.rand()*Math.min(a.length,4))].id}
 bot(r){if(this.canBuy(r,'repair')&&r.door<r.max*.56){this.buy('repair',r.id);return}
  if(this.target===r.id&&r.door<r.max*.46&&this.buy('door',r.id))return;
  let keys=r.bed<3?['bed','gun','door']:r.gun<2?['gun','door','bed']:r.doorLv<3?['door','generator','gun']:['generator','weapon','trap','gun','door','bed'];for(const k of keys){if(this.buy(k,r.id))break}}
 finish(win,reason){if(this.done)return;this.done=true;this.result={win,reason,time:Math.floor(Math.max(0,this.clock-this.prep)),kills:this.kills,eliminations:this.eliminations,upgrades:this.upgrades,earned:Math.floor(this.earned),mode:this.mode,map:this.map,remaining:this.alive.length};this.events.push(win?'win':'lose')}
 step(dt){if(this.done||this.paused)return;dt=clamp(dt,0,.25);this.clock+=dt;const elapsed=Math.max(0,this.clock-this.prep);this.wave=1+Math.floor(elapsed/45);
  this.rooms.forEach(r=>{if(!r.used||r.dead)return;if(r.entry<3){let dest=r.entry<1?{x:r.doorX,y:340}:r.entry<2?{x:r.doorX,y:r.doorY}:{x:r.bedX,y:r.bedY};if(move(r.person,dest,520,dt))r.entry++;}r.botTimer-=dt;if(r.id!==this.mine&&r.botTimer<=0){this.bot(r);r.botTimer=1.6+this.rand()*1.8}});
  this.economyTick+=dt;while(this.economyTick>=1){this.economyTick--;for(const r of this.alive){if(r.entry<3)continue;const money=this.rate(r);r.gold+=money;r.energy+=r.generator*(this.event==='blackout'?0:2);if(r.id===this.mine)this.earned+=money}}
  this.shots=this.shots.filter(s=>(s.age-=dt)>0);this.fx=this.fx.filter(s=>(s.age-=dt)>0);this.monster.flash=Math.max(0,this.monster.flash-dt);
  if(this.clock<this.prep)return;
  if(this.mode===2 && elapsed>=this.nextEvent){this.event=['blackout','frenzy','surge'][Math.floor(this.rand()*3)];this.eventUntil=this.clock+12;this.nextEvent+=32;this.events.push(this.event)}if(this.event&&this.clock>=this.eventUntil)this.event=null;
  if(this.respawn>0){this.respawn-=dt;if(this.respawn<=0){this.monster.max=400+this.kills*135+this.wave*35;this.monster.hp=this.monster.max;this.monster.x=WORLD.w-25;this.monster.y=340;this.target=-1;this.targetAge=0;this.events.push('spawn')} }
  else {
   let r=this.rooms[this.target];if(!r||r.dead||!r.used||(r.id===this.mine&&this.clock<this.ghostUntil)||(!this.playerMonster&&this.targetAge>13)){this.target=this.chooseTarget();this.targetAge=0;r=this.rooms[this.target]}
   if(r){this.targetAge+=dt;const end={x:r.doorX,y:r.doorY+(r.top?27:-27)};const waypoint=Math.abs(this.monster.y-340)>5&&Math.abs(this.monster.x-end.x)>20?{x:this.monster.x,y:340}:Math.abs(this.monster.x-end.x)>5?{x:end.x,y:340}:end;
    this.monster.angle=Math.atan2(waypoint.y-this.monster.y,waypoint.x-this.monster.x);
    const arrived=dist(this.monster,end)<8;move(this.monster,waypoint,(this.playerMonster?275:175+this.wave*10)*(this.clock<this.rageUntil?1.5:1),dt);
    if(arrived){this.attackTick+=dt;while(this.attackTick>=.7){this.attackTick-=.7;let damage=(7+this.wave*2.8)*(this.mode===2?1.35:1)*(this.event==='frenzy'?1.5:1)*(this.clock<this.rageUntil?1.85:1);r.door=Math.max(0,r.door-damage);this.monster.attack=.19;this.fx.push({x:r.doorX,y:r.doorY,age:.3,type:'impact'});if(r.gun){let gunDmg=r.gun*(9+r.weapon*4)*(this.event==='blackout'?.35:1);this.monster.hp-=gunDmg;this.monster.flash=.13;for(let i=0;i<r.gun;i++)this.shots.push({from:gunPosition(r,i),to:{x:this.monster.x,y:this.monster.y},age:.16});if(r.id===this.mine)this.events.push('shoot')}if(r.trap){this.monster.hp-=r.trap*4;this.fx.push({x:this.monster.x,y:this.monster.y,age:.4,type:'trap'})}if(r.id===this.mine)this.events.push('impact');if(r.door<=0){r.dead=true;this.target=-1;this.eliminations++;this.events.push('eliminated');if(r.id===this.mine){this.finish(false,'door');return}break}if(this.monster.hp<=0){this.kills++;if(this.playerMonster){this.finish(false,'hunter');return}this.respawn=8;this.target=-1;this.events.push('repelled');break}}}
    else this.attackTick=0;
   }
  }
  this.monster.attack=Math.max(0,this.monster.attack-dt);
  if(this.playerMonster&&!this.alive.length){this.finish(true,'all');return}
  if(this.mode!==1&&elapsed>=this.duration){this.finish(!this.playerMonster,'time');return}
  if(!this.playerMonster&&this.mode!==1&&this.kills>=3){this.finish(true,'repelled') }
 }
 drainEvents(){const r=this.events;this.events=[];return r}
}
function gunPosition(r,i){return {x:r.x+r.w-29-(i%2)*32,y:r.top?r.y+r.h-48-Math.floor(i/2)*42:r.y+48+Math.floor(i/2)*42}}
const api={Game,layout,MAPS,HEROES,WORLD,LIMITS,ITEMS,clamp,dist,gunPosition};if(typeof module==='object'&&module.exports)module.exports=api;else root.LR=api;
})(typeof globalThis!=='undefined'?globalThis:this);
