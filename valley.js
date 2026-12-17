(() => {
'use strict';
const $ = id => document.getElementById(id);
const {crops,guides,gameTopics} = FarmData;
const art = name => {
  const i=crops.findIndex(c=>c.name===name);
  const colors=['#edae35','#e3bf61','#e34630','#fff4da','#ed4880','#ee5330','#984672','#bdce60','#c79460','#eca92c','#97c660','#ffc442','#ef4749','#6ba947','#ff8b32','#764888','#566bb3'];
  const oval=(x,y,w,h,a=0,c=colors[i])=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" transform="rotate('+a+' '+x+' '+y+')" fill="'+c+'"/>';
  const dots=(n,w,h,c)=>Array.from({length:n},(_,k)=>oval(50+Math.sin(k*2.4)*w*Math.sqrt(k/n),53+Math.cos(k*2.4)*h*Math.sqrt(k/n),1.3,2,10,c)).join('');
  let s=oval(50,54,27,26);
  const leaves='<path fill="#4f883c" d="M50 30Q20 3 25 20L38 30L26 40L47 34L55 42L58 33L78 34L62 25Q84 0 52 22L47 9Z"/>';
  if(i<2) s='<path stroke="#709343" stroke-width="4" d="M46 10L53 90"/>'+Array.from({length:6},(_,k)=>oval(39,19+k*10,i?4:6,10,-42)+oval(57,17+k*10,i?4:6,10,42)).join('')+oval(66,69,7,24,44,'#819b45');
  else if(i===2)s='<path fill="#eb422b" d="M36 26Q86 5 70 58Q60 86 20 87Q49 65 36 26"/>'+leaves;
  else if(i===3)s=[33,50,67].map(x=>oval(x,58,13,21,(x-50)*.8)).join('')+'<path fill="#fff1d4" d="M36 47L50 12L60 45"/>';
  else if(i===12||i===14)s='<path fill="'+colors[i]+'" d="M23 44Q22 23 50 26Q80 22 77 45Q52 '+(i===14?144:124)+' 23 44"/>'+dots(12,17,16,'#ffe1a2')+leaves;
  else if([9,11].includes(i))s=oval(50,53,20,34)+Array.from({length:5},(_,k)=>Array.from({length:6},(_,j)=>oval(34+k*8,30+j*9,3.9,4.6,0,colors[i])).join('')).join('')+(i===9?leaves:'<path fill="#68a04a" d="M50 88Q16 78 17 42Q42 51 50 88Q55 51 84 31Q83 78 50 88"/>');
  else if(i===16)s=leaves+oval(34,49,18,18)+oval(65,45,18,18)+oval(54,68,19,19)+oval(55,65,7,6,0,'#34427c');
  else if(i===10)s+=oval(38,59,16,24,-46)+oval(63,59,16,24,46);
  else if(i===13||i===15)s=oval(49,53,i===13?13:20,35,15)+(i===15?leaves:dots(11,9,23,'#99c762'));
  else if(i===8)s=oval(50,55,32,22,-30)+dots(6,23,15,'#916038');
  else s+=(i===4?dots(12,24,23,'#b6d252'):i===7?oval(50,54,13,26):'')+leaves;
  return '<svg aria-hidden="true" viewBox="0 0 100 100"><ellipse cx="51" cy="88" rx="30" ry="5" fill="#38482618"/><g stroke="#54372255" stroke-width="1.3" transform="rotate(12 50 50)">'+s+'</g>'+oval(40,41,4,8,28,'#ffffff42')+'</svg>';
};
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
      crops:['辣椒','小麦','玉米'].map((name,j)=>({id:'ABC'[j],name,days:j===2?2:1,seeds:null,large:[2,0,4][j],odd:[2,3,0][j]}))};
    const r=FarmPlanner.plan(config);
    const counts=r.metrics.balanceForecast.crops.map(c=>c.tomorrowMatureSeeds);
    const total=counts.reduce((a,b)=>a+b,0);
    const panel=document.createElement('article');
    const cells=r.cells.map(c=>c?'<i class="'+c.cropId+'">'+({A:'椒',B:'麦',C:'玉'})[c.cropId]+'</i>':'<i></i>').join('');
    const bars=counts.map((v,j)=>'<i class="'+'ABC'[j]+'" style="width:'+v/plots*100+'%"></i>').join('');
    const key=counts.map((v,j)=>config.crops[j].name+' '+v).join('　');
    const bytes=new TextEncoder().encode(JSON.stringify(config));
    const hash=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    panel.innerHTML='<h3>'+['A　优先提质','B　优先催熟'][i]+'</h3><strong>'+total+' 株</strong> 明日成熟苗<div class="bar">'+bars+'</div>'+key+'<div class="mini" aria-label="品种分布图">'+cells+'</div>独立果王组合 '+r.metrics.kingIndependent+' 组　<a href="planner.html#farm1='+hash+'">查看完整播种图 →</a>';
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
