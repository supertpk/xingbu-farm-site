const assert = require('node:assert/strict');
require('../planner.js');
require('../data.js');
for (let plots=32;plots<=72;plots++) {
  for(const fertilizerGoal of ['quality','speed']) {
    const crops=['辣椒','小麦','玉米'].map((name,j)=>({
      id:'ABC'[j],name,days:FarmData.crops.find(c=>c.name===name).days,
      seeds:null,large:[2,0,4][j],odd:[2,3,0][j]
    }));
    const r=FarmPlanner.plan({rows:8,cols:9,plots,scarecrow:true,coverage:30,goal:'king',kingBalance:'inventory',kingUnlocked:true,fertilizerGoal,target:null,active:null,observedCoverage:null,crops});
    const rows=r.metrics.balanceForecast.crops.map((c,j)=>{
      const occupied=r.cells.filter(cell=>cell?.cropId===c.id).length;
      const reserved=j===0?8:0;
      assert.equal(c.cycleSeeds,occupied-reserved);
      assert.equal(c.tomorrowMatureSeeds,j===2&&fertilizerGoal==='quality'?0:occupied-reserved);
      return [occupied,reserved,c.tomorrowMatureSeeds,c.cycleSeeds-c.tomorrowMatureSeeds];
    });
    assert.equal(rows.reduce((sum,row)=>sum+row[0],0),plots);
    assert.equal(r.metrics.kingIndependent,2);
    if(plots===65)assert.deepEqual(rows,fertilizerGoal==='quality'?[[22,8,14,0],[14,0,14,0],[29,0,0,29]]:[[27,8,19,0],[19,0,19,0],[19,0,19,0]]);
  }
}
console.log('82 layouts passed per-crop accounting checks');
