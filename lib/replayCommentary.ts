import type { ReplayBall, ReplayMatch } from './matchReplay';

export type CommentaryLang = 'en' | 'bn';
export type CommentaryTag =
  | 'dot' | 'single' | 'two' | 'three' | 'four' | 'six' | 'runs'
  | 'wicket' | 'wide' | 'noball' | 'bye' | 'legbye';

export type BallCommentary = {
  tag: CommentaryTag;
  /** Circle badge shown beside the ball number: 4 / 6 / W (empty otherwise). */
  badge: '' | '4' | '6' | 'W';
  /** Big on-screen text, e.g. "SIX!" */
  big: string;
  /** "Rakibul Islam to M R Shakil" */
  lead: string;
  /** Bold word(s): "FOUR" */
  headline: string;
  detail: string;
  speak: string;
};

export function ballTag(b: ReplayBall): CommentaryTag {
  if (b.wicket) return 'wicket';
  if (b.extraType === 'wide') return 'wide';
  if (b.extraType === 'noball') return 'noball';
  if (b.runs === 0 && b.extraType === 'bye') return 'bye';
  if (b.runs === 0 && b.extraType === 'legbye') return 'legbye';
  if (b.runs === 6) return 'six';
  if (b.runs === 4) return 'four';
  if (b.runs === 0) return 'dot';
  if (b.runs === 1) return 'single';
  if (b.runs === 2) return 'two';
  if (b.runs === 3) return 'three';
  return 'runs';
}

/** Short label for the "this over" chips: 0 1 4 6 W wd 1lb */
export function chipLabel(b: ReplayBall): string {
  if (b.wicket) return 'W';
  if (b.extraType === 'wide') return (b.extras ?? 1) > 1 ? `${b.extras}wd` : 'wd';
  if (b.extraType === 'noball') return 'nb';
  if (b.extraType === 'bye') return `${b.extras ?? 1}b`;
  if (b.extraType === 'legbye') return `${b.extras ?? 1}lb`;
  return String(b.runs);
}

const pick = <T>(list: readonly T[], seed: number, salt: number): T =>
  list[(Math.imul(seed + salt * 7919, 2654435761) >>> 0) % list.length];

/* ----------------------------- English ----------------------------- */
const EN = {
  length: ['short of length', 'good length', 'fuller', 'back of a length', 'full', 'slightly short'],
  line: ['outside off', 'on off stump', 'on middle and leg', 'down the leg side', 'just outside off', 'on the pads', 'angled across'],
  dot: [
    'defends it back to the bowler', 'pushes it into the off side', 'leaves it alone',
    'blocks it solidly', 'is beaten, but no harm done', 'hangs back and stabs it down into the off side',
  ],
  single: [
    'nudges it into the leg side and picks up a single', 'works it to mid-wicket for one',
    'dabs it down to third man and sneaks a single', 'pushes it to long-on and they cross for one', 'guides it behind point and calls immediately for a single',
  ],
  two: [
    'drives it into the gap and comes back for the second', 'places it wide of mid-on, running hard for two',
    'flicks it behind square and the pair turn for two', 'clips it into the deep and races back for the second', 'places it between the fielders and collects a comfortable two',
  ],
  three: [
    'finds the gap and the fielder has to chase it all the way, three runs!',
    'drives it past the sweeper, superb running for three!', 'threads it through cover and they run three', 'works it into the vacant deep mid-wicket region for three', 'steers it behind square and good running brings three',
  ],
  four: [
    'opens the face of the bat and sends it racing to the boundary',
    'punches it through the covers, no need to run',
    'pulls it firmly in front of square, that is a boundary',
    'climbs on to his toes and steers it wide of point',
    'times it beautifully and the fielder has no chance',
  ],
  six: [
    'picks the length early and launches it over long-on, into the crowd!',
    'heaves it over mid-wicket, that is a massive hit!',
    'swings hard, and it is out of the ground!',
    'lofts it straight down the ground, a huge six!', 'gets underneath it and clears the rope over extra cover!',
  ],
  runs: ['they get some runs out of that one'],
} as const;

/* ----------------------------- Bengali ----------------------------- */
const BN = {
  length: ['শর্ট লেংথ', 'গুড লেংথ', 'ফুল লেংথ', 'ব্যাক অব আ লেংথ', 'একটু শর্ট'],
  line: ['অফ স্ট্যাম্পের বাইরে', 'অফ স্ট্যাম্পে', 'মিডল-লেগ লাইনে', 'লেগ সাইডে', 'প্যাড বরাবর'],
  dot: ['ব্যাট ঠেকিয়ে দিলেন', 'বল ছেড়ে দিলেন', 'বোলারের দিকেই ফিরিয়ে দিলেন', 'শান্তভাবে ডিফেন্ড করলেন', 'বিটেন হলেন, কিন্তু রান নেই'],
  single: ['লেগ সাইডে ঠেলে সিঙ্গেল নিলেন', 'পয়েন্টে ঠেলে দ্রুত এক রান নিলেন', 'মিড-অফে খেলে এক রান নিলেন', 'গ্যাপে ঠেলে এক রান পেলেন'],
  two: ['গ্যাপে খেলে দারুণ দৌড়ে দুই রান নিলেন', 'মিড-অনের পাশ দিয়ে খেলে দুই রান আদায় করলেন', 'ফ্লিক করে দুই রান নিয়ে নিলেন'],
  three: ['ফিল্ডারের পাশ দিয়ে বল ছুটল, দৌড়ে তিন রান নিলেন!', 'দুর্দান্ত দৌড়ে তিন রান আদায় করলেন!'],
  four: [
    'ব্যাটের ফেস খুলে পয়েন্টের পাশ দিয়ে বল সীমানায় পাঠালেন',
    'কভারের ফাঁক দিয়ে দুর্দান্ত শটে বাউন্ডারি আদায় করলেন',
    'পুল করে বল পাঠিয়ে দিলেন সীমানার বাইরে',
    'নিখুঁত টাইমিংয়ে খেললেন, ফিল্ডার কিছুই করতে পারল না',
  ],
  six: [
    'লং-অনের ওপর দিয়ে বল পাঠালেন গ্যালারিতে!',
    'মিড-উইকেটের ওপর দিয়ে বিশাল ছক্কা হাঁকালেন!',
    'সোজা ব্যাটে বল পাঠালেন মাঠের বাইরে!',
    'ক্রিজ ছেড়ে এগিয়ে এসে আকাশে তুললেন বল!',
  ],
  runs: ['কয়েকটি রান আদায় করে নিলেন'],
} as const;

const EXTRA = {"en": {"dot": ["holds firm", "cannot find a gap", "keeps it down", "finds a fielder", "takes no risk", "is tied down", "plays it safely", "has no run available", "is kept quiet", "resets for the next ball"], "single": ["takes one quickly", "keeps the score moving", "finds a single", "collects one safely", "nudges for one", "takes the available run", "rotates the score", "runs one comfortably", "picks up one", "adds a useful single"], "two": ["collects a brace", "runs hard for two", "adds two more", "finds room for two", "comes back for two", "picks up a couple", "makes two count", "takes a useful pair", "keeps moving with two", "gets two safely"], "three": ["adds three", "runs three hard", "collects a triple", "takes three safely", "finds room for three", "three more to the total", "keeps the scoreboard moving with three", "excellent running for three", "makes it three", "gets a valuable three"], "four": ["finds the rope", "collects a boundary", "gets four in style", "adds four more", "sends it away for four", "makes the boundary count", "four runs for the batter", "a lovely boundary", "brings the crowd alive with four", "gets another four"], "six": ["clears the rope", "launches a maximum", "sends it soaring", "hits a huge six", "gets all six", "delivers a mighty blow", "finds the stands", "adds a maximum", "lights up the stadium", "produces a spectacular six"], "runs": ["adds to the score", "keeps things moving", "collects useful runs", "makes the delivery count", "takes the available runs", "advances the total", "gets more runs", "keeps the innings ticking", "adds valuable runs", "finds scoring room"], "wicket": ["A big breakthrough!", "The innings takes a twist.", "A crucial moment.", "The fielding side celebrates.", "Another wicket falls.", "Pressure increases.", "A new chapter in the innings.", "The crowd reacts!", "A costly loss.", "What a turning point!"]}, "bn": {"dot": ["রান পেলেন না", "ফাঁক খুঁজে পেলেন না", "বল ঠেকালেন", "ফিল্ডারের হাতে বল", "ঝুঁকি নিলেন না", "বোলারের জয় এই বলে", "রানের খাতা বন্ধ", "একটু শান্তি পেল বোলার", "বল গেল রান গেল না", "পরের বলের অপেক্ষা"], "single": ["দ্রুত এক রান", "স্কোরে এক যোগ", "সহজ এক রান", "নিরাপদে এক রান", "ঠেলে এক রান", "এক রান আদায়", "স্কোর সচল রাখলেন", "দৌড়ে এক রান", "একটি মূল্যবান রান", "এক রানেই সন্তুষ্ট"], "two": ["দুই রান আদায়", "চমৎকার দৌড়ে দুই", "আরও দুই রান", "গ্যাপে দুই রান", "ফিরে এলেন দ্বিতীয় রানে", "দুই রান পেলেন", "দুই রান কাজে লাগবে", "মূল্যবান দুই রান", "স্কোরে দুই যোগ", "নিরাপদ দুই রান"], "three": ["তিন রান যোগ", "দৌড়ে তিন রান", "দারুণ তিন রান", "নিরাপদে তিন রান", "তিন রানের সুযোগ", "স্কোরে আরও তিন", "তিন রান আদায়", "দুর্দান্ত দৌড়", "তিন রান পূর্ণ", "মূল্যবান তিন রান"], "four": ["সীমানা ছুঁল বল", "চার রান আদায়", "দারুণ বাউন্ডারি", "আরও চার রান", "বল ছুটল সীমানায়", "চারের আনন্দ", "ব্যাটে চার রান", "চমৎকার চার", "গ্যালারি মাতালেন", "চার রান উপহার"], "six": ["বিশাল ছক্কা", "সীমানা পার", "আকাশে উড়ল বল", "ছয় রান আদায়", "বল গ্যালারিতে", "ব্যাটে ঝড়", "দর্শকেরা উচ্ছ্বসিত", "আরও ছয় রান", "বল ফেরত আনতে হবে!", "বোলারের জন্য দুঃসংবাদ"], "runs": ["স্কোর বাড়ালেন", "রান আদায়", "মূল্যবান রান", "বল কাজে লাগালেন", "সুযোগের রান", "স্কোর এগোল", "আরও রান", "রানের চাকা সচল", "দরকারি রান", "রানের সুযোগ পেলেন"], "wicket": ["বড় সাফল্য!", "ম্যাচে নতুন মোড়।", "গুরুত্বপূর্ণ মুহূর্ত।", "ফিল্ডিং দলে আনন্দ।", "আরও একটি উইকেট।", "চাপ বাড়ল।", "নতুন ব্যাটারের অপেক্ষা।", "গ্যালারিতে উত্তেজনা!", "বড় ক্ষতি।", "ব্যাটারকে এবার বিশ্রাম নিতে হবে!"]}} as const;

const HEAD = {
  en: { dot: 'no run', single: '1 run', two: '2 runs', three: '3 runs', four: 'FOUR', six: 'SIX', runs: 'runs', wicket: 'WICKET', wide: 'wide', noball: 'no ball', bye: 'bye', legbye: 'leg bye' },
  bn: { dot: 'কোনো রান নেই', single: '১ রান', two: '২ রান', three: '৩ রান', four: 'চার', six: 'ছক্কা', runs: 'রান', wicket: 'উইকেট', wide: 'ওয়াইড', noball: 'নো বল', bye: 'বাই', legbye: 'লেগ বাই' },
} as const;

const BIG = {
  en: { dot: 'DOT BALL', single: '1 RUN', two: '2 RUNS', three: '3 RUNS', four: 'FOUR!', six: 'SIX!', runs: 'RUNS', wicket: 'WICKET!', wide: 'WIDE', noball: 'NO BALL', bye: 'BYE', legbye: 'LEG BYE' },
  bn: { dot: 'ডট বল', single: '১ রান', two: '২ রান', three: '৩ রান', four: 'চার!', six: 'ছক্কা!', runs: 'রান', wicket: 'উইকেট!', wide: 'ওয়াইড', noball: 'নো বল', bye: 'বাই', legbye: 'লেগ বাই' },
} as const;

// Stable illustrative telemetry: never alters recorded scorecard figures.
export function replayRandom(ball: ReplayBall, salt: number, matchId = '') {
  let h = 2166136261;
  for (const c of `${matchId}:${ball.inningsIndex}:${ball.ballInInnings}:${salt}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function deliveryDetail(ball: ReplayBall, match?: ReplayMatch) {
  const rnd = (n:number) => replayRandom(ball,n,match?.id);
  const clean = (v:string) => v.replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi,'').trim().toLowerCase();
  const team = match?.innings[1-ball.inningsIndex].team;
  const squad = Object.entries(match?.squads ?? {}).find(([k])=>clean(k)===clean(team||''))?.[1] ?? [];
  const fielders = squad.filter(n=>clean(n)!==clean(ball.bowler) && !clean(n).includes(clean(ball.bowler)) && !clean(ball.bowler).includes(clean(n)));
  const types = ['bowled','caught','lbw','caught & bowled','stumped'] as const;
  const dismissal = types[Math.floor(rnd(21)*types.length)];
  return { distance:90+Math.floor(rnd(31)*61), speed:140+Math.floor(rnd(41)*11), dismissal, fielder:fielders[Math.floor(rnd(51)*fielders.length)] };
}
export type ReplayCelebration = { title:string; name:string; stat:string; detailEn:string; detailBn:string; estimated?:boolean };
export function milestoneAt(ball:ReplayBall, balls:ReplayBall[], match:ReplayMatch): ReplayCelebration[] {
  const events:ReplayCelebration[]=[];
  const add=(title:string,name:string,stat:string,en:string,bn:string,estimated=ball.simulated)=>events.push({title,name,stat,detailEn:en,detailBn:bn,estimated});
  for(const n of [50,100]) if(ball.batterRuns>=n && ball.batterRuns-ball.runs<n) add(n===50?'HALF CENTURY':'CENTURY',ball.batter,`${ball.batterRuns} (${ball.batterBalls})`, `What an innings! ${ball.batter} reaches ${n} runs. Take a bow!`,`অসাধারণ ইনিংস! ${ball.batter} ${n} রান পূর্ণ করলেন। অভিনন্দন!`);
  if(ball.wicket){
    const prev=balls.filter(b=>b.inningsIndex===ball.inningsIndex && b.ballInInnings<=ball.ballInInnings && b.bowler===ball.bowler);
    const count=prev.filter(b=>b.wicket).length;
    if(count===3) add('3-WICKET HAUL',ball.bowler,'3 WICKETS',`${ball.bowler} claims three wickets in the innings!`,`তিন উইকেট! ${ball.bowler}-এর অসাধারণ বোলিং।`);
    const overCount=prev.filter(b=>b.wicket && b.overIndex===ball.overIndex).length;
    if(overCount>=3) add(overCount===3?'TRIPLE STRIKE':`${overCount} WICKETS IN ONE OVER`,ball.bowler,`${overCount} WICKETS IN ONE OVER`,`An extraordinary over from ${ball.bowler}!`,`এক ওভারে ${overCount} উইকেট! ব্যাটিং শিবিরে ভূমিকম্প!`);
    if(count===5) add('FIVE WICKET HAUL',ball.bowler,'5 WICKETS',`${ball.bowler} has five wickets! A brilliant bowling performance.`,`পাঁচ উইকেট! ${ball.bowler}-এর দুর্দান্ত বোলিং। অভিনন্দন!`);
    const last=prev.filter(b=>b.legal).slice(-3);
    if(ball.legal && last.length===3 && last.every(b=>b.wicket) && !prev.some(b=>!b.legal && b.ballInInnings>=last[0].ballInInnings)) add('HAT-TRICK',ball.bowler,'3 CONSECUTIVE WICKETS',`${ball.bowler} takes a hat-trick in this replay! Three in a row.`,`হ্যাটট্রিক! ${ball.bowler} পরপর তিন বলে তিন উইকেট!`);
  }
  return events;
}
export function chaseMessage(ball:ReplayBall,match:ReplayMatch,lang:CommentaryLang,limit:number) {
  if(ball.inningsIndex!==1)return '';
  const need=match.innings[0].total+1-ball.score, left=limit*6-ball.legalBalls;
  if(need<=0 || left<=0 || ball.wickets>=match.innings[1].wickets && ball.ballInInnings===match.innings[1].deliveries?.length)return '';
  if(left>12 && !/\bhvm\b/i.test(match.title||''))return '';
  if(left>12 && need>left*3)return '';
  return lang==='bn'?`শেষের উত্তেজনা! ${left} বলে দরকার ${need} রান। চাপ এখন তুঙ্গে!`:`Pressure is building! ${need} needed from ${left} balls. Every delivery matters!`;
}
export function commentaryFor(ball: ReplayBall, lang: CommentaryLang = 'en', match?: ReplayMatch, balls:ReplayBall[] = [], limit=match?.maxOvers ?? 0): BallCommentary {
  const tag = ballTag(ball);
  const seed = ball.inningsIndex * 997 + ball.ballInInnings * 131 + (lang === 'bn' ? 7 : 0);
  const bowler = ball.bowler;
  const batter = ball.batter.replace(/\*$/, '');
  const T = lang === 'bn' ? BN : EN;
  const bn = lang === 'bn';

  const lead = bn ? `${bowler}-এর বলে ${batter}` : `${bowler} to ${batter}`;
  const headline = tag === 'runs' ? `${ball.runs} ${HEAD[lang][tag]}` : HEAD[lang][tag];
  let big: string = BIG[lang][tag];
  const length = pick(T.length, seed, 1);
  const line = pick(T.line, seed, 2);
  const delivery = bn ? `${length} ডেলিভারি, ${line}` : `${length} delivery, ${line}`;

  let detail: string;
  switch (tag) {
    case 'wicket': {
      const figures = `${ball.batterRuns} (${ball.batterBalls})`;
      detail = bn
        ? `${batter} আউট! ${bowler} সাফল্য পেলেন, ${batter} ${figures} করে ফিরলেন। স্কোর ${ball.score}/${ball.wickets}।`
        : `${batter} is gone! ${bowler} strikes and ${batter} walks back for ${figures}. ${ball.score}/${ball.wickets}.`;
      break;
    }
    case 'wide':
      detail = bn ? `${bowler}-এর বল লেগ সাইডে চলে গেল, ওয়াইড। +${ball.extras ?? 1}` : `${bowler} strays down the leg side and it is called wide. +${ball.extras ?? 1}`;
      break;
    case 'noball':
      detail = bn ? `ওভারস্টেপ! নো বল, +${ball.extras ?? 1} রান।` : `Overstepped, it is a no ball. +${ball.extras ?? 1}`;
      break;
    case 'bye':
    case 'legbye':
      detail = bn
        ? `${delivery}, বল ব্যাট ছুঁয়ে যায়নি, ${ball.extras ?? 1} রান বাই/লেগ বাই হিসেবে যোগ হলো।`
        : `${delivery}, it beats everything and they steal ${ball.extras ?? 1} ${tag === 'bye' ? 'bye' : 'leg bye'}.`;
      break;
    default: {
      const pool = [...T[tag === 'runs' ? 'runs' : tag], ...EXTRA[lang][tag]]; const shot = pool[Math.floor(replayRandom(ball,3,match?.id)*pool.length)];
      detail = bn ? `${delivery} — ${batter} ${shot}` : `${delivery}, ${batter} ${shot}`;
    }
  }
  const tele = deliveryDetail(ball,match);
  if(tag==='six'){big+=` · ${tele.distance}m (SIM)`;detail+=bn?` সিমুলেটেড দূরত্ব ${tele.distance} মিটার!`:` Illustrative distance: ${tele.distance} metres!`;}
  if(tag==='wicket'){
    detail += ' '+pick(EXTRA[lang].wicket,seed,9);
    if(ball.simulated && !ball.commentary && !ball.runs && ball.legal){
      const d=tele.dismissal;
      const desc=bn ? (d==='bowled'?`বোল্ড! ${tele.speed} কিমি/ঘণ্টার বল, ব্যাটসম্যানের চোখের পলক পড়ার আগেই স্টাম্প উড়ে গেল!`:d==='caught & bowled'?`${bowler} নিজের বলেই ক্যাচ ধরলেন!`:d==='caught'?`${tele.fielder||'ফিল্ডার'} দুর্দান্ত ক্যাচ ধরলেন!`:d==='lbw'?'এলবিডব্লিউ!':'স্টাম্পিং!') : (d==='bowled'?`Bowled at ${tele.speed} km/h! Too quick to react.`:d==='caught & bowled'?`Caught and bowled by ${bowler}!`:d==='caught'?`Great catch by ${tele.fielder||'a fielder'}!`:d==='lbw'?'LBW!':'Stumped!');
      detail+=` [${bn?'সিমুলেটেড':'SIMULATED'}: ${desc}]`;
    }
  }
  if (ball.commentary) detail = ball.commentary + (tag==='six'?` · ${bn?'সিমুলেটেড দূরত্ব':'Illustrative distance'} ${tele.distance}m`:'');
  if(match){const m=milestoneAt(ball,balls,match); detail += m.map(e=>' '+(e.estimated?(bn?'[রিপ্লে] ':'[Replay] '):'')+(bn?e.detailBn:e.detailEn)).join(''); const chase=chaseMessage(ball,match,lang,limit);if(chase)detail+=' '+chase;}


  const badge: BallCommentary['badge'] = tag === 'wicket' ? 'W' : tag === 'six' ? '6' : tag === 'four' ? '4' : '';
  return { tag, badge, big, lead, headline, detail, speak: `${lead}. ${headline}. ${detail}` };
}
