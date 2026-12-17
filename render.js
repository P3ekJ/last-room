/* Original 2-D art renderer: overhead architecture, props, characters, lighting and effects. */
(function(root){
'use strict';
const {WORLD,layout,gunPosition,clamp}=LR;
const mix=(a,b,t)=>a+(b-a)*t;
const shade=(c,k)=>{let n=parseInt(c.slice(1),16);return 'rgb('+[n>>16&255,n>>8&255,n&255].map(x=>Math.round(x*k)).join(',')+')'};
const heroGear=['#667b84','#c4c0a4','#b59b55','#b86835','#415970','#796b91'];
function rect(c,x,y,w,h,fill,stroke,line=1){c.fillStyle=fill;c.fillRect(x,y,w,h);if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.strokeRect(x+.5,y+.5,w-1,h-1)}}
function ellipse(c,x,y,rx,ry,fill,stroke,line=1){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}}
function gradient(c,x,y,w,h,a,b){let g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function glow(c,x,y,r,col,strength=.45){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.save();c.globalAlpha=strength;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()}
function line(c,x,y,x2,y2,col,w=1){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
function label(c,v,x,y,size=14,col='#ddd8d2',align='center'){c.fillStyle=col;c.textAlign=align;c.font='bold '+size+'px Arial';c.textBaseline='middle';c.fillText(v,x,y)}
function wall(c,x,y,w,h,map){rect(c,x+4,y+7,w,h,'#050507a0');rect(c,x,y,w,h,gradient(c,x,y,w,h,map?'#746357':'#697574','#2d3034'),'#161719',2);line(c,x+2,y+2,x+w-2,y+2,'#a59d9655',2);line(c,x+2,y+h-2,x+w-2,y+h-2,'#111214',3)}
function tile(c,x,y,w,h,map,seed){let r=seed;const rng=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);let step=map?36:26;
 for(let yy=y;yy<y+h;yy+=step)for(let xx=x;xx<x+w;xx+=step){let s=map?'#51463e':'#414c4c',ww=Math.min(step,w+x-xx),hh=Math.min(step,h+y-yy);rect(c,xx,yy,ww,hh,shade(s,.72+rng()*.48),'#23282a88');if(rng()<.09){line(c,xx+3,yy+4,xx+ww-5,yy+hh*.75,'#212224',1);line(c,xx+ww-5,yy+hh*.75,xx+ww*.7,yy+1,'#1114',1)}}
 c.save();c.globalAlpha=.17;for(let i=0;i<80;i++){let px=x+rng()*w,py=y+rng()*h;ellipse(c,px,py,1+rng()*7,1+rng()*3,rng()>.5?'#a0afa0':'#131113')}c.restore();
}
function crate(c,x,y,w=26,h=26,map=0){rect(c,x+3,y+4,w,h,'#0008');rect(c,x,y,w,h,gradient(c,x,y,w,h,map?'#736045':'#68716a','#2d3535'),'#1d2222',2);rect(c,x+4,y+4,w-8,h-8,'#3b4240','#1a2020');line(c,x+3,y+3,x+w-3,y+h-3,'#aaa39188',2);line(c,x+w-3,y+3,x+3,y+h-3,'#aaa39166',2)}
function bed(c,r,map,active=true){let x=r.bedX-19,y=r.bedY-32,col=map?'#8f8267':'#658580';rect(c,x+4,y+5,42,70,'#08090ab0');rect(c,x,y,39,65,gradient(c,x,y,39,65,'#9e9e90','#353e3d'),'#252729',3);rect(c,x+4,y+5,31,52,'#b1b2a0','#707a72');rect(c,x+5,y+8,29,15,gradient(c,x+5,y+8,29,15,'#e1d9bf','#8f9890'),'#65685e');rect(c,x+4,y+25,31,35,gradient(c,x+4,y+25,31,35,shade(col,1.25),shade(col,.62)),'#293a37');for(let j=0;j<3;j++)line(c,x+7,y+32+j*9,x+30,y+33+j*9,'#d7dcba22',2);rect(c,x-3,y+2,4,55,'#888b85','#343637');rect(c,x+38,y+2,4,55,'#888b85','#343637');rect(c,x-3,y+60,45,5,'#71756e','#373832');if(active&&r.bed>1){rect(c,x+4,y+61,31,3,'#e0c36b');label(c,'+'+r.bed*3,x+20,y-13,14,'#e5c574')} }
function door(c,r){let x=r.doorX-26,y=r.doorY-8;rect(c,x-4,y-2,60,20,'#08090c','#202426',2);if(r.dead){line(c,x,y+12,x+42,y-4,'#7d3526',5);return}rect(c,x,y,52,15,gradient(c,x,y,52,15,r.doorLv>2?'#ad9880':'#7c8581','#373e3d'),'#151b1a',2);for(let i=1;i<5;i++)line(c,x+i*10,y+2,x+i*10,y+13,'#222f30',2);rect(c,x+39,y+4,6,6,r.door<r.max*.35?'#ff3434':'#85e1ba');if(r.doorLv>=3){line(c,x,y+3,x+52,y+3,'#a6a48b',2);line(c,x,y+11,x+52,y+11,'#6d6a59',2)}}
function person(c,x,y,hero,sleep,dead,angle=0,colorOverride){
 c.save();c.translate(x,y);c.rotate(sleep?0:angle+Math.PI/2);if(dead){c.globalAlpha=.45;c.rotate(.9)}
 ellipse(c,2,4,12,20,'#0008');let col=colorOverride||heroGear[hero];rect(c,-8,6,7,13,shade(col,.52),'#1e2225');rect(c,1,6,7,13,shade(col,.52),'#1e2225');
 ellipse(c,0,1,12,14,shade(col,.9),'#17191c',2);rect(c,-11,-4,4,12,shade(col,.7));rect(c,7,-4,4,12,shade(col,.7));ellipse(c,0,-9,7.7,8.7,'#b69b83','#372f2e',1.5);ellipse(c,0,-12,7.6,5.7,hero===1?'#ded9cc':hero===5?'#2b2333':'#312d2b');if(hero===4||hero===5)rect(c,-6,-10,12,6,'#202129');if(hero===1)rect(c,-4,-13,8,3,'#a42c3b');if(hero===2)ellipse(c,0,-14,7,4,'#ae9c56');c.restore();
}
function turret(c,r,i,monster,firing){let g=gunPosition(r,i),a=Math.atan2(monster.y-g.y,monster.x-g.x);c.save();c.translate(g.x,g.y);ellipse(c,3,5,14,13,'#0009');rect(c,-13,-13,26,26,gradient(c,-13,-13,26,26,'#787b75','#252c30'),'#171c1d',2);for(let px of [-10,10])for(let py of [-10,10])ellipse(c,px,py,2,2,'#b2aaa0');ellipse(c,0,0,10,10,'#333c40','#8d9893',2);c.rotate(a);rect(c,-4,-5,27,10,gradient(c,-4,-5,26,10,'#c4c6b3','#59605c'),'#252a29',2);rect(c,16,-6,7,12,'#343c3e','#9a9f93');if(firing){glow(c,25,0,30,'#ffd061',.85);ellipse(c,25,0,7,3,'#fff2b0')}c.restore();if(r.weapon>1)label(c,'L'+r.weapon,g.x,g.y+20,10,'#cbd9b7')}
function generator(c,r){let x=r.x+15,y=r.top?r.y+r.h-45:r.y+14;rect(c,x+4,y+4,42,30,'#0008');rect(c,x,y,42,30,gradient(c,x,y,42,30,'#957e47','#3c433c'),'#181c1c',2);rect(c,x+3,y+3,12,24,'#222a2c','#a19771');for(let j=0;j<4;j++)line(c,x+18,y+6+j*5,x+34,y+6+j*5,'#2b3032',2);rect(c,x+6,y+8,7,9,'#84eecf');glow(c,x+10,y+13,23,'#4fffd2',.3);label(c,'+'+r.generator*2,x+21,y-5,11,'#91f3dc')}
function traps(c,r){for(let i=0;i<r.trap;i++){let x=r.doorX-18+i*18,y=r.top?r.doorY-27:r.doorY+27;rect(c,x-8,y-8,16,16,'#504a45','#252321');for(let j=0;j<3;j++){c.fillStyle='#c1b4a2';c.beginPath();c.moveTo(x-6+j*5,y+5);c.lineTo(x-3+j*5,y-7);c.lineTo(x+j*5,y+5);c.fill()}}}
function hunter(c,m,map,now){let bob=Math.sin(now*11)*2;glow(c,m.x,m.y,62,'#ee2339',.42);c.save();c.translate(m.x,m.y+bob);c.rotate(m.angle+Math.PI/2);ellipse(c,1,4,27,19,'#080304c9');let color=map?'#4b3931':'#29282d';ellipse(c,0,5,16,25,color,'#100d13',2);ellipse(c,-17,0,10,17,color,'#181316',2);ellipse(c,17,0,10,17,color,'#181316',2);ellipse(c,0,-15,11,13,map?'#6e6255':'#4e4b4e','#180f16',2);ellipse(c,-4,-17,2.5,2.1,'#ff3337');ellipse(c,4,-17,2.5,2.1,'#ff3337');line(c,-16,9,-24,20,'#6b6160',5);line(c,16,9,24,20,'#6b6160',5);if(m.attack>0){c.strokeStyle='#ff4d4e';c.lineWidth=3;c.beginPath();c.arc(0,-12,35,Math.PI,2*Math.PI);c.stroke()}if(m.flash>0){c.globalCompositeOperation='screen';ellipse(c,0,0,22,20,'#fa866c66')}c.restore();
 const w=64;rect(c,m.x-w/2,m.y-43,w,6,'#220d14','#000');rect(c,m.x-w/2+1,m.y-42,(w-2)*clamp(m.hp/m.max,0,1),4,'#ff3c4c');}
class Renderer{
 constructor(canvas,map){this.canvas=canvas;this.c=canvas.getContext('2d');this.map=map;this.static=document.createElement('canvas');this.static.width=WORLD.w;this.static.height=WORLD.h;this.roomLayout=layout(map);this.paintBase();this.view={x:0,y:0,w:WORLD.w,h:WORLD.h};this.lastDpr=0;this.resize()}
 resize(){let w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),dpr=Math.min(2,window.devicePixelRatio||1);let cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(this.canvas.width!==cw||this.canvas.height!==ch){this.canvas.width=cw;this.canvas.height=ch}this.w=cw;this.h=ch;this.dpr=dpr}
 paintBase(){const c=this.static.getContext('2d'),map=this.map;rect(c,0,0,WORLD.w,WORLD.h,'#07080a');tile(c,29,20,WORLD.w-58,WORLD.h-40,map,193);tile(c,31,267,WORLD.w-62,146,map,401);rect(c,31,269,WORLD.w-62,146,'#10111640');
  for(let x=58;x<WORLD.w-50;x+=160){rect(c,x,331,80,4,'#b49a5b22');rect(c,x,345,80,4,'#b49a5b22');glow(c,x+15,335,75,map?'#e2a450':'#8ac5bc',.13)}
  for(const r of this.roomLayout){tile(c,r.x+8,r.y+8,r.w-16,r.h-16,map,927+r.id*116);const x=r.x,y=r.y,w=r.w,h=r.h,dy=r.top?y+h-10:y;wall(c,x,y,10,h,map);wall(c,x+w-10,y,10,h,map);wall(c,x,r.top?y:y+h-10,w,10,map);wall(c,x,dy,r.doorX-x-29,10,map);wall(c,r.doorX+29,dy,x+w-r.doorX-29,10,map);
   // Back wall furniture, pipes and fixtures.
   crate(c,x+w-48,r.top?y+23:y+h-57,28,28,map);crate(c,x+w-77,r.top?y+23:y+h-57,24,23,map);
   if(map){for(let i=0;i<6;i++){line(c,x+14+i*11,r.top?y+12:y+h-24,x+14+i*11,r.top?y+25:y+h-10,'#92907a',3)}rect(c,x+13,r.top?y+27:y+h-36,69,4,'#323538');rect(c,x+16,r.top?y+114:y+82,20,28,'#727166','#35352d');ellipse(c,x+26,r.top?y+125:y+93,6,8,'#262322')}
   else {rect(c,x+13,r.top?y+113:y+83,20,31,'#899c91','#333e38',2);rect(c,x+17,r.top?y+119:y+89,12,9,'#3e5c59');rect(c,x+w-44,r.top?y+63:y+h-87,25,17,'#48625c','#a9b2a0');rect(c,x+w-34,r.top?y+70:y+h-80,6,3,'#b5e7b7')}
   // Wall light and variations.
   let lx=x+w*.47,ly=r.top?y+11:y+h-11;rect(c,lx-12,ly-3,24,6,map?'#c89b5a':'#b3ccbd','#25282a');glow(c,lx,ly,98,map?'#ffc368':'#bde8d0',.15);
   if(r.id%3===1){ellipse(c,x+w*.48,y+h*.49,21,9,'#45252b55');ellipse(c,x+w*.52,y+h*.54,9,5,'#3b242a55')}
  }
  wall(c,18,12,WORLD.w-36,15,map);wall(c,18,WORLD.h-27,WORLD.w-36,15,map);wall(c,18,12,12,WORLD.h-24,map);wall(c,WORLD.w-30,12,12,WORLD.h-24,map);
  for(let i=0;i<7;i++)rect(c,25,300+i*13,7,7,'#bb8c40');for(let i=0;i<7;i++)rect(c,WORLD.w-32,300+i*13,7,7,'#bb8c40');
  c.save();let g=c.createRadialGradient(WORLD.w/2,WORLD.h/2,100,WORLD.w/2,WORLD.h/2,820);g.addColorStop(0,'transparent');g.addColorStop(1,'#0009');c.fillStyle=g;c.fillRect(0,0,WORLD.w,WORLD.h);c.restore();
 }
 transform(overview,mine,rooms){
  const ar=this.w/this.h;let view={x:0,y:0,w:WORLD.w,h:WORLD.h};if(!overview&&mine>=0){const r=rooms[mine],vh=350,vw=vh*ar;view.w=Math.min(WORLD.w,vw);view.h=Math.min(WORLD.h,view.w/ar);if(view.h<295){view.h=295;view.w=view.h*ar}view.w=Math.min(WORLD.w,view.w);view.h=Math.min(WORLD.h,view.h);view.x=clamp(r.cx-view.w/2,0,WORLD.w-view.w);view.y=clamp((r.top?r.cy+75:r.cy-75)-view.h/2,0,WORLD.h-view.h);}
  let scale=Math.min(this.w/view.w,this.h/view.h);this.view={...view,scale,ox:(this.w-view.w*scale)/2,oy:(this.h-view.h*scale)/2};const v=this.view;this.c.setTransform(scale,0,0,scale,v.ox-v.x*scale,v.oy-v.y*scale)
 }
 point(event){const r=this.canvas.getBoundingClientRect(),v=this.view;return {x:((event.clientX-r.left)*this.w/r.width-v.ox)/v.scale+v.x,y:((event.clientY-r.top)*this.h/r.height-v.oy)/v.scale+v.y}}
 hit(e){const p=this.point(e);return this.roomLayout.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)?.id??-1}
 render(game,{overview=true,selection=-1,now=performance.now()/1000}={}){
  this.resize();const c=this.c;c.setTransform(1,0,0,1,0,0);rect(c,0,0,this.w,this.h,'#07080b');let rooms=game?game.rooms:this.roomLayout;this.transform(overview,game?.mine??-1,rooms);c.drawImage(this.static,0,0);
  for(const r of rooms){let isMe=r.id===game?.mine,selected=r.id===selection,target=r.id===game?.target&&game.phase==='hunt',used=game?r.used:false;
   bed(c,r,this.map,used);if(used){door(c,r);for(let i=0;i<r.gun;i++)turret(c,r,i,game.monster,game.shots.some(s=>Math.abs(s.from.x-gunPosition(r,i).x)<1&&Math.abs(s.from.y-gunPosition(r,i).y)<1));if(r.generator)generator(c,r);if(r.trap)traps(c,r);if(r.dead){ellipse(c,r.bedX+5,r.bedY+10,25,15,'#65232c66');person(c,r.bedX,r.bedY,r.hero,true,true)}else {person(c,r.person.x,r.person.y,r.hero,r.entry>=3,false,Math.atan2(r.bedY-r.person.y,r.bedX-r.person.x),isMe?game.skinColor:null);if(r.entry>=3){label(c,'z',r.bedX+21,r.bedY-25+Math.sin(now*2)*3,12,'#b4c2c4');if(isMe){glow(c,r.bedX,r.bedY,65,'#8fefb4',.2);label(c,'+'+Math.round(game.income*10)/10+' /s',r.bedX+22,r.bedY-44,13,'#f2cf76')}}}}
   if(used&&!r.dead){let width=Math.min(92,r.w-24),x=r.cx-width/2,y=r.y+19;rect(c,x,y,width,7,'#2d141b','#08090b');rect(c,x+1,y+1,(width-2)*clamp(r.door/r.max,0,1),5,r.door/r.max<.35?'#ff4c4d':'#72c795')}
   if(isMe||selected||target){c.save();c.strokeStyle=target?'#f83e47':isMe?'#83e2aa':'#ffd386';c.lineWidth=3;c.shadowColor=c.strokeStyle;c.shadowBlur=14;c.strokeRect(r.x+2,r.y+2,r.w-4,r.h-4);c.restore();if(target){glow(c,r.doorX,r.doorY,80,'#ff343c',.24+Math.sin(now*8)*.12)}}
   const lab=isMe?(game?.lang==='en'?'YOU':'TOI'):used?('BOT '+(r.id+1)):(String(r.id+1).padStart(2,'0'));
   label(c,lab,r.x+r.w/2,r.y+r.h/2,overview?20:17,isMe||selected?'#b1f1c7':r.dead?'#84464d':used?'#d1c5c3':'#a7a8a0');
   if(r.dead){label(c,'×',r.cx,r.cy+27,25,'#c34a50');rect(c,r.x+10,r.y+10,r.w-20,r.h-20,'#16040955')}
  }
  if(game){if(game.phase==='hunt'){hunter(c,game.monster,this.map,now)}else if(game.phase==='prep'){glow(c,WORLD.w-35,340,70,'#b92531',.4)}for(const s of game.shots){line(c,s.from.x,s.from.y,s.to.x,s.to.y,'#fff5bc',2);line(c,s.from.x,s.from.y,s.to.x,s.to.y,'#ff9f3a55',7)}for(const f of game.fx){if(f.type==='upgrade'){glow(c,f.x,f.y,85,'#c8ed9d',f.age*.35);label(c,'+',f.x,f.y-f.age*30,24,'#a3ecc0')}else{glow(c,f.x,f.y,52,f.type==='trap'?'#9eeeff':'#ff9058',f.age*1.1);ellipse(c,f.x,f.y,4+f.age*10,3+f.age*4,'#ffc18c88')}}if(game.event==='blackout')rect(c,0,0,WORLD.w,WORLD.h,'#03040785')}
  // Light fall-off follows the camera, giving the scene a cinematic edge.
  c.setTransform(1,0,0,1,0,0);let g=c.createRadialGradient(this.w/2,this.h/2,Math.min(this.w,this.h)*.17,this.w/2,this.h/2,Math.max(this.w,this.h)*.68);g.addColorStop(0,'transparent');g.addColorStop(1,'#050408aa');c.fillStyle=g;c.fillRect(0,0,this.w,this.h);
 }
}
root.LastRoomRenderer=Renderer;
})(globalThis);
