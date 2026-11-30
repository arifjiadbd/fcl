'use client';
import {Suspense,useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {CATEGORIES} from './categories';
import styles from './newspaper.module.css';

type Story={id:string;category:string;title:string;author:string;date:string;content:string;imageUrl:string;sourceUrl:string;source:string;newsType:string;portal?:string};
type Row=Record<string,unknown>;
const text=(v:unknown)=>String(v??'').trim();
const read=(r:Row,...keys:string[])=>keys.map(k=>text(r[k])).find(Boolean)||'';
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
function stamp(s:string){if(!s)return 0;if(/^\d{4}$/.test(s))return Date.parse(`${s}-01-01`);if(/^\d{5}(\.\d+)?$/.test(s))return (Number(s)-25569)*86400000;const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);return (m?Date.parse(`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`):Date.parse(s))||0;}
function dateLabel(s:string){const n=stamp(s);if(!n)return s||'তারিখ পাওয়া যায়নি';if(/^\d{4}$/.test(s))return s;return new Intl.DateTimeFormat('bn-BD',{dateStyle:'medium',timeZone:'Asia/Dhaka'}).format(n);}
function safeLink(s:string){return /^https?:\/\//i.test(s)||(/^\/(?!\/)/.test(s)&&!s.includes('\\'))?s:'';}
function imageLink(s:string){const v=safeLink(s);if(!v)return '';try{const u=new URL(v,'https://example.invalid');if(u.hostname==='drive.google.com'){const id=u.searchParams.get('id')||u.pathname.match(/\/d\/([-\w]+)/)?.[1];return id?`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200`:'';}}catch{return '';}return v;}
const PLAYER_PHOTO_DIR='/players'; // public folder that holds player photos when a sheet stores only a file name
function playerPhoto(r:Row){const v=read(r,'photoUrl','photo','Photo','Photo URL','imageUrl');if(!v)return '';if(/^https?:\/\//i.test(v)||v.startsWith('/'))return v;if(/^[^\s\\:/]+\.(jpe?g|png|webp|gif|avif)$/i.test(v))return `${PLAYER_PHOTO_DIR}/${encodeURIComponent(v)}`;return v;}
const preview=(s:string)=>s.replace(/\*+/g,'').replace(/\s+/g,' ').trim();
const ordered=(s:Story[])=>[...s].sort((a,b)=>stamp(b.date)-stamp(a.date)||b.id.localeCompare(a.id,undefined,{numeric:true}));
const unique=(s:Story[])=>{const seen=new Set<string>();return s.filter(x=>{const k=x.title.trim().toLowerCase().replace(/\s+/g,' ');if(!k||seen.has(k))return false;seen.add(k);return true;});};
function manual(r:Row,i:number):Story{return {id:`news-${read(r,'rowIndex')||i}`,category:read(r,'category','Category'),title:read(r,'title','Title'),author:read(r,'author','Author')||'FCL News Desk',date:read(r,'date','Date'),content:read(r,'content','Content'),imageUrl:read(r,'imageUrl','ImageUrl'),sourceUrl:read(r,'fbPostUrl','FbPostUrl'),source:'FCL News Desk',newsType:read(r,'newsType','NewsType')||'Normal'};}
function portal(r:Row,i:number,p:string):Story{
 const base={id:`${p}-${read(r,'id','rowIndex')||i}`,author:read(r,'author'),date:read(r,'date','Date','matchYear','Match Year'),imageUrl:read(r,'thumbnail','photo','Photo','Thumbnail / Photo','imageUrl'),newsType:'Normal',portal:p};
 if(p==='matches')return {...base,category:CATEGORIES[0],title:read(r,'matchTitle','title','Match Title'),content:read(r,'summary','Summary'),sourceUrl:'/matches'+(read(r,'id')?`?match=${encodeURIComponent(read(r,'id'))}&q=${encodeURIComponent(read(r,'matchTitle','title','Match Title'))}`:`?q=${encodeURIComponent(read(r,'matchTitle','title','Match Title'))}`),source:'Match Directory'};
 if(p==='highVoltage')return {...base,category:CATEGORIES[0],title:read(r,'matchTitle','Match Title'),content:read(r,'description','Description'),sourceUrl:`/thrillers?item=${i}`,source:'High Voltage Matches'};
 if(p==='extraordinary')return {...base,category:'অসাধারণ পারফরম্যান্স (Extraordinary Performance)',title:read(r,'performanceTitle','Performance Title'),content:read(r,'description','Description'),author:read(r,'playerName','Player Name'),sourceUrl:`/extraordinary?item=${i}`,source:'Extraordinary Performances'};
 if(p==='series')return {...base,category:CATEGORIES[2],title:[read(r,'series_name')||'ধারাবাহিক গল্প',read(r,'episode_title')||`পর্ব ${read(r,'episode_no')||i+1}`].join(' — '),author:read(r,'Author'),date:read(r,'publish_date'),content:read(r,'Content','summary'),sourceUrl:`/memories?memory=${900000+i}`,source:'FCL Series Archive'};
 return {...base,category:CATEGORIES[10],title:read(r,'title','Title'),content:read(r,'content','Content'),sourceUrl:`/memories?memory=${Number(r.id)||i+1}`,source:'Memories & Adda'};
}
// Evergreen editorial invitations, independent of player statistics.
function onlineInvitations():Story[]{
 const invitations=[
  ['অনলাইন ক্রিকেটের মজা শুরু হোক FCL-এ!','মোবাইল বা কম্পিউটার থেকে FCL Online পোর্টালে প্রবেশ করো। সেখানে দেওয়া গেমের লিংক থেকে Facebook Cricket League-এর অনলাইন ক্রিকেটে যোগ দাও।'],
  ['বন্ধুদের সঙ্গে FCL ক্রিকেটে যোগ দাও','ক্রিকেটপ্রেমী বন্ধুদের সঙ্গে অনলাইন ক্রিকেটের আনন্দ ভাগ করে নাও। FCL Online পোর্টাল খুলে গেমে যাওয়ার লিংকটি ব্যবহার করো।'],
  ['একটি গেম, একটি কমিউনিটি — FCL','ক্রিকেটের প্রতি ভালোবাসা নিয়ে আমাদের ডিজিটাল কমিউনিটিতে যোগ দাও। FCL Online থেকে সরাসরি গেমের লিংকে চলে যাও।'],
  ['আজই শুরু করো তোমার FCL ক্রিকেট যাত্রা','নতুন বা পুরোনো সদস্য, সবাইকে অনলাইন ক্রিকেট খেলতে আমন্ত্রণ। FCL Online পোর্টালে গিয়ে গেমের লিংক ওপেন করো।'],
  ['মাঠ নয়, স্ক্রিনেই ক্রিকেটের উত্তেজনা!','FCL-এর অ্যাপভিত্তিক ক্রিকেট উপভোগ করতে প্রস্তুত? নিচের গেম পোর্টাল লিংক থেকে খেলায় প্রবেশ করো এবং বন্ধুদেরও আমন্ত্রণ জানাও।']
 ];
 return invitations.map(([title,content],i)=>({id:`online-invite-${i+1}`,category:CATEGORIES[3],title,content,author:'FCL Online Desk',date:'',imageUrl:'',sourceUrl:'/play',source:'FCL Online — Play Now',newsType:'Normal',portal:'fclOnline'}));
}
function shuffle<T>(items:T[]):T[]{const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
function categoryEdition(pool:Story[],previous:Story[]=[]){
 const groups=new Map<string,Story[]>();const old=new Set(previous.map(x=>x.id));
 unique(pool).forEach(x=>{const k=x.category||x.portal||'other';groups.set(k,[...(groups.get(k)||[]),x]);});
 return [...groups.values()].flatMap(items=>{
  const today=items.filter(x=>x.id.startsWith('birthday-today-'));
  const rest=shuffle(items.filter(x=>!x.id.startsWith('birthday-today-')));
  const sources=new Map<string,Story[]>();
  [...rest.filter(x=>!old.has(x.id)),...rest.filter(x=>old.has(x.id))].forEach(x=>{const key=x.portal||'other';const group=sources.get(key)||[];group.push(x);sources.set(key,group);});
  const queues=shuffle([...sources.values()]);const sample=[...today];
  while(sample.length<5&&queues.some(q=>q.length)){for(const q of queues){if(sample.length>=5)break;const x=q.shift();if(x)sample.push(x);}}
  return sample.slice(0,5);
 });
}
function randomSix(pool:Story[],excluded:Story[],previous:Story[]=[]){
 const forbidden=new Set(excluded.map(x=>x.title.trim().toLowerCase().replace(/\s+/g,' ')));
 const old=new Set(previous.map(x=>x.id));const groups=new Map<string,Story[]>();
 shuffle(unique(pool)).filter(x=>!forbidden.has(x.title.trim().toLowerCase().replace(/\s+/g,' '))).forEach(x=>{const k=x.category||x.portal||'other';groups.set(k,[...(groups.get(k)||[]),x]);});
 const choices=shuffle([...groups.values()]).map(g=>g.find(x=>!old.has(x.id))||g[0]);
 return [...choices.filter(x=>!old.has(x.id)),...choices.filter(x=>old.has(x.id))].slice(0,6);
}

function fclPortalStories(data:Row):Story[]{
 const players=rows(data.players).filter(r=>read(r,'name','Full Name'));
 const tournaments=rows(data.tournaments).filter(r=>read(r,'tournament','TOURNAMENT'));
 const points=(player:Row)=>{
  const n=(key:string)=>Number(player[key])||0;
  return Math.round(n('runs')+n('sixes')*2+n('fours')+n('wickets')*20+n('matches')*2+n('champion')*100+n('runnersUp')*40+(n('mot')+n('cpot'))*60+n('highestRunScorer')*30+n('topWicketTaker')*30);
 };
 const ranked=[...players].sort((a,b)=>points(b)-points(a)||read(a,'name').localeCompare(read(b,'name')));
 const out:Story[]=[];
 ranked.forEach((player,index)=>{
  const rank=index+1;
  out.push({
   id:`fcl-ranking-${rank}-${read(player,'id')||index}`,
   category:CATEGORIES[4],
   title:`FCL All-Time Ranking #${rank}: ${read(player,'name')}`,
   author:'FCL Rankings & MVP',
   date:read(player,'lastPlayed')||read(player,'debutYear'),
   content:`FCL-এর অফিসিয়াল All-Time Points Formula অনুযায়ী ${read(player,'name')} বর্তমানে ${rank===1?'শীর্ষ':`${rank} নম্বরে`} অবস্থান করছেন। তাঁর অর্জিত পয়েন্ট ${points(player).toLocaleString('en-US')}।\n\nরান: ${read(player,'runs')||'0'} · উইকেট: ${read(player,'wickets')||'0'} · ম্যাচ: ${read(player,'matches')||'0'} · MVP: ${read(player,'mot')||'0'}`,
   imageUrl:playerPhoto(player),sourceUrl:`/players?player=${encodeURIComponent(read(player,'name'))}`,source:'Players & Stat Cards (Ranking)',newsType:'Normal',portal:'rankings'
  });
 });
 const recordSpecs=[
  {key:'maxRuns',label:'সর্বোচ্চ টুর্নামেন্ট রান',unit:'রান',id:'max-runs'},
  {key:'maxWickets',label:'সর্বোচ্চ টুর্নামেন্ট উইকেট',unit:'উইকেট',id:'max-wickets'},
  {key:'mom',label:'Man of the Match অর্জন',unit:'বার',id:'mom-awards'}
 ];
 recordSpecs.forEach(spec=>{
  const holder=[...players].sort((a,b)=>(Number(b[spec.key])||0)-(Number(a[spec.key])||0))[0];
  const value=Number(holder?.[spec.key])||0;
  if(!holder||value<=0)return;
  out.push({
   id:`fcl-record-${spec.id}`,category:CATEGORIES[5],
   title:`${spec.label}: ${read(holder,'name')}`,
   author:'FCL Records & Performance',date:read(holder,'lastPlayed')||read(holder,'debutYear'),
   content:`FCL-এর রেকর্ড ডেটা অনুযায়ী ${read(holder,'name')} ${spec.label.toLowerCase()} তালিকায় উল্লেখযোগ্য অবস্থানে রয়েছেন। মোট ${value.toLocaleString('en-US')} ${spec.unit}।`,
   imageUrl:playerPhoto(holder),sourceUrl:spec.key==='mom'?`/players?player=${encodeURIComponent(read(holder,'name'))}`:`/records?player=${encodeURIComponent(read(holder,'name'))}&record=${spec.id}`,source:'Hall of Fame & Records',newsType:'Normal',portal:'records'
  });
 });
 const top3=(key:string,label:string,unit:string,id:string)=>{
  const list=[...players].filter(x=>(Number(x[key])||0)>0).sort((a,b)=>(Number(b[key])||0)-(Number(a[key])||0)).slice(0,3);
  if(!list.length)return;
  out.push({id:`fcl-top3-${id}`,category:CATEGORIES[5],title:`FCL সর্বকালের শীর্ষ ৩: ${label}`,author:'FCL Records & Performance',date:read(list[0],'lastPlayed')||read(list[0],'debutYear'),
   content:`FCL-এর অফিসিয়াল রেকর্ড অনুযায়ী ${label} তালিকার প্রথম তিনজন:\n\n${list.map((x,i)=>`${i+1}. ${read(x,'name')} — ${(Number(x[key])||0).toLocaleString('en-US')} ${unit}`).join('\n')}\n\nপ্রথম স্থানে আছেন ${read(list[0],'name')}।`,
   imageUrl:playerPhoto(list[0]),sourceUrl:id==='top-mom'?`/players?player=${encodeURIComponent(read(list[0],'name'))}`:`/records?record=${id}`,source:'Hall of Fame & Records',newsType:'Normal',portal:'records'});
 };
 top3('runs','সর্বোচ্চ রান সংগ্রাহক','রান','top-runs');
 top3('wickets','সর্বোচ্চ উইকেট শিকারি','উইকেট','top-wickets');
 top3('mom','Man of the Match অর্জনকারী','বার','top-mom');
 const groups=new Map<string,Row[]>();
 tournaments.forEach(r=>{const name=read(r,'tournament');if(name){const list=groups.get(name)||[];list.push(r);groups.set(name,list);}});
 const latest=[...groups.entries()].map(([name,items])=>{const sorted=[...items].sort((a,b)=>stamp(read(b,'time'))-stamp(read(a,'time')));return {name,items:sorted,time:read(sorted[0],'time')};}).sort((a,b)=>stamp(b.time)-stamp(a.time));
 latest.forEach(tour=>{
  // Award columns are flags, not run/wicket totals. Mirror Records' award lists.
  const awardNames=(test:(r:Row)=>boolean)=>[...new Set(tour.items.filter(test).map(r=>read(r,'playerName')).filter(Boolean))].join(', ');
  const award=(r:Row)=>read(r,'motCpot').toUpperCase();
  const teams=(test:(r:Row)=>boolean)=>[...new Set(tour.items.filter(test).map(r=>read(r,'team')).filter(Boolean))].join(', ');
  const result=(r:Row)=>read(r,'chamRu').toUpperCase();
  const fields=[
   ['Champion',teams(r=>result(r).includes('CHAM')||result(r).includes('WIN'))],
   ['Runner-up',teams(r=>!(result(r).includes('CHAM')||result(r).includes('WIN'))&&(result(r).includes('RU')||result(r).includes('RUNNER')))],
   ['MOT',awardNames(r=>award(r).includes('MOT')&&!award(r).includes('CPOT'))],
   ['CPOT',awardNames(r=>award(r).includes('CPOT'))],
   ['Top Scorer',awardNames(r=>Number(r.topScorer)===1)],
   ['Top Wicket Taker',awardNames(r=>Number(r.topWicket)===1)]
  ];
  const details=fields.filter(([,value])=>Boolean(value)).map(([label,value])=>`${label}: ${value}`);
  out.push({
   id:`fcl-tournament-${encodeURIComponent(tour.name)}`,
   category:CATEGORIES[2],title:`${tour.name} — FCL Tournament Update`,
   author:'FCL Tournament Records',date:tour.time,
   content:details.length?details.join('\n'):`${tour.name}-এর টুর্নামেন্ট পরিসংখ্যান ও খেলোয়াড়দের পারফরম্যান্স FCL Records-এ সংরক্ষিত হয়েছে।`,
   imageUrl:'',sourceUrl:`/records?tour=${encodeURIComponent(tour.name)}`,source:'Series & Tournament History',newsType:'Normal',portal:'tournaments'
  });
 });
 // Player Spotlight: all available players; rotation chooses a different subset.
 players.forEach(topBatter=>{
 if(!read(topBatter,'name'))return;
  out.push({id:`player-spotlight-${read(topBatter,'id')||read(topBatter,'name')}`,category:CATEGORIES[6],title:`Player Spotlight: ${read(topBatter,'name')}`,author:'FCL Player Desk',date:read(topBatter,'lastPlayed')||read(topBatter,'debutYear'),content:`FCL-এর খেলোয়াড় পরিসংখ্যান অনুযায়ী ${read(topBatter,'name')} এখন পর্যন্ত ${read(topBatter,'runs')||'—'} রান করেছেন। তাঁর মোট ম্যাচ ${read(topBatter,'matches')||'—'}, উইকেট ${read(topBatter,'wickets')||'—'} এবং ভূমিকা ${read(topBatter,'role')||'FCL Player'}।`,imageUrl:playerPhoto(topBatter),sourceUrl:`/players?player=${encodeURIComponent(read(topBatter,'name'))}`,source:'Players & Stat Cards',newsType:'Normal',portal:'players'});
 });
 // Birthday news: today's birthdays first, then this week, then this month, else the nearest upcoming one.
 const bdays=players.map(player=>({player,next:nextBirthday(read(player,'birthday'))})).filter(x=>x.next).sort((a,b)=>a.next!.days-b.next!.days);
 const dm=(w:{day:number;month:number})=>`${String(w.day).padStart(2,'0')}/${String(w.month+1).padStart(2,'0')}`;
 const when=(d:number)=>d===0?'আজ':d===1?'আগামীকাল':`${d} দিন পর`;
 const bStory=(id:string,title:string,content:string,lead:Row,date:string):Story=>({id,category:CATEGORIES[11],title,author:'FCL Birthday Desk',date,content,imageUrl:playerPhoto(lead),sourceUrl:`/birthday?player=${encodeURIComponent(read(lead,'name'))}`,source:'Birthday Celebration',newsType:'Normal',portal:'birthday'});
 const names=(list:typeof bdays)=>list.slice(0,4).map(x=>read(x.player,'name')).join(', ')+(list.length>4?` ও আরও ${list.length-4} জন`:'');
 const lines=(list:typeof bdays)=>list.map(x=>`${read(x.player,'name')} — ${dm(x.next!)} (${when(x.next!.days)})`).join('\n');
 const todayList=bdays.filter(x=>x.next!.days===0);
 const weekList=bdays.filter(x=>x.next!.days>0&&x.next!.days<=7);
 const monthList=bdays.filter(x=>x.next!.days>7&&x.next!.month===new Date().getMonth());
 todayList.slice(0,3).forEach(x=>out.push(bStory(`birthday-today-${read(x.player,'id')||read(x.player,'name')}`,`আজ ${read(x.player,'name')}-এর জন্মদিন`,`আজ ${dm(x.next!)} — FCL পরিবারের পক্ষ থেকে ${read(x.player,'name')}-কে জন্মদিনের আন্তরিক শুভেচ্ছা।`,x.player,x.next!.date)));
 if(weekList.length)out.push(bStory('birthday-week',`এই সপ্তাহের জন্মদিন: ${names(weekList)}`,`আগামী ৭ দিনে যাঁদের জন্মদিন:\n\n${lines(weekList)}\n\nসবাইকে FCL পরিবারের পক্ষ থেকে আগাম শুভেচ্ছা।`,weekList[0].player,weekList[0].next!.date));
 else if(!todayList.length&&monthList.length)out.push(bStory('birthday-month',`এই মাসের জন্মদিন: ${names(monthList)}`,`এই মাসে যাঁদের জন্মদিন:\n\n${lines(monthList)}\n\nসবাইকে FCL পরিবারের পক্ষ থেকে আগাম শুভেচ্ছা।`,monthList[0].player,monthList[0].next!.date));
 else if(!todayList.length&&bdays[0])out.push(bStory(`birthday-next-${read(bdays[0].player,'id')||read(bdays[0].player,'name')}`,`${when(bdays[0].next!.days)} ${read(bdays[0].player,'name')}-এর জন্মদিন`,`FCL Player Directory-তে সংরক্ষিত জন্মতারিখ অনুযায়ী ${read(bdays[0].player,'name')}-এর জন্মদিন ${dm(bdays[0].next!)}। FCL পরিবারের পক্ষ থেকে আগাম শুভেচ্ছা।`,bdays[0].player,bdays[0].next!.date));

 return out;
}

function nextBirthday(raw:string){
 const value=text(raw);if(!value||value==='—')return null;
 let month=-1,day=-1;
 const n=Number(value);
 if(Number.isFinite(n)&&n>20000&&n<60000){const d=new Date(Math.floor(n-25569)*86400000);month=d.getUTCMonth();day=d.getUTCDate();}
 if(month<0){
  const iso=value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const dmy=value.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if(iso){month=Number(iso[2])-1;day=Number(iso[3]);}
  else if(dmy){day=Number(dmy[1]);month=Number(dmy[2])-1;}
  else{
   const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
   const lower=value.toLowerCase();month=months.findIndex(m=>lower.includes(m)||lower.includes(m.slice(0,3)));
   const dm=value.match(/\d{1,2}/);day=dm?Number(dm[0]):1;
  }
 }
 if(month<0||month>11||day<1||day>31)return null;
 const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 let next=new Date(today.getFullYear(),month,day);
 if(next<today)next=new Date(today.getFullYear()+1,month,day);
 const isoDate=`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-${String(next.getDate()).padStart(2,'0')}`;
 return {date:isoDate,days:Math.round((next.getTime()-today.getTime())/86400000),month,day};
}
function fallbackImage(category:string){
 const c=category.toLocaleLowerCase();
 const has=(...terms:string[])=>terms.some(t=>c.includes(t));
 if(has('history','heritage','ইতিহাস','ঐতিহ্য'))return '/newspaper-photoes/History-Heritage.jpeg';
 if(has('birthday','জন্মদিন','জন্মদিনের'))return '/newspaper-photoes/Birthday.jpeg';
 if(has('special report','বিশেষ প্রতিবেদন','বিশেষ রিপোর্ট'))return '/newspaper-photoes/Special-Report.jpeg';
 if(has('poll','opinion','জরিপ','মতামত'))return '/newspaper-photoes/Poll-Opinion.jpeg';
 if(has('announcement','ঘোষণা','নোটিশ'))return '/newspaper-photoes/Announcement.jpeg';
 if(has('ranking','mvp','র‍্যাংকিং','র্যাংকিং','এমভিপি'))return '/newspaper-photoes/Ranking-MVP.jpeg';
 if(has('extraordinary','অসাধারণ'))return '/newspaper-photoes/Records.jpeg';
 if(has('record','performance','রেকর্ড','পারফরম্যান্স','পারফরমেন্স'))return '/newspaper-photoes/Records.jpeg';
 if(has('player spotlight','player','খেলোয়াড়','খেলোয়াড়','প্লেয়ার'))return '/newspaper-photoes/Player-Spotlight.jpeg';
 if(has('interview','সাক্ষাৎকার'))return '/newspaper-photoes/Interview.jpeg';
 if(has('fun','satire','মজা','ব্যঙ্গ','হাস্যরস'))return '/newspaper-photoes/Fun-Satire.jpeg';
 if(has('social','buzz','ফেসবুক','মেসেঞ্জার','সামাজিক'))return '/newspaper-photoes/Social-Buzz.jpeg';
 if(has('memory','memories','nostalgia','স্মৃতি','স্মৃতিচারণ'))return '/newspaper-photoes/Memories.jpeg';
 if(has('fcl online','online','অনলাইন'))return '/newspaper-photoes/FCL-Online.jpeg';
 if(has('series','tournament','সিরিজ','টুর্নামেন্ট'))return '/newspaper-photoes/Series-Tournament.jpeg';
 if(has('match','ম্যাচ'))return '/newspaper-photoes/match-news.jpeg';
 return '/newspaper-photoes/match-news.jpeg';
}
// Compact card typography only. The article dialog retains its existing overlay.
const cardArtworkLabels:Record<string,{label:string;tone:string}>={
 'History-Heritage.jpeg':{label:'FCL HISTORY',tone:'gold'},
 'Birthday.jpeg':{label:'HAPPY BIRTHDAY',tone:'pink'},
 'Special-Report.jpeg':{label:'SPECIAL REPORT',tone:'sky'},
 'Poll-Opinion.jpeg':{label:'POLL & OPINION',tone:'lime'},
 'Announcement.jpeg':{label:'ANNOUNCEMENT',tone:'red'},
 'Ranking-MVP.jpeg':{label:'RANKING & MVP',tone:'purple'},
 'Records.jpeg':{label:'FCL RECORDS',tone:'emerald'},
 'Player-Spotlight.jpeg':{label:'PLAYER SPOTLIGHT',tone:'amber'},
 'Interview.jpeg':{label:'INTERVIEW',tone:'rose'},
 'Fun-Satire.jpeg':{label:'FUN & SATIRE',tone:'orange'},
 'Social-Buzz.jpeg':{label:'SOCIAL BUZZ',tone:'violet'},
 'Memories.jpeg':{label:'FCL MEMORIES',tone:'paper'},
 'FCL-Online.jpeg':{label:'FCL ONLINE',tone:'cyan'},
 'Series-Tournament.jpeg':{label:'FCL SERIES',tone:'goldblue'},
 'match-news.jpeg':{label:'MATCH NEWS',tone:'mint'},
};
function heroFor(pool:Story[]){return pool.find(x=>x.portal==='records')||pool[0];}
function featured0(news:Story[]){return news.find(x=>x.newsType==='Featured')||news.find(x=>x.newsType==='Breaking')||news[0];}
function Cover({story,card=false}:{story:Story;card?:boolean}){
 const src=imageLink(story.imageUrl);
 return <StoryImage key={`${src||'fallback'}-${story.id}`} src={src} story={story} card={card}/>;
}
function StoryImage({src,story,card}:{src:string;story:Story;card:boolean}){
 const [failed,setFailed]=useState(false);
 const [fallbackFailed,setFallbackFailed]=useState(false);
 const [ratio,setRatio]=useState(0);
 const useUploaded=!!src&&!failed;
 const fallback= fallbackImage(story.category);
 const portrait=ratio>0&&ratio<=1;
 const design=cardArtworkLabels[fallback.split('/').pop()||'']||cardArtworkLabels['match-news.jpeg'];
 const cardLabel=story.category.toLowerCase().includes('extraordinary')?{label:'EXTRAORDINARY',tone:'emerald'}:design;
 return <div className={`${styles.cover} ${portrait?styles.portraitCover:''} ${useUploaded?styles.realCover:styles.fallbackCover} ${card&&!useUploaded?styles.cardFallback:''}`} data-tone={card&&!useUploaded?cardLabel.tone:undefined}>
  {useUploaded?<img src={src} alt={story.title} loading="lazy" referrerPolicy="no-referrer" onLoad={e=>{const im=e.currentTarget;if(im.naturalWidth&&im.naturalHeight)setRatio(im.naturalWidth/im.naturalHeight);}} onError={()=>{setFailed(true);setRatio(0);}}/>:
   !fallbackFailed?<>
    <img className={styles.fallbackArtwork} src={fallback} alt="" aria-hidden="true" loading="lazy" onLoad={e=>{const im=e.currentTarget;if(im.naturalWidth&&im.naturalHeight)setRatio(im.naturalWidth/im.naturalHeight);}} onError={()=>setFallbackFailed(true)}/>
    <div className={styles.fallbackOverlay} aria-hidden="true">
     <img className={styles.fallbackLogo} src="/fcl-logo.png" alt="" />
     {card?<span className={styles.cardArtText}><small>FCL NEWSPAPER</small><strong>{cardLabel.label}</strong></span>:<span className={styles.fallbackTitle}>{story.category}</span>}
    </div>
   </>:<div className={styles.fallback}><span>FCL</span><small>{story.source.toUpperCase()}</small></div>}
 </div>;
}
function Article({story,onOpen,lead=false,compact=false}:{story:Story;onOpen:(s:Story)=>void;lead?:boolean;compact?:boolean}){
 return <article className={`${styles.article} ${lead?styles.lead:''} ${compact?styles.compact:''}`}>
  <button type="button" onClick={()=>onOpen(story)} className={styles.articleButton}>
   {!compact&&<Cover story={story} card/>}
   <div className={styles.storyCopy}>
    <div className={styles.kicker}>{story.category} {story.newsType==='Breaking'?' · BREAKING':''}</div>
    {lead?<h2>{story.title}</h2>:<h3>{story.title}</h3>}
    <div className={styles.meta}>{story.portal==='fclOnline'?'খেলার আমন্ত্রণ':dateLabel(story.date)}{story.author&&` · ${story.author}`}</div>
    {!compact&&<p className={styles.excerpt}>{preview(story.content)}</p>}
    <span className={styles.read}>বিস্তারিত পড়ুন →</span>
   </div>
  </button>
 </article>;
}
async function get(path:string,signal:AbortSignal){const r=await fetch(path,{cache:'no-store',signal});if(!r.ok)throw Error(path);return r.json();}
function FCLPaperNewsPortalContent(){
 const router=useRouter();const searchParams=useSearchParams();const requestedArticle=searchParams.get('article');const openedArticleRef=useRef<string|null>(null);
 const [news,setNews]=useState<Story[]>([]),[pool,setPool]=useState<Story[]>([]),[random,setRandom]=useState<Story[]>([]),[category,setCategory]=useState('সব খবর'),[query,setQuery]=useState(''),[page,setPage]=useState(1),[open,setOpen]=useState<Story|null>(null),[loading,setLoading]=useState(true),[errors,setErrors]=useState<string[]>([]),[updated,setUpdated]=useState(''),[edition,setEdition]=useState(''),[logoError,setLogoError]=useState(false);const dataRef=useRef({news:[] as Story[],pool:[] as Story[],signature:''});const closeRef=useRef<HTMLButtonElement>(null);const [editionPool,setEditionPool]=useState<Story[]>([]);
 const closeArticle=()=>{setOpen(null);if(requestedArticle){router.replace('/news',{scroll:false});}};
 useEffect(()=>{if(!requestedArticle){openedArticleRef.current=null;return;}if(loading||openedArticleRef.current===requestedArticle)return;const target=[...news,...pool].find(x=>x.id===requestedArticle);if(target){openedArticleRef.current=requestedArticle;setOpen(target);}},[requestedArticle,loading,news,pool]);
 const fixed=useMemo(()=>{const p=editionPool;return unique(['matches','highVoltage','extraordinary','rankings','records','tournaments','series','players','fclOnline','birthday','memories'].flatMap(k=>{const item=p.find(x=>x.portal===k);return item?[item]:[];}));},[editionPool]);
 const heroFallback=useMemo(()=>heroFor(editionPool),[editionPool]);
 const featured=featured0(news)||heroFallback;
 const sideLists=useMemo(()=>{const birthdays=pool.filter(x=>x.id.startsWith('birthday-today-'));const manualSide=news.filter(x=>x.id!==featured?.id);const pf=fixed.filter(x=>x.id!==featured?.id&&!birthdays.some(b=>b.id===x.id));const right=unique([...birthdays,...manualSide.slice(0,3),...pf.slice(0,5)]);const used=new Set(right.map(x=>x.id));return {left:unique([...manualSide,...pf]).filter(x=>!used.has(x.id)).slice(0,7),right};},[news,fixed,featured,pool]);

 useEffect(()=>{const controller=new AbortController();let busy=false;setEdition(new Intl.DateTimeFormat('bn-BD',{dateStyle:'full',timeZone:'Asia/Dhaka'}).format(new Date()));async function load(){if(busy)return;busy=true;const paths=['/api/newspaper','/api/matches','/api/thrillers-data','/api/fcl-memories','/api/fcl-data','/api/fcl-series'];const result=await Promise.allSettled(paths.map(p=>get(p,controller.signal)));if(controller.signal.aborted)return;const old=dataRef.current;let nextNews=old.news;let nextPool=old.pool;const failures:string[]=[];result.forEach((r,i)=>{if(r.status==='rejected'){failures.push(paths[i]);return;}const d=r.value;let incoming:Story[]=[];let keys:string[]=[];if(i===0){if(!Array.isArray(d.news)){failures.push(paths[i]);return;}nextNews=ordered(rows(d.news).map(manual).filter(x=>x.title&&x.content));return;}if(i===1){incoming=rows(d.matches??d).map((r,j)=>portal(r,j,'matches')).filter(x=>x.title&&x.content);keys=['matches'];}else if(i===2){incoming=[...rows(d.highVoltage).map((r,j)=>portal(r,j,'highVoltage')),...rows(d.extraordinary).map((r,j)=>portal(r,j,'extraordinary'))].filter(x=>x.title&&x.content);keys=['highVoltage','extraordinary'];}else if(i===3){incoming=rows(d.memories??d.data).map((r,j)=>portal(r,j,'memories')).filter(x=>x.title&&x.content);keys=['memories'];}else if(i===4){incoming=fclPortalStories(d).filter(x=>x.title&&x.content);keys=['rankings','records','tournaments','players','fclOnline','birthday'];}else if(i===5){incoming=rows(d.series??d).map((r,j)=>portal(r,j,'series')).filter(x=>x.title&&x.content);keys=['series'];}nextPool=[...nextPool.filter(x=>!keys.includes(x.portal||'')),...incoming];});nextPool=nextPool.filter(x=>x.portal!=='fclOnline');if(!nextNews.some(x=>x.category===CATEGORIES[3]))nextPool.push(...onlineInvitations());nextPool=ordered(nextPool);const sig=JSON.stringify([nextNews,nextPool]);if(sig!==old.signature){dataRef.current={news:nextNews,pool:nextPool,signature:sig};setNews(nextNews);setPool(nextPool);let previous:Story[]=[];try{const ids:unknown=JSON.parse(sessionStorage.getItem('fcl-news-edition-ids')||'[]');if(Array.isArray(ids))previous=nextPool.filter(x=>ids.includes(x.id));}catch{}const sample=categoryEdition(nextPool,previous);setEditionPool(sample);setRandom(prev=>randomSix(sample,[...nextNews,...(!nextNews.length&&heroFor(sample)?[heroFor(sample)!]:[])],prev));try{sessionStorage.setItem('fcl-news-edition-ids',JSON.stringify(sample.map(x=>x.id)));}catch{}}setErrors(failures);setUpdated(new Intl.DateTimeFormat('bn-BD',{timeStyle:'short',timeZone:'Asia/Dhaka'}).format(new Date()));setLoading(false);busy=false;}void load();const timer=setInterval(()=>void load(),300000);return()=>{controller.abort();clearInterval(timer);};},[]);
 useEffect(()=>{if(!open)return;const before=document.body.style.overflow;document.body.style.overflow='hidden';const prev=document.activeElement as HTMLElement|null;closeRef.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeArticle();};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',key);prev?.focus();};},[open]);
 const breaking=news.filter(x=>x.newsType==='Breaking');const allStories=useMemo(()=>ordered([...news,...pool]),[news,pool]);const filtered=useMemo(()=>(category==='সব খবর'&&!query.trim()?news:query.trim()?allStories:[...news,...editionPool]).filter(x=>(category==='সব খবর'||x.category===category)&&`${x.title} ${x.content} ${x.author}`.toLowerCase().includes(query.trim().toLowerCase())),[news,allStories,editionPool,category,query]);const active=category!=='সব খবর'||!!query.trim();const remaining=filtered;const total=Math.max(1,Math.ceil(remaining.length/8));const current=Math.min(page,total);
 const categoryList=['সব খবর',...CATEGORIES,...Array.from(new Set([...news,...pool].map(x=>x.category))).filter(x=>x&&x!=='সব খবর'&&!CATEGORIES.includes(x))];
 const navRef=useRef<HTMLElement>(null);
 const chooseCategory=(c:string)=>{setCategory(c);setPage(1);setQuery('');};
 useEffect(()=>{const nav=navRef.current;const button=nav?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');if(nav&&button){const n=nav.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.left<n.left||b.right>n.right)nav.scrollBy({left:b.left-n.left-(n.width-b.width)/2,behavior:'smooth'});}},[category]);
 return <div className={styles.paper}><main className={styles.shell}><header className={styles.header}><div className={styles.top}><Link href="/">← FCL Home</Link><span>{edition||'FCL Digital Edition'}</span><span>APP • FACEBOOK</span></div><div className={styles.masthead}>{!logoError&&<img src="/fcl-paper-logo.jpeg" alt="FCL Newspaper logo" onError={()=>setLogoError(true)}/>}<div><div className={styles.eyebrow}>THE VOICE OF FACEBOOK CRICKET LEAGUE</div><h1>FCL <span>NEWSPAPER</span></h1><p>Every Match. Every Moment. Every Story.</p></div></div><div className={styles.edition}><span>ডিজিটাল সংস্করণ</span><span>NEWS • CRICKET • COMMUNITY</span><span>{updated?`আপডেট ${updated}`:'FCL News Desk'}</span></div></header><div className={styles.categoryDock}><div className={styles.categoryTools}><label className={styles.categoryPicker}><span>☰ বিভাগসমূহ</span><select aria-label="সকল সংবাদ বিভাগ" value={category} onChange={e=>chooseCategory(e.target.value)}>{categoryList.map(c=><option key={c} value={c}>{c}</option>)}</select></label><span className={styles.categoryCurrent}>{category}</span></div><div className={styles.categoryRail}><button type="button" className={styles.categoryArrow} aria-label="আগের বিভাগগুলো" onClick={()=>navRef.current?.scrollBy({left:-300,behavior:'smooth'})}>‹</button><nav ref={navRef} className={styles.nav} aria-label="News categories">{categoryList.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>chooseCategory(c)}>{c}</button>)}</nav><button type="button" className={styles.categoryArrow} aria-label="পরের বিভাগগুলো" onClick={()=>navRef.current?.scrollBy({left:300,behavior:'smooth'})}>›</button></div></div><div className={styles.search}><input type="search" aria-label="Search newspaper" placeholder="সংবাদ খুঁজুন…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/>{active&&<button onClick={()=>{setQuery('');setCategory('সব খবর');setPage(1);}}>সব দেখুন</button>}</div>{errors.length>0&&<p className={styles.notice}>কিছু সংবাদ উৎস এখন পাওয়া যাচ্ছে না। আগের পাওয়া তথ্য থাকলে সেটি দেখানো হচ্ছে।</p>}{loading?<div className={styles.notice}>সংবাদ লোড হচ্ছে…</div>:<>{!active&&<>{breaking.length>0&&<div className={styles.breaking}><strong>BREAKING</strong><div>{breaking.map(x=><button key={x.id} onClick={()=>setOpen(x)}>{x.title}</button>)}</div></div>}<div className={styles.front}><aside className={styles.sidebar}><h2 className={styles.sectionTitle}>সর্বশেষ সংবাদ</h2>{sideLists.left.map(x=><Article key={x.id} story={x} onOpen={setOpen} compact/>)}{!sideLists.left.length&&<p className={styles.meta}>আরও সংবাদ প্রকাশিত হলে এখানে দেখা যাবে।</p>}</aside><section className={styles.center}><div className={styles.sectionTitle}>প্রধান সংবাদ <span>EDITOR'S DESK</span></div>{featured?<Article story={featured} onOpen={setOpen} lead/>:<div className={styles.empty}>নতুন সংবাদ প্রকাশের পর এখানে প্রধান শিরোনাম দেখা যাবে।</div>}</section><aside className={styles.sidebar}><h2 className={styles.sectionTitle}>FCL আপডেট</h2>{sideLists.right.map(x=><Article key={x.id} story={x} onOpen={setOpen} compact/>)}{!fixed.length&&<p className={styles.meta}>পোর্টালের তথ্য পাওয়া যায়নি।</p>}</aside></div><section className={styles.universe}><div className={styles.sectionHead}><div><div className={styles.eyebrow}>DISCOVER FCL</div><h2>From the FCL Universe</h2><p>নতুন ও পুরোনো গল্পের সমন্বয় · স্বয়ংক্রিয় নির্বাচন</p></div><button onClick={()=>{const sample=categoryEdition(pool,editionPool);setEditionPool(sample);setRandom(prev=>randomSix(sample,[...news,...(!news.length&&heroFor(sample)?[heroFor(sample)!]:[])],prev));try{sessionStorage.setItem('fcl-news-edition-ids',JSON.stringify(sample.map(x=>x.id)));}catch{}}}>↻ নতুন গল্প</button></div><div className={styles.grid}>{random.filter(x=>x.id!==featured?.id).map(x=><Article key={x.id} story={x} onOpen={setOpen}/>)}</div>{!random.length&&<p className={styles.meta}>পর্যাপ্ত আলাদা পোর্টাল সংবাদ পাওয়া যায়নি।</p>}</section></>}<section><div className={styles.sectionHead}><h2>{active?'খোঁজার ফলাফল':'সব প্রকাশিত সংবাদ'}</h2><span>{remaining.length} সংবাদ</span></div><div className={styles.archive}>{remaining.slice((current-1)*8,current*8).map(x=><Article key={x.id} story={x} onOpen={setOpen}/>)}</div>{!remaining.length&&<div className={styles.empty}>কোনো সংবাদ পাওয়া যায়নি।</div>}{total>1&&<div className={styles.pagination}><button disabled={current===1} onClick={()=>setPage(current-1)}>← পূর্ববর্তী</button><span>{current} / {total}</span><button disabled={current===total} onClick={()=>setPage(current+1)}>পরবর্তী →</button></div>}</section></>}<footer className={styles.footer}><strong>FCL NEWSPAPER</strong><p>FCL-এর প্রতিটি গল্প, এক মলাটে।</p><small>Facebook Cricket League · Digital Gaming Community</small></footer></main>{open&&<div className={styles.overlay} onClick={closeArticle}><section role="dialog" aria-modal="true" aria-labelledby="paper-article-title" className={styles.dialog} onClick={e=>e.stopPropagation()}><div className={styles.dialogTop}><span>FCL NEWSPAPER</span><button ref={closeRef} onClick={closeArticle} aria-label="Close article">✕</button></div><div className={styles.dialogBody}><div className={styles.kicker}>{open.category}</div><h2 id="paper-article-title">{open.title}</h2><div className={styles.meta}>{open.portal==='fclOnline'?'খেলার আমন্ত্রণ':dateLabel(open.date)} · {open.author||open.source}</div><Cover story={open}/><div className={styles.fullText}>{open.content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((s,i)=>s.startsWith('*')&&s.endsWith('*')?<strong key={i}>{s.replace(/^\*+|\*+$/g,'')}</strong>:<span key={i}>{s}</span>)}</div>{open.category===CATEGORIES[3]&&open.portal!=='fclOnline'&&<Link className={styles.source} href="/play">FCL Online — খেলতে যান ↗</Link>}{safeLink(open.sourceUrl)&&<a className={styles.source} href={safeLink(open.sourceUrl)} target="_blank" rel="noopener noreferrer" onClick={e=>{if(window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)').matches){e.currentTarget.target='_self';if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&open.sourceUrl.startsWith('/')&&!open.sourceUrl.startsWith('//')){e.preventDefault();router.push(open.sourceUrl);}}else{e.currentTarget.target='_blank';}}}>{open.portal?`মূল পোর্টাল: ${open.source}`:'মূল Facebook পোস্ট'} ↗</a>}</div></section></div>}</div>;
}

export default function FCLPaperNewsPortal(){return <Suspense fallback={<div className={styles.notice}>সংবাদ লোড হচ্ছে…</div>}><FCLPaperNewsPortalContent/></Suspense>;}
