'use client';
import {type ChangeEvent,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {CATEGORIES} from './categories';
import styles from './newspaper.module.css';

type PlayerMeta={name:string;nick:string;matches:number;tournaments:number;mvpPoints:number;rank:number;hasPhoto:boolean;recentYear:number;recentHits:number};type Story={id:string;category:string;title:string;author:string;date:string;content:string;imageUrl:string;sourceUrl:string;source:string;newsType:string;portal?:string;subType?:string;playerMeta?:PlayerMeta};
type Row=Record<string,unknown>;
const text=(v:unknown)=>String(v??'').trim();
const read=(r:Row,...keys:string[])=>keys.map(k=>text(r[k])).find(Boolean)||'';
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
function stamp(s:string){if(!s)return 0;if(/^\d{4}$/.test(s))return Date.parse(`${s}-01-01`);if(/^\d{5}(\.\d+)?$/.test(s))return (Number(s)-25569)*86400000;const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);return (m?Date.parse(`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`):Date.parse(s))||0;}
function dateLabel(s:string){const n=stamp(s);if(!n)return s||'তারিখ পাওয়া যায়নি';if(/^\d{4}$/.test(s))return s;return new Intl.DateTimeFormat('bn-BD',{dateStyle:'medium',timeZone:'Asia/Dhaka'}).format(n);}
function bongabdoLabel(now=new Date()){
 const p=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Dhaka'}).formatToParts(now);
 const y=Number(p.find(x=>x.type==='year')?.value||2026),m=Number(p.find(x=>x.type==='month')?.value||1),d=Number(p.find(x=>x.type==='day')?.value||1);
 const leap=(y%4===0&&y%100!==0)||y%400===0;
 const starts=[[4,14],[5,15],[6,15],[7,16],[8,16],[9,16],[10,16],[11,15],[12,15],[1,14],[2,13],[3,15]];
 const months=['বৈশাখ','জ্যৈষ্ঠ','আষাঢ়','শ্রাবণ','ভাদ্র','আশ্বিন','কার্তিক','অগ্রহায়ণ','পৌষ','মাঘ','ফাল্গুন','চৈত্র'];
 const cur=Date.UTC(y,m-1,d);
 let by=m>4||(m===4&&d>=14)?y-593:y-594;
 let bMonth=months[0],bDay=1;
 for(let i=0;i<12;i++){
  const [sm,sd]=starts[i];
  const sy=sm>=4?(m>4||(m===4&&d>=14)?y:y-1):(m>4||(m===4&&d>=14)?y+1:y);
  const sdAdj=(i===11&&leap)?14:sd;
  const st=Date.UTC(sy,sm-1,sdAdj);
  const [nm,nd]=starts[(i+1)%12];
  const ny=nm>=4?(sm>=4?sy:sy):(sm>=4?sy+1:sy);
  const ndAdj=(((i+1)%12)===11&&leap)?14:nd;
  const en=Date.UTC(ny,nm-1,ndAdj);
  if(cur>=st&&cur<en){bMonth=months[i];bDay=Math.floor((cur-st)/86400000)+1;break;}
 }
 const bnPlain=(n:number)=>String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[Number(d)]);
 return `${bnPlain(bDay)} ${bMonth} ${bnPlain(by)}`;
}
function safeLink(s:string){return /^https?:\/\//i.test(s)||(/^\/(?!\/)/.test(s)&&!s.includes('\\'))?s:'';}
function imageLink(s:string){const v=safeLink(s);if(!v)return '';try{const u=new URL(v,'https://example.invalid');if(u.hostname==='drive.google.com'){const id=u.searchParams.get('id')||u.pathname.match(/\/d\/([-\w]+)/)?.[1];return id?`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200`:'';}}catch{return '';}return v;}
function proxyImage(s:string){const v=imageLink(s);if(!v)return '';if(/^https?:\/\//i.test(v))return `/api/newspaper?img=${encodeURIComponent(v)}`;return v;}
const toBnDigits=(s:string)=>s.replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[Number(d)]);
const PLAYER_PHOTO_DIR='/players'; // public folder that holds player photos when a sheet stores only a file name
function playerPhoto(r:Row){const v=read(r,'photoUrl','photo','Photo','Photo URL','imageUrl');if(!v)return '';if(/^https?:\/\//i.test(v)||v.startsWith('/'))return v;if(/^[^\s\\:/]+\.(jpe?g|png|webp|gif|avif)$/i.test(v))return `${PLAYER_PHOTO_DIR}/${encodeURIComponent(v)}`;return v;}
const preview=(s:string)=>s.replace(/#+\s*/g,'').replace(/\*+/g,'').replace(/\s+/g,' ').trim();
const bnOrdinal=(n:number)=>({1:'১ম',2:'২য়',3:'৩য়',4:'৪র্থ',5:'৫ম',6:'৬ষ্ঠ',7:'৭ম',8:'৮ম',9:'৯ম',10:'১০ম'} as Record<number,string>)[n]||`${bn(n)}তম`;
const isEntertainment=(s:Story)=>s.category===CATEGORIES[9]||s.category===CATEGORIES[10]||s.portal==='memories';
function formatEditorialText(raw:string):string{
 return raw
  .replace(/\r\n/g,'\n')
  .replace(/^[\s_─━—=-]{4,}$/gm,'')
  .replace(/#+\s*/g,'')
  .replace(/\*+/g,'')
  .replace(/\s+(?=(?:0?[1-9]|1[0-5])\.\s)/g,'\n')
  .replace(/\s+(?=(?:পর্ব|ম্যাচ|তারিখ|প্রেজেন্টেশন|টস|ম্যাচ শুরু)\s*:)/g,'\n')
  .replace(/[ \t]+/g,' ')
  .replace(/\n{3,}/g,'\n\n')
  .trim();
}
function cleanName(s:string):string{
 return s
  .replace(/[\uFFFD\u200B-\u200D\uFEFF]/g,' ')
  .replace(/[^\u0980-\u09FFA-Za-z0-9'’.,\-\s/&()]/g,' ')
  .replace(/\([^)]*$/,'')
  .replace(/\(\s*\)/g,'')
  .replace(/\s+/g,' ')
  .trim();
}
function cleanTeamName(s:string):string{
 return cleanName(s)
  .replace(/^(?:[A-Z]*GET\s*\d*\s*|TARGET\s*\d*\s*|T\s*\d+\s*|\d+\s*)*(?:1ST|2ND|FIRST|SECOND)\s+INNINGS\s*/i,'')
  .replace(/^(?:[A-Z]*GET\s*\d+\s*|TARGET\s*\d+\s*|T\s*\d+\s*|\d+\s+)/i,'')
  .replace(/^[:\-–—\s]+/,'')
  .trim();
}
function cleanFormatLabel(raw:string):string{
 const c=cleanName(raw).replace(/[+]/g,' ').replace(/\s+/g,' ').trim();
 const m=c.match(/(ODI|T20|TEST|T10)?\s*(\d+)\s*(?:OVERS?|OV)?/i);
 if(m){
  const kind=m[1]?`${m[1].toUpperCase()} · `:'';
  const ov=String(m[2]).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[Number(d)]);
  return `${kind}${ov} ওভার`;
 }
 return c;
}
function translateToss(raw:string):string{
 const c=cleanName(raw);
 const m=c.match(/^(.+?)\s+WON\s+THE\s+TOSS\s*(?:&|AND)?\s*CHOSE\s+TO\s+(BAT|BOWL)/i);
 if(m)return `${cleanTeamName(m[1])} টস জিতে প্রথমে ${m[2].toUpperCase()==='BAT'?'ব্যাটিংয়ের':'বোলিংয়ের'} সিদ্ধান্ত নেয়`;
 return c.slice(0,75);
}
function translateResult(raw:string):string{
 const c=cleanName(raw);
 const w=c.match(/^(.+?)\s+WON\s+BY\s+(\d+)\s+(RUNS?|WICKETS?)/i);
 if(w){
  const unit=/RUN/i.test(w[3])?'রানে':'উইকেটে';
  return `${cleanTeamName(w[1])} ${bn(Number(w[2]))} ${unit} জয়ী`;
 }
 if(/DRAW|TIED/i.test(c))return 'ম্যাচটি ড্র হয়েছে';
 return c.slice(0,85);
}
function formatMatchReport(title:string,raw:string,seed=0):{report:string;scoreBox:string;teams:string[]}{
 const looksRaw=/1ST INNINGS|2ND INNINGS|BATTER\s+R|BOWLER\s+O|FALL OF WICKETS|SQUAD|SPECIAL MATCH|FRIENDLY MATCH|TOURNAMENT|WON THE TOSS|WON BY/i.test(raw);
 const titleTeams=title.split(/\s+vs\s+/i).map(x=>cleanTeamName(x)).filter(Boolean);
 if(!looksRaw)return {report:formatEditorialText(raw),scoreBox:'',teams:titleTeams};
 const clean=raw
  .replace(/[\uFFFD\u200B-\u200D\uFEFF]/g,' ')
  .replace(/[◈◇♦❖✦★☆🏏🔥🏆📅🕒⏱️🎯📍⚡💥🔴🟢🔵🟡👑⭐=]+/g,' ')
  .replace(/~>/g,' ')
  .replace(/\s+/g,' ')
  .trim();
 const resultM=clean.match(/RESULTS?\s*[:\-–—]*\s*([^\n]+?)(?=MOM|CPOM|THANKS|$)/i);
 const momM=clean.match(/MOM\s*[:\-–—]*\s*([^\n|]+?)(?=CPOM|THANKS|Impact|\(|$)/i);
 const cpomM=clean.match(/CPOM\s*[:\-–—]*\s*([^\n|]+?)(?=THANKS|Impact|\(|$)/i);
 const tossM=clean.match(/TOSS\s*[:\-–—]*\s*([^\n]+?)(?=1ST INNINGS|FIRST INNINGS|$)/i);
 const venueM=clean.match(/Venue\s*[:\-–—]*\s*([^\n]+?)(?=Date|Start|Format|$)/i);
 const formatM=clean.match(/Format\s*[:\-–—]*\s*([^\n]+?)(?=Venue|Date|Over|Wicket|$)/i);
 const scores=[...clean.matchAll(/([A-Z0-9][A-Z0-9'’\s\-]{2,40})\s*[:\-–—]\s*(\d+\/\d+)\s*\(([^)]+)\)/g)];
 const h=(title.split('').reduce((a,ch)=>a+ch.charCodeAt(0),0)+seed)%5;
 const venueStr=venueM?cleanName(venueM[1]):'এফসিএল ন্যাশনাল ক্রিকেট গ্রাউন্ড';
 const fmtStr=formatM?cleanFormatLabel(formatM[1]):'';
 const openings=[
  `${venueStr}-এ অনুষ্ঠিত ${title} লড়াইয়ে জমে উঠেছিল দারুণ উত্তেজনা।`,
  `দর্শকদের জমজমাট লড়াই উপহার দিল ${title} ম্যাচটি।`,
  `${title} ম্যাচে ব্যাট-বলের তীব্র প্রতিদ্বন্দ্বিতা দেখল এফসিএল।`,
  `শুরু থেকে শেষ পর্যন্ত রোমাঞ্চ ছড়াল ${title}-এর লড়াই।`,
  `মাঠের লড়াইয়ে নিজেদের সেরাটা উজাড় করে দিল ${title}-এর দুই দল।`
 ];
 const desc:string[]=[openings[h]+(fmtStr?` (${fmtStr})`:'')];
 if(tossM)desc.push(`${translateToss(tossM[1])}।`);
 const teamSet=new Set<string>(titleTeams);
 if(scores.length>=2){
  const t1=cleanTeamName(scores[0][1]),s1=scores[0][2],o1=scores[0][3].replace(/Ov/i,'ওভার');
  const t2=cleanTeamName(scores[1][1]),s2=scores[1][2],o2=scores[1][3].replace(/Ov/i,'ওভার');
  if(t1)teamSet.add(t1);if(t2)teamSet.add(t2);
  const midStyles=[
   `প্রথমে ব্যাট করে ${t1} তোলে ${s1} (${o1})। জবাবে ${t2} সংগ্রহ করে ${s2} (${o2})।`,
   `ব্যাটিংয়ে নেমে ${t1} স্কোরবোর্ডে জমা করে ${s1} (${o1})। লক্ষ্য তাড়ায় ${t2} থামে ${s2} রানে (${o2})।`,
   `প্রথম ইনিংসে ${t1}-এর সংগ্রহ ছিল ${s1} (${o1})। পাল্টা জবাবে ${t2} করে ${s2} (${o2})।`
  ];
  desc.push(midStyles[h%midStyles.length]);
 }else if(scores.length===1){
  const t1=cleanTeamName(scores[0][1]);if(t1)teamSet.add(t1);
  desc.push(`ইনিংসে ${t1} সংগ্রহ করে ${scores[0][2]} (${scores[0][3].replace(/Ov/i,'ওভার')})।`);
 }
 const resBn=resultM?translateResult(resultM[1]):'';
 if(resBn)desc.push(`শেষ পর্যন্ত ${resBn}।`);
 const momClean=momM?cleanName(momM[1]):'';
 const cpomClean=cpomM?cleanName(cpomM[1]):'';
 if(momClean)desc.push(`ম্যাচসেরার পুরস্কার জিতে নেন ${momClean}।`);
 const sLines:string[]=[title];
 if(fmtStr)sLines.push(`ফরম্যাট: ${fmtStr}`);
 if(tossM)sLines.push(`টস: ${translateToss(tossM[1])}`);
 if(scores[0])sLines.push(`${cleanTeamName(scores[0][1])}: ${scores[0][2]} (${scores[0][3].replace(/Ov/i,'ওভার')})`);
 if(scores[1])sLines.push(`${cleanTeamName(scores[1][1])}: ${scores[1][2]} (${scores[1][3].replace(/Ov/i,'ওভার')})`);
 if(resBn)sLines.push(`ফলাফল: ${resBn}`);
 if(momClean)sLines.push(`ম্যাচসেরা: ${momClean}`);
 if(cpomClean)sLines.push(`কুল প্লেয়ার: ${cpomClean}`);
 return {report:desc.join('\n\n'),scoreBox:sLines.join('\n'),teams:[...teamSet].filter(x=>x.length>2)};
}
function highlightTeams(textStr:string,teams:string[]){
 if(!teams.length)return textStr;
 const escaped=teams.sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 const re=new RegExp(`(${escaped.join('|')})`,'gi');
 return textStr.split(re).map((part,i)=>teams.some(t=>t.toLowerCase()===part.toLowerCase())?<strong key={i} className={styles.teamHighlight}>{part}</strong>:<span key={i}>{part}</span>);
}
function epaperParts(story:Story):{body:string;scoreBox:string;teams:string[]}{
 const titleTeams=story.title.split(/\s+vs\s+/i).map(x=>cleanTeamName(x)).filter(x=>x.length>2);
 if(isEntertainment(story))return {body:formatEditorialText(story.content),scoreBox:'',teams:[]};
 const m=story.content.split('\n\nসংক্ষিপ্ত স্কোর:\n');
 if(m.length>1)return {body:formatEditorialText(m[0]),scoreBox:m[1].trim(),teams:titleTeams};
 const parsed=formatMatchReport(story.title,story.content);
 return {body:parsed.report,scoreBox:parsed.scoreBox,teams:parsed.teams.length?parsed.teams:titleTeams};
}
function splitForPrint(textStr:string,limit:number):{head:string;tail:string}{
 const t=textStr.trim();
 if(t.length<=limit)return {head:t,tail:''};
 let cut=t.lastIndexOf('।',limit);
 if(cut<limit*0.5)cut=t.lastIndexOf('!',limit);
 if(cut<limit*0.5)cut=t.lastIndexOf('?',limit);
 if(cut<limit*0.45)cut=t.lastIndexOf(' ',limit);
 if(cut<limit*0.35)cut=limit;
 return {head:t.slice(0,cut+1).trim(),tail:t.slice(cut+1).trim()};
}
function cleanSentenceClip(textStr:string,limit:number):string{
 const t=textStr.trim();
 if(t.length<=limit)return t;
 const sp=splitForPrint(t,limit);
 return sp.head;
}
function cleanStanzaClip(textStr:string,maxLines:number):string{
 const stanzas=textStr.trim().split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
 const kept:string[]=[];
 let used=0;
 for(const st of stanzas){
  const cnt=st.split('\n').length;
  if(used>0&&used+cnt+1>maxLines)break;
  kept.push(st);
  used+=cnt+1;
 }
 if(kept.length)return kept.join('\n\n');
 const lines=textStr.split('\n').map(l=>l.trimEnd());
 return lines.slice(0,maxLines).join('\n').trim();
}
function splitIntoTwoCols(textStr:string):[string,string]{
 const t=textStr.trim();
 if(t.length<260)return [t,''];
 const paras=t.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
 if(paras.length>=2){
  const half=t.length/2;
  let acc=0,splitAt=1;
  for(let i=0;i<paras.length-1;i++){
   acc+=paras[i].length+2;
   if(acc>=half*0.85){splitAt=i+1;break;}
  }
  return [paras.slice(0,splitAt).join('\n\n'),paras.slice(splitAt).join('\n\n')];
 }
 const mid=Math.floor(t.length/2);
 let cut=t.indexOf('।',mid);
 if(cut===-1||cut>t.length*0.75)cut=t.lastIndexOf('।',mid);
 if(cut<t.length*0.3)cut=t.indexOf(' ',mid);
 if(cut===-1)return [t,''];
 return [t.slice(0,cut+1).trim(),t.slice(cut+1).trim()];
}
type PlayerPhotoEntry={name:string;nick:string;photo:string;phonName:string;phonNick:string;skelName:string;skelNick:string;tokens:string[]};
const BN_LATIN:Record<string,string>={
 'অ':'a','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','ঋ':'ri','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou',
 'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'ch','জ':'j','ঝ':'jh','ঞ':'n',
 'ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n',
 'প':'p','ফ':'f','ব':'b','ভ':'v','ম':'m','য':'j','র':'r','ল':'l','শ':'s','ষ':'s','স':'s','হ':'h',
 'ড়':'r','ঢ়':'r','য়':'y','ৎ':'t','ং':'ng','ঃ':'h','ঁ':'n',
 'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ৃ':'ri','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou','্':''
};
function bnToLatin(s:string):string{
 let out='';
 for(const ch of s)out+=BN_LATIN[ch]??ch;
 return out;
}
function phoneticNorm(s:string):string{
 let t=s.replace(/মোঃ|মো\.|মুহাম্মদ|মোহাম্মদ|শেখ/g,' ');
 t=bnToLatin(t).toLowerCase().replace(/[^a-z0-9\s]/g,' ');
 t=t.replace(/\b(md|mohammad|mohammed|muhammad|sk|sheikh|syed|mr)\b/g,' ');
 const pairs:[string,string][]=[['ph','f'],['bh','v'],['v','b'],['w','b'],['sh','s'],['ch','c'],['kh','k'],['gh','g'],['th','t'],['dh','d'],['jh','j'],['z','j'],['q','k'],['c','k'],['ee','i'],['oo','u'],['y','i'],['ou','o'],['au','o']];
 for(const [a,b] of pairs)t=t.split(a).join(b);
 return t.replace(/([a-z])\1+/g,'$1').replace(/\s+/g,' ').trim();
}
function levSim(a:string,b:string):number{
 if(!a||!b)return 0;
 if(a===b)return 1;
 const m=a.length,n=b.length;
 let prev=new Array<number>(n+1);
 for(let j=0;j<=n;j++)prev[j]=j;
 for(let i=1;i<=m;i++){
  const curr=new Array<number>(n+1);curr[0]=i;
  for(let j=1;j<=n;j++){
   curr[j]=Math.min(prev[j]+1,curr[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
  }
  prev=curr;
 }
 return 1-prev[n]/Math.max(m,n);
}
function buildPlayerDirectory(playerRows:Row[]):PlayerPhotoEntry[]{
 const out:PlayerPhotoEntry[]=[];
 const seen=new Set<string>();
 for(const r of playerRows){
  const name=known(r,'name','Full Name');
  const photo=playerPhoto(r);
  if(!name||!photo)continue;
  const key=name.toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);
  const nick=known(r,'nickName','nickname','Nick Name');
  const phonName=phoneticNorm(name);
  const phonNick=phoneticNorm(nick);
  const skelName=phonName.replace(/[aeiou\s]/g,'');
  const skelNick=phonNick.replace(/[aeiou\s]/g,'');
  const tokens=phonName.split(' ').filter(x=>x.length>=3);
  out.push({name,nick,photo,phonName,phonNick,skelName,skelNick,tokens});
 }
 return out;
}
function matchPlayerByName(query:string,dir:PlayerPhotoEntry[],minScore=0.8):PlayerPhotoEntry|null{
 const raw=query.trim();
 if(!raw||!dir.length)return null;
 const hasBn=/[\u0980-\u09FF]/.test(raw);
 const pq=phoneticNorm(raw);
 if(pq.length<3)return null;
 const sq=pq.replace(/[aeiou\s]/g,'');
 const qToks=pq.split(' ').filter(x=>x.length>=3);
 let best:PlayerPhotoEntry|null=null,bestScore=0;
 for(const p of dir){
  let sc=levSim(pq,p.phonName);
  if(p.phonNick.length>=3)sc=Math.max(sc,levSim(pq,p.phonNick));
  if(hasBn&&sq.length>=4){
   if(p.skelName.length>=4)sc=Math.max(sc,levSim(sq,p.skelName)*0.96);
   if(p.skelNick.length>=4)sc=Math.max(sc,levSim(sq,p.skelNick)*0.96);
  }
  if(qToks.length>=2&&p.tokens.length>=2){
   const avg=qToks.reduce((sum,qt)=>sum+Math.max(...p.tokens.map(nt=>levSim(qt,nt))),0)/qToks.length;
   sc=Math.max(sc,avg);
  }
  if(sc>bestScore){bestScore=sc;best=p;}
 }
 return bestScore>=minScore?best:null;
}
function matchPlayerInHeadline(titleStr:string,dir:PlayerPhotoEntry[]):PlayerPhotoEntry|null{
 if(!titleStr||!dir.length)return null;
 const pt=phoneticNorm(titleStr);
 if(pt.length<4)return null;
 const tWords=pt.split(' ').filter(x=>x.length>=3);
 let best:PlayerPhotoEntry|null=null,bestScore=0;
 for(const p of dir){
  if(p.phonName.length>=5&&pt.includes(p.phonName)){return p;}
  if(p.tokens.length>=2){
   const matched=p.tokens.filter(nt=>tWords.some(tw=>levSim(tw,nt)>=0.84)).length;
   const ratio=matched/p.tokens.length;
   if(ratio>=0.8&&ratio>bestScore){bestScore=ratio;best=p;}
  }
  if(p.phonNick.length>=4){
   for(const tw of tWords){
    const s=levSim(tw,p.phonNick);
    if(s>=0.88&&s>bestScore){bestScore=s;best=p;}
   }
  }
 }
 return best;
}
function resolveStoryPhoto(story:Story,dir:PlayerPhotoEntry[]):{url:string;isAutoPlayer:boolean;caption:string}{
 if(/^data:image\//i.test(story.imageUrl))return {url:story.imageUrl,isAutoPlayer:true,caption:story.playerMeta?.name||''};
 const direct=proxyImage(story.imageUrl);
 if(direct)return {url:direct,isAutoPlayer:false,caption:''};
 if(!dir.length||isEntertainment(story)||story.portal==='fclOnline')return {url:'',isAutoPlayer:false,caption:''};
 // 1. Match Reports -> Man of the Match (MOM) photo
 if(story.portal==='matches'){
  const m=story.content.match(/(?:ম্যাচসেরা\s*[:\-]\s*|ম্যাচসেরার পুরস্কার জিতে নেন\s+|MOM\s*[:\-]\s*)([^\n।|(]+)/i);
  if(m){
   const hit=matchPlayerByName(cleanName(m[1]),dir,0.8);
   if(hit)return {url:proxyImage(hit.photo),isAutoPlayer:true,caption:`ম্যাচসেরা: ${hit.name}`};
  }
  return {url:'',isAutoPlayer:false,caption:''};
 }
 // 2. Player Spotlight / Rankings / Records / Birthday
 if(story.portal==='players'||story.portal==='rankings'||story.portal==='records'||story.portal==='birthday'){
  const mTitle=story.title.match(/(?:খেলোয়াড় পরিচিতি:|পরিসংখ্যানের আলোয়|এফসিএলের খেলোয়াড়|নম্বরে|জন্মদিন:|আজ|দিন পর)\s*([^:—–\n]+?)(?:-এর|:|$)/);
  const cand=mTitle?mTitle[1]:(story.title.split(':')[1]||story.title);
  const hit=matchPlayerByName(cand.split(',')[0].trim(),dir,0.8)||matchPlayerInHeadline(story.title,dir);
  if(hit)return {url:proxyImage(hit.photo),isAutoPlayer:true,caption:hit.name};
  return {url:'',isAutoPlayer:false,caption:''};
 }
 // 3. Extraordinary Performance -> playerName (stored in story.author)
 if(story.portal==='extraordinary'){
  const hit=matchPlayerByName(story.author,dir,0.8)||matchPlayerInHeadline(story.title,dir);
  if(hit)return {url:proxyImage(hit.photo),isAutoPlayer:true,caption:hit.name};
  return {url:'',isAutoPlayer:false,caption:''};
 }
 // 4. Tournament Summary -> Tournament Best (MOT)
 if(story.portal==='tournaments'){
  const mMot=story.content.match(/টুর্নামেন্টসেরা\s*(?:\(MOT\))?\s*[:\-]\s*([^\n(।;]+)/i);
  if(mMot){
   const hit=matchPlayerByName(cleanName(mMot[1]),dir,0.8);
   if(hit)return {url:proxyImage(hit.photo),isAutoPlayer:true,caption:`টুর্নামেন্টসেরা: ${hit.name}`};
  }
  return {url:'',isAutoPlayer:false,caption:''};
 }
 // 5. Manual news without image -> match distinct player name in headline
 const hit=matchPlayerInHeadline(story.title,dir);
 if(hit)return {url:proxyImage(hit.photo),isAutoPlayer:true,caption:hit.name};
 return {url:'',isAutoPlayer:false,caption:''};
}
type AutoCard={
 key:string;
 story:Story;
 body:string;
 scoreBox:string;
 teams:string[];
 isEnt:boolean;
 isFiller?:boolean;
 isCont?:boolean;
 jumpNote?:string;
 badge?:string;
 contLinkId?:string;
 photoUrl:string;
 photoCaption:string;
 isAutoPlayerPhoto:boolean;
 estH:number;
};
type AutoPage={
 pageNo:number;
 sectionLabel:string;
 lead:AutoCard|null;
 side:AutoCard[];
 cols:[AutoCard[],AutoCard[],AutoCard[]];
};
const PLAY_URL_TEXT='www.playfcl.online';
const PLAY_URL_HREF='https://www.playfcl.online';
const isPlayStory=(s:Story)=>s.portal==='fclOnline'||s.category===CATEGORIES[3];
function visualLen(s:string):number{
 let total=0;
 for(let i=0;i<s.length;i++){
  const ch=s[i];
  const o=ch.charCodeAt(0);
  if(ch==='\u09CD'){
   i++;
   if(i<s.length){const no=s.charCodeAt(i);if(no>=0x0995&&no<=0x09B9)total+=0.35;}
   continue;
  }
  if(o===0x0981||o===0x09BC||o===0x200C||o===0x200D)continue;
  if(o===0x09C1||o===0x09C2||o===0x09C3){total+=0.05;continue;}
  if(o===0x09BF||o===0x09C0||o===0x09BE||o===0x09C7||o===0x09C8||o===0x09CB||o===0x09CC){total+=0.42;continue;}
  if(o>=0x0980&&o<=0x09FF){total+=0.95;continue;}
  if(o>=65&&o<=90){total+=0.92;continue;}
  if((o>=97&&o<=122)||(o>=48&&o<=57)){total+=0.62;continue;}
  if(ch===' '){total+=0.4;continue;}
  total+=0.58;
 }
 return total;
}
function estimateCardHeight(card:Omit<AutoCard,'estH'>,span:1|2):number{
 const hasImg=!!card.photoUrl;
 const isPlayerThumb=hasImg&&card.isAutoPlayerPhoto;
 const tVis=span===2?32:(card.isFiller?21.5:20);
 const titleLines=Math.max(1,Math.ceil(visualLen(card.story.title)/tVis));
 const titleH=titleLines*(span===2?21.7:card.isFiller?14.4:16.1)+5;
 const metaH=card.isFiller?20:card.isCont?18:(card.isEnt?19:38);
 const lineH=card.isFiller?12.43:13.35;
 const fullVis=span===2?78:(card.isFiller?36:37);
 const sideVis=span===2?(isPlayerThumb?60:49):(isPlayerThumb?25.5:24.5);
 const imgLines=hasImg?(span===2?(isPlayerThumb?8:13):6):0;
 let bodyLines=0;
 let usedLines=0;
 for(const ln of card.body.split('\n')){
  const tr=ln.trim();
  if(!tr){
   const blank=card.isEnt?0.7:0.9;
   usedLines+=blank;
   bodyLines+=blank;
   continue;
  }
  let vl=visualLen(tr);
  if(usedLines<imgLines){
   const avail=imgLines-usedLines;
   if(vl<=avail*sideVis){
    const w=Math.max(1,Math.ceil(vl/sideVis));
    usedLines+=w;
    bodyLines+=w;
    continue;
   }else{
    usedLines+=avail;
    bodyLines+=avail;
    vl-=avail*sideVis;
   }
  }
  if(vl>0){
   const w=Math.max(1,Math.ceil(vl/fullVis));
   usedLines+=w;
   bodyLines+=w;
  }
 }
 const rawBodyH=bodyLines*lineH;
 const imgMinH=hasImg?(span===2?(isPlayerThumb?112:185):(isPlayerThumb?82:88)):0;
 const bodyH=Math.max(rawBodyH,imgMinH);
 const scoreH=card.scoreBox?(card.scoreBox.split('\n').length*11.5+24):0;
 const playH=isPlayStory(card.story)?22:0;
 return Math.ceil(titleH+metaH+bodyH+scoreH+playH+(card.isFiller?15:18));
}
function makeAutoCard(story:Story,span:1|2,playerDir:PlayerPhotoEntry[],opts?:{isFiller?:boolean;isCont?:boolean;hideImg?:boolean;overrideBody?:string;overrideScore?:string;badge?:string;jumpNote?:string;contLinkId?:string;keySuffix?:string}):AutoCard{
 const ep=epaperParts(story);
 const isEnt=isEntertainment(story);
 const body=opts?.overrideBody!==undefined?opts.overrideBody:ep.body;
 const scoreBox=opts?.overrideScore!==undefined?opts.overrideScore:(opts?.isFiller?'':ep.scoreBox);
 const allowPhoto=!opts?.hideImg&&!opts?.isCont&&(!opts?.isFiller||body.length>=130);
 const resolved=allowPhoto?resolveStoryPhoto(story,playerDir):{url:'',isAutoPlayer:false,caption:''};
 // Layout-safe: skip auto-matched player photo on very tiny blurbs so text doesn't squeeze
 const usePhoto=resolved.url&&(!resolved.isAutoPlayer||body.length>=105);
 const base:Omit<AutoCard,'estH'>={
  key:`${story.id}${opts?.keySuffix||''}`,
  story,
  body,
  scoreBox,
  teams:ep.teams,
  isEnt,
  isFiller:opts?.isFiller,
  isCont:opts?.isCont,
  badge:opts?.badge,
  jumpNote:opts?.jumpNote,
  contLinkId:opts?.contLinkId,
  photoUrl:usePhoto?resolved.url:'',
  photoCaption:usePhoto?resolved.caption:'',
  isAutoPlayerPhoto:usePhoto?resolved.isAutoPlayer:false
 };
 return {...base,estH:estimateCardHeight(base,span)};
}
function fitBodyToHeight(story:Story,body:string,isEnt:boolean,targetH:number,span:1|2,isFiller=false,scoreBox=''):{head:string;tail:string}{
 const tVis=span===2?32:(isFiller?21.5:20);
 const titleH=Math.max(1,Math.ceil(visualLen(story.title)/tVis))*(span===2?21.7:isFiller?14.4:16.1)+5;
 const metaH=isFiller?20:(isEnt?19:38);
 const scoreH=scoreBox?(scoreBox.split('\n').length*11.5+24):0;
 const playH=isPlayStory(story)?22:0;
 const availBodyH=Math.max(54,targetH-titleH-metaH-scoreH-playH-18);
 const lineH=isFiller?12.43:13.35;
 const maxLines=Math.max(3,Math.floor(availBodyH/lineH));
 if(isEnt){
  const head=cleanStanzaClip(body,maxLines);
  const rest=body.slice(head.length).trim();
  return {head,tail:rest.length>40?rest:''};
 }
 const fullVis=span===2?76:(isFiller?35.5:36.5);
 const rawLines=body.split('\n');
 const headLines:string[]=[];
 let used=0;
 for(let i=0;i<rawLines.length;i++){
  const tr=rawLines[i].trim();
  const cost=tr?Math.max(1,Math.ceil(visualLen(tr)/fullVis)):0.9;
  if(used+cost>maxLines){
   if(headLines.length>0){
    const tail=rawLines.slice(i).join('\n').trim();
    return {head:headLines.join('\n').trim(),tail:tail.length>35?tail:''};
   }
   // First paragraph itself is taller than maxLines -> split cleanly by sentence/word
   const avgRatio=tr.length/Math.max(1,visualLen(tr));
   const charLimit=Math.max(110,Math.floor(maxLines*fullVis*avgRatio*0.92));
   return splitForPrint(body,charLimit);
  }
  headLines.push(rawLines[i]);
  used+=cost;
 }
 return {head:body.trim(),tail:''};
}
function buildAutoEpaperPages(primaryStories:Story[],fillerStories:Story[],allowFillers:boolean,maxPages=6,playerDir:PlayerPhotoEntry[]=[]):AutoPage[]{
 if(!primaryStories.length)return [];
 const sectionLabels=[
  'প্রথম পাতা · প্রধান সংবাদ ও সর্বশেষ ম্যাচ',
  'বিশেষ প্রতিবেদন · খেলার বিশ্লেষণ ও ইতিহাস',
  'খেলোয়াড় পরিচিতি · র‍্যাংকিং ও হল অব ফেম',
  'সাহিত্য, বিনোদন ও স্মৃতিচারণ',
  'এফসিএল আর্কাইভ · রেকর্ড ও কমিউনিটি',
  'বিশেষ আর্কাইভ · এফসিএল ডাইজেস্ট',
  'এফসিএল বিশেষ সংকলন'
 ];
 const usedIds=new Set<string>();
 const queue:AutoCard[]=[];
 for(const s of primaryStories){
  if(usedIds.has(s.id))continue;
  usedIds.add(s.id);
  queue.push(makeAutoCard(s,1,playerDir));
 }
 const fillers:AutoCard[]=[];
 if(allowFillers){
  for(const s of fillerStories){
   if(usedIds.has(s.id))continue;
   usedIds.add(s.id);
   fillers.push(makeAutoCard(s,1,playerDir,{isFiller:true}));
  }
 }
 let linkSeq=0;
 const nextLinkId=()=>`lnk-${++linkSeq}`;
 const pages:AutoPage[]=[];
 while(queue.length>0&&pages.length<maxPages){
  const pageNo=pages.length+1;
  const pageAvailH=pageNo===1?848:862;
  const nextConts:AutoCard[]=[];
  let lead:AutoCard|null=null;
  const side:AutoCard[]=[];
  let bottomAvailH=pageAvailH;

  const first=queue[0];
  const wantsLead=!!first&&(pageNo===1||(!first.isEnt&&(first.body.length>=380||!!first.photoUrl)))&&queue.length>=2;
  if(wantsLead){
   const rawLead=queue.shift()!;
   const leadMaxH=445;
   const leadBadge=rawLead.isCont?(rawLead.badge||`${bnOrdinal(Math.max(1,pageNo-1))} পৃষ্ঠার পর`):(pageNo===1?'প্রধান প্রতিবেদন':'বিশেষ প্রতিবেদন');
   const fullLead=makeAutoCard(rawLead.story,2,playerDir,{
    overrideBody:rawLead.body,
    overrideScore:rawLead.scoreBox,
    isCont:rawLead.isCont,
    badge:leadBadge,
    contLinkId:rawLead.contLinkId,
    keySuffix:rawLead.isCont?`-cl${pageNo}`:''
   });
   if(fullLead.estH>leadMaxH){
    const sp=fitBodyToHeight(rawLead.story,rawLead.body,rawLead.isEnt,leadMaxH-16,2,false,rawLead.scoreBox);
    const hasMore=sp.tail.length>75&&pageNo<maxPages;
    const outLink=hasMore?nextLinkId():undefined;
    lead=makeAutoCard(rawLead.story,2,playerDir,{
     overrideBody:sp.head,
     overrideScore:hasMore?'':rawLead.scoreBox,
     isCont:rawLead.isCont,
     badge:leadBadge,
     contLinkId:rawLead.isCont?rawLead.contLinkId:outLink,
     jumpNote:hasMore?`এরপর ${bnOrdinal(pageNo+1)} পৃষ্ঠায় →`:undefined,
     keySuffix:`-lead${pageNo}`
    });
    if(hasMore&&outLink){
     if(rawLead.isCont)lead.contLinkId=rawLead.contLinkId;
     (lead as AutoCard & {outLinkId?:string}).outLinkId=outLink;
     nextConts.push(makeAutoCard(rawLead.story,1,playerDir,{
      overrideBody:sp.tail,
      overrideScore:rawLead.scoreBox,
      isCont:true,
      contLinkId:outLink,
      badge:`${bnOrdinal(pageNo)} পৃষ্ঠার ১ম কলামের পর`,
      keySuffix:`-cont-${pageNo}`
     }));
    }
   }else{
    lead=fullLead;
   }
   const leadH=Math.min(leadMaxH,Math.max(185,lead.estH));
   // Pack Side column (Column 3) beside Lead with layout-safe photo drop
   let sideH=0;
   const sideTarget=leadH+14;
   let sideTries=0;
   while(sideH<sideTarget-85&&queue.length>0&&sideTries<3){
    sideTries++;
    const rem=sideTarget-sideH;
    let pickIdx=queue.findIndex((c,idx)=>idx<6&&c.estH<=rem);
    if(pickIdx===-1&&side.length===0)pickIdx=0;
    if(pickIdx===-1)break;
    let cand=queue.splice(pickIdx,1)[0];
    // Layout-safe auto-drop: if removing auto photo lets it fit without clipping, drop photo!
    if(cand.estH>rem&&cand.photoUrl){
     const noImg=makeAutoCard(cand.story,1,playerDir,{hideImg:true,overrideBody:cand.body,overrideScore:cand.scoreBox,isCont:cand.isCont,badge:cand.badge,contLinkId:cand.contLinkId,keySuffix:`-sni${pageNo}`});
     if(noImg.estH<=rem)cand=noImg;
    }
    if(cand.estH>rem){
     const sp=fitBodyToHeight(cand.story,cand.body,cand.isEnt,rem-12,1,false,cand.scoreBox);
     const hasMore=sp.tail.length>75&&pageNo<maxPages;
     const outLink=hasMore?nextLinkId():undefined;
     const fitted=makeAutoCard(cand.story,1,playerDir,{
      hideImg:rem<170,
      overrideBody:sp.head,
      overrideScore:hasMore?'':cand.scoreBox,
      isCont:cand.isCont,
      badge:cand.badge,
      contLinkId:cand.isCont?cand.contLinkId:outLink,
      jumpNote:hasMore?`এরপর ${bnOrdinal(pageNo+1)} পৃষ্ঠায় →`:undefined,
      keySuffix:`-side${pageNo}`
     });
     if(hasMore&&outLink){
      (fitted as AutoCard & {outLinkId?:string}).outLinkId=outLink;
      nextConts.push(makeAutoCard(cand.story,1,playerDir,{
       overrideBody:sp.tail,
       overrideScore:cand.scoreBox,
       isCont:true,
       contLinkId:outLink,
       badge:`${bnOrdinal(pageNo)} পৃষ্ঠার ৩য় কলামের পর`,
       keySuffix:`-scont-${pageNo}`
      }));
     }
     side.push(fitted);
     sideH+=fitted.estH;
    }else{
     side.push(cand);
     sideH+=cand.estH;
    }
   }
   let sfTries=0;
   while(allowFillers&&sideTarget-sideH>=68&&fillers.length>0&&sfTries<5){
    sfTries++;
    const rem=sideTarget-sideH;
    let fIdx=fillers.findIndex(f=>f.estH<=rem);
    if(fIdx===-1)fIdx=0;
    let f=fillers.splice(fIdx,1)[0];
    if(f.estH>rem&&f.photoUrl){
     f=makeAutoCard(f.story,1,playerDir,{isFiller:true,hideImg:true,keySuffix:`-sfni${pageNo}`});
    }
    if(f.estH>rem){
     const sp=fitBodyToHeight(f.story,f.body,f.isEnt,rem-4,1,true,'');
     const clipped=makeAutoCard(f.story,1,playerDir,{isFiller:true,hideImg:true,overrideBody:sp.head,overrideScore:'',keySuffix:`-sf${pageNo}`});
     side.push(clipped);
     sideH+=clipped.estH;
    }else{
     side.push(f);
     sideH+=f.estH;
    }
   }
   const topBandH=Math.max(leadH,sideH)+14;
   bottomAvailH=Math.max(210,pageAvailH-topBandH);
  }

  // Pack 3 Columns using Greedy Shortest-Column Bin Packing
  const cols:[AutoCard[],AutoCard[],AutoCard[]]=[[],[],[]];
  const colH=[0,0,0];
  let safety=0;
  while(queue.length>0&&safety<40){
   safety++;
   let c=0;
   if(colH[1]<colH[c])c=1;
   if(colH[2]<colH[c])c=2;
   const rem=bottomAvailH-colH[c];
   if(rem<62)break;
   const fitIdx=queue.findIndex((item,idx)=>idx<6&&item.estH<=rem);
   if(fitIdx!==-1){
    const item=queue.splice(fitIdx,1)[0];
    cols[c].push(item);
    colH[c]+=item.estH;
   }else{
    // Layout-safe check: see if dropping photo on an early queue item makes it fit cleanly
    let dropFit=-1;
    let dropCard:AutoCard|null=null;
    for(let idx=0;idx<Math.min(queue.length,5);idx++){
     if(!queue[idx].photoUrl)continue;
     const cand=queue[idx];
     const noImg=makeAutoCard(cand.story,1,playerDir,{hideImg:true,overrideBody:cand.body,overrideScore:cand.scoreBox,isCont:cand.isCont,badge:cand.badge,contLinkId:cand.contLinkId,keySuffix:`-cni${pageNo}-${c}`});
     if(noImg.estH<=rem){dropFit=idx;dropCard=noImg;break;}
    }
    if(dropFit!==-1&&dropCard){
     queue.splice(dropFit,1);
     cols[c].push(dropCard);
     colH[c]+=dropCard.estH;
    }else if(colH[c]===0){
     const big=queue.shift()!;
     const sp=fitBodyToHeight(big.story,big.body,big.isEnt,rem-12,1,false,big.scoreBox);
     const hasMore=sp.tail.length>75&&pageNo<maxPages;
     const outLink=hasMore?nextLinkId():undefined;
     const fitted=makeAutoCard(big.story,1,playerDir,{
      hideImg:rem<170,
      overrideBody:sp.head,
      overrideScore:hasMore?'':big.scoreBox,
      isCont:big.isCont,
      badge:big.badge,
      contLinkId:big.isCont?big.contLinkId:outLink,
      jumpNote:hasMore?`এরপর ${bnOrdinal(pageNo+1)} পৃষ্ঠায় →`:undefined,
      keySuffix:`-p${pageNo}-${c}`
     });
     if(hasMore&&outLink){
      (fitted as AutoCard & {outLinkId?:string}).outLinkId=outLink;
      nextConts.push(makeAutoCard(big.story,1,playerDir,{
       overrideBody:sp.tail,
       overrideScore:big.scoreBox,
       isCont:true,
       contLinkId:outLink,
       badge:`${bnOrdinal(pageNo)} পৃষ্ঠার ${bnOrdinal(c+1)} কলামের পর`,
       keySuffix:`-ccont-${pageNo}-${c}`
      }));
     }
     cols[c].push(fitted);
     colH[c]+=fitted.estH;
    }else if(rem>=135&&queue.length>0&&!queue[0].isEnt&&!queue[0].scoreBox){
     const big=queue.shift()!;
     const sp=fitBodyToHeight(big.story,big.body,big.isEnt,rem-12,1,false,'');
     const hasMore=sp.tail.length>75&&pageNo<maxPages;
     const outLink=hasMore?nextLinkId():undefined;
     const fitted=makeAutoCard(big.story,1,playerDir,{
      hideImg:true,
      overrideBody:sp.head,
      overrideScore:'',
      isCont:big.isCont,
      badge:big.badge,
      contLinkId:big.isCont?big.contLinkId:outLink,
      jumpNote:hasMore?`এরপর ${bnOrdinal(pageNo+1)} পৃষ্ঠায় →`:undefined,
      keySuffix:`-part-${pageNo}-${c}`
     });
     if(hasMore&&outLink){
      (fitted as AutoCard & {outLinkId?:string}).outLinkId=outLink;
      nextConts.push(makeAutoCard(big.story,1,playerDir,{
       overrideBody:sp.tail,
       overrideScore:'',
       isCont:true,
       contLinkId:outLink,
       badge:`${bnOrdinal(pageNo)} পৃষ্ঠার ${bnOrdinal(c+1)} কলামের পর`,
       keySuffix:`-pcont-${pageNo}-${c}`
      }));
     }
     cols[c].push(fitted);
     colH[c]+=fitted.estH;
    }else{
     break;
    }
   }
  }

  // Zero-Gap Auto Filler Packing for EVERY column (layout-safe photo drop)
  if(allowFillers){
   for(let c=0;c<3;c++){
    let fTries=0;
    while(bottomAvailH-colH[c]>=68&&fillers.length>0&&fTries<6){
     fTries++;
     const rem=bottomAvailH-colH[c];
     let fIdx=fillers.findIndex(f=>f.estH<=rem);
     if(fIdx===-1){
      let bestI=0;
      for(let i=1;i<Math.min(fillers.length,12);i++)if(fillers[i].estH<fillers[bestI].estH)bestI=i;
      fIdx=bestI;
     }
     let f=fillers.splice(fIdx,1)[0];
     if((f.estH>rem||rem<135)&&f.photoUrl){
      f=makeAutoCard(f.story,1,playerDir,{isFiller:true,hideImg:true,keySuffix:`-cfni${pageNo}-${c}`});
     }
     if(f.estH>rem){
      const sp=fitBodyToHeight(f.story,f.body,f.isEnt,rem-4,1,true,'');
      if(sp.head.length<45)break;
      const clipped=makeAutoCard(f.story,1,playerDir,{isFiller:true,hideImg:true,overrideBody:sp.head,overrideScore:'',keySuffix:`-cf${pageNo}-${c}`});
      cols[c].push(clipped);
      colH[c]+=clipped.estH;
     }else{
      cols[c].push(f);
      colH[c]+=f.estH;
     }
    }
   }
  }

  if(nextConts.length)queue.unshift(...nextConts);
  pages.push({
   pageNo,
   sectionLabel:sectionLabels[pageNo-1]||sectionLabels[sectionLabels.length-1],
   lead,
   side,
   cols
  });
 }

 // Pass 2: Resolve EXACT destination page & column for every jumpNote!
 const destMap=new Map<string,{pageNo:number;colNo:number}>();
 for(const pg of pages){
  if(pg.lead&&pg.lead.isCont&&pg.lead.contLinkId)destMap.set(pg.lead.contLinkId,{pageNo:pg.pageNo,colNo:1});
  for(const sc of pg.side)if(sc.isCont&&sc.contLinkId)destMap.set(sc.contLinkId,{pageNo:pg.pageNo,colNo:3});
  for(let c=0;c<3;c++){
   for(const cc of pg.cols[c])if(cc.isCont&&cc.contLinkId)destMap.set(cc.contLinkId,{pageNo:pg.pageNo,colNo:c+1});
  }
 }
 const fixJump=(card:AutoCard)=>{
  const link=(card as AutoCard & {outLinkId?:string}).outLinkId||(!card.isCont?card.contLinkId:undefined);
  if(!link||!card.jumpNote)return;
  const dest=destMap.get(link);
  if(dest){
   card.jumpNote=`এরপর ${bnOrdinal(dest.pageNo)} পৃষ্ঠার ${bnOrdinal(dest.colNo)} কলামে →`;
  }else{
   card.jumpNote=undefined;
  }
 };
 for(const pg of pages){
  if(pg.lead)fixJump(pg.lead);
  pg.side.forEach(fixJump);
  pg.cols.forEach(col=>col.forEach(fixJump));
 }
 return pages;
}
function buildPdfFromJpegs(pages:{bytes:Uint8Array;w:number;h:number}[]):Blob{
 const enc=new TextEncoder();
 const chunks:Uint8Array[]=[];
 const offsets:number[]=[0];
 let pos=0;
 const push=(b:Uint8Array|string)=>{const u=typeof b==='string'?enc.encode(b):b;chunks.push(u);pos+=u.length;};
 push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
 const n=pages.length;
 const pageIds:number[]=[];
 // Object 1: Catalog, Object 2: Pages
 // For each page i: imgObj = 3 + i*3, contentObj = 4 + i*3, pageObj = 5 + i*3
 for(let i=0;i<n;i++)pageIds.push(5+i*3);
 offsets.push(pos);
 push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 offsets.push(pos);
 push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map(id=>`${id} 0 R`).join(' ')}] /Count ${n} >>\nendobj\n`);
 const pw=595.28,ph=841.89; // A4 portrait in points
 for(let i=0;i<n;i++){
  const {bytes,w,h}=pages[i];
  const imgId=3+i*3,cntId=4+i*3,pgId=5+i*3;
  const margin=18;
  const maxW=pw-margin*2,maxH=ph-margin*2;
  const scale=Math.min(maxW/w,maxH/h);
  const dw=(w*scale).toFixed(2),dh=(h*scale).toFixed(2);
  const dx=((pw-w*scale)/2).toFixed(2),dy=((ph-h*scale)/2).toFixed(2);
  offsets.push(pos);
  push(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
  push(bytes);
  push('\nendstream\nendobj\n');
  const streamStr=`q\n${dw} 0 0 ${dh} ${dx} ${dy} cm\n/Im0 Do\nQ\n`;
  offsets.push(pos);
  push(`${cntId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);
  offsets.push(pos);
  push(`${pgId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`);
 }
 const xrefPos=pos;
 push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
 for(let i=1;i<offsets.length;i++)push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);
 push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
 const totalLen=chunks.reduce((s,c)=>s+c.length,0);
 const out=new Uint8Array(totalLen);
 let off=0;for(const c of chunks){out.set(c,off);off+=c.length;}
 return new Blob([out],{type:'application/pdf'});
}
function dataUrlToBytes(dataUrl:string):Uint8Array{
 const b64=dataUrl.split(',')[1]||'';
 const bin=atob(b64);
 const arr=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
 return arr;
}
function jpegSize(bytes:Uint8Array):{w:number;h:number}{
 let i=2;
 while(i<bytes.length-9){
  if(bytes[i]===0xFF){
   const m=bytes[i+1];
   if(m===0xC0||m===0xC1||m===0xC2){return {h:(bytes[i+5]<<8)|bytes[i+6],w:(bytes[i+7]<<8)|bytes[i+8]};}
   const len=(bytes[i+2]<<8)|bytes[i+3];
   i+=2+len;
  }else i++;
 }
 return {w:1600,h:2000};
}
const ordered=(s:Story[])=>[...s].sort((a,b)=>stamp(b.date)-stamp(a.date)||b.id.localeCompare(a.id,undefined,{numeric:true}));
const unique=(s:Story[])=>{const seen=new Set<string>();return s.filter(x=>{const k=x.title.trim().toLowerCase().replace(/\s+/g,' ');if(!k||seen.has(k))return false;seen.add(k);return true;});};
function normalizeCategory(value:string){return /social buzz|ফেসবুক ও মেসেঞ্জার|entertainment|বিনোদন/i.test(value)?CATEGORIES[9]:value;}
function memoryCategory(r:Row){const c=read(r,'category','Category');return /story|poem|humor|song|comedy|drama|গল্প|কবিতা|কৌতুক|গান|নাটক|বিনোদন/i.test(c)?CATEGORIES[9]:CATEGORIES[10];}
function memorySubType(r:Row):string{
 const c=read(r,'category','Category');
 if(/poem|কবিতা/i.test(c))return 'কবিতা';
 if(/story|গল্প/i.test(c))return 'গল্প';
 if(/humor|comedy|কৌতুক|হাস্যরস/i.test(c))return 'কৌতুক';
 if(/song|গান/i.test(c))return 'গান';
 if(/drama|নাটক/i.test(c))return 'নাটক';
 if(/বিনোদন|entertainment/i.test(c))return 'বিনোদন';
 return 'স্মৃতিচারণ';
}
function entertainmentMeta(story:Story):{typeLabel:string;titleLabel:string;authorLabel:string}|null{
 if(story.portal==='series')return null;
 if(story.category!==CATEGORIES[9]&&story.category!==CATEGORIES[10]&&story.portal!=='memories')return null;
 let typeLabel=story.subType||'';
 if(!typeLabel){
  if(story.category===CATEGORIES[10])typeLabel='স্মৃতিচারণ';
  else if(/কবিতা|poem/i.test(story.title))typeLabel='কবিতা';
  else if(/গল্প|story/i.test(story.title))typeLabel='গল্প';
  else if(/কৌতুক|হাস্যরস|humor|comedy/i.test(story.title))typeLabel='কৌতুক';
  else if(/গান|song/i.test(story.title))typeLabel='গান';
  else typeLabel='বিনোদন';
 }
 const titleLabel=typeLabel==='কবিতা'?'কবিতার নাম':typeLabel==='গল্প'?'গল্পের নাম':typeLabel==='গান'?'গানের নাম':typeLabel==='কৌতুক'?'কৌতুকের নাম':typeLabel==='নাটক'?'নাটকের নাম':'শিরোনাম';
 const authorLabel=typeLabel==='কবিতা'?'কবি':typeLabel==='গান'?'গীতিকার / লেখক':'লেখক';
 return {typeLabel,titleLabel,authorLabel};
}
function positiveStat(r:Row,key:string){const v=read(r,key);const n=Number(v.replace(/,/g,''));return v&&Number.isFinite(n)&&n>0?n:null;}
const bn=(n:number)=>new Intl.NumberFormat('bn-BD',{maximumFractionDigits:2}).format(n);
function statLine(r:Row,fields:[string,string][]){return fields.flatMap(([key,label])=>{const n=positiveStat(r,key);return n===null?[]:[`${bn(n)} ${label}`];}).join(', ');}
const performanceFields:[string,string][]=[['matches','ম্যাচ'],['runs','রান'],['wickets','উইকেট'],['fours','চার'],['sixes','ছক্কা']];
// Three editorial styles per Dhaka calendar month; data refresh remains independent.
function editorialVariant(now=new Date()){
 const day=Number(new Intl.DateTimeFormat('en-US',{day:'numeric',timeZone:'Asia/Dhaka'}).format(now));
 return day<=10?0:day<=20?1:2;
}
function known(r:Row,...keys:string[]){return keys.map(k=>text(r[k])).find(v=>v&&!/^(?:[—–-]+|n\/?a|null|undefined|unknown|0)$/i.test(v))||'';}
function seriesFeatures(items:Row[]):Story[]{
 const groups=new Map<string,{row:Row;index:number}[]>();
 items.forEach((row,index)=>{const name=known(row,'series_name')||'ধারাবাহিক গল্প';const key=/লালু.*কালু|lalu.*kalu/i.test(name)?'lalu-kalu':name.toLowerCase().replace(/[\s–—-]+/g,' ');const group=groups.get(key)||[];group.push({row,index});groups.set(key,group);});
 const ep=(r:Row)=>{const n=Number(read(r,'episode_no').replace(/[০-৯]/g,d=>String('০১২৩৪৫৬৭৮৯'.indexOf(d))));return n>0?n:Infinity;};
 return [...groups.entries()].map(([key,group])=>{
  const first=[...group].sort((a,b)=>ep(a.row)-ep(b.row)||a.index-b.index)[0];
  const name=known(first.row,'series_name')||'ধারাবাহিক গল্প';const author=known(first.row,'Author','author');
  const isLalu=/লালু|কালু|lalu|kalu/i.test(name);
  const v=editorialVariant();
  const titles=isLalu?['বিনোদনের পাতায়: রোবটের নাম লালু কালু','গল্পের জগতে লালু কালু: ফিরে দেখা ধারাবাহিকটি','লালু কালুর গল্পে ফিরুন, শুরু থেকে পড়ুন']:[`${name}: ধারাবাহিক গল্পের পাঠ-আমন্ত্রণ`,`${name}: বিনোদনের পাতায় ফিরে দেখা`,`${name}: শুরু থেকে পড়ুন ধারাবাহিকটি`];
  const intro=isLalu?['এফসিএলের গল্পের আর্কাইভে রয়েছে রোবট লালু ও কালুকে ঘিরে লেখা এই ধারাবাহিক। বিনোদনের পাতায় আজ থাকছে গল্পটির সঙ্গে নতুন করে পরিচিত হওয়ার আমন্ত্রণ।','এফসিএলের ক্রিকেটীয় আয়োজনের পাশাপাশি সদস্যদের সৃজনশীল লেখালেখির একটি উদাহরণ লালু কালু। ধারাবাহিকটির পর্বগুলো মূল গল্পের আর্কাইভে একসঙ্গে পাওয়া যাবে।','একটু ভিন্ন স্বাদের পাঠের জন্য ফিরে দেখা যাক রোবট লালু ও কালুর ধারাবাহিক গল্প। কাহিনির পূর্ণ আনন্দ পেতে শুরু থেকেই পড়ার আমন্ত্রণ।']:[`এফসিএলের বিনোদন আর্কাইভে সংরক্ষিত ধারাবাহিক গল্প ${name}।`,`সদস্যদের সৃজনশীল লেখালেখির আর্কাইভ থেকে আজকের পাঠ-আমন্ত্রণ: ${name}।`,`পর্ব ধরে গল্প পড়তে আগ্রহীদের জন্য এফসিএলের আর্কাইভে রয়েছে ${name}।`];
  return {id:`series-feature-${encodeURIComponent(key)}`,category:CATEGORIES[9],title:titles[v],author:author||'এফসিএল বিনোদন ডেস্ক',date:read(first.row,'publish_date'),content:[intro[v],`${author?`লেখক: ${author}। `:''}আর্কাইভে বর্তমানে ${bn(group.length)}টি পর্বের তথ্য রয়েছে।`,'পুরো গল্প এখানে নয়—মূল পোর্টালে গিয়ে প্রথম উপলব্ধ পর্ব থেকে পড়ুন এবং পরবর্তী পর্বগুলো উপভোগ করুন।'].join('\n\n'),imageUrl:'',sourceUrl:`/memories?memory=${900000+first.index}`,source:'FCL Memories — ধারাবাহিক গল্প',newsType:'Normal',portal:'series'};
 });
}
function playerFeature(player:Row,rank:number):{title:string;content:string}{
 const name=known(player,'name','Full Name');const nickname=known(player,'nickName');const role=known(player,'role');const debut=known(player,'debutYear');const team=known(player,'debutTeam');const debutTour=known(player,'debutTournament');const last=known(player,'lastPlayed');
 const facts=(fields:[string,string][])=>statLine(player,fields);
 const experience=facts([['totalTournament','টুর্নামেন্ট'],['matches','ম্যাচ'],['totalFinal','ফাইনাল']]);
 const batting=facts([['runs','রান'],['innings','ইনিংস'],['notOut','অপরাজিত ইনিংস'],['fours','চার'],['sixes','ছক্কা']]);
 const bowling=facts([['wickets','উইকেট'],['hatTricks','হ্যাটট্রিক']]);
 const honours=facts([['champion','বার চ্যাম্পিয়ন'],['runnersUp','বার রানার্সআপ'],['mot','বার টুর্নামেন্টসেরা (MOT)'],['cpot','বার CPOT'],['highestRunScorer','বার সর্বোচ্চ রান সংগ্রাহক'],['topWicketTaker','বার সর্বোচ্চ উইকেট শিকারি']]);
 const best=facts([['maxRuns','রান (এক টুর্নামেন্টে সর্বোচ্চ)'],['maxWickets','উইকেট (এক টুর্নামেন্টে সর্বোচ্চ)']]);
 const avg=positiveStat(player,'runAvg');
 const v=editorialVariant();
 const titles=[`খেলোয়াড় পরিচিতি: ${name}-এর এফসিএল যাত্রা`,`পরিসংখ্যানের আলোয় ${name}: এফসিএল ক্যারিয়ারের গল্প`,`এফসিএলের খেলোয়াড় ${name}: অভিষেক থেকে অর্জন`];
 const paragraphs=[`${v===1?'এফসিএলের সংরক্ষিত ক্যারিয়ার পরিসংখ্যানের আলোকে আজকের পরিচিতি ':v===2?'অভিষেক, অংশগ্রহণ ও অর্জনের তথ্য নিয়ে আজকের খেলোয়াড় পরিচিতি: ':'এফসিএলের খেলোয়াড় পরিচিতি বিভাগে আজ থাকছেন '}${name}।${nickname?` এফসিএলে তাঁর ডাকনাম ${nickname}।`:''}${role?` প্লেয়ার ডিরেক্টরিতে তাঁর ভূমিকা ${role} হিসেবে উল্লেখ রয়েছে।`:''}`];
 if(debut||debutTour||team||last)paragraphs.push([debut?`সংরক্ষিত তথ্য অনুযায়ী তাঁর অভিষেক ${dateLabel(debut)}।`:'',debutTour?`অভিষেকের টুর্নামেন্ট ${debutTour}।`:'',team?`অভিষেকের দল ${team}।`:'',last?`সর্বশেষ অংশগ্রহণের টুর্নামেন্ট হিসেবে রয়েছে ${last}।`:''].filter(Boolean).join(' '));
 const perf=[experience?`অংশগ্রহণের হিসাবে তাঁর ক্যারিয়ারে রয়েছে ${experience}।`:'',batting?`ব্যাটিং পরিসংখ্যানে রয়েছে ${batting}।${avg!==null?` ব্যাটিং গড় ${bn(avg)}।`:''}`:'',bowling?`বোলিংয়ে তাঁর সংগ্রহ ${bowling}।`:''];
 if(v===1)perf.push(perf.shift()||'');paragraphs.push(...perf.filter(Boolean));
 if(best)paragraphs.push(`একক টুর্নামেন্টের সেরা পারফরম্যান্সের হিসাবে তাঁর রেকর্ড: ${best}।`);
 if(honours)paragraphs.push(`দলীয় সাফল্য ও ব্যক্তিগত স্বীকৃতির খাতায় রয়েছে ${honours}।`);
 paragraphs.push(`বর্তমান সর্বকালীন এফসিএল পয়েন্ট তালিকায় তাঁর অবস্থান ${bn(rank)}।`);
 paragraphs.push('এই প্রতিবেদনে এফসিএলের ডিরেক্টরিতে থাকা তথ্যই ব্যবহার করা হয়েছে। পূর্ণ ক্যারিয়ার রেকর্ড ও প্লেয়ার কার্ড দেখতে মূল পোর্টালে যান।');
 return {title:titles[v],content:paragraphs.join('\n\n')};
}
function manual(r:Row,i:number):Story{return {id:`news-${read(r,'rowIndex')||i}`,category:normalizeCategory(read(r,'category','Category')),title:read(r,'title','Title'),author:read(r,'author','Author')||'FCL News Desk',date:read(r,'date','Date'),content:read(r,'content','Content'),imageUrl:read(r,'imageUrl','ImageUrl'),sourceUrl:read(r,'fbPostUrl','FbPostUrl'),source:'FCL News Desk',newsType:read(r,'newsType','NewsType')||'Normal'};}
function portal(r:Row,i:number,p:string):Story{
 const base={id:`${p}-${read(r,'id','rowIndex')||i}`,author:read(r,'author'),date:read(r,'matchDate','Match Date','date','Date','matchYear','Match Year'),imageUrl:read(r,'thumbnail','photo','Photo','Thumbnail / Photo','imageUrl'),newsType:'Normal',portal:p};
 if(p==='matches'){const t=read(r,'matchTitle','title','Match Title');const raw=read(r,'summary','Summary');const fm=formatMatchReport(t,raw,i);const formatted=fm.scoreBox?`${fm.report}\n\nসংক্ষিপ্ত স্কোর:\n${fm.scoreBox}`:fm.report;return {...base,category:CATEGORIES[0],title:t,content:formatted,sourceUrl:'/matches'+(read(r,'id')?`?match=${encodeURIComponent(read(r,'id'))}&q=${encodeURIComponent(t)}`:`?q=${encodeURIComponent(t)}`),source:'Match Directory'};}
 if(p==='highVoltage')return {...base,category:CATEGORIES[0],title:read(r,'matchTitle','Match Title'),content:read(r,'description','Description'),sourceUrl:`/thrillers?item=${i}`,source:'High Voltage Matches'};
 if(p==='extraordinary')return {...base,category:'অসাধারণ পারফরম্যান্স (Extraordinary Performance)',title:read(r,'performanceTitle','Performance Title'),content:read(r,'description','Description'),author:read(r,'playerName','Player Name'),sourceUrl:`/extraordinary?item=${i}`,source:'Extraordinary Performances'};
 return {...base,category:memoryCategory(r),subType:memorySubType(r),title:read(r,'title','Title'),content:read(r,'content','Content'),sourceUrl:`/memories?memory=${Number(r.id)||i+1}`,source:'Memories & Adda'};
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
function extractYearNum(s:string):number{
 const m=String(s||'').match(/(20\d{2})/);
 return m?Number(m[1]):0;
}
function buildRecentMatchCorpus(matchRows:Row[]):string[]{
 const dated=matchRows.map(r=>({
  ts:stamp(read(r,'matchDate','Match Date','date','Date','matchYear','Match Year')),
  raw:`${read(r,'matchTitle','title','Match Title')} ${read(r,'summary','Summary')}`.toLowerCase()
 })).sort((a,b)=>b.ts-a.ts).slice(0,30);
 return dated.map(x=>x.raw);
}
function countPlayerRecentHits(name:string,nick:string,corpus:string[]):number{
 if(!corpus.length)return 0;
 const nLow=name.trim().toLowerCase();
 const kLow=nick.trim().toLowerCase();
 const tokens=nLow.split(/\s+/).filter(w=>w.length>=4&&!/^(md|mohammad|mohammed|muhammad|sheikh|syed|islam|ahmed|hasan|hossain|rahman|khan)$/.test(w));
 let hits=0;
 for(const txt of corpus){
  if((nLow.length>=4&&txt.includes(nLow))||(kLow.length>=4&&txt.includes(kLow))||(tokens.length>=2&&tokens.every(t=>txt.includes(t)))){
   hits++;
  }
 }
 return hits;
}
function selectSmartPlayers(playerStories:Story[],count:number,previous:Story[]=[]):Story[]{
 if(!playerStories.length||count<=0)return [];
 const old=new Set(previous.map(x=>x.id));
 const curYear=new Date().getFullYear();
 const isTierA=(s:Story)=>{
  const m=s.playerMeta;
  if(!m)return !!imageLink(s.imageUrl);
  // Active regular match players OR players with photo who are active / high-MVP / played >=5 matches
  if(m.hasPhoto&&(m.recentHits>0||m.recentYear>=curYear-1||m.rank<=35||m.matches>=5||m.tournaments>=2))return true;
  if(m.hasPhoto&&m.matches>=1)return true;
  if(m.recentHits>=2&&m.matches>=3)return true;
  return false;
 };
 const isTierB=(s:Story)=>{
  const m=s.playerMeta;
  if(!m)return true;
  // Meaningful match count (5+ matches or 2+ tournaments) so low-match inactive accounts don't crowd the paper
  return m.matches>=5||m.tournaments>=2||m.recentHits>=1;
 };
 const scoreA=(s:Story)=>{
  const m=s.playerMeta;
  if(!m)return Math.random()*10;
  const photoBoost=m.hasPhoto?55:0;
  const matchDirBoost=Math.min(m.recentHits,10)*14;
  const recencyBoost=m.recentYear>=curYear?26:m.recentYear>=curYear-1?13:0;
  const mvpBoost=m.rank<=15?30:m.rank<=35?18:m.rank<=60?9:0;
  const matchVolBoost=Math.min(m.matches,40)*0.45;
  const freshBoost=old.has(s.id)?0:16;
  return photoBoost+matchDirBoost+recencyBoost+mvpBoost+matchVolBoost+freshBoost+Math.random()*26;
 };
 const scoreB=(s:Story)=>{
  const m=s.playerMeta;
  if(!m)return Math.random()*10;
  const photoEdge=m.hasPhoto?12:0;
  const volBoost=Math.min(m.matches,50)*0.9+Math.min(m.tournaments,15)*2;
  const mvpBoost=Math.min(m.mvpPoints,3000)/120;
  const freshBoost=old.has(s.id)?0:14;
  return photoEdge+volBoost+mvpBoost+freshBoost+Math.random()*24;
 };
 const tierA=playerStories.filter(isTierA).sort((a,b)=>scoreA(b)-scoreA(a));
 const tierACount=count===1?(Math.random()<0.8?1:0):Math.max(1,Math.round(count*0.8));
 const pickedA=tierA.slice(0,tierACount);
 const pickedIds=new Set(pickedA.map(x=>x.id));
 // 20% slot: veterans / inactive players with >=5 matches (or >=2 tournaments), fallback to >=1 match only if needed
 const remNeeded=count-pickedA.length;
 let tierB=playerStories.filter(x=>!pickedIds.has(x.id)&&isTierB(x)).sort((a,b)=>scoreB(b)-scoreB(a));
 if(tierB.length<remNeeded){
  const fallbackB=playerStories.filter(x=>!pickedIds.has(x.id)&&!tierB.some(b=>b.id===x.id)&&(x.playerMeta?.matches??1)>=1).sort((a,b)=>scoreB(b)-scoreB(a));
  tierB=[...tierB,...fallbackB];
 }
 const pickedB=tierB.slice(0,remNeeded);
 const combined=[...pickedA,...pickedB];
 if(combined.length<count){
  const used=new Set(combined.map(x=>x.id));
  const extra=tierA.filter(x=>!used.has(x.id)).slice(0,count-combined.length);
  combined.push(...extra);
 }
 return combined.slice(0,count);
}
function playerHeadlinePresets(name:string):[string,string][]{
 return [
  ['অভিষেক থেকে অর্জন',`এফসিএলের খেলোয়াড় ${name}: অভিষেক থেকে অর্জন`],
  ['এফসিএল যাত্রা',`খেলোয়াড় পরিচিতি: ${name}-এর এফসিএল যাত্রা`],
  ['ক্যারিয়ারের গল্প',`পরিসংখ্যানের আলোয় ${name}: এফসিএল ক্যারিয়ারের গল্প`]
 ];
}
function matchStoryMentionsPlayer(story:Story,name:string,nick:string):boolean{
 const hay=`${story.title} ${story.author} ${story.content}`.toLowerCase();
 const nLow=name.trim().toLowerCase();
 const kLow=nick.trim().toLowerCase();
 if(nLow.length>=4&&hay.includes(nLow))return true;
 if(kLow.length>=4&&hay.includes(kLow))return true;
 const tokens=nLow.split(/\s+/).filter(w=>w.length>=4&&!/^(md|mohammad|mohammed|muhammad|sheikh|syed|islam|ahmed|hasan|hossain|rahman|khan)$/.test(w));
 if(tokens.length>=2&&tokens.every(t=>hay.includes(t)))return true;
 return false;
}
function gatherPlayerRelatedStories(playerStory:Story,allStories:Story[]):Story[]{
 const pName=playerStory.playerMeta?.name||'';
 const pNick=playerStory.playerMeta?.nick||'';
 const others=allStories.filter(x=>x.id!==playerStory.id&&x.portal!=='series'&&x.portal!=='players');
 const ranking=others.find(x=>x.portal==='rankings'&&matchStoryMentionsPlayer(x,pName,pNick));
 const records=others.filter(x=>x.portal==='records'&&matchStoryMentionsPlayer(x,pName,pNick)).slice(0,2);
 const extra=others.filter(x=>x.portal==='extraordinary'&&matchStoryMentionsPlayer(x,pName,pNick)).slice(0,2);
 const matches=ordered(others.filter(x=>x.portal==='matches'&&matchStoryMentionsPlayer(x,pName,pNick))).slice(0,3);
 const tours=others.filter(x=>x.portal==='tournaments'&&matchStoryMentionsPlayer(x,pName,pNick)).slice(0,2);
 const bday=others.find(x=>x.portal==='birthday'&&matchStoryMentionsPlayer(x,pName,pNick));
 const manualHits=others.filter(x=>!x.portal&&matchStoryMentionsPlayer(x,pName,pNick)).slice(0,2);
 return unique([playerStory,...(ranking?[ranking]:[]),...records,...extra,...matches,...tours,...manualHits,...(bday?[bday]:[])]).slice(0,6);
}
function categoryEdition(pool:Story[],previous:Story[]=[]){
 const groups=new Map<string,Story[]>();const old=new Set(previous.map(x=>x.id));
 unique(pool).forEach(x=>{const k=x.category||x.portal||'other';groups.set(k,[...(groups.get(k)||[]),x]);});
 return [...groups.values()].flatMap(items=>{
  if(items[0]?.category===CATEGORIES[0]){
   const recentMatches=ordered(items.filter(x=>x.portal==='matches'));
   const otherMatches=shuffle(items.filter(x=>x.portal!=='matches'));
   return [...recentMatches.slice(0,4),...otherMatches].slice(0,5);
  }
  if(items[0]?.category===CATEGORIES[6]||items[0]?.portal==='players'){
   const playerItems=items.filter(x=>x.portal==='players');
   const manualPlayerItems=items.filter(x=>x.portal!=='players');
   return [...manualPlayerItems,...selectSmartPlayers(playerItems,5,previous)].slice(0,5);
  }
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

function fclPortalStories(data:Row,recentMatchCorpus:string[]=[]):Story[]{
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
   title:`সর্বকালীন এফসিএল র‍্যাংকিংয়ে ${bn(rank)} নম্বরে ${read(player,'name')}`,
   author:'FCL Rankings & MVP',
   date:read(player,'lastPlayed')||read(player,'debutYear'),
   content:`এফসিএলের সর্বকালীন পয়েন্ট তালিকায় ${read(player,'name')} ${bn(rank)} নম্বরে অবস্থান করছেন। নির্ধারিত পয়েন্ট পদ্ধতিতে তাঁর সংগ্রহ ${bn(points(player))} পয়েন্ট।${statLine(player,performanceFields)?`\n\nক্যারিয়ার পরিসংখ্যান: ${statLine(player,performanceFields)}।`:''}\n\nখেলোয়াড়ের বিস্তারিত পরিসংখ্যান দেখতে মূল পোর্টালে যান।`,
   imageUrl:playerPhoto(player),sourceUrl:`/players?player=${encodeURIComponent(read(player,'name'))}`,source:'Players & Stat Cards (Ranking)',newsType:'Normal',portal:'rankings'
  });
 });
 // Career record leaders; never use Man of the Match counts for editorial stories.
 const recordSpecs:[string,string,string,string][]=[
 ['runs','সর্বাধিক ক্যারিয়ার রান','রান','runs'],['wickets','সর্বাধিক ক্যারিয়ার উইকেট','উইকেট','wickets'],
 ['maxRuns','এক টুর্নামেন্টে সর্বোচ্চ রান','রান','maxruns'],['maxWickets','এক টুর্নামেন্টে সর্বোচ্চ উইকেট','উইকেট','maxwickets'],
 ['fours','সর্বাধিক চার','চার','fours'],['sixes','সর্বাধিক ছক্কা','ছক্কা','sixes'],['hatTricks','সর্বাধিক হ্যাটট্রিক','হ্যাটট্রিক','hattricks'],
 ['matches','সর্বাধিক ম্যাচ','ম্যাচ','matches'],['totalTournament','সর্বাধিক টুর্নামেন্টে অংশগ্রহণ','টুর্নামেন্ট','tournaments'],
 ['champion','সর্বাধিক শিরোপা জয়','বার','champions'],['runnersUp','সর্বাধিক রানার্সআপ','বার','runnersup'],
 ['totalFinal','সর্বাধিক ফাইনাল','ফাইনাল','finals'],['highestRunScorer','সর্বাধিকবার টুর্নামেন্টের সর্বোচ্চ রান সংগ্রাহক','বার','runking'],
 ['topWicketTaker','সর্বাধিকবার টুর্নামেন্টের সর্বোচ্চ উইকেট শিকারি','বার','wicketking'],['innings','সর্বাধিক ইনিংস','ইনিংস','innings'],['notOut','সর্বাধিক অপরাজিত ইনিংস','ইনিংস','notout']];
 recordSpecs.forEach(([key,label,unit,id])=>{
  const list=players.filter(r=>positiveStat(r,key)!==null).sort((a,b)=>positiveStat(b,key)!-positiveStat(a,key)!);
  if(!list.length)return;
  const best=positiveStat(list[0],key)!;
  const leaders=list.filter(r=>positiveStat(r,key)===best);
  const names=leaders.map(r=>read(r,'name')).join(', ');
  const top=list.slice(0,3).map(r=>`${read(r,'name')} — ${bn(positiveStat(r,key)!)} ${unit}`).join('\n');
  out.push({id:`fcl-record-${id}`,category:CATEGORIES[5],title:`${label}: ${names}`,author:'এফসিএল রেকর্ড ডেস্ক',date:'',content:`এফসিএলের সংরক্ষিত রেকর্ডে ${label} বিভাগে ${bn(best)} ${unit} নিয়ে ${names} ${leaders.length>1?'যৌথভাবে শীর্ষে রয়েছেন':'শীর্ষে রয়েছেন'}।\n\n${list.length>1?'তালিকার প্রথম কয়েকজন:\n'+top+'\n\n':''}বিস্তারিত পরিসংখ্যান রয়েছে রেকর্ড পোর্টালে।`,imageUrl:leaders.length===1?playerPhoto(list[0]):'',sourceUrl:`/records?record=${id}`,source:'Hall of Fame & Records',newsType:'Normal',portal:'records'});
 });
 const groups=new Map<string,Row[]>();
 tournaments.forEach(r=>{const name=read(r,'tournament');if(name){const list=groups.get(name)||[];list.push(r);groups.set(name,list);}});
 const latest=[...groups.entries()].map(([name,items])=>{const sorted=[...items].sort((a,b)=>stamp(read(b,'time'))-stamp(read(a,'time')));return {name,items:sorted,time:read(sorted[0],'time')};}).sort((a,b)=>stamp(b.time)-stamp(a.time));
 latest.forEach(tour=>{
  // Award indicators identify recipients; statistics come only from the same tournament row.
  const award=(r:Row)=>read(r,'motCpot').toUpperCase();
  const teams=(test:(r:Row)=>boolean)=>[...new Set(tour.items.filter(test).map(r=>read(r,'team')).filter(Boolean))].join(', ');
  const result=(r:Row)=>read(r,'chamRu').toUpperCase();
  const isChampion=(r:Row)=>/^(CHAM(?:PION)?|WIN(?:NER)?)$/i.test(result(r));
  const champion=teams(isChampion);
  const runner=teams(r=>!isChampion(r)&&/RU|RUNNER/.test(result(r)));
  const awardSections:[string,(r:Row)=>boolean][]=[
   ['টুর্নামেন্টসেরা (MOT)',r=>award(r).includes('MOT')&&!award(r).includes('CPOT')],
   ['কুল প্লেয়ার অব দ্য টুর্নামেন্ট (CPOT)',r=>award(r).includes('CPOT')],
   ['সর্বোচ্চ রান সংগ্রাহক',r=>Number(r.topScorer)===1],
   ['সর্বোচ্চ উইকেট শিকারি',r=>Number(r.topWicket)===1]];
  const details=awardSections.flatMap(([label,test])=>{
   const seen=new Set<string>();
   const entries=tour.items.filter(test).flatMap(r=>{const name=read(r,'playerName');if(!name||seen.has(name))return [];seen.add(name);const stats=statLine(r,performanceFields);return [`${name}${stats?` (${stats})`:''}`];});
   return entries.length?[`${label}: ${entries.join(' ; ')}।`]:[];
  });
  const opening=champion?`${tour.name} টুর্নামেন্টে চ্যাম্পিয়ন হয়েছে ${champion}।${runner?` রানার্সআপ ${runner}।`:''}`:`${tour.name} টুর্নামেন্টের সংরক্ষিত রেকর্ড থেকে উঠে এসেছে খেলোয়াড়দের পারফরম্যান্স ও পুরস্কারের তথ্য।${runner?` রানার্সআপ ${runner}।`:''}`;
  out.push({id:`fcl-tournament-${encodeURIComponent(tour.name)}`,category:CATEGORIES[2],title:champion?`${tour.name}: শিরোপা ${champion}-এর, এক নজরে সেরা পারফরম্যান্স`:`${tour.name}: টুর্নামেন্টের রেকর্ড ও সেরা পারফরম্যান্স`,author:'এফসিএল টুর্নামেন্ট ডেস্ক',date:tour.time,content:[opening,...(details.length?['পুরস্কার ও টুর্নামেন্টভিত্তিক পরিসংখ্যান',...details]:[]),'বিস্তারিত তথ্যের জন্য মূল টুর্নামেন্ট রেকর্ড দেখুন।'].join('\n\n'),imageUrl:'',sourceUrl:`/records?tour=${encodeURIComponent(tour.name)}`,source:'Series & Tournament History',newsType:'Normal',portal:'tournaments'});

 });
 // Player Spotlight: editorial features grounded in the official player data (with activity/photo/MVP metadata for 80/20 curation).
 ranked.forEach((player,index)=>{
  const feature=playerFeature(player,index+1);
  const pName=read(player,'name','Full Name');
  const pNick=known(player,'nickName','nickname','Nick Name');
  const pPhoto=playerPhoto(player);
  const pMatches=positiveStat(player,'matches')||0;
  const pTours=positiveStat(player,'totalTournament')||0;
  const pPts=points(player);
  const pLastYear=Math.max(extractYearNum(read(player,'lastPlayed')),extractYearNum(read(player,'debutYear')));
  const pRecentHits=countPlayerRecentHits(pName,pNick,recentMatchCorpus);
  out.push({id:`player-spotlight-${read(player,'id')||pName}`,category:CATEGORIES[6],title:feature.title,author:'এফসিএল খেলোয়াড় ডেস্ক',date:'',content:feature.content,imageUrl:pPhoto,sourceUrl:`/players?player=${encodeURIComponent(pName)}`,source:'Players & Stat Cards',newsType:'Normal',portal:'players',playerMeta:{name:pName,nick:pNick,matches:pMatches,tournaments:pTours,mvpPoints:pPts,rank:index+1,hasPhoto:!!pPhoto,recentYear:pLastYear,recentHits:pRecentHits}});
 });
 // Birthday news: today's birthdays first, then this week, then this month, else the nearest upcoming one.
 const bdays=players.map(player=>({player,next:nextBirthday(read(player,'birthday'))})).filter(x=>x.next).sort((a,b)=>a.next!.days-b.next!.days);
 const dm=(w:{day:number;month:number})=>toBnDigits(`${String(w.day).padStart(2,'0')}/${String(w.month+1).padStart(2,'0')}`);
 const when=(d:number)=>d===0?'আজ':d===1?'আগামীকাল':`${bn(d)} দিন পর`;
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
 if(has('social','buzz','ফেসবুক','মেসেঞ্জার','সামাজিক','entertainment','বিনোদন'))return '/newspaper-photoes/Social-Buzz.jpeg';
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
 'Social-Buzz.jpeg':{label:'ENTERTAINMENT',tone:'violet'},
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
function PatrikaMasthead({compact=false,onLogoErr,logoErr}:{compact?:boolean;onLogoErr:()=>void;logoErr:boolean}){
 return <div className={`${styles.brandMasthead} ${compact?styles.brandMastheadSm:''}`}>
  {!logoErr&&<img src="/fcl-logo.png" alt="FCL" className={styles.brandCrest} onError={onLogoErr}/>}
  <div className={styles.brandWordmark}>
   <span className={styles.brandTopLine}>দৈনিক, সাপ্তাহিক, পাক্ষিক, মাসিক</span>
   <div className={styles.brandTitle}>
    <span className={styles.brandRed}>এফসিএল</span>{' '}
    <span className={styles.brandGreen}>পত্রিকা</span>
   </div>
   <span className={styles.brandTagline}>আমরা ন্যায় এবং সত্যের পক্ষে...</span>
  </div>
 </div>;
}
function Article({story,onOpen,lead=false,compact=false,showCover=false}:{story:Story;onOpen:(s:Story)=>void;lead?:boolean;compact?:boolean;showCover?:boolean}){
 return <article className={`${styles.article} ${lead?styles.lead:''} ${compact?styles.compact:''}`}>
  <button type="button" onClick={()=>onOpen(story)} className={styles.articleButton}>
   {(!compact||showCover)&&<Cover story={story} card/>}
   <div className={styles.storyCopy}>
    <div className={styles.kicker}>{story.category} {story.newsType==='Breaking'?' · BREAKING':''}</div>
    {lead?<h2>{story.title}</h2>:<h3>{story.title}</h3>}
    <div className={styles.meta}>{story.portal==='fclOnline'?'খেলার আমন্ত্রণ':dateLabel(story.date)}{story.author&&` · ${story.author}`}</div>
    {!compact&&<p className={styles.excerpt}>{preview(story.content)}</p>}
    {isPlayStory(story)&&<span className={styles.webPlayLink}>🌐 খেলুন: <strong>{PLAY_URL_TEXT}</strong></span>}<span className={styles.read}>বিস্তারিত পড়ুন →</span>
   </div>
  </button>
 </article>;
}
async function get(path:string,signal:AbortSignal){const r=await fetch(path,{cache:'no-store',signal});if(!r.ok)throw Error(path);return r.json();}
function FCLPaperNewsPortalContent(){
 const router=useRouter();const searchParams=useSearchParams();const requestedArticle=searchParams.get('article');const requestedClip=searchParams.get('clip')||searchParams.get('mycard');const openedArticleRef=useRef<string|null>(null);const openedClipRef=useRef<string|null>(null);
 const [news,setNews]=useState<Story[]>([]),[pool,setPool]=useState<Story[]>([]),[random,setRandom]=useState<Story[]>([]),[category,setCategory]=useState('সব খবর'),[query,setQuery]=useState(''),[page,setPage]=useState(1),[open,setOpen]=useState<Story|null>(null),[loading,setLoading]=useState(true),[errors,setErrors]=useState<string[]>([]),[updated,setUpdated]=useState(''),[edition,setEdition]=useState(''),[logoError,setLogoError]=useState(false),[catMenuOpen,setCatMenuOpen]=useState(false),[layoutMode,setLayoutMode]=useState<'web'|'epaper'>('web'),[downloading,setDownloading]=useState(false),[pdfProgress,setPdfProgress]=useState(''),[playerDir,setPlayerDir]=useState<PlayerPhotoEntry[]>([]),[clipStory,setClipStory]=useState<Story|null>(null),[clipSaving,setClipSaving]=useState(false),[clipCopied,setClipCopied]=useState(false),[myCardOpen,setMyCardOpen]=useState(false),[myCardQuery,setMyCardQuery]=useState(''),[myCardId,setMyCardId]=useState(''),[myCardTitle,setMyCardTitle]=useState(''),[myCardPhoto,setMyCardPhoto]=useState(''),[myCardSaving,setMyCardSaving]=useState(false),[myCardCopied,setMyCardCopied]=useState(false),[myCardLinkCopied,setMyCardLinkCopied]=useState(false),[specialOverrides,setSpecialOverrides]=useState<Record<string,{title?:string;imageUrl?:string}>>({}),[specialOpen,setSpecialOpen]=useState(false),[specialActive,setSpecialActive]=useState(false),[specialTitle,setSpecialTitle]=useState('স্পেশাল সংস্করণ'),[specialSub,setSpecialSub]=useState('বিশেষ সংখ্যা · প্রকাশনায় - এফসিএল'),[specialIds,setSpecialIds]=useState<string[]>([]),[specialSearch,setSpecialSearch]=useState(''),[specialCat,setSpecialCat]=useState('সব খবর');const epaperRef=useRef<HTMLDivElement>(null);const fitEpaperColumns=()=>{const root=epaperRef.current;if(!root)return;const pages=Array.from(root.querySelectorAll<HTMLElement>('[data-bs-page="true"]'));for(const pg of pages){const cols=Array.from(pg.querySelectorAll<HTMLElement>('[data-ep-col="true"]'));for(const col of cols){col.style.removeProperty('gap');const cards=Array.from(col.children) as HTMLElement[];for(const card of cards){card.style.removeProperty('padding-top');card.style.removeProperty('padding-bottom');card.querySelectorAll<HTMLElement>('p,h3,h4').forEach(n=>{n.style.removeProperty('font-size');n.style.removeProperty('line-height');});card.querySelectorAll<HTMLImageElement>('img').forEach(im=>{im.style.removeProperty('max-height');});}if(col.scrollHeight<=col.clientHeight+1)continue;const levels:[string,string,string,string,string,string][]=[['4px','2px','4px','8.7px','1.42',''],['3px','1px','3px','8.4px','1.36','62px'],['2px','1px','2px','8.1px','1.31','52px'],['2px','0px','2px','7.8px','1.27','44px']];for(const [gap,pt,pb,fs,lh,imH] of levels){col.style.setProperty('gap',gap,'important');for(const card of cards){card.style.setProperty('padding-top',pt,'important');card.style.setProperty('padding-bottom',pb,'important');card.querySelectorAll<HTMLElement>('p').forEach(n=>{n.style.setProperty('font-size',fs,'important');n.style.setProperty('line-height',lh,'important');});if(imH)card.querySelectorAll<HTMLImageElement>('img').forEach(im=>{im.style.setProperty('max-height',imH,'important');});}if(col.scrollHeight<=col.clientHeight+1)break;}}}};const clipRef=useRef<HTMLDivElement>(null);const clipCloseRef=useRef<HTMLButtonElement>(null);const myCardRef=useRef<HTMLDivElement>(null);const myCardCloseRef=useRef<HTMLButtonElement>(null);const myCardFileRef=useRef<HTMLInputElement>(null);const dataRef=useRef({news:[] as Story[],pool:[] as Story[],signature:''});const closeRef=useRef<HTMLButtonElement>(null);const [editionPool,setEditionPool]=useState<Story[]>([]);
 const [copied,setCopied]=useState(false);const [showTop,setShowTop]=useState(false);useEffect(()=>{const onScroll=()=>setShowTop(window.scrollY>320);window.addEventListener('scroll',onScroll,{passive:true});onScroll();return()=>window.removeEventListener('scroll',onScroll);},[]);const scrollToTop=()=>window.scrollTo({top:0,behavior:'smooth'});const closeArticle=()=>{setOpen(null);setCopied(false);if(requestedArticle){router.replace('/news',{scroll:false});}};const copyArticle=async()=>{if(!open)return;const cleanContent=open.content.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\*([^*]+)\*/g,'$1');const em=entertainmentMeta(open);const playNote=isPlayStory(open)&&!/playfcl\.online/i.test(cleanContent)?`\n\nখেলতে ভিজিট করুন: ${PLAY_URL_TEXT}`:'';const text=(em?`${em.typeLabel}\n${em.titleLabel}: ${open.title}${open.author?`\n${em.authorLabel}: ${open.author}`:''}\n\n${cleanContent}`:`${open.title}\n\n${cleanContent}`)+playNote;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);}else{throw new Error('fallback');}}catch{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);}setCopied(true);setTimeout(()=>setCopied(false),2000);};
 useEffect(()=>{if(!requestedArticle){openedArticleRef.current=null;return;}if(loading||openedArticleRef.current===requestedArticle)return;const target=[...news,...pool].find(x=>x.id===requestedArticle);if(target){openedArticleRef.current=requestedArticle;setOpen(target);}},[requestedArticle,loading,news,pool]);
 const allPlayerSpotlights=useMemo(()=>{const curYear=new Date().getFullYear();return unique(pool.filter(x=>x.portal==='players')).sort((a,b)=>{const ma=a.playerMeta,mb=b.playerMeta;const sa=(ma?.hasPhoto?100:0)+(ma?.recentHits||0)*12+((ma?.recentYear||0)>=curYear?20:0)+Math.max(0,50-(ma?.rank||999));const sb=(mb?.hasPhoto?100:0)+(mb?.recentHits||0)*12+((mb?.recentYear||0)>=curYear?20:0)+Math.max(0,50-(mb?.rank||999));return sb-sa||(ma?.rank||999)-(mb?.rank||999);});},[pool]);
 const filteredMyCardPlayers=useMemo(()=>{const raw=myCardQuery.trim();if(!raw)return allPlayerSpotlights.slice(0,40);const qLow=raw.toLowerCase();const qPhon=phoneticNorm(raw);return allPlayerSpotlights.filter(s=>{const name=s.playerMeta?.name||s.title;const nick=s.playerMeta?.nick||'';if(`${name} ${nick} ${s.title}`.toLowerCase().includes(qLow))return true;if(qPhon.length>=2){const pn=phoneticNorm(name),pk=phoneticNorm(nick);if(pn.includes(qPhon)||(pk&&pk.includes(qPhon)))return true;if(levSim(qPhon,pn)>=0.72||(pk&&levSim(qPhon,pk)>=0.75))return true;}return false;}).slice(0,40);},[allPlayerSpotlights,myCardQuery]);
 const selectedMyCardStory=useMemo(()=>allPlayerSpotlights.find(x=>x.id===myCardId)||filteredMyCardPlayers[0]||allPlayerSpotlights[0]||null,[allPlayerSpotlights,filteredMyCardPlayers,myCardId]);
 const closeMyCard=()=>{setMyCardOpen(false);setMyCardCopied(false);setMyCardLinkCopied(false);if(requestedClip){router.replace('/news',{scroll:false});}};
 const selectMyCardPlayer=(s:Story)=>{setMyCardId(s.id);setMyCardTitle('');setMyCardPhoto('');setMyCardCopied(false);setMyCardLinkCopied(false);if(myCardFileRef.current)myCardFileRef.current.value='';};
 useEffect(()=>{if(!requestedClip){openedClipRef.current=null;return;}if(loading||!allPlayerSpotlights.length||openedClipRef.current===requestedClip)return;const qLow=requestedClip.trim().toLowerCase();const qPhon=phoneticNorm(requestedClip);let hit=allPlayerSpotlights.find(s=>(s.playerMeta?.name||'').toLowerCase()===qLow||(s.playerMeta?.nick||'').toLowerCase()===qLow||s.id===requestedClip);if(!hit&&qPhon.length>=2){let bestSc=0;for(const s of allPlayerSpotlights){const pn=phoneticNorm(s.playerMeta?.name||'');const pk=phoneticNorm(s.playerMeta?.nick||'');const sc=Math.max(levSim(qPhon,pn),pk?levSim(qPhon,pk):0,pn.includes(qPhon)?0.9:0);if(sc>bestSc){bestSc=sc;hit=s;}}if(bestSc<0.75)hit=undefined;}if(hit){openedClipRef.current=requestedClip;setMyCardId(hit.id);setMyCardTitle('');setMyCardPhoto('');setMyCardOpen(true);}},[requestedClip,loading,allPlayerSpotlights]);
 useEffect(()=>{if(!myCardOpen)return;const before=document.body.style.overflow;document.body.style.overflow='hidden';myCardCloseRef.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeMyCard();};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',key);};},[myCardOpen]);
 const handleMyCardPhotoUpload=(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/'))return;const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setMyCardPhoto(reader.result);};reader.readAsDataURL(file);};
 const downloadMyCardJpg=async()=>{if(!myCardRef.current||!selectedMyCardStory||myCardSaving)return;setMyCardSaving(true);try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;const {toJpeg}=await import('html-to-image');const safeFilter=(node:HTMLElement)=>{if(node instanceof HTMLElement&&node.dataset?.noExport==='true')return false;if(node instanceof HTMLImageElement){const s=node.getAttribute('src')||'';if(/^https?:\/\//i.test(s)&&!s.startsWith(window.location.origin))return false;}return true;};let dataUrl='';for(const [ratio,qual,useF] of [[3,0.96,false],[2.5,0.95,true],[2,0.93,true]] as [number,number,boolean][]){try{dataUrl=await toJpeg(myCardRef.current,{quality:qual,pixelRatio:ratio,backgroundColor:'#ffffff',cacheBust:true,...(useF?{filter:safeFilter}:{})});if(dataUrl&&dataUrl.length>1500)break;}catch{}}if(dataUrl){const a=document.createElement('a');a.href=dataUrl;const pName=(selectedMyCardStory.playerMeta?.name||selectedMyCardStory.title).replace(/[^\u0980-\u09FFA-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,42)||'player';a.download=`FCL-MyNewsCard-${pName}.jpg`;document.body.appendChild(a);a.click();document.body.removeChild(a);}}finally{setMyCardSaving(false);}};
 const copyMyCardText=async()=>{if(!selectedMyCardStory)return;const finalTitle=myCardTitle.trim()||selectedMyCardStory.title;const txt=`${finalTitle}\n\n${selectedMyCardStory.content}`;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(txt);}else{throw new Error('fallback');}}catch{const ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);}setMyCardCopied(true);setTimeout(()=>setMyCardCopied(false),2000);};
 const copyMyCardLink=async()=>{if(!selectedMyCardStory)return;const pName=selectedMyCardStory.playerMeta?.name||selectedMyCardStory.id;const link=`${window.location.origin}/news?clip=${encodeURIComponent(pName)}`;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(link);}else{throw new Error('fallback');}}catch{const ta=document.createElement('textarea');ta.value=link;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);}setMyCardLinkCopied(true);setTimeout(()=>setMyCardLinkCopied(false),2000);};

 const fixed=useMemo(()=>{const p=editionPool;return unique(['matches','highVoltage','extraordinary','rankings','records','tournaments','series','players','fclOnline','birthday','memories'].flatMap(k=>{const item=p.find(x=>x.portal===k);return item?[item]:[];}));},[editionPool]);
 const heroFallback=useMemo(()=>heroFor(editionPool),[editionPool]);
 const manualLatest=useMemo(()=>unique(news).slice(0,4),[news]);
 const featured=manualLatest[0]||featured0(news)||heroFallback;
 const subLeads=useMemo(()=>manualLatest.slice(1,4),[manualLatest]);
 const sideLists=useMemo(()=>{const centerIds=new Set([featured?.id,...subLeads.map(x=>x.id)].filter(Boolean));const birthdays=pool.filter(x=>x.id.startsWith('birthday-today-'));const manualSide=news.filter(x=>!centerIds.has(x.id));const pf=fixed.filter(x=>!centerIds.has(x.id)&&!birthdays.some(b=>b.id===x.id));const right=unique([...birthdays,...manualSide.slice(0,3),...pf.slice(0,5)]);const used=new Set(right.map(x=>x.id));return {left:unique([...manualSide,...pf]).filter(x=>!used.has(x.id)).slice(0,7),right};},[news,fixed,featured,subLeads,pool]);

 useEffect(()=>{const controller=new AbortController();let busy=false;setEdition(new Intl.DateTimeFormat('bn-BD',{dateStyle:'full',timeZone:'Asia/Dhaka'}).format(new Date()));async function load(){if(busy||controller.signal.aborted||document.visibilityState==='hidden')return;busy=true;const paths=['/api/newspaper','/api/matches','/api/thrillers-data','/api/fcl-memories','/api/fcl-data','/api/fcl-series'];const result=await Promise.allSettled(paths.map(p=>get(p,controller.signal)));if(controller.signal.aborted)return;const old=dataRef.current;let nextNews=old.news;let nextPool=old.pool;const failures:string[]=[];let recentMatchCorpus:string[]=[];if(result[1]?.status==='fulfilled'){const md=result[1].value;recentMatchCorpus=buildRecentMatchCorpus(rows(md.matches??md));}result.forEach((r,i)=>{if(r.status==='rejected'){failures.push(paths[i]);return;}const d=r.value;let incoming:Story[]=[];let keys:string[]=[];if(i===0){if(!Array.isArray(d.news)){failures.push(paths[i]);return;}nextNews=ordered(rows(d.news).map(manual).filter(x=>x.title&&x.content));return;}if(i===1){incoming=rows(d.matches??d).map((r,j)=>portal(r,j,'matches')).filter(x=>x.title&&x.content);keys=['matches'];}else if(i===2){incoming=[...rows(d.highVoltage).map((r,j)=>portal(r,j,'highVoltage')),...rows(d.extraordinary).map((r,j)=>portal(r,j,'extraordinary'))].filter(x=>x.title&&x.content);keys=['highVoltage','extraordinary'];}else if(i===3){incoming=rows(d.memories??d.data).map((r,j)=>portal(r,j,'memories')).filter(x=>x.title&&x.content);keys=['memories'];}else if(i===4){setPlayerDir(buildPlayerDirectory(rows(d.players)));incoming=fclPortalStories(d,recentMatchCorpus).filter(x=>x.title&&x.content);keys=['rankings','records','tournaments','players','fclOnline','birthday'];}else if(i===5){incoming=seriesFeatures(rows(d.series??d));keys=['series'];}nextPool=[...nextPool.filter(x=>!keys.includes(x.portal||'')),...incoming];});const hasLalu=nextPool.some(x=>x.id==='series-feature-lalu-kalu');nextPool=nextPool.filter(x=>x.portal!=='fclOnline'&&!(hasLalu&&x.portal==='memories'&&/লালু.*কালু|lalu.*kalu/i.test(x.title)));if(!nextNews.some(x=>x.category===CATEGORIES[3]))nextPool.push(...onlineInvitations());nextPool=ordered(nextPool);const sig=JSON.stringify([nextNews,nextPool]);{dataRef.current={news:nextNews,pool:nextPool,signature:sig};setNews(nextNews);setPool(nextPool);let previous:Story[]=[];try{const ids:unknown=JSON.parse(sessionStorage.getItem('fcl-news-edition-ids')||'[]');if(Array.isArray(ids))previous=nextPool.filter(x=>ids.includes(x.id));}catch{}const sample=categoryEdition(nextPool,previous);setEditionPool(sample);setRandom(prev=>randomSix(sample,[...nextNews,...(!nextNews.length&&heroFor(sample)?[heroFor(sample)!]:[])],prev));try{sessionStorage.setItem('fcl-news-edition-ids',JSON.stringify(sample.map(x=>x.id)));}catch{}}setErrors(failures);setUpdated(new Intl.DateTimeFormat('bn-BD',{timeStyle:'short',timeZone:'Asia/Dhaka'}).format(new Date()));setLoading(false);busy=false;}void load();const timer=setInterval(()=>void load(),300000);const onVisible=()=>{if(document.visibilityState==='visible')void load();};document.addEventListener('visibilitychange',onVisible);return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);};},[]);
 useEffect(()=>{if(!open)return;const before=document.body.style.overflow;document.body.style.overflow='hidden';const prev=document.activeElement as HTMLElement|null;closeRef.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeArticle();};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',key);prev?.focus();};},[open]);
 useEffect(()=>{if(!clipStory)return;const before=document.body.style.overflow;document.body.style.overflow='hidden';clipCloseRef.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setClipStory(null);setClipCopied(false);}};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',key);};},[clipStory]);
 const copyClipArticle=async()=>{if(!clipStory)return;const cleanContent=clipStory.content.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\*([^*]+)\*/g,'$1');const em=entertainmentMeta(clipStory);const playNote=isPlayStory(clipStory)&&!/playfcl\.online/i.test(cleanContent)?`\n\nখেলতে ভিজিট করুন: ${PLAY_URL_TEXT}`:'';const txt=(em?`${em.typeLabel}\n${em.titleLabel}: ${clipStory.title}${clipStory.author?`\n${em.authorLabel}: ${clipStory.author}`:''}\n\n${cleanContent}`:`${clipStory.title}\n\n${cleanContent}`)+playNote;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(txt);}else{throw new Error('fallback');}}catch{const ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);}setClipCopied(true);setTimeout(()=>setClipCopied(false),2000);};
 const downloadClipJpg=async()=>{if(!clipRef.current||!clipStory||clipSaving)return;setClipSaving(true);try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;const {toJpeg}=await import('html-to-image');const safeFilter=(node:HTMLElement)=>{if(node instanceof HTMLElement&&node.dataset?.noExport==='true')return false;if(node instanceof HTMLImageElement){const s=node.getAttribute('src')||'';if(/^https?:\/\//i.test(s)&&!s.startsWith(window.location.origin))return false;}return true;};let dataUrl='';for(const [ratio,qual,useF] of [[3,0.96,false],[2.5,0.95,true],[2,0.93,true]] as [number,number,boolean][]){try{dataUrl=await toJpeg(clipRef.current,{quality:qual,pixelRatio:ratio,backgroundColor:'#ffffff',cacheBust:true,...(useF?{filter:safeFilter}:{})});if(dataUrl&&dataUrl.length>1500)break;}catch{}}if(dataUrl){const a=document.createElement('a');a.href=dataUrl;const slug=clipStory.title.replace(/[^\u0980-\u09FFA-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,42)||'news';a.download=`FCL-Clip-${slug}.jpg`;document.body.appendChild(a);a.click();document.body.removeChild(a);}}finally{setClipSaving(false);}};
 const breaking=news.filter(x=>x.newsType==='Breaking');const allStories=useMemo(()=>ordered([...news,...pool]),[news,pool]);const filtered=useMemo(()=>(category==='সব খবর'&&!query.trim()?news:query.trim()?allStories:[...news,...editionPool]).filter(x=>(category==='সব খবর'||x.category===category)&&`${x.title} ${x.content} ${x.author}`.toLowerCase().includes(query.trim().toLowerCase())),[news,allStories,editionPool,category,query]);const active=category!=='সব খবর'||!!query.trim();const remaining=filtered;const total=Math.max(1,Math.ceil(remaining.length/8));const current=Math.min(page,total);
 const categoryList=['সব খবর',...CATEGORIES,...Array.from(new Set([...news,...pool].map(x=>x.category))).filter(x=>x&&x!=='সব খবর'&&!CATEGORIES.includes(x))];
 useEffect(()=>{try{if(window.matchMedia('(max-width: 768px)').matches){setLayoutMode('web');return;}const savedLayout=localStorage.getItem('fcl-news-layout');if(savedLayout==='epaper'||savedLayout==='web')setLayoutMode(savedLayout);}catch{}},[]);
 const switchLayout=(mode:'web'|'epaper')=>{setLayoutMode(mode);try{if(!window.matchMedia('(max-width: 768px)').matches)localStorage.setItem('fcl-news-layout',mode);}catch{}};
 const openPersonalEpaper=()=>{if(!selectedMyCardStory)return;const pName=selectedMyCardStory.playerMeta?.name||'খেলোয়াড়';const related=gatherPlayerRelatedStories(selectedMyCardStory,unique([...news,...pool]));const nextOv:Record<string,{title?:string;imageUrl?:string}>={};if(myCardTitle.trim()||myCardPhoto){nextOv[selectedMyCardStory.id]={...(myCardTitle.trim()?{title:myCardTitle.trim()}:{}),...(myCardPhoto?{imageUrl:myCardPhoto}:{})};}setSpecialOverrides(nextOv);setSpecialIds(related.map(x=>x.id));setSpecialTitle(`${pName} — ক্যারিয়ার স্পেশাল`);setSpecialSub('ব্যক্তিগত বিশেষ সংখ্যা · প্রকাশনায় - এফসিএল');setSpecialActive(true);setSpecialOpen(false);switchLayout('epaper');closeMyCard();setTimeout(()=>epaperRef.current?.scrollIntoView({behavior:'smooth'}),150);};
 const toggleSpecialId=(id:string)=>{setSpecialIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);};
 const moveSpecialId=(idx:number,dir:-1|1)=>{setSpecialIds(prev=>{const next=[...prev];const t=idx+dir;if(t<0||t>=next.length)return prev;[next[idx],next[t]]=[next[t],next[idx]];return next;});};
 const specialCatalog=useMemo(()=>{
  const q=specialSearch.trim().toLowerCase();
  return unique([...news,...pool]).filter(x=>x.portal!=='series'&&(specialCat==='সব খবর'||x.category===specialCat)&&(!q||`${x.title} ${x.author} ${x.category} ${x.playerMeta?.name||''} ${x.playerMeta?.nick||''}`.toLowerCase().includes(q)));
 },[news,pool,specialSearch,specialCat]);
 const specialSelected=useMemo(()=>{
  const map=new Map(unique([...news,...pool]).map(x=>[x.id,x]));
  return specialIds.map(id=>{const s=map.get(id);if(!s)return undefined;const ov=specialOverrides[id];return ov?{...s,...(ov.title?{title:ov.title}:{}),...(ov.imageUrl?{imageUrl:ov.imageUrl}:{})}:s;}).filter((x):x is Story=>!!x);
 },[news,pool,specialIds,specialOverrides]);
 const autoEpaperPages=useMemo(()=>{
 const allClean=unique([...news,...editionPool,...pool]).filter(x=>x.portal!=='series');
 const manualOnly=unique(news).slice(0,8);
 const recentMatches=ordered(allClean.filter(x=>x.portal==='matches')).slice(0,3);
 const highExtra=allClean.filter(x=>x.portal==='highVoltage'||x.portal==='extraordinary').slice(0,4);
 const tournamentsOnly=allClean.filter(x=>x.portal==='tournaments').slice(0,4);
 const allPlayers=allClean.filter(x=>x.portal==='players');const playersOnly=selectSmartPlayers(allPlayers,5);
 const recordsOnly=allClean.filter(x=>x.portal==='records');
 const rankingsOnly=allClean.filter(x=>x.portal==='rankings');
 const bdaysOnly=allClean.filter(x=>x.portal==='birthday');
 const memOnly=allClean.filter(x=>x.category===CATEGORIES[10]||x.portal==='memories');
 const entOnly=unique([...allClean.filter(x=>x.category===CATEGORIES[9]),...memOnly]).slice(0,6);
 // Primary rich newspaper sequence (leads -> last 3 matches -> features -> tournaments -> players -> poems & memories -> top records)
 const primary=unique([
  ...manualOnly.slice(0,2),
  ...recentMatches,
  ...manualOnly.slice(2),
  ...highExtra,
  ...tournamentsOnly,
  ...playersOnly,
  ...entOnly,
  ...recordsOnly.slice(0,3),
  ...rankingsOnly.slice(0,3)
 ]);
 // Rich filler pool for ZERO empty column gaps (records, rankings, birthdays, extra tournaments/memories/players)
 const fillers=unique([
  ...bdaysOnly,
  ...recordsOnly,
  ...rankingsOnly,
  ...selectSmartPlayers(allPlayers.filter(x=>!playersOnly.some(p=>p.id===x.id)),8),...allClean.filter(x=>x.portal==='tournaments'||x.portal==='memories'||x.portal==='fclOnline')
 ]);
 return buildAutoEpaperPages(primary,fillers,true,7,playerDir);
},[news,editionPool,pool,playerDir]);
 const specialPages=useMemo(()=>{
  if(!specialActive||!specialSelected.length)return [];
  return buildAutoEpaperPages(specialSelected,[],false,8,playerDir);
 },[specialActive,specialSelected,playerDir]);
 const activeEpaperPages=specialActive&&specialPages.length>0?specialPages:autoEpaperPages;
 const printEpaperA4=()=>{const prevTitle=document.title;document.title=`FCL-Newspaper-${new Date().toISOString().slice(0,10)}`;window.print();setTimeout(()=>{document.title=prevTitle;},500);};
 const downloadEpaperPdf=async()=>{
  if(!epaperRef.current||downloading)return;
  setDownloading(true);
  try{
   if(document.fonts&&document.fonts.ready)await document.fonts.ready;
   fitEpaperColumns();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const {toJpeg}=await import('html-to-image');
   const pageEls=Array.from(epaperRef.current.querySelectorAll<HTMLElement>('[data-bs-page="true"]'));
   const rendered:{bytes:Uint8Array;w:number;h:number}[]=[];
   const safeFilter=(node:HTMLElement)=>{
    if(node instanceof HTMLElement&&node.dataset?.noExport==='true')return false;
    if(node instanceof HTMLImageElement){const s=node.getAttribute('src')||'';if(/^https?:\/\//i.test(s)&&!s.startsWith(window.location.origin))return false;}
    return true;
   };
   for(let idx=0;idx<pageEls.length;idx++){const el=pageEls[idx];setPdfProgress(`${bn(idx+1)}/${bn(pageEls.length)}`);
    let dataUrl='';
    for(const [ratio,qual,useFilter] of [[4,0.98,false],[3,0.97,false],[3,0.95,true],[2,0.94,true]] as [number,number,boolean][]){
     try{
      dataUrl=await toJpeg(el,{quality:qual,pixelRatio:ratio,backgroundColor:'#ffffff',cacheBust:true,filter:useFilter?safeFilter:(node)=>!(node instanceof HTMLElement&&node.dataset?.noExport==='true')});
      if(dataUrl&&dataUrl.length>2000)break;
     }catch{}
    }
    if(!dataUrl)continue;
    const bytes=dataUrlToBytes(dataUrl);
    const {w,h}=jpegSize(bytes);
    rendered.push({bytes,w,h});
   }
   if(rendered.length){
    const blob=buildPdfFromJpegs(rendered);
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=`${specialActive?'FCL-Special-Edition':'FCL-Newspaper'}-${new Date().toISOString().slice(0,10)}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),4000);
   }
  }catch{
   printEpaperA4();
  }finally{
   setDownloading(false);setPdfProgress('');
  }
 };
 const navRef=useRef<HTMLElement>(null);
 const chooseCategory=(c:string)=>{setCategory(c);setPage(1);setQuery('');};
 useEffect(()=>{if(layoutMode!=='epaper'||loading)return;const run=()=>requestAnimationFrame(()=>fitEpaperColumns());run();let cancelled=false;if(document.fonts&&document.fonts.ready){void document.fonts.ready.then(()=>{if(!cancelled)run();});}const t1=setTimeout(run,280),t2=setTimeout(run,800);return()=>{cancelled=true;clearTimeout(t1);clearTimeout(t2);};},[layoutMode,loading,activeEpaperPages]);
 useEffect(()=>{const nav=navRef.current;const button=nav?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');if(nav&&button){const n=nav.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.left<n.left||b.right>n.right)nav.scrollBy({left:b.left-n.left-(n.width-b.width)/2,behavior:'smooth'});}},[category]);
 return <div className={styles.paper}><main className={styles.shell}><div className={styles.stickyTopBar}><header className={styles.proHeader}><div className={styles.proLeft}><div className={styles.proMenuWrap}><button type="button" className={styles.proMenuBtn} onClick={()=>setCatMenuOpen(v=>!v)} aria-expanded={catMenuOpen} aria-label="বিভাগসমূহ" title="বিভাগসমূহ">☰</button>{catMenuOpen&&<div className={styles.proCatMenu} role="menu"><div className={styles.proCatHead}><span>বিভাগসমূহ</span><button type="button" onClick={()=>setCatMenuOpen(false)} aria-label="বন্ধ করুন">✕</button></div><div className={styles.proCatList}>{categoryList.map(c=><button key={c} type="button" className={`${styles.proCatItem} ${category===c?styles.proCatItemActive:''}`} onClick={()=>{chooseCategory(c);if(layoutMode==='epaper')switchLayout('web');setCatMenuOpen(false);}}>{c}</button>)}</div></div>}</div><span className={styles.proLoc}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>বাংলাদেশ</span><span className={styles.proDate}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>{edition||'ডিজিটাল সংস্করণ'}, {bongabdoLabel()}</span></div><div className={styles.proCenter}><PatrikaMasthead logoErr={logoError} onLogoErr={()=>setLogoError(true)}/></div><div className={styles.proRight}><div className={styles.proBtnRow}><button type="button" className={`${styles.proActionBox} ${styles.proMyCardBtn} ${myCardOpen?styles.proActionActive:''}`} onClick={()=>setMyCardOpen(true)} title="আপনার নিজের অভিষেক থেকে অর্জন নিউজ কার্ড বানান ও JPG সেভ করুন">👤 আমার নিউজ কার্ড</button><button type="button" className={`${styles.proActionBox} ${layoutMode==='epaper'?styles.proActionActive:''}`} onClick={()=>switchLayout(layoutMode==='epaper'?'web':'epaper')}>{layoutMode==='epaper'?'ওয়েব ভার্সন':'ই-পেপার'}</button></div>{updated&&<span className={styles.proUpdated}>আপডেট {updated}</span>}</div></header>{layoutMode==='web'&&<><div className={styles.categoryDock}><div className={styles.categoryRail}><button type="button" className={styles.categoryArrow} aria-label="আগের বিভাগগুলো" onClick={()=>navRef.current?.scrollBy({left:-300,behavior:'smooth'})}>‹</button><nav ref={navRef} className={styles.nav} aria-label="News categories">{categoryList.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>chooseCategory(c)}>{c}</button>)}</nav><button type="button" className={styles.categoryArrow} aria-label="পরের বিভাগগুলো" onClick={()=>navRef.current?.scrollBy({left:300,behavior:'smooth'})}>›</button></div></div><div className={styles.search}><input type="search" aria-label="Search newspaper" placeholder="সংবাদ খুঁজুন…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/>{active&&<button onClick={()=>{setQuery('');setCategory('সব খবর');setPage(1);}}>সব দেখুন</button>}</div></>}</div>{layoutMode==='epaper'?(<section className={styles.epaperWrap}><div className={styles.epaperBar}><div className={styles.epaperBarInfo}><strong>{specialActive?`✨ ${specialTitle} (${bn(activeEpaperPages.length)} পাতা · ৪:৫)`:`এফসিএল ই-পেপার (${bn(activeEpaperPages.length)} পাতা · অটো লেআউট)`}</strong><span>যেকোনো সংবাদে ক্লিক করে পূর্ণাঙ্গ নিউজ পড়ুন ও আলাদা JPG সেভ করুন</span></div><div className={styles.epaperBarActions}><button type="button" className={`${styles.epaperBtnMyCard} ${myCardOpen?styles.epaperBtnMyCardOn:''}`} onClick={()=>setMyCardOpen(true)}>👤 আমার নিউজ কার্ড</button><button type="button" className={`${styles.epaperBtnSpecial} ${specialOpen||specialActive?styles.epaperBtnSpecialOn:''}`} onClick={()=>setSpecialOpen(v=>!v)}>✨ স্পেশাল পর্ব তৈরি</button><button type="button" className={styles.epaperBtnPrimary} onClick={downloadEpaperPdf} disabled={downloading}>{downloading?`পিডিএফ তৈরি হচ্ছে${pdfProgress?` (${pdfProgress})`:'…'}`:'⬇ ৪কে পিডিএফ ডাউনলোড (4K PDF)'}</button><button type="button" className={styles.epaperBtn} onClick={printEpaperA4}>🖨️ প্রিন্ট / ভেক্টর PDF</button></div></div>{specialOpen&&<div className={styles.specialPanel}><div className={styles.specialHead}><div><strong>✨ স্পেশাল পর্ব / স্পেশাল পেপার তৈরি করুন</strong><p>নিচের তালিকা থেকে পছন্দের নিউজগুলো সিলেক্ট করে রেন্ডার করুন (১মটি প্রধান লিড, ২য়টি সাইড লিড, পরেরগুলো কলামে সাজবে)</p></div><button type="button" className={styles.specialClose} onClick={()=>setSpecialOpen(false)} aria-label="বন্ধ করুন">✕</button></div><div className={styles.specialInputs}><label><span>পর্বের শিরোনাম</span><input type="text" value={specialTitle} onChange={e=>setSpecialTitle(e.target.value)} placeholder="যেমন: ফাইনাল স্পেশাল সংখ্যা"/></label><label><span>সাব-টাইটেল / প্রকাশনা লাইন</span><input type="text" value={specialSub} onChange={e=>setSpecialSub(e.target.value)} placeholder="যেমন: পর্ব - ০৭ · প্রকাশনায় - এফসিএল"/></label></div><div className={styles.specialFilters}><input type="search" value={specialSearch} onChange={e=>setSpecialSearch(e.target.value)} placeholder="নিউজ খুঁজুন…"/><select value={specialCat} onChange={e=>setSpecialCat(e.target.value)}>{categoryList.map(c=><option key={c} value={c}>{c}</option>)}</select></div><div className={styles.specialGrid}><div className={styles.specialListBox}><div className={styles.specialBoxTitle}>সব নিউজ ({bn(specialCatalog.length)})</div><div className={styles.specialList}>{specialCatalog.slice(0,80).map(s=>{const checked=specialIds.includes(s.id);return <label key={s.id} className={`${styles.specialRow} ${checked?styles.specialRowOn:''}`}><input type="checkbox" checked={checked} onChange={()=>toggleSpecialId(s.id)}/><div><strong>{s.title}</strong><small>{s.category.split('(')[0].trim()} · {s.author||s.source}</small></div></label>;})}</div></div><div className={styles.specialListBox}><div className={styles.specialBoxTitle}>সিলেক্টেড নিউজ ({bn(specialSelected.length)}) {specialSelected.length>0&&<button type="button" className={styles.specialClearBtn} onClick={()=>{setSpecialIds([]);setSpecialOverrides({});setSpecialActive(false);}}>সব মুছুন</button>}</div><div className={styles.specialList}>{!specialSelected.length?<p className={styles.specialEmpty}>বাম পাশ থেকে অন্তত ১টি নিউজ সিলেক্ট করুন।</p>:specialSelected.map((s,idx)=>(<div key={s.id} className={styles.specialSelItem}><span>{bn(idx+1)}. {s.title}</span><div className={styles.specialSelBtns}><button type="button" disabled={idx===0} onClick={()=>moveSpecialId(idx,-1)} title="ওপরে নিন">↑</button><button type="button" disabled={idx===specialSelected.length-1} onClick={()=>moveSpecialId(idx,1)} title="নিচে নিন">↓</button><button type="button" onClick={()=>toggleSpecialId(s.id)} title="বাদ দিন">✕</button></div></div>))}</div></div></div><div className={styles.specialFoot}><button type="button" className={styles.epaperBtnPrimary} disabled={!specialSelected.length} onClick={()=>{setSpecialActive(true);setSpecialOpen(false);setTimeout(()=>epaperRef.current?.scrollIntoView({behavior:'smooth'}),100);}}>⚡ পেপার রেন্ডার করুন ({bn(specialSelected.length)} নিউজ)</button><button type="button" className={styles.epaperBtn} disabled={!specialSelected.length||downloading} onClick={()=>{setSpecialActive(true);setSpecialOpen(false);setTimeout(()=>void downloadEpaperPdf(),350);}}>⬇ সরাসরি স্পেশাল PDF ডাউনলোড</button>{specialActive&&<button type="button" className={styles.epaperBtn} onClick={()=>{setSpecialActive(false);setSpecialOverrides({});setSpecialOpen(false);}}>↺ অটো সংস্করণে ফিরুন</button>}</div></div>}{loading?<div className={styles.notice}>ই-পেপার প্রস্তুত হচ্ছে…</div>:(<div className={styles.epaperScroll}><div ref={epaperRef} className={styles.epaperPages}>{(()=>{const renderCard=(card:AutoCard)=>{const s=card.story;const photoEl=card.photoUrl?(card.isAutoPlayerPhoto?<figure className={styles.patrikaPlayerFig}><img src={card.photoUrl} alt={card.photoCaption||s.title} className={styles.patrikaPlayerThumb} onError={e=>{const fig=e.currentTarget.closest('figure');if(fig)fig.style.display='none';}}/>{card.photoCaption&&<figcaption className={styles.patrikaPlayerCap}>{card.photoCaption}</figcaption>}</figure>:<img src={card.photoUrl} alt={s.title} className={styles.patrikaThumbNatural} onError={e=>{e.currentTarget.style.display='none';}}/>):null;if(card.isFiller){return <div key={card.key} className={styles.patrikaFillerCard} onClick={()=>{setClipCopied(false);setClipStory(s);}} role="button" tabIndex={0} title="ক্লিক করে পূর্ণাঙ্গ নিউজ ও JPG সেভ করুন"><span className={styles.patrikaClipHint} data-no-export="true">📷 JPG</span><span className={styles.patrikaFillerTag}>{s.category.split('(')[0].trim()}</span><h4 className={styles.patrikaFillerTitle}>{s.title}</h4><div className={styles.patrikaBodyWrap}>{photoEl}<p className={styles.patrikaFillerText}>{card.isEnt?card.body:highlightTeams(card.body,card.teams)}</p></div>{isPlayStory(s)&&<div className={styles.patrikaPlayLink}>🌐 খেলুন: <strong>{PLAY_URL_TEXT}</strong></div>}</div>;}return <div key={card.key} className={styles.patrikaStory} onClick={()=>{setClipCopied(false);setClipStory(s);}} role="button" tabIndex={0} title="ক্লিক করে পূর্ণাঙ্গ নিউজ ও JPG সেভ করুন"><span className={styles.patrikaClipHint} data-no-export="true">📷 JPG</span><h3 className={styles.patrikaHeadline}>{s.title}</h3>{card.isCont?<div className={styles.patrikaContLabel}>{card.badge||'পূর্ববর্তী পৃষ্ঠার পর'}</div>:<div className={styles.patrikaByline}>{card.isEnt?'লেখক / কবি':'প্রতিবেদক'} - {s.author||s.source}{s.date?` · ${dateLabel(s.date)}`:''}</div>}{!card.isCont&&!card.isEnt&&<span className={styles.patrikaBadge}>{card.badge||s.category.split('(')[0].trim()}</span>}<div className={styles.patrikaBodyWrap}>{photoEl}<p className={card.isEnt?styles.patrikaLitText:`${styles.patrikaText} ${!card.isCont?styles.patrikaDropCap:''}`}>{card.isEnt?card.body:highlightTeams(card.body,card.teams)}{card.jumpNote&&<strong className={styles.patrikaJump}> {card.jumpNote}</strong>}</p></div>{isPlayStory(s)&&<div className={styles.patrikaPlayLink}>🌐 খেলুন: <strong>{PLAY_URL_TEXT}</strong></div>}{card.scoreBox&&<div className={styles.patrikaScoreBoxSm}><span className={styles.patrikaScoreTag}>সংক্ষিপ্ত স্কোর</span><div className={styles.patrikaScoreTextSm}>{highlightTeams(card.scoreBox,card.teams)}</div></div>}</div>;};return activeEpaperPages.map(pg=>(<article key={`${specialActive?'sp':'auto'}-${pg.pageNo}`} data-bs-page="true" className={styles.bsPage}><div className={styles.patrikaTop}><div className={styles.patrikaLogoRow}><PatrikaMasthead compact={pg.pageNo>1} logoErr={logoError} onLogoErr={()=>setLogoError(true)}/><span className={styles.patrikaPageBadge}>{bnOrdinal(pg.pageNo)} পৃষ্ঠা</span></div><div className={styles.patrikaRedBar}><span>{specialActive?(specialTitle||'স্পেশাল সংস্করণ'):(pg.pageNo===1?'আজকের সংখ্যা':pg.sectionLabel)}</span><span>{specialActive?(specialSub||'বিশেষ সংখ্যা · প্রকাশনায় - এফসিএল'):(pg.pageNo===1?'ডিজিটাল সংস্করণ · প্রকাশনায় - এফসিএল':'এফসিএল পত্রিকা')}</span><span>{edition}{pg.pageNo===1?` · ${bongabdoLabel()}`:''}</span></div></div>{pg.lead&&<div className={styles.patrikaTopRow}><div className={styles.patrikaLeadSpan2} onClick={()=>{setClipCopied(false);setClipStory(pg.lead!.story);}} role="button" tabIndex={0} title="ক্লিক করে পূর্ণাঙ্গ নিউজ ও JPG সেভ করুন"><span className={styles.patrikaClipHint} data-no-export="true">📷 JPG ক্লিপ</span><h2 className={styles.patrikaLeadTitle}>{pg.lead.story.title}</h2>{pg.lead.isCont?<div className={styles.patrikaContLabel}>{pg.lead.badge||'পূর্ববর্তী পৃষ্ঠার পর'}</div>:<div className={styles.patrikaByline}>{pg.lead.isEnt?'লেখক / কবি':'প্রতিবেদক'} - {pg.lead.story.author||pg.lead.story.source}{pg.lead.story.date?` · ${dateLabel(pg.lead.story.date)}`:''}</div>}<span className={styles.patrikaBadge}>{pg.lead.badge||'প্রধান প্রতিবেদন'}</span><div className={styles.patrikaLeadFlow}>{pg.lead.photoUrl&&(pg.lead.isAutoPlayerPhoto?<figure className={styles.patrikaLeadPlayerFig}><img src={pg.lead.photoUrl} alt={pg.lead.photoCaption||pg.lead.story.title} className={styles.patrikaLeadPlayerThumb} onError={e=>{const fig=e.currentTarget.closest('figure');if(fig)fig.style.display='none';}}/>{pg.lead.photoCaption&&<figcaption className={styles.patrikaPlayerCap}>{pg.lead.photoCaption}</figcaption>}</figure>:<img src={pg.lead.photoUrl} alt={pg.lead.story.title} className={styles.patrikaLeadFloatImg} onError={e=>{e.currentTarget.style.display='none';}}/>)}<p className={pg.lead.isEnt?styles.patrikaLitText:`${styles.patrikaText} ${!pg.lead.isCont?styles.patrikaDropCap:''}`}>{pg.lead.isEnt?pg.lead.body:highlightTeams(pg.lead.body,pg.lead.teams)}{pg.lead.jumpNote&&<strong className={styles.patrikaJump}> {pg.lead.jumpNote}</strong>}</p></div>{isPlayStory(pg.lead.story)&&<div className={styles.patrikaPlayLink}>🌐 খেলতে ভিজিট করুন: <strong>{PLAY_URL_TEXT}</strong></div>}{pg.lead.scoreBox&&<div className={styles.patrikaScoreBoxSm}><span className={styles.patrikaScoreTag}>সংক্ষিপ্ত স্কোর</span><div className={styles.patrikaScoreTextSm}>{highlightTeams(pg.lead.scoreBox,pg.lead.teams)}</div></div>}</div><div className={styles.patrikaSideCol}>{pg.side.map(renderCard)}</div></div>}<div className={pg.lead?styles.patrikaBottom3:styles.patrikaCols3}>{pg.cols.map((colCards,cIdx)=>(<div key={cIdx} data-ep-col="true" className={styles.patrikaCol}>{colCards.map(renderCard)}</div>))}</div><div className={styles.patrikaFooter}>এফসিএল পত্রিকা · {specialActive?(specialTitle||'স্পেশাল সংস্করণ'):pg.sectionLabel} · পৃষ্ঠা {bn(pg.pageNo)} / {bn(activeEpaperPages.length)}</div></article>));})()}</div></div>)}</section>):(<>{errors.length>0&&<p className={styles.notice}>কিছু সংবাদ উৎস এখন পাওয়া যাচ্ছে না। আগের পাওয়া তথ্য থাকলে সেটি দেখানো হচ্ছে।</p>}{loading?<div className={styles.notice}>সংবাদ লোড হচ্ছে…</div>:<>{!active&&<>{breaking.length>0&&<div className={styles.breaking}><strong>BREAKING</strong><div>{breaking.map(x=><button key={x.id} onClick={()=>setOpen(x)}>{x.title}</button>)}</div></div>}<div className={styles.front}><aside className={styles.sidebar}><h2 className={styles.sectionTitle}>সর্বশেষ সংবাদ</h2>{sideLists.left.map(x=><Article key={x.id} story={x} onOpen={setOpen} compact/>)}{!sideLists.left.length&&<p className={styles.meta}>আরও সংবাদ প্রকাশিত হলে এখানে দেখা যাবে।</p>}</aside><section className={styles.center}><div className={styles.sectionTitle}>প্রধান সংবাদ <span>EDITOR'S DESK</span></div>{featured?<Article story={featured} onOpen={setOpen} lead/>:<div className={styles.empty}>নতুন সংবাদ প্রকাশের পর এখানে প্রধান শিরোনাম দেখা যাবে।</div>}{subLeads.length>0&&<div className={styles.subLeadGrid}>{subLeads.map(x=><Article key={x.id} story={x} onOpen={setOpen} compact showCover/>)}</div>}</section><aside className={styles.sidebar}><h2 className={styles.sectionTitle}>FCL আপডেট</h2>{sideLists.right.map(x=><Article key={x.id} story={x} onOpen={setOpen} compact/>)}{!fixed.length&&<p className={styles.meta}>পোর্টালের তথ্য পাওয়া যায়নি।</p>}</aside></div><section className={styles.universe}><div className={styles.sectionHead}><div><div className={styles.eyebrow}>DISCOVER FCL</div><h2>From the FCL Universe</h2><p>নতুন ও পুরোনো গল্পের সমন্বয় · স্বয়ংক্রিয় নির্বাচন</p></div><button onClick={()=>{const sample=categoryEdition(pool,editionPool);setEditionPool(sample);setRandom(prev=>randomSix(sample,[...news,...(!news.length&&heroFor(sample)?[heroFor(sample)!]:[])],prev));try{sessionStorage.setItem('fcl-news-edition-ids',JSON.stringify(sample.map(x=>x.id)));}catch{}}}>↻ নতুন গল্প</button></div><div className={styles.grid}>{random.filter(x=>x.id!==featured?.id).map(x=><Article key={x.id} story={x} onOpen={setOpen}/>)}</div>{!random.length&&<p className={styles.meta}>পর্যাপ্ত আলাদা পোর্টাল সংবাদ পাওয়া যায়নি।</p>}</section></>}<section><div className={styles.sectionHead}><h2>{active?'খোঁজার ফলাফল':'সব প্রকাশিত সংবাদ'}</h2><span>{remaining.length} সংবাদ</span></div><div className={styles.archive}>{remaining.slice((current-1)*8,current*8).map(x=><Article key={x.id} story={x} onOpen={setOpen}/>)}</div>{!remaining.length&&<div className={styles.empty}>কোনো সংবাদ পাওয়া যায়নি।</div>}{total>1&&<div className={styles.pagination}><button disabled={current===1} onClick={()=>setPage(current-1)}>← পূর্ববর্তী</button><span>{current} / {total}</span><button disabled={current===total} onClick={()=>setPage(current+1)}>পরবর্তী →</button></div>}</section></>}</>)}<footer className={styles.footer}><strong>FCL NEWSPAPER</strong><p>FCL-এর প্রতিটি গল্প, এক মলাটে।</p><small>Facebook Cricket League · Digital Gaming Community</small></footer></main>{showTop&&<button type="button" className={styles.backToTop} onClick={scrollToTop} aria-label="উপরে যান" title="উপরে যান">↑ উপরে যান</button>}{open&&<div className={styles.overlay} onClick={closeArticle}><section role="dialog" aria-modal="true" aria-labelledby="paper-article-title" className={styles.dialog} onClick={e=>e.stopPropagation()}><div className={styles.dialogTop}><span>FCL NEWSPAPER</span><div className={styles.dialogActions}><button type="button" className={styles.clipSwitchBtn} onClick={()=>{if(open){setClipCopied(false);setClipStory(open);setOpen(null);}}} title="পত্রিকা ক্লিপ (JPG সেভ)">📷 JPG ক্লিপ</button><button type="button" className={`${styles.copyBtn} ${copied?styles.copyBtnDone:''}`} onClick={copyArticle} aria-label="কন্টেন্ট কপি করুন" title={copied?'কপি হয়েছে!':'কন্টেন্ট কপি করুন'}>{copied?<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>}</button><button ref={closeRef} onClick={closeArticle} aria-label="Close article">✕</button></div></div><div className={styles.dialogBody}><div className={styles.kicker}>{open.category}</div><h2 id="paper-article-title">{open.title}</h2><div className={styles.meta}>{open.portal==='fclOnline'?'খেলার আমন্ত্রণ':dateLabel(open.date)} · {open.author||open.source}</div><Cover story={open}/><div className={styles.fullText}>{(()=>{const em=entertainmentMeta(open);return em?<div className={styles.entContentHead}><span className={styles.entTypeBadge}>{em.typeLabel}</span><div><strong>{em.titleLabel}:</strong> {open.title}</div>{open.author&&<div><strong>{em.authorLabel}:</strong> {open.author}</div>}</div>:null;})()}{open.portal==='matches'?highlightTeams(open.content.replace(/#+\s*/g,'').replace(/\*+/g,''),open.title.split(/\s+vs\s+/i).map(x=>cleanTeamName(x)).filter(x=>x.length>2)):open.content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((s,i)=>s.startsWith('*')&&s.endsWith('*')?<strong key={i}>{s.replace(/^\*+|\*+$/g,'')}</strong>:<span key={i}>{s}</span>)}</div>{isPlayStory(open)&&<a className={`${styles.source} ${styles.dialogPlayBtn}`} href={PLAY_URL_HREF} target="_blank" rel="noopener noreferrer">🌐 খেলুন: {PLAY_URL_TEXT} ↗</a>}{open.category===CATEGORIES[3]&&open.portal!=='fclOnline'&&<Link className={styles.source} href="/play">FCL Online — খেলতে যান ↗</Link>}{safeLink(open.sourceUrl)&&<a className={styles.source} href={safeLink(open.sourceUrl)} target="_blank" rel="noopener noreferrer" onClick={e=>{if(window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)').matches){e.currentTarget.target='_self';if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&open.sourceUrl.startsWith('/')&&!open.sourceUrl.startsWith('//')){e.preventDefault();router.push(open.sourceUrl);}}else{e.currentTarget.target='_blank';}}}>{open.portal?`মূল পোর্টাল: ${open.source}`:'মূল Facebook পোস্ট'} ↗</a>}</div></section></div>}{clipStory&&(()=>{const ep=epaperParts(clipStory);const ent=isEntertainment(clipStory);const em=entertainmentMeta(clipStory);const ph=resolveStoryPhoto(clipStory,playerDir);return <div className={styles.overlay} onClick={()=>{setClipStory(null);setClipCopied(false);}}><section role="dialog" aria-modal="true" aria-labelledby="clip-article-title" className={styles.clipDialog} onClick={e=>e.stopPropagation()}><div className={styles.clipTopBar}><strong>📰 নিউজ ক্লিপ (পূর্ণাঙ্গ সংবাদ)</strong><div className={styles.clipTopActions}><button type="button" className={styles.clipBtnPrimary} onClick={downloadClipJpg} disabled={clipSaving}>{clipSaving?'সেভ হচ্ছে…':'⬇ JPG ডাউনলোড (HD)'}</button><button type="button" className={styles.clipBtn} onClick={copyClipArticle}>{clipCopied?'✓ কপি হয়েছে':'📋 কপি'}</button><button type="button" className={styles.clipBtn} onClick={()=>{const s=clipStory;setClipStory(null);setOpen(s);}}>🌐 ওয়েব ভিউ</button><button ref={clipCloseRef} type="button" className={styles.clipCloseBtn} onClick={()=>{setClipStory(null);setClipCopied(false);}} aria-label="বন্ধ করুন">✕</button></div></div><div className={styles.clipPreviewScroll}><div ref={clipRef} className={styles.clipCard}><div className={styles.clipMasthead}><div className={styles.clipBrandLeft}>{!logoError&&<img src="/fcl-logo.png" alt="FCL" className={styles.clipCrest}/>}<div className={styles.clipBrandText}><div className={styles.clipBrandName}><span className={styles.brandRed}>এফসিএল</span> <span className={styles.brandGreen}>পত্রিকা</span></div><span className={styles.clipBrandTag}>আমরা ন্যায় এবং সত্যের পক্ষে...</span></div></div><div className={styles.clipDateCol}><span>{edition||'ডিজিটাল সংস্করণ'}</span><span>{bongabdoLabel()}</span></div></div><div className={styles.clipRedStrip}><span>{clipStory.category.split('(')[0].trim()}</span><span>{clipStory.date?dateLabel(clipStory.date):'এফসিএল ডিজিটাল সংস্করণ'}</span></div><div className={styles.clipBody}><h2 id="clip-article-title" className={styles.clipHeadline}>{clipStory.title}</h2><div className={styles.clipByline}>{ent?'লেখক / কবি':'প্রতিবেদক'} - {clipStory.author||clipStory.source}{clipStory.date?` · ${dateLabel(clipStory.date)}`:''}</div>{em&&<div className={styles.clipEntMeta}><span>{em.typeLabel}</span> · <strong>{em.titleLabel}:</strong> {clipStory.title}{clipStory.author?` · ${em.authorLabel}: ${clipStory.author}`:''}</div>}<div className={styles.clipContentWrap}>{ph.url&&((ph.isAutoPlayer||clipStory.portal==='players'||clipStory.portal==='rankings'||clipStory.portal==='records'||clipStory.portal==='birthday')?<figure className={styles.clipPlayerFig}><img src={ph.url} alt={ph.caption||clipStory.title} className={styles.clipPlayerImg} onError={e=>{const fig=e.currentTarget.closest('figure');if(fig)fig.style.display='none';}}/>{ph.caption&&<figcaption className={styles.clipPlayerCap}>{ph.caption}</figcaption>}</figure>:<img src={ph.url} alt={clipStory.title} className={styles.clipFullImg} onError={e=>{e.currentTarget.style.display='none';}}/>)}<p className={ent?styles.clipLitText:`${styles.clipText} ${styles.clipDropCap}`}>{ent?ep.body:highlightTeams(ep.body,ep.teams)}</p></div>{isPlayStory(clipStory)&&<a href={PLAY_URL_HREF} target="_blank" rel="noopener noreferrer" className={styles.clipPlayLink}>🌐 খেলতে ভিজিট করুন: <strong>{PLAY_URL_TEXT}</strong> ↗</a>}{ep.scoreBox&&<div className={styles.clipScoreBox}><span className={styles.patrikaScoreTag}>সংক্ষিপ্ত স্কোর</span><div className={styles.clipScoreText}>{highlightTeams(ep.scoreBox,ep.teams)}</div></div>}</div><div className={styles.clipFooter}>এফসিএল পত্রিকা · Facebook Cricket League · ডিজিটাল ই-পেপার ক্লিপ</div></div></div></section></div>;})()}{myCardOpen&&<div className={styles.overlay} onClick={closeMyCard}><section role="dialog" aria-modal="true" aria-labelledby="my-card-modal-title" className={styles.myCardDialog} onClick={e=>e.stopPropagation()}><div className={styles.myCardTopBar}><div><strong id="my-card-modal-title">👤 আমার নিউজ কার্ড (অভিষেক থেকে অর্জন)</strong><p>নিজের নাম বেছে নিয়ে কাস্টম হেডলাইন ও ছবি দিয়ে পত্রিকা ক্লিপ (JPG) বা ১-পাতার পার্সোনাল ই-পেপার বানান</p></div><button ref={myCardCloseRef} type="button" className={styles.clipCloseBtn} onClick={closeMyCard} aria-label="বন্ধ করুন">✕</button></div><div className={styles.myCardBody}><div className={styles.myCardPicker}><div className={styles.myCardSearchRow}><input type="search" value={myCardQuery} onChange={e=>setMyCardQuery(e.target.value)} placeholder="খেলোয়াড়ের নাম বা ডাকনাম লিখুন… (বাংলা / English)" aria-label="খেলোয়াড় খুঁজুন"/><span className={styles.myCardCount}>{bn(filteredMyCardPlayers.length)} / {bn(allPlayerSpotlights.length)} জন</span></div>{!allPlayerSpotlights.length?<p className={styles.specialEmpty}>খেলোয়াড়দের তথ্য লোড হচ্ছে…</p>:(<div className={styles.myCardPlayerGrid}>{filteredMyCardPlayers.map(s=>{const m=s.playerMeta;const activeCard=selectedMyCardStory?.id===s.id;const pImg=proxyImage(s.imageUrl);return <button key={s.id} type="button" className={`${styles.myCardPlayerChip} ${activeCard?styles.myCardPlayerChipOn:''}`} onClick={()=>selectMyCardPlayer(s)}>{pImg?<img src={pImg} alt={m?.name||s.title} className={styles.myCardChipAvatar} onError={e=>{e.currentTarget.style.display='none';}}/>:<span className={styles.myCardChipInit}>{(m?.name||s.title).slice(0,1).toUpperCase()}</span>}<span className={styles.myCardChipInfo}><strong>{m?.name||s.title}</strong><small>{m?.nick?`${m.nick} · `:''}র‍্যাংক #{bn(m?.rank||0)} · {bn(m?.matches||0)} ম্যাচ</small></span></button>;})}{!filteredMyCardPlayers.length&&<p className={styles.specialEmpty}>এই নামে কোনো খেলোয়াড় পাওয়া যায়নি। ইংরেজি বা ডাকনাম দিয়ে চেষ্টা করুন।</p>}</div>)}</div>{selectedMyCardStory&&(()=>{const s=selectedMyCardStory;const m=s.playerMeta;const pName=m?.name||s.title;const displayTitle=myCardTitle.trim()||s.title;const sysPhoto=resolveStoryPhoto(s,playerDir);const previewImg=myCardPhoto||sysPhoto.url;const presets=playerHeadlinePresets(pName);const relatedCount=gatherPlayerRelatedStories(s,unique([...news,...pool])).length;return <><div className={styles.myCardControls}><div className={styles.myCardCtrlRow}><label className={styles.myCardField}><span>কাস্টম শিরোনাম (ইচ্ছামতো পরিবর্তন করুন)</span><input type="text" value={myCardTitle} onChange={e=>setMyCardTitle(e.target.value)} placeholder={s.title}/></label><div className={styles.myCardUploadWrap}><input ref={myCardFileRef} type="file" accept="image/*" onChange={handleMyCardPhotoUpload} className={styles.myCardFileInput} id="my-card-photo-input"/><label htmlFor="my-card-photo-input" className={styles.myCardUploadBtn}>📷 {myCardPhoto?'ছবি বদলান':'নিজের ছবি বসান'}</label>{myCardPhoto&&<button type="button" className={styles.myCardResetBtn} onClick={()=>{setMyCardPhoto('');if(myCardFileRef.current)myCardFileRef.current.value='';}}>↺ আসল ছবি</button>}</div></div><div className={styles.myCardPresets}><span>শিরোনাম স্টাইল:</span>{presets.map(([lbl,val])=><button key={lbl} type="button" className={`${styles.myCardPresetBtn} ${displayTitle===val?styles.myCardPresetOn:''}`} onClick={()=>setMyCardTitle(val)}>{lbl}</button>)}</div><div className={styles.myCardActionBar}><button type="button" className={styles.clipBtnPrimary} onClick={downloadMyCardJpg} disabled={myCardSaving}>{myCardSaving?'JPG তৈরি হচ্ছে…':'⬇ HD JPG ডাউনলোড'}</button><button type="button" className={styles.myCardEpaperBtn} onClick={openPersonalEpaper}>📰 ১-পাতার পার্সোনাল ই-পেপার ({bn(relatedCount)} নিউজ)</button><button type="button" className={styles.clipBtn} onClick={copyMyCardText}>{myCardCopied?'✓ লেখা কপি হয়েছে':'📋 লেখা কপি'}</button><button type="button" className={styles.clipBtn} onClick={copyMyCardLink}>{myCardLinkCopied?'✓ লিংক কপি হয়েছে':'🔗 শেয়ার লিংক'}</button></div></div><div className={styles.clipPreviewScroll}><div ref={myCardRef} className={styles.clipCard}><div className={styles.clipMasthead}><div className={styles.clipBrandLeft}>{!logoError&&<img src="/fcl-logo.png" alt="FCL" className={styles.clipCrest}/>}<div className={styles.clipBrandText}><div className={styles.clipBrandName}><span className={styles.brandRed}>এফসিএল</span> <span className={styles.brandGreen}>পত্রিকা</span></div><span className={styles.clipBrandTag}>আমরা ন্যায় এবং সত্যের পক্ষে...</span></div></div><div className={styles.clipDateCol}><span>{edition||'ডিজিটাল সংস্করণ'}</span><span>{bongabdoLabel()}</span></div></div><div className={styles.clipRedStrip}><span>খেলোয়াড় পরিচিতি · অভিষেক থেকে অর্জন</span><span>{m?`সর্বকালীন র‍্যাংক #${bn(m.rank)}`:'এফসিএল ডিজিটাল সংস্করণ'}</span></div><div className={styles.clipBody}><h2 className={styles.clipHeadline}>{displayTitle}</h2><div className={styles.clipByline}>প্রতিবেদক - এফসিএল খেলোয়াড় ডেস্ক{m?.nick?` · ডাকনাম: ${m.nick}`:''}</div>{m&&<div className={styles.myCardStatStrip}><div><span>র‍্যাংক</span><strong>#{bn(m.rank)}</strong></div><div><span>ম্যাচ</span><strong>{bn(m.matches)}</strong></div><div><span>টুর্নামেন্ট</span><strong>{bn(m.tournaments)}</strong></div><div><span>এমভিপি পয়েন্ট</span><strong>{bn(m.mvpPoints)}</strong></div></div>}<div className={styles.clipContentWrap}>{previewImg&&<figure className={styles.clipPlayerFig}><img src={previewImg} alt={pName} className={styles.clipPlayerImg} onError={e=>{const fig=e.currentTarget.closest('figure');if(fig)fig.style.display='none';}}/><figcaption className={styles.clipPlayerCap}>{pName}</figcaption></figure>}<p className={`${styles.clipText} ${styles.clipDropCap}`}>{formatEditorialText(s.content)}</p></div></div><div className={styles.clipFooter}>এফসিএল পত্রিকা · Facebook Cricket League · www.playfcl.online</div></div></div></>;})()}</div></section></div>}</div>;
}

export default function FCLPaperNewsPortal(){return <Suspense fallback={<div className={styles.notice}>সংবাদ লোড হচ্ছে…</div>}><FCLPaperNewsPortalContent/></Suspense>;}
