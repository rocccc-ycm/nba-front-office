(function(){
'use strict';
const SAVE_KEY='front-office-studio-save-v1';
const TEAMS=[
{id:'ATL',city:'Atlanta',name:'Hawks',conf:'East',color:'#c9433b'},{id:'BOS',city:'Boston',name:'Celtics',conf:'East',color:'#08734e'},{id:'BKN',city:'Brooklyn',name:'Nets',conf:'East',color:'#252525'},{id:'CHA',city:'Charlotte',name:'Hornets',conf:'East',color:'#168ca5'},{id:'CHI',city:'Chicago',name:'Bulls',conf:'East',color:'#c12b3b'},
{id:'CLE',city:'Cleveland',name:'Cavaliers',conf:'East',color:'#6f1836'},{id:'DET',city:'Detroit',name:'Pistons',conf:'East',color:'#c93b48'},{id:'IND',city:'Indiana',name:'Pacers',conf:'East',color:'#244d8e'},{id:'MIA',city:'Miami',name:'Heat',conf:'East',color:'#a92b38'},{id:'MIL',city:'Milwaukee',name:'Bucks',conf:'East',color:'#23513b'},
{id:'NYK',city:'New York',name:'Knicks',conf:'East',color:'#2d66a4'},{id:'ORL',city:'Orlando',name:'Magic',conf:'East',color:'#2369a5'},{id:'PHI',city:'Philadelphia',name:'76ers',conf:'East',color:'#2761a2'},{id:'TOR',city:'Toronto',name:'Raptors',conf:'East',color:'#a32b3a'},{id:'WAS',city:'Washington',name:'Wizards',conf:'East',color:'#345c8a'},
{id:'DAL',city:'Dallas',name:'Mavericks',conf:'West',color:'#1671a9'},{id:'DEN',city:'Denver',name:'Nuggets',conf:'West',color:'#244e94'},{id:'GSW',city:'Golden State',name:'Warriors',conf:'West',color:'#e4a927'},{id:'HOU',city:'Houston',name:'Rockets',conf:'West',color:'#c52e3d'},{id:'LAC',city:'LA',name:'Clippers',conf:'West',color:'#b63d4d'},
{id:'LAL',city:'Los Angeles',name:'Lakers',conf:'West',color:'#73409b'},{id:'MEM',city:'Memphis',name:'Grizzlies',conf:'West',color:'#4c6e9a'},{id:'MIN',city:'Minnesota',name:'Timberwolves',conf:'West',color:'#316b8d'},{id:'NOP',city:'New Orleans',name:'Pelicans',conf:'West',color:'#a78a4b'},{id:'OKC',city:'Oklahoma City',name:'Thunder',conf:'West',color:'#2783bd'},
{id:'PHX',city:'Phoenix',name:'Suns',conf:'West',color:'#bd6040'},{id:'POR',city:'Portland',name:'Trail Blazers',conf:'West',color:'#bd3b3e'},{id:'SAC',city:'Sacramento',name:'Kings',conf:'West',color:'#694c91'},{id:'SAS',city:'San Antonio',name:'Spurs',conf:'West',color:'#68777b'},{id:'UTA',city:'Utah',name:'Jazz',conf:'West',color:'#4f5b88'}
];
const FIRST=['Marcus','Darius','Jalen','Cameron','Jordan','Elijah','Trey','Malik','Isaiah','Devin','Noah','Julian','Andre','Tyrese','Donovan','Rashad','Caleb','Jaylen','Kendrick','Micah','Brandon','Jamal','Aaron','Dylan','Kobe','Terrence','Miles','Evan','RJ','Nico','Chris','Anthony','Luka','Drew'];
const LAST=['Carter','Williams','Johnson','Mitchell','Brooks','Hayes','Parker','Jackson','Reed','Bennett','Turner','Morris','Walker','Harris','Coleman','Foster','Powell','Robinson','Edwards','Murphy','Green','Bailey','Ross','Cooper','Price','Simmons','Ward','Howard','Bishop','Watson','Young','King','Martin','James'];
const POSITIONS=['PG','SG','SF','PF','C'];
const PITCH=['Director de joc','Anotador exterior','Aler de dues vies','Interior versàtil','Pivot protector'];
const app=document.getElementById('app');
let career=null,chosenTeam='BOS',conferenceFilter='All',activePage='overview',toastTimer=null,lastGame=null;
function rand(min,max){return Math.floor(Math.random()*(max-min+1))+min}
function pick(a){return a[rand(0,a.length-1)]}
function team(id){return TEAMS.find(t=>t.id===id)||TEAMS[0]}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function money(n){return '$'+Number(n).toFixed(1)+'M'}
function crest(t,extra){return '<span class="team-crest" style="--team-color:'+t.color+'">'+t.id+'</span>'}
function showToast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500)}
function avg(arr){return arr.length?arr.reduce((s,n)=>s+n,0)/arr.length:0}
function makePlayer(i,starBoost){
 const pos=POSITIONS[i%5],base=i===0?rand(88,93):i<4?rand(82,88):i<9?rand(76,84):rand(69,79);
 const ovr=Math.min(96,base+(starBoost||0));
 const first=pick(FIRST),last=pick(LAST);
 return {id:'p'+Date.now().toString(36)+rand(10,9999),name:first+' '+last,pos:pos,age:rand(20,33),ovr:ovr,salary:Math.round((ovr*.42+rand(2,8))*10)/10,years:rand(1,4),role:i<5?'Titular':'Rotació'};
}
function makeRoster(){return Array.from({length:15},(_,i)=>makePlayer(i,0)).sort((a,b)=>b.ovr-a.ovr)}
function makeSchedule(teamId){
 const others=TEAMS.filter(t=>t.id!==teamId),games=[];
 let start=new Date('2026-10-21T12:00:00');
 for(let i=0;i<82;i++){
   const opp=others[(i*7+rand(0,others.length-1))%others.length];
   const d=new Date(start);d.setDate(start.getDate()+i*3+Math.floor(i/7));
   games.push({id:i+1,opp:opp.id,home:i%2===0,date:d.toISOString().slice(0,10),played:false,us:null,them:null});
 }
 return games;
}
function makeLeagueRecords(teamId){
 const records={};TEAMS.forEach((t,i)=>{records[t.id]={w:rand(17,34),l:rand(17,34)}});
 records[teamId]={w:0,l:0};return records;
}
function startCareer(){
 const t=team(chosenTeam);
 career={teamId:t.id,season:'2026/27',wins:0,losses:0,gameIndex:0,roster:makeRoster(),schedule:makeSchedule(t.id),records:makeLeagueRecords(t.id),transactions:[],history:[],createdAt:new Date().toISOString()};
 activePage='overview';lastGame=null;save();render();showToast(t.city+' '+t.name+' és la teva franquícia.');
}
function save(){try{if(career)localStorage.setItem(SAVE_KEY,JSON.stringify(career));else localStorage.removeItem(SAVE_KEY)}catch(e){console.warn('No s’ha pogut desar la carrera',e)}}
function load(){try{const raw=localStorage.getItem(SAVE_KEY);if(raw){const c=JSON.parse(raw);if(c&&c.roster&&c.schedule&&c.records&&team(c.teamId)){career=c}}}catch(e){career=null}}
function power(roster){return Math.round(avg(roster.slice().sort((a,b)=>b.ovr-a.ovr).slice(0,9).map(p=>p.ovr)))}
function capUsed(){return career.roster.reduce((s,p)=>s+p.salary,0)}
function currentGame(){return career&&career.schedule[career.gameIndex]||null}
function gameDate(g){return new Date(g.date+'T12:00:00').toLocaleDateString('ca-ES',{day:'2-digit',month:'short'})}
function simulateGame(){
 const g=currentGame();if(!g){showToast('Has completat la temporada regular.');return}
 const opponent=team(g.opp),ourPower=power(career.roster),oppPower=76+(TEAMS.findIndex(t=>t.id===g.opp)%13);
 const margin=(ourPower-oppPower)*.43+(g.home?1.4:-1.4);
 const quarters=[];let us=0,them=0;
 for(let q=0;q<4;q++){
  const a=Math.max(15,Math.round(26+margin/2+rand(-7,7))),b=Math.max(15,Math.round(26-margin/2+rand(-7,7)));
  quarters.push({us:a,them:b});us+=a;them+=b;
 }
 if(us===them){const a=rand(7,14),b=rand(7,14);quarters.push({us:a+1,them:b});us+=a+1;them+=b}
 g.played=true;g.us=us;g.them=them;career.gameIndex++;
 const won=us>them;if(won)career.wins++;else career.losses++;
 career.records[career.teamId]={w:career.wins,l:career.losses};
 career.records[g.opp].w+=won?0:1;career.records[g.opp].l+=won?1:0;
 lastGame={opponent:opponent.id,home:g.home,us:us,them:them,quarters:quarters,won:won,date:g.date};
 career.history.unshift({opponent:g.opp,us:us,them:them,won:won,date:g.date});
 save();render();showToast(won?'Victòria! Bona feina, míster.':'Derrota. Toca ajustar coses.');
}
function pageTitle(){return ({overview:'Panell de control',roster:'La plantilla',schedule:'Calendari',standings:'Classificació',market:'Mercat de traspassos',draft:'Nit del draft'})[activePage]||'Front Office'}
function pageIntro(){return ({overview:'La visió general de la teva franquícia. Cada decisió compta.',roster:'Gestiona la rotació, els rols i el talent de la plantilla.',schedule:'El camí de 82 partits fins als playoffs.',standings:'Segueix la cursa per entrar als playoffs.',market:'Parla amb altres franquícies i mou peces per millorar l’equip.',draft:'Troba talent jove i construeix el futur.'})[activePage]||''}
function navButton(id,num,label){return '<button class="nav-button '+(activePage===id?'active':'')+'" data-page="'+id+'"><span class="nav-index">'+num+'</span><span>'+label+'</span></button>'}
function shell(content){
 const t=team(career.teamId);
 return '<div class="app-shell"><aside class="rail"><div class="brand"><div class="brand-lockup">FRONT OFFICE<span>.</span></div><div class="brand-caption">BASKETBALL MANAGEMENT</div></div><div class="rail-label">FRANQUÍCIA</div><nav class="nav-list">'+navButton('overview','01','Panell')+navButton('roster','02','Plantilla')+navButton('schedule','03','Calendari')+navButton('standings','04','Classificació')+navButton('market','05','Mercat')+navButton('draft','06','Draft')+'</nav><div class="rail-bottom"><div class="rail-season">TEMPORADA '+career.season+'</div><div class="rail-version">STUDIO EDITION / 01</div><button class="rail-reset" data-action="change-team">CANVIA FRANQUÍCIA ↗</button></div></aside><div class="main-column"><header class="topbar"><div class="topbar-left"><span class="topbar-kicker">FRANQUÍCIA</span><span class="topbar-divider"></span><span class="topbar-team">'+t.city+' '+t.name+'</span></div><div class="topbar-right"><span class="season-chip"><span class="status-dot"></span>LLIGA ACTIVA</span><span class="team-chip">'+crest(t)+'</span></div></header><main class="page-wrap">'+content+'</main></div></div>';
}
function pageHeader(tag,title,subtitle,actions){return '<div class="page-head"><div><p class="page-eyebrow">'+tag+'</p><h1 class="page-title">'+title+'</h1><p class="page-subtitle">'+subtitle+'</p></div><div class="page-head-actions">'+(actions||'')+'</div></div>'}
function renderOverview(){
 const t=team(career.teamId),g=currentGame(),next=g?team(g.opp):null,played=career.history.slice(0,5),recent=career.history.slice(0,6);
 const pct=career.wins+career.losses?Math.round(career.wins/(career.wins+career.losses)*100):0;
 const schedulePct=Math.round(career.gameIndex/82*100);
 const recentHtml=recent.length?recent.map(h=>'<div class="fixture-row"><div class="fixture-left"><span class="fixture-date">'+new Date(h.date+'T12:00:00').toLocaleDateString('ca-ES',{day:'2-digit',month:'short'})+'</span><div><div class="fixture-name">'+(h.won?'W  ·  ':'L  ·  ')+team(h.opponent).city+' '+team(h.opponent).name+'</div><div class="fixture-sub">'+(h.won?'Victòria':'Derrota')+'</div></div></div><span class="fixture-result">'+h.us+'–'+h.them+'</span></div>').join(''):'<div class="empty-state"><strong>La temporada comença ara</strong>Simula el primer partit per omplir el teu historial.</div>';
 const form=played.length?played.slice().reverse().map(h=>'<span class="form-dot '+(h.won?'win':'loss')+'">'+(h.won?'W':'L')+'</span>').join(''):'<span class="form-dot empty">—</span>';
 const nextCard=g?'<div class="matchup"><div class="match-team">'+crest(t)+'<div class="match-team-name">'+t.name+'</div><div class="match-team-label">'+(g.home?'LOCAL':'VISITANT')+'</div></div><div class="match-vs">VS</div><div class="match-team">'+crest(next)+'<div class="match-team-name">'+next.name+'</div><div class="match-team-label">'+(g.home?'VISITANT':'LOCAL')+'</div></div></div><div class="match-meta">'+gameDate(g).toUpperCase()+'  ·  PARTIT '+(career.gameIndex+1)+' / 82</div>':'<div class="empty-state"><strong>Final de temporada</strong>Has completat els 82 partits.</div>';
 const actions='<button class="btn btn-primary" data-action="simulate" '+(!g?'disabled':'')+'>▶ SIMULAR PARTIT</button><button class="btn btn-light" data-page="roster">VEURE PLANTILLA ↗</button>';
 const content=pageHeader('TEMPORADA 2026 / 27','CONTROL·<em>TOTAL</em>','Construeix una cultura guanyadora. Gestiona el vestidor. Pren decisions que canvien la franquícia.',actions)+
 '<section class="hero-grid"><div class="hero-card"><div class="hero-overline">EL TEU PROJECTE · '+t.id+' / '+t.conf.toUpperCase()+'</div><div><h2 class="hero-team-name">'+t.city+'<br>'+t.name.toUpperCase()+'</h2><div class="hero-note">Una franquícia. Un objectiu. Una temporada per fer història.</div></div><div class="hero-bottom"><div class="hero-record"><div><strong>'+career.wins+'–'+career.losses+'</strong><small>BALANÇ ACTUAL</small></div><div><strong>'+pct+'<small style="display:inline;color:#a9b5aa">%</small></strong><small>WIN RATE</small></div></div><div class="hero-monogram">'+t.id+'</div></div></div><div class="hero-side"><div class="hero-side-label">POTÈNCIA DE PLANTILLA</div><div class="hero-side-number">'+power(career.roster)+'<span style="font-size:20px;letter-spacing:0"> / 100</span></div><div class="hero-side-copy">La qualitat de la teva rotació principal. El talent és el primer pas; la gestió fa la resta.</div><div class="progress-track" style="background:rgba(255,255,255,.25)"><div class="progress-fill" style="width:'+power(career.roster)+'%;background:var(--lime)"></div></div></div></section>'+
 '<section class="metric-grid"><div class="metric-card"><div class="metric-label">Partits jugats</div><div class="metric-value">'+career.gameIndex+'<span style="font-size:14px;color:var(--muted)"> / 82</span></div><div class="metric-foot">'+schedulePct+'% de temporada completada</div></div><div class="metric-card"><div class="metric-label">Massa salarial</div><div class="metric-value">'+money(capUsed())+'</div><div class="metric-foot">Límit de joc: $154.6M</div></div><div class="metric-card"><div class="metric-label">Espai salarial</div><div class="metric-value">'+money(154.6-capUsed())+'</div><div class="metric-foot">Disponible per moure fitxes</div></div><div class="metric-card"><div class="metric-label">Forma recent</div><div class="metric-value" style="font-size:18px;margin-top:14px"><div class="form-strip">'+form+'</div></div><div class="metric-foot">Últims cinc partits</div></div></section>'+
 '<section class="content-grid"><div class="panel"><div class="panel-head"><div><div class="panel-title">El pròxim repte</div><div class="panel-kicker">GAME CENTER / '+(g?'JORNADA '+(career.gameIndex+1):'TEMPORADA TANCADA')+'</div></div><span class="status-pill">EN DIRECTE</span></div><div class="panel-body">'+nextCard+'</div></div><div class="panel"><div class="panel-head"><div><div class="panel-title">Últims resultats</div><div class="panel-kicker">HISTORIAL DE PARTITS</div></div><span class="section-caption">'+career.history.length+' JUGATS</span></div><div class="panel-body">'+recentHtml+'</div></div></section>'+
 '<section class="section-gap"><div class="section-row"><div><div class="section-heading">El teu full de ruta</div><div class="section-caption">OBJECTIUS DE TEMPORADA</div></div></div><div class="metric-grid"><div class="metric-card"><div class="metric-label">Objectiu victòries</div><div class="metric-value">'+Math.max(0,45-career.wins)+'</div><div class="metric-foot">Victòries que falten per arribar a 45</div></div><div class="metric-card"><div class="metric-label">Rotació activa</div><div class="metric-value">'+career.roster.filter(p=>p.role==='Titular').length+' / 5</div><div class="metric-foot">Jugadors amb rol de titular</div></div><div class="metric-card"><div class="metric-label">Moviments</div><div class="metric-value">'+career.transactions.length+'</div><div class="metric-foot">Traspassos i incorporacions</div></div><div class="metric-card"><div class="metric-label">Temporada</div><div class="metric-value">'+(career.gameIndex<82?'REG.':'FINAL')+'</div><div class="metric-foot">Fase regular · 2026/27</div></div></div></section>';
 return shell(content);
}
function renderRoster(){
 const t=team(career.teamId),sorted=career.roster.slice().sort((a,b)=>b.ovr-a.ovr);
 const rows=sorted.map((p,i)=>'<tr><td><span class="seed">'+String(i+1).padStart(2,'0')+'</span></td><td><div class="player-cell"><span class="player-avatar">'+p.name.split(' ').map(x=>x[0]).join('').slice(0,2)+'</span><div><div class="player-name">'+esc(p.name)+'</div><div class="player-meta">'+p.age+' anys · '+p.years+' anys de contracte</div></div></div></td><td><span class="position-tag">'+p.pos+'</span></td><td><span class="rating '+(p.ovr>=88?'elite':'')+'">'+p.ovr+'</span></td><td>'+money(p.salary)+'</td><td><span class="status-pill '+(p.role==='Titular'?'':'neutral')+'">'+p.role+'</span></td></tr>').join('');
 const content=pageHeader('ROSTER MANAGEMENT','LA TEVA <em>PLANTILLA</em>','15 peces, una sola direcció. Troba l’equilibri entre talent, rols i espai salarial.')+
 '<section class="metric-grid"><div class="metric-card"><div class="metric-label">Jugadors</div><div class="metric-value">'+career.roster.length+'</div><div class="metric-foot">Plantilla actual</div></div><div class="metric-card"><div class="metric-label">Mitjana OVR</div><div class="metric-value">'+power(career.roster)+'</div><div class="metric-foot">Top 9 de la rotació</div></div><div class="metric-card"><div class="metric-label">Salari total</div><div class="metric-value">'+money(capUsed())+'</div><div class="metric-foot">Límit $154.6M</div></div><div class="metric-card"><div class="metric-label">Espai salarial</div><div class="metric-value">'+money(154.6-capUsed())+'</div><div class="metric-foot">Espai disponible</div></div></section>'+
 '<div class="panel"><div class="panel-head"><div><div class="panel-title">'+t.city+' '+t.name+'</div><div class="panel-kicker">ROSTER / ORDENAT PER VALORACIÓ</div></div><span class="section-caption">'+career.roster.length+' JUGADORS</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Jugador</th><th>Posició</th><th>OVR</th><th>Salari</th><th>Rol</th></tr></thead><tbody class="roster-table">'+rows+'</tbody></table></div></div><p class="data-note">Les plantilles i valoracions d’aquesta edició són generades per la simulació, no són una base de dades oficial de jugadors NBA.</p>';
 return shell(content);
}
function renderSchedule(){
 const games=career.schedule.slice(Math.max(0,career.gameIndex-3),Math.min(82,career.gameIndex+12));
 const rows=games.map(g=>{const t=team(g.opp);return '<div class="schedule-card"><div><div class="schedule-day">'+gameDate(g)+'</div><div class="section-caption">GAME '+g.id+'</div></div><div class="schedule-opponent">'+crest(t)+'<span>'+(g.home?'vs. ':'@ ')+t.city+' '+t.name+'</span></div><div class="scoreline">'+(g.played?g.us+'–'+g.them:'PENDENT')+'</div></div>'}).join('');
 const content=pageHeader('REGULAR SEASON','EL <em>CALENDARI</em>','82 partits per escriure la teva història. Cada jornada compta.')+'<section class="metric-grid"><div class="metric-card"><div class="metric-label">Jornada actual</div><div class="metric-value">'+Math.min(82,career.gameIndex+1)+'</div><div class="metric-foot">de 82 partits</div></div><div class="metric-card"><div class="metric-label">Pendents</div><div class="metric-value">'+(82-career.gameIndex)+'</div><div class="metric-foot">Partits per disputar</div></div><div class="metric-card"><div class="metric-label">A casa</div><div class="metric-value">'+career.schedule.filter(g=>g.home&&!g.played).length+'</div><div class="metric-foot">Partits locals pendents</div></div><div class="metric-card"><div class="metric-label">Fora</div><div class="metric-value">'+career.schedule.filter(g=>!g.home&&!g.played).length+'</div><div class="metric-foot">Partits de visitant pendents</div></div></section><div class="section-row"><div><div class="section-heading">Calendari de temporada</div><div class="section-caption">PRÒXIMES JORNADES</div></div><button class="btn btn-primary" data-action="simulate" '+(career.gameIndex>=82?'disabled':'')+'>▶ SIMULAR SEGÜENT</button></div><div class="schedule-list">'+(rows||'<div class="empty-state"><strong>Temporada completada</strong>Ja has disputat tots els partits de la fase regular.</div>')+'</div>';
 return shell(content);
}
function standingsRows(conf){
 return TEAMS.filter(t=>t.conf===conf).map(t=>({team:t,rec:career.records[t.id]})).sort((a,b)=>(b.rec.w-a.rec.w)||(a.rec.l-b.rec.l)).map((x,i)=>'<tr><td><span class="seed">'+(i+1)+'</span></td><td><div class="table-team">'+crest(x.team)+x.team.city+' '+x.team.name+'</div></td><td>'+x.rec.w+'</td><td>'+x.rec.l+'</td><td>'+Math.round(x.rec.w/(x.rec.w+x.rec.l)*100)+'%</td></tr>').join('');
}
function renderStandings(){
 const content=pageHeader('NBA 2026 / 27','LA <em>CLASSIFICACIÓ</em>','La cursa per als playoffs. Guanya partits, puja posicions i protegeix el teu avantatge.')+'<div class="standings-layout"><section class="panel"><div class="conference-heading">EST · CONFERÈNCIA EST</div><div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Equip</th><th>W</th><th>L</th><th>WIN%</th></tr></thead><tbody>'+standingsRows('East')+'</tbody></table></div></section><section class="panel"><div class="conference-heading">OEST · CONFERÈNCIA OEST</div><div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Equip</th><th>W</th><th>L</th><th>WIN%</th></tr></thead><tbody>'+standingsRows('West')+'</tbody></table></div></section></div><p class="data-note">Els registres de la resta de franquícies són valors de simulació. Els teus resultats actualitzen la classificació quan simules partits.</p>';
 return shell(content);
}
function renderMarket(){
 const roster=career.roster.slice().sort((a,b)=>b.ovr-a.ovr),options=roster.map(p=>'<option value="'+p.id+'">'+esc(p.name)+' · '+p.pos+' · OVR '+p.ovr+'</option>').join('');
 const teams=TEAMS.filter(t=>t.id!==career.teamId).map(t=>'<option value="'+t.id+'">'+t.city+' '+t.name+'</option>').join('');
 const latest=career.transactions.slice(0,6).map(x=>'<div class="history-item"><span>'+esc(x.text)+'</span><span>'+x.date+'</span></div>').join('')||'<div class="empty-state"><strong>Cap moviment encara</strong>Els teus traspassos apareixeran aquí.</div>';
 const content=pageHeader('TRADE DESK','MOU EL <em>MERCAT</em>','Un bon traspàs no és només talent: és encaix, contracte i visió de futur.')+'<div class="content-grid"><section class="panel"><div class="panel-head"><div><div class="panel-title">Proposa un traspàs</div><div class="panel-kicker">TRADE MACHINE / PROPOSTA RÀPIDA</div></div><span class="status-pill">ACTIU</span></div><div class="panel-body"><form id="trade-form"><div class="trade-form"><div class="field"><label for="trade-player">Jugador que envies</label><select id="trade-player" name="player" required>'+options+'</select></div><div class="field"><label for="trade-team">Franquícia interessada</label><select id="trade-team" name="other" required>'+teams+'</select></div></div><div class="trade-summary" id="trade-preview"><h3>Proposta inicial</h3><p>Selecciona un jugador i un equip per generar una oferta equilibrada segons el valor i el salari.</p></div><button class="btn btn-primary" type="submit" style="margin-top:15px">GENERAR I ACCEPTAR OFERTA ↗</button></form></div></section><section class="panel"><div class="panel-head"><div><div class="panel-title">Últims moviments</div><div class="panel-kicker">TRANSACTION LOG</div></div></div><div class="panel-body"><div class="history-list">'+latest+'</div></div></section></div><p class="data-note">El motor de traspassos d’aquesta edició és una simulació ràpida: crea un jugador equivalent i registra l’intercanvi a la teva franquícia.</p>';
 return shell(content);
}
function prospects(){
 const names=[];while(names.length<9){const n=pick(FIRST)+' '+pick(LAST);if(!names.includes(n))names.push(n)}
 return names.map((n,i)=>({name:n,pos:POSITIONS[i%5],ovr:rand(72,82),age:19,ceiling:rand(84,94),rank:i+1}));
}
let draftProspects=prospects();
function renderDraft(){
 const cards=draftProspects.map(p=>'<article class="prospect-card"><div class="prospect-top"><span class="prospect-rank">PROSPECTE #'+p.rank+'</span><span class="prospect-ovr">'+p.ovr+'</span></div><div><div class="prospect-name">'+esc(p.name)+'</div><div class="prospect-meta">'+p.pos+' · 19 ANYS · CEILING '+p.ceiling+'</div></div><div class="prospect-note">Projecte de desenvolupament amb potencial per créixer dins la teva rotació.</div><button class="btn btn-dark btn-small" data-action="draft" data-prospect="'+p.rank+'">SELECCIONAR JUGADOR</button></article>').join('');
 const content=pageHeader('PLAYER DEVELOPMENT','NIT DEL <em>DRAFT</em>','El futur de la franquícia comença abans que ningú més el vegi.')+'<div class="metric-grid"><div class="metric-card"><div class="metric-label">Picks disponibles</div><div class="metric-value">1</div><div class="metric-foot">Selecció de desenvolupament</div></div><div class="metric-card"><div class="metric-label">Plantilla</div><div class="metric-value">'+career.roster.length+' / 15</div><div class="metric-foot">Si està plena, sortirà el jugador amb menys OVR</div></div><div class="metric-card"><div class="metric-label">Espai salarial</div><div class="metric-value">'+money(154.6-capUsed())+'</div><div class="metric-foot">Estimació abans de fitxar</div></div><div class="metric-card"><div class="metric-label">Temporada</div><div class="metric-value">2026/27</div><div class="metric-foot">Classe de draft generada</div></div></div><div class="section-row"><div><div class="section-heading">La classe d’aquest any</div><div class="section-caption">SCOUTING BOARD / TOP 9</div></div><button class="btn btn-light" data-action="refresh-draft">↻ NOVA LLISTA</button></div><div class="draft-grid">'+cards+'</div><p class="data-note">Els prospectes són ficticis i generats automàticament per aquesta simulació.</p>';
 return shell(content);
}
function render(){if(!career){renderSetup();return}const pages={overview:renderOverview,roster:renderRoster,schedule:renderSchedule,standings:renderStandings,market:renderMarket,draft:renderDraft};app.innerHTML=(pages[activePage]||renderOverview)()}
function renderSetup(){
 const shown=TEAMS.filter(t=>conferenceFilter==='All'||t.conf===conferenceFilter);
 const tiles=shown.map(t=>'<button class="team-tile '+(chosenTeam===t.id?'selected':'')+'" data-team="'+t.id+'">'+crest(t)+'<span><span class="team-tile-name">'+t.city+' '+t.name+'</span><span class="team-tile-city">'+t.conf.toUpperCase()+' CONFERENCE</span></span></button>').join('');
 app.innerHTML='<div class="team-select-shell"><div class="setup-top"><div><div class="setup-logo">FRONT OFFICE<span>.</span></div><div class="brand-caption">BASKETBALL MANAGEMENT / STUDIO 01</div></div><div class="setup-meta">NOVA FRANQUÍCIA · 2026 / 27</div></div><section class="setup-intro"><div><p class="page-eyebrow">EL TEU PROJECTE COMENÇA AQUÍ</p><h1 class="setup-title">TAKE THE<br><em>FRONT</em> OFFICE.</h1></div><div class="setup-copy">No jugues els partits. Dirigeixes tot el que passa al seu voltant. Tria una franquícia, construeix la plantilla i pren el control de la temporada NBA.</div></section><div class="section-row"><div><div class="section-heading">Tria la teva franquícia</div><div class="section-caption">30 EQUIPS · UNA SOLA DECISIÓ</div></div><div class="setup-meta">TEMPORADA 2026 / 27</div></div><div class="conference-tabs"><button class="filter-btn '+(conferenceFilter==='All'?'active':'')+'" data-filter="All">TOTS 30</button><button class="filter-btn '+(conferenceFilter==='East'?'active':'')+'" data-filter="East">EST</button><button class="filter-btn '+(conferenceFilter==='West'?'active':'')+'" data-filter="West">OEST</button></div><div class="team-grid">'+tiles+'</div><div class="setup-footer"><div class="setup-selected">FRANQUÍCIA SELECCIONADA: <strong>'+team(chosenTeam).city+' '+team(chosenTeam).name+'</strong></div><button class="btn btn-primary" id="start-career">CREAR FRANQUÍCIA ↗</button></div><p class="data-note">Aquesta és una aplicació independent. Les carreres es desen en aquest navegador i no afecten l’altra versió del simulador.</p></div>';
}
function doTrade(form){
 const p=career.roster.find(x=>x.id===form.get('player')),other=team(form.get('other'));if(!p||!other)return;
 const incoming=makePlayer(rand(0,14),0);incoming.ovr=Math.max(65,Math.min(95,p.ovr+rand(-3,3)));incoming.salary=Math.max(3,Math.round((incoming.ovr*.42+rand(1,6))*10)/10);incoming.name=pick(FIRST)+' '+pick(LAST);incoming.role=p.role;
 career.roster=career.roster.filter(x=>x.id!==p.id);career.roster.push(incoming);career.transactions.unshift({text:' '+p.name+' ⇄ '+incoming.name+' ('+other.id+')',date:new Date().toLocaleDateString('ca-ES',{day:'2-digit',month:'2-digit'})});
 save();render();showToast('Traspàs completat: '+incoming.name+' arriba a la franquícia.');
}
function draft(rank){
 const p=draftProspects.find(x=>x.rank===Number(rank));if(!p)return;
 const incoming={id:'rookie'+Date.now(),name:p.name,pos:p.pos,age:19,ovr:p.ovr,salary:3.2,years:4,role:'Rookie'};
 if(career.roster.length>=15){career.roster.sort((a,b)=>a.ovr-b.ovr);const cut=career.roster.shift();career.transactions.unshift({text:'Baixa: '+cut.name+' per obrir espai al rookie',date:new Date().toLocaleDateString('ca-ES',{day:'2-digit',month:'2-digit'})})}
 career.roster.push(incoming);career.transactions.unshift({text:'Draft: '+p.name+' seleccionat (#'+p.rank+')',date:new Date().toLocaleDateString('ca-ES',{day:'2-digit',month:'2-digit'})});save();render();showToast(p.name+' fitxa per la teva franquícia.');
}
document.addEventListener('click',function(e){
 const page=e.target.closest('[data-page]');if(page){activePage=page.dataset.page;render();return}
 const tile=e.target.closest('[data-team]');if(tile){chosenTeam=tile.dataset.team;renderSetup();return}
 const filter=e.target.closest('[data-filter]');if(filter){conferenceFilter=filter.dataset.filter;renderSetup();return}
 const act=e.target.closest('[data-action]');if(act){const action=act.dataset.action;
  if(action==='simulate')simulateGame();
  if(action==='change-team'){if(window.confirm('Vols sortir de la carrera actual i triar una altra franquícia?')){career=null;save();activePage='overview';conferenceFilter='All';render()}}
  if(action==='draft')draft(act.dataset.prospect);
  if(action==='refresh-draft'){draftProspects=prospects();render();showToast('Llista de prospectes actualitzada.')}
  return;
 }
 if(e.target.closest('#start-career'))startCareer();
});
document.addEventListener('submit',function(e){
 if(e.target.id==='trade-form'){e.preventDefault();doTrade(new FormData(e.target))}
});
document.addEventListener('change',function(e){
 if(e.target.id==='trade-player'||e.target.id==='trade-team'){
  const p=career.roster.find(x=>x.id===document.getElementById('trade-player').value),t=team(document.getElementById('trade-team').value),preview=document.getElementById('trade-preview');
  if(p&&preview)preview.innerHTML='<h3>Oferta estimada</h3><p><strong>'+esc(p.name)+'</strong> ('+p.ovr+' OVR · '+money(p.salary)+') marxa cap a '+t.city+'. Rebràs un jugador d’un nivell similar, amb valoració ajustada a l’oferta. El canvi és immediat.</p>';
 }
});
load();render();
})();