const assert=require('node:assert/strict');
const {Game,layout}=require('../engine.js');
assert.equal(layout(0).length,12);assert.equal(layout(1).length,14);
for(const mode of [0,1,2,3])for(const map of [0,1]){
 const g=new Game({mode,map,mine:2,hero:5,seed:42});
 assert.equal(g.alive.length,6);assert.equal(g.mine,mode===3?-1:2);
 if(mode!==3){const before=g.room.gold;assert(g.buy('bed'));assert.equal(g.room.bed,2);assert(g.room.gold<before);assert(g.ghost());assert(!g.ghost());let bot=g.alive.find(r=>r.id!==g.mine);assert.notEqual(bot.gold,g.room.gold)}
 else {const r=g.alive[0];assert(g.setTarget(r.id));assert(!g.rage());}
 for(let i=0;i<6000&&!g.done;i++){if(i%100===0&&mode!==3){for(const k of ['repair','bed','gun','door','generator','weapon','trap'])g.buy(k)}if(i%300===0&&mode===3)g.rage();g.step(.05)}
 for(const r of g.rooms){assert(r.gold>=-1e-6);assert(r.energy>=-1e-6);assert(r.door>=0&&r.door<=r.max);assert(Number.isFinite(r.gold))}
 if(mode!==1)assert(g.done);assert(g.clock>12);
}
console.log('Engine checks passed for all 4 modes and 2 maps.');
