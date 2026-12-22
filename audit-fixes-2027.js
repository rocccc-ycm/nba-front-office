/* NBA FRONT OFFICE — 2027 AUDIT FIXES
   Fixes postseason play-in logic, live draft-pick ownership, roster/rotation
   integrity and save-size growth. This file runs after the simulator modules. */
(function(){
'use strict';
if(window.__FO_AUDIT_FIXES_2027__)return;
window.__FO_AUDIT_FIXES_2027__=true;

function auditToast(message){if(typeof toast==='function')toast(message);}
function auditTeam(id){return state?.teams?.find(t=>t.id===id)||null;}

/* Play-In is three single games, not three best-of-seven series.
   The 9/10 winner must face the 7/8 loser for the eighth seed. */
function simPlayInGame(aId,bId,round){
 const a=auditTeam(aId),b=auditTeam(bId);
 if(!a||!b)throw new Error('Play-In could not find both teams.');
 const userBoost=state.difficulty==='Easy'?2:state.difficulty==='Normal'?0:state.difficulty==='Hard'?-1.5:-3;
 const strengthDiff=(teamStrength(a)-teamStrength(b))*.72;
 let scoreA=Math.max(80,Math.round(110+strengthDiff+1.6+rnd(-9,9)+(aId===state.userTeam?userBoost:0)));
 let scoreB=Math.max(80,Math.round(110-strengthDiff+rnd(-9,9)+(bId===state.userTeam?userBoost:0)));
 if(scoreA===scoreB){if(Math.random()<.5)scoreA++;else scoreB++;}
 const aWon=scoreA>scoreB;
 return {a:aId,b:bId,winner:aWon?aId:bId,loser:aWon?bId:aId,
  winsA:aWon?1:0,winsB:aWon?0:1,scoreA,scoreB,round,oneGame:true};
}
runPlayoffs=function(){
 if(!state||state.phase!=='playoffs'||state.playoffs?.done){auditToast('Playoffs are not ready.');return;}
 const series=[],finalists=[];
 for(const conf of ['East','West']){
  const seeds=standings(conf).slice(0,10).map(t=>t.id);
  if(seeds.length!==10)throw new Error(conf+' Conference needs 10 teams for the Play-In.');
  const s7=simPlayInGame(seeds[6],seeds[7],'Play-In: 7/8');
  const s9=simPlayInGame(seeds[8],seeds[9],'Play-In: 9/10');
  const s8=simPlayInGame(s7.loser,s9.winner,'Play-In: 8th seed');
  series.push(s7,s9,s8);
  const qualified=seeds.slice(0,6).concat([s7.winner,s8.winner]);
  const round1=[];
  for(let i=0;i<4;i++)round1.push(simSeries(qualified[i],qualified[7-i],'First Round'));
  series.push(...round1);
  const round2=[];
  for(let i=0;i<2;i++)round2.push(simSeries(round1[i*2].winner,round1[i*2+1].winner,'Conference Semifinals'));
  series.push(...round2);
  const confFinal=simSeries(round2[0].winner,round2[1].winner,'Conference Finals');
  series.push(confFinal);finalists.push(confFinal.winner);
 }
 const finals=simSeries(finalists[0],finalists[1],'NBA Finals');
 series.push(finals);
 state.playoffs=state.playoffs||{round:0,champion:null,bracket:null,series:[],done:false};
 state.playoffs.series=series;state.playoffs.champion=finals.winner;state.playoffs.done=true;
 state.champion=finals.winner;state.phase='offseason';
 const champion=auditTeam(finals.winner);
 const fmvp=champion?.players?.slice().sort((a,b)=>
  avg(b,'pts')+avg(b,'reb')*.3+avg(b,'ast')*.5-
  avg(a,'pts')-avg(a,'reb')*.3-avg(a,'ast')*.5)[0]||null;
 state.awards=state.awards||{};if(fmvp)state.awards['Finals MVP']=fmvp;
 state.seasonResults=state.seasonResults||[];
 state.seasonResults.push({year:state.season,champion:finals.winner,
  userRecord:String(me().wins)+'-'+String(me().losses),awards:state.awards});
 renderAll();saveState();auditToast(champion.name+' are NBA champions!');
};

/* Each pick has a permanent originating franchise and a current holder. */
function foAuditEnsurePickMetadata(){
 if(!state?.teams)return;
 state.teams.forEach(holder=>(holder.picks||[]).forEach(p=>{
  if(!Number.isFinite(Number(p.year))||!Number.isFinite(Number(p.round)))return;
  if(!p.originalOwner)p.originalOwner=p.owner||holder.id;
  p.owner=holder.id;
 }));
}
function foAuditEnsurePickAssets(year){
 const teams=state.teams;
 teams.forEach(holder=>(holder.picks||[]).forEach(p=>{p.owner=holder.id;}));
 teams.forEach(origin=>{
  [1,2].forEach(round=>{
   const tagged=teams.flatMap(holder=>(holder.picks||[]).map(pick=>({holder,pick})))
    .filter(x=>Number(x.pick.year)===Number(year)&&Number(x.pick.round)===round&&x.pick.originalOwner===origin.id);
   if(tagged.length){
    tagged.slice(1).forEach(x=>x.holder.picks.splice(x.holder.picks.indexOf(x.pick),1));
    teams.forEach(holder=>(holder.picks||[]).slice().forEach(p=>{
     if(Number(p.year)===Number(year)&&Number(p.round)===round&&!p.originalOwner&&holder.id===origin.id){
      holder.picks.splice(holder.picks.indexOf(p),1);
     }
    }));
    return;
   }
   const untagged=teams.flatMap(holder=>(holder.picks||[]).map(pick=>({holder,pick})))
    .filter(x=>Number(x.pick.year)===Number(year)&&Number(x.pick.round)===round&&!x.pick.originalOwner&&x.holder.id===origin.id);
   if(untagged.length){
    untagged[0].pick.originalOwner=origin.id;
    untagged.slice(1).forEach(x=>x.holder.picks.splice(x.holder.picks.indexOf(x.pick),1));
   }else{
    origin.picks.push({year:Number(year),round,owner:origin.id,originalOwner:origin.id});
   }
  });
 });
}
function foAuditNormalizeScheduleDates(){
 if(!state||Number(state.season)<=2026||!Array.isArray(state.games)||!state.games.length)return;
 const oldBase=Date.parse('2026-10-20T00:00:00Z');
 const newBase=`${state.season}-10-20`;
 if(!state.games.some(g=>String(g.date||'').startsWith('2026-')))return;
 state.games.forEach(g=>{
  const oldDate=Date.parse(String(g.date)+'T00:00:00Z');
  if(!Number.isFinite(oldDate))return;
  const offset=Math.round((oldDate-oldBase)/86400000);
  g.date=addDays(newBase,offset);
 });
 state.games.sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 state.scheduleVersion='season-'+state.season+'-date-migrated-v1';
}
const foAuditOriginalGenerateCalendar=generateCalendar;
generateCalendar=function(){
 foAuditOriginalGenerateCalendar();
 if(Number(state?.season)!==2026){
  foAuditNormalizeScheduleDates();
  if(state)state.scheduleVersion='season-'+state.season+'-generated-v1';
 }
};
function foAuditDraftPickAssets(year){
 foAuditEnsurePickAssets(year);
 const worstToBest=standings().slice().reverse();
 return [1,2].flatMap(round=>worstToBest.map(origin=>{
  const holder=state.teams.find(t=>(t.picks||[]).some(p=>
   Number(p.year)===Number(year)&&Number(p.round)===round&&
   (p.originalOwner||p.owner||t.id)===origin.id));
  return {year:Number(year),round,originalOwner:origin.id,owner:holder?.id||origin.id};
 }));
}
function foAuditConsumeDraftPick(index,teamId){
 if(!draftState)return;
 const slot=draftState.pickAssets?.[index];
 if(!slot)return;
 const holder=auditTeam(slot.owner||teamId);
 if(!holder)return;
 let at=holder.picks.findIndex(p=>Number(p.year)===Number(slot.year)&&Number(p.round)===Number(slot.round)&&
   (p.originalOwner||p.owner||holder.id)===slot.originalOwner);
 if(at<0)at=holder.picks.findIndex(p=>Number(p.year)===Number(slot.year)&&Number(p.round)===Number(slot.round));
 if(at>=0)holder.picks.splice(at,1);
 slot.used=true;
}
function foAuditCutForDraft(team){
 const bench=team.players.filter(p=>!(state.lineup||[]).includes(p.id));
 return (bench.length?bench:team.players).slice().sort((a,b)=>a.ovr-b.ovr)[0]||null;
}
function foAuditAddRookie(team,prospect){
 if(team.players.length>=15){
  const cut=foAuditCutForDraft(team);
  if(cut){
   team.players=team.players.filter(p=>p.id!==cut.id);
   cut.team=null;state.freeAgents=state.freeAgents||[];state.freeAgents.push(cut);
   state.lineup=(state.lineup||[]).filter(id=>id!==cut.id);
  }
 }
 prospect.team=team.id;
 if(!String(prospect.id).startsWith('rook_'))prospect.id='rook_'+state.season+'_'+prospect.id;
 team.players.push(prospect);
 if(team.id===state.userTeam)foAuditNormalizeUserControls();
}
generateDraftOrder=function(){
 return foAuditDraftPickAssets((state?.season||2026)+1).slice(0,30).map(p=>p.owner);
};
beginDraft=function(){
 const year=state.season+1;
 if(draftState&&Number(draftState.year)===year&&draftState.index<60){
  if(!Array.isArray(draftState.pickAssets)||draftState.pickAssets.length!==60){
   draftState.pickAssets=foAuditDraftPickAssets(year);
   draftState.order=draftState.pickAssets.map(p=>p.owner);
  }
 }else{
  const pickAssets=foAuditDraftPickAssets(year);
  draftState={order:pickAssets.map(p=>p.owner),pickAssets,index:0,year};
 }
 state.draft=draftState;runAIPicks();state.draft=draftState;
 saveState();renderDraft();
};
runAIPicks=function(){
 while(draftState&&draftState.index<60){
  const index=draftState.index,teamId=draftState.order[index],team=auditTeam(teamId);
  if(!team)throw new Error('Draft pick has an invalid team: '+teamId);
  if(teamId===state.userTeam&&state.draftMode!=='auto')break;
  const prospect=(state.draftProspects||[]).slice().sort((a,b)=>
   (b.ovr+(b.pot-b.ovr)*.35)-(a.ovr+(a.pot-a.ovr)*.35))[0];
  if(!prospect)break;
  state.draftProspects=state.draftProspects.filter(p=>p.id!==prospect.id);
  foAuditConsumeDraftPick(index,teamId);
  foAuditAddRookie(team,prospect);
  draftState.index++;
 }
 state.draft=draftState;
};
draftUserPick=function(prospectId){
 if(!draftState||draftState.order[draftState.index]!==state.userTeam)return;
 const prospect=state.draftProspects.find(p=>p.id===prospectId);
 if(!prospect)return;
 const index=draftState.index,team=me();
 foAuditConsumeDraftPick(index,team.id);
 state.draftProspects=state.draftProspects.filter(p=>p.id!==prospect.id);
 foAuditAddRookie(team,prospect);
 draftState.index++;state.draft=draftState;
 runAIPicks();state.draft=draftState;
 saveState();renderAll();auditToast(prospect.name+' drafted by '+team.name+'.');
};

/* Keep the user's five starters and 240 minutes aligned with the live roster. */
function foAuditNormalizeUserControls(){
 if(!state||!me())return;
 const team=me(),healthy=team.players.filter(p=>p.injury<=0);
 const source=(state.lineup||[]).filter(id=>healthy.some(p=>p.id===id));
 healthy.slice().sort((a,b)=>b.ovr-a.ovr).forEach(p=>{
  if(source.length<5&&!source.includes(p.id))source.push(p.id);
 });
 state.lineup=source.slice(0,5);
 const current=state.rotationMinutes||{},clean={};
 team.players.forEach(p=>{
  const value=Number(current[p.id]);
  clean[p.id]=Number.isFinite(value)?clamp(Math.round(value),0,48):0;
 });
 const total=Object.values(clean).reduce((sum,value)=>sum+value,0);
 const active=Object.values(clean).filter(value=>value>0).length;
 state.rotationMinutes=total===240&&active>=5?clean:suggestedRotationMap(team);
}
saveRotation=function(){
 if(!state||!me())return;
 const rosterIds=new Set(me().players.map(p=>p.id));
 const clean={};
 me().players.forEach(p=>{
  const value=Number(state.rotationMinutes?.[p.id]);
  clean[p.id]=Number.isFinite(value)?Math.round(value):0;
 });
 state.rotationMinutes=clean;
 const values=Object.values(clean),total=values.reduce((sum,value)=>sum+value,0);
 const active=values.filter(value=>value>0).length;
 if(total!==240||active<5||values.some(value=>value<0||value>48)){
  auditToast('Rotation rejected: use 5–15 players, exactly 240 minutes and no more than 48 per player.');
  return;
 }
 if(Object.keys(clean).some(id=>!rosterIds.has(id)))throw new Error('Rotation contains a player outside the active roster.');
 saveState();renderAll();activeRosterTab='rotation';renderRoster();auditToast('Rotation saved — 240:00 allocated.');
};
const foAuditOriginalReleasePlayer=releasePlayer;
releasePlayer=function(id){
 const before=me()?.players.length||0;
 foAuditOriginalReleasePlayer(id);
 if(me()&&me().players.length<before){
  foAuditNormalizeUserControls();saveState();renderAll();
 }
};
const foAuditOriginalDoTrade=doTrade;
doTrade=function(fromId,toId,giveIds,receiveIds,receivePick=false,sendPick=false){
 foAuditEnsurePickMetadata();
 const completed=foAuditOriginalDoTrade(fromId,toId,giveIds,receiveIds,receivePick,sendPick);
 if(completed){foAuditEnsurePickMetadata();foAuditNormalizeUserControls();saveState();}
 return completed;
};
const foAuditOriginalSignPlayer=signPlayer;
signPlayer=function(id,years,salary){
 const before=me()?.players.length||0;
 foAuditOriginalSignPlayer(id,years,salary);
 if(me()&&me().players.length>before){
  foAuditNormalizeUserControls();saveState();renderAll();
 }
};
const foAuditOriginalStartNextSeason=startNextSeason;
startNextSeason=function(){
 foAuditEnsurePickMetadata();
 const previousSeason=state?.season;
 foAuditOriginalStartNextSeason();
 if(state&&state.season!==previousSeason){
  foAuditNormalizeScheduleDates();
  foAuditEnsurePickAssets(state.season+1);
  foAuditNormalizeUserControls();
  saveState();renderAll();
 }
};

/* Store box scores once, not again in the duplicate game-log array.
   Keep the currently inspectable result while compacting older played games. */
function foAuditCompactCareer(){
 if(!state)return;
 if(Array.isArray(state.gameLog)){
  state.gameLog.forEach(entry=>{if(entry&&entry.box)delete entry.box;});
  if(state.gameLog.length>120)state.gameLog=state.gameLog.slice(-120);
 }
 if(Array.isArray(state.games)){
  const latestUser=state.games.slice().reverse().find(g=>g.played&&(g.home===state.userTeam||g.away===state.userTeam));
  const keep=new Set([state.currentGameId,state.lastResult?.id,latestUser?.id].filter(Boolean));
  state.games.forEach(g=>{if(g.box&&!keep.has(g.id))delete g.box;});
  const lastId=state.lastResult?.id;
  if(lastId){const actual=state.games.find(g=>g.id===lastId);if(actual)state.lastResult=actual;}
 }
}
const foAuditOriginalSaveState=saveState;
saveState=function(){
 if(state){foAuditCompactCareer();}
 foAuditOriginalSaveState();
};
const foAuditOriginalLoadState=loadState;
loadState=function(){
 const loaded=foAuditOriginalLoadState();
 if(loaded){
  foAuditEnsurePickMetadata();
  foAuditNormalizeScheduleDates();
  foAuditEnsurePickAssets(state.season+1);
  foAuditNormalizeUserControls();
  foAuditCompactCareer();
 }
 return loaded;
};

/* Existing completed trades already have an AI-value guard. This assertion makes
   the old empty-offer edge case safe even when the roster has no eligible target. */
const foAuditOriginalGenerateOffers=generateTradeOffers;
generateTradeOffers=function(){
 if(!state||!me())return;
 const beforeErrors=state.tradeOffers?.length||0;
 try{return foAuditOriginalGenerateOffers();}
 catch(error){
  console.error('Trade offer generation recovered from an invalid asset set:',error);
  state.tradeOffers=state.tradeOffers||[];
  renderTrades();auditToast('No valid trade offers could be generated. Try again after adjusting the roster.');
  saveState();return;
 }
};

/* Migrate an already-open saved career when this patch is first installed. */
if(state){
 foAuditEnsurePickMetadata();
 foAuditNormalizeScheduleDates();
 foAuditEnsurePickAssets(state.season+1);
 foAuditNormalizeUserControls();
 foAuditCompactCareer();
 saveState();
}

/* Restore the saved-career resume action removed when the new v3 cover replaced its HTML. */
(function foAuditRestoreContinueButton(){
 const stage=document.getElementById('welcomeStep');
 const start=document.getElementById('welcomeNewBtn');
 if(!stage||!start||document.getElementById('welcomeContinueBtn'))return;
 const button=document.createElement('button');
 button.type='button';
 button.id='welcomeContinueBtn';
 button.className='fo-v3-continue';
 button.textContent='CONTINUE SAVED CAREER →';
 button.hidden=!state;
 button.addEventListener('click',function(){
  if(!state)return;
  if(typeof resumeCareer==='function')resumeCareer();
 });
 start.insertAdjacentElement('afterend',button);
 const style=document.createElement('style');
 style.id='fo-audit-continue-style';
 style.textContent=[
  '#onboard .fo-v3-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
  '#onboard .fo-v3-continue{min-height:52px;padding:0 17px;background:transparent;border:1px solid #7d867b;color:#3e4941;font-size:9px;font-weight:950;letter-spacing:1.2px;cursor:pointer}',
  '#onboard .fo-v3-continue:hover{background:#e8e1d3;border-color:#26342b}',
  '#onboard .fo-v3-continue[hidden]{display:none!important}',
  '@media(max-width:700px){#onboard .fo-v3-actions{align-items:stretch;flex-direction:column}#onboard .fo-v3-continue{width:100%}}'
 ].join('');
 document.head.appendChild(style);
})();

window.FO_AUDIT_2027={
 simPlayInGame,
 buildDraftPickAssets:year=>foAuditDraftPickAssets(year||state.season+1),
 normalizeRoster:foAuditNormalizeUserControls,
 compactCareer:foAuditCompactCareer
};
})();