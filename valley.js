(() => {
'use strict';
const $ = id => document.getElementById(id);
const {crops,guides,gameTopics} = FarmData;
const art = name => '<img class="crop-art" src="assets/crops/'+name+'.png" alt="'+name+'">';
document.querySelectorAll('[data-art]').forEach(e=>e.innerHTML=art(e.dataset.art));
const saved=new Set();
try {for(const item of JSON.parse(localStorage.getItem('valley-stars')||'[]'))saved.add(item)} catch {}
function star(id,title){
  const b=document.createElement('button');
  b.className='star';
  function update(){
    b.setAttribute('aria-pressed',saved.has(id));
    b.textContent=saved.has(id)?'★ 已收藏':'☆ 收藏';
    b.setAttribute('aria-label',b.textContent+' '+title);
  }
  update();
  b.onclick=()=>{
    if(saved.has(id))saved.delete(id);else saved.add(id);
    try{localStorage.setItem('valley-stars',JSON.stringify([...saved]))}catch{}
    update();
    if($('stars')?.checked)filter();
  };
  return b;
}
for(const g of guides)$('post-'+g.id)?.lastElementChild.append(star(g.id,g.title));
function filter(){
  let n=0;
  crops.forEach((c,i)=>{
    const show=(!locked()||saved.has(c.name))&&(!$('period').value||+$('period').value===c.days)&&[c.name,...c.aliases].some(x=>x.includes($('query').value.trim()));
    $('plant'+i).hidden=!show;
    if(show)n++;
  });
  $('matches').textContent=n?n+' 种作物':'没有符合条件的作物，试试其他筛选条件。';
}
function locked(){return $('stars').checked}
if($('plants')){
  crops.forEach(({name,days,harvests,aliases},i)=>{
    const el=document.createElement('article');
    el.id='plant'+i;
    el.innerHTML='<details><summary>'+art(name)+'<strong>'+name+'</strong>首茬 '+days+' 天　可收 '+harvests+' 轮</summary><p>'+(aliases.length?'又叫'+aliases[0]+'。':'')+(days===1?'一天即可成熟，想提高品质可选精品提质肥。':'想明天采收，可用速生促根肥提前一天成熟。')+'想培育丰硕，让'+name+'相邻。想试奇异，就在周围种上不同品种。</p></details><a href="planner.html?add='+encodeURIComponent(name)+'#planner">＋ 加入规划</a>';
    el.append(star(name,name));
    $('plants').append(el);
  });
  $('query').value=new URLSearchParams(location.search).get('q')||'';
  document.querySelector('.filters').oninput=filter;
  filter();
}
const dialog=document.createElement('dialog');
dialog.setAttribute('aria-label','全站搜索');
dialog.innerHTML='<form method="dialog"><input id="word" type="search" aria-label="全站搜索" placeholder="查作物、玩法、攻略…" autofocus><button>关闭</button></form><div id="hits"></div>';
document.body.append(dialog);
const entries=[
  ...Array.from(document.querySelectorAll('.top-nav a'),a=>[a.textContent,a.getAttribute('href')]),
  ['种植实验室 · 比较施肥方案','index.html#lab'],['邻株与变异','basics.html#neighbors'],['肥料与稻草人','basics.html#care'],['果王排法','guides.html#king-layouts'],['制作收成卡','share.html#card-editor'],['我的种植记录','planner.html#logbook'],
  ...crops.map(c=>[c.name,'crops.html?q='+encodeURIComponent(c.name),c.aliases.join(' ')]),
  ...guides.map(g=>[g.title,'guides.html#post-'+g.id,g.author+' '+g.excerpt,g.id]),
  ...gameTopics.map(g=>[g.title,'guides.html#topic-'+g.id,g.summary])
];
function search(){
  $('hits').replaceChildren();
  const q=$('word').value.trim().toLowerCase();
  for(const [name,href,tags,id] of entries.slice().sort((a,b)=>Number(saved.has(b[3]||b[0]))-Number(saved.has(a[3]||a[0])))){
    if(!(name+' '+(tags||'')).toLowerCase().includes(q))continue;
    const a=document.createElement('a');
    a.href=href;a.textContent=(saved.has(id||name)?'★ ':'')+name;
    a.onclick=()=>{dialog.close();if(href.startsWith('guides.html#')&&$('community')){
      for(const input of document.querySelectorAll('input[type=search]:not(#word)')){input.value='';input.dispatchEvent(new Event('input'))}
      document.querySelectorAll('[data-guide-filter=all],[data-topic-filter=all]').forEach(b=>b.click());
    }};
    $('hits').append(a);
  }
  if(!$('hits').children.length)$('hits').textContent='没有找到，试试「施肥」或「玉米」。';
}
$('word').oninput=search;
$('lookup').onclick=()=>{search();dialog.showModal()};
const up=document.createElement('a');
up.className='go-up';up.href='#top';up.textContent='↑';up.setAttribute('aria-label','回到顶部');
document.body.append(up);
function scrollCheck(){up.hidden=scrollY<620}
addEventListener('scroll',scrollCheck,{passive:true});scrollCheck();
if(!$('scene'))return;
const buttons=document.querySelectorAll('.scenes button');
buttons.forEach((b,i)=>b.onclick=()=>{
  $('scene').src='assets/gallery/'+['flower-path','snowy-cottage','starry-plaza'][i]+'.webp';
  $('scene').alt=b.textContent;
  buttons.forEach(t=>t.setAttribute('aria-pressed',t===b));
});
function study(){
  const plots=+$('plots-lab').value;
  $('qty').value=plots;
  $('compare').replaceChildren();
  const totals=['quality','speed'].map((fertilizerGoal,i)=>{
    const config={rows:8,cols:9,plots,scarecrow:true,coverage:30,goal:'king',kingBalance:'inventory',kingUnlocked:true,fertilizerGoal,target:null,active:null,observedCoverage:null,
      crops:['辣椒','小麦','玉米'].map((name,j)=>({id:'ABC'[j],name,days:crops.find(c=>c.name===name).days,seeds:null,large:[2,0,4][j],odd:[2,3,0][j]}))};
    const r=FarmPlanner.plan(config);
    const counts=r.metrics.balanceForecast.crops.map(c=>c.tomorrowMatureSeeds);
    const total=counts.reduce((a,b)=>a+b,0);
    const panel=document.createElement('article');
    const cells=r.cells.map(c=>c?'<i class="'+c.cropId+'">'+({A:'椒',B:'麦',C:'玉'})[c.cropId]+'</i>':'<i></i>').join('');
    // Both presets use only one- and two-day crops. Reserved plots include mature transplants.
    const rows=r.metrics.balanceForecast.crops.map((c,j)=>{
      const occupied=r.cells.filter(cell=>cell?.cropId===c.id).length;
      return [occupied,occupied-c.cycleSeeds,counts[j],c.cycleSeeds-counts[j]];
    });
    const summary=rows.reduce((a,row)=>a.map((v,k)=>v+row[k]),[0,0,0,0]);
    const line=(label,row)=>'<tr><th scope="row">'+label+'</th>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
    const table='<table class="harvest"><thead><tr><th>作物</th><th>占地</th><th>留果王</th><th>明天</th><th>后天</th></tr></thead><tbody>'+
      rows.map((row,j)=>line(config.crops[j].name,row)).join('')+'</tbody><tfoot>'+line('合计',summary)+'</tfoot></table>';
    const note=i===0?'玉米要长两天，'+rows[2][0]+' 株都在后天成熟。':'用了速生肥，'+rows[2][0]+' 株玉米明天就能成熟。';
    const bars=summary.slice(1).map((v,j)=>'<i style="width:'+v/plots*100+'%;background:'+['#c1bdb0','#70925b','#efbd5e'][j]+'"></i>').join('');
    const bytes=new TextEncoder().encode(JSON.stringify(config));
    const hash=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    panel.innerHTML='<h3>'+['A　优先提质','B　优先催熟'][i]+'</h3><strong>'+total+' 株</strong> 预计明天成熟<p class="corn-note">'+note+'</p>'+
      '<div class="bar" aria-hidden="true">'+bars+'</div><div class="split">果王预留 '+summary[1]+' 格　明天 '+total+' 株　后天 '+summary[3]+' 株</div>'+
      table+'<h4>田地占用 · '+plots+' 格（含预留）</h4><div class="mini" aria-label="品种分布图">'+cells+'</div>独立果王组合 '+r.metrics.kingIndependent+' 组　<a href="planner.html#farm1='+hash+'">查看完整播种图 →</a>';
    $('compare').append(panel);
    return total;
  });
  $('finding').textContent=plots+' 格田里，方案 B 预计比 A 多 '+(totals[1]-totals[0])+' 株苗明天成熟。图中「椒、麦、玉」表示品种，空白为未解锁田格。';
}
let timer;
$('plots-lab').oninput=()=>{clearTimeout(timer);$('qty').value=$('plots-lab').value;timer=setTimeout(study,120)};
$('reset-lab').onclick=()=>{$('plots-lab').value=65;study()};
study();
})();
