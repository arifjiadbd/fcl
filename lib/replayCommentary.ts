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
  humor?: string;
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
// Each event type advances independently in chronological order, not render order.
function eventOrdinal(ball: ReplayBall, balls: ReplayBall[], tag: CommentaryTag): number {
  if (!balls.length) return Math.max(0, ball.ballInInnings - 1);
  return balls.filter(b => (b.inningsIndex < ball.inningsIndex || (b.inningsIndex === ball.inningsIndex && b.ballInInnings < ball.ballInInnings)) && ballTag(b) === tag).length;
}
const POOLS = {
 en: {
 dot: ['{bat} cannot add to the total. A tidy delivery from {bowl}.','Nothing doing on this ball; {bowl} keeps the scoreboard quiet.','A moment of restraint from {bat}. No run.','The bowler wins this exchange without conceding a run.','One delivery gone, the score stays put.','{bat} will have to wait for another scoring opportunity.','A valuable dot for the fielding side.','No movement on the scoreboard; the pressure nudges up.','A scoreless delivery; the total remains unchanged.','{bowl} gets through this delivery without damage.'],
 single: ['{bat} adds a useful single.','Just one, but it keeps the innings ticking.','The total moves forward by a run.','{bat} collects one from {bowl}.','A small contribution, one run closer to the next landmark.','One more in the bank for the batting side.','No fireworks needed here; a single does the job.','{bat} takes the available run.','Steady progress, one run added.','Every run counts, and here is another.'],
 two: ['{bat} picks up a couple.','Two more on the board, useful scoring.','A productive delivery for {bat}: two runs.','The batting side pockets a brace.','{bowl} concedes two this time.','Not a boundary, but a handy pair of runs.','The total advances by two.','{bat} keeps the innings moving with a couple.','A double helping for the batting side.','Two runs collected; the scoreboard keeps working.'],
 three: ['{bat} collects three, excellent value from the delivery.','Three more to the total.','A handy triple for the batting side.','{bowl} concedes three on this ball.','The scoreboard jumps by three.','{bat} makes this delivery count with three runs.','One short of a boundary, still a fine return.','Three runs in the bank.','A rare triple keeps things lively.','Three added; a busy moment for the scoreboard.'],
 four: ['Four! {bat} finds the boundary.','The rope has been reached; four more.','{bowl} has to absorb a boundary this time.','A handsome four from {bat}.','The batting side gets a welcome injection of four runs.','Boundary time! The total moves up in style.','{bat} brings the scoreboard to life with four.','A clean boundary adds four to the total.','Another delivery makes its way into the boundary column.','A lovely scoring moment for {bat}, worth four.'],
 six: ['That is a maximum from {bat}!','Six more! {bowl} has a delivery to forget.','{bat} sends the excitement into the stands.','A mighty hit, all six runs.','{bat} clears the boundary for six.','What a scoring blow! Six to the total.','The spectators have a souvenir to look out for.','{bat} lights up the replay with a maximum.','A maximum adds six to the total.','Six runs in one go; the batting side will love that.'],
 wicket: ['{bowl} breaks through! {bat} departs for {fig}.','End of the road for {bat}, dismissed for {fig}.','The fielding side has a reason to celebrate as {bat} falls for {fig}.','{bat} must make way for the next player after scoring {fig}.','A turning point: {bowl} removes {bat} for {fig}.','The batting plans need a rewrite; {bat} is out for {fig}.','{bowl} has the upper hand in this contest. {bat} exits for {fig}.','{bat} departs with a personal score of {fig}.','Another chapter closes as {bat} finishes on {fig}.','The wicket column moves again. {bat} is dismissed for {fig}.'],
 wide: ['A wide adds {ex} to the total.','{bowl} gives away {ex} in wides.','An extra delivery is required: {ex} wide runs.','The batting side receives {ex} in wides.','The umpire calls wide; {ex} added.','The total grows by {ex} without a legal ball. Wide.','{bowl} must try again after conceding {ex} wide runs.','Free runs for the batting side: {ex} in wides.','The score moves on through {ex} wide runs.','A little gift from the bowling side: {ex} wide runs.'],
 noball: ['No ball! {ex} extras added.','{bowl} concedes {ex} no-ball extras.','An illegal delivery costs {ex} extras.','The umpire signals no ball, {ex} extras.','The bowling side owes another delivery; {ex} extras.','{ex} extras arrive courtesy of a no ball.','The score receives {ex} no-ball extras.','No ball called; {ex} extras on the board.','A costly interruption for {bowl}: {ex} extras.','The delivery does not count as legal; {ex} no-ball extras.'],
 bye: ['{ex} runs in byes.','The total gains {ex} byes.','Extras help the batting side: {ex} byes.','{ex} byes added to the team score.','The batters collect {ex} byes.','A small boost of {ex} byes.','The extras column grows by {ex} byes.','No bat runs here; {ex} byes.','{ex} byes keep the score moving.','The team pockets {ex} byes.'],
 legbye: ['{ex} leg-byes added.','The total gains {ex} leg-byes.','Extras contribute {ex} leg-byes.','The batting side collects {ex} leg-byes.','A useful {ex} in leg-byes.','The score moves by {ex} leg-byes.','{ex} more in the leg-bye column.','The team receives {ex} leg-byes.','Leg-byes bring {ex} to the total.','{ex} leg-byes keep the innings ticking.'],
 runs: ['{bat} adds {r} runs.','A return of {r} from this delivery.','The total advances by {r}.','{bat} collects {r} more.','{r} runs for the batting side.','A productive ball worth {r}.','{bowl} concedes {r} off the bat.','{r} more in the scoring column.','The innings moves on by {r}.','{bat} makes the ball count: {r} runs.']
 },
 bn: {
 dot: ['{bowl}-এর এই বলে {bat} রানের দেখা পেলেন না।','স্কোর অপরিবর্তিত থাকল। একটি ডট বল।','এই দফায় বোলারের জয়, ব্যাটারের খাতা অপরিবর্তিত।','{bat}-এর জন্য অপেক্ষা আরও এক বল বাড়ল। রান নেই।','এই ডেলিভারিতে কোনো রান যোগ হয়নি।','দারুণ নিয়ন্ত্রণ! {bowl} কোনো রান দিলেন না।','একটি বল খরচ, অথচ স্কোরে কোনো পরিবর্তন নেই।','ব্যাটিং শিবিরকে একটু ধৈর্য ধরতে হবে। ডট বল।','{bat} এই সুযোগটি কাজে লাগাতে পারলেন না।','রান পেতে অপেক্ষা করতে হবে পরের বল পর্যন্ত।'],
 single: ['{bat} এক রান যোগ করে ইনিংস এগিয়ে নিলেন।','বড় শটের দরকার নেই, এক রানও কাজে লাগে।','স্কোরের ঝুলিতে আরও একটি রান।','{bowl}-এর বলে এক রান পেলেন {bat}।','ছোট ছোট রানেই বড় ইনিংসের ভিত্তি তৈরি হয়। আরও এক।','এক রান নিয়ে হিসাবের খাতা সচল রাখলেন {bat}।','বাউন্ডারি না হোক, খালি হাতে ফিরলেন না। এক রান।','ব্যাটিং দলের সংগ্রহ এক ধাপ এগোল।','একটি মূল্যবান রান, বিশেষ করে চাপের ম্যাচে।','{bat} এই বল থেকে এক রান তুলে নিলেন।'],
 two: ['{bat} দুই রান আদায় করলেন।','স্কোরবোর্ডে এবার দুইয়ের লাফ।','চার না হলেও দুই রান মন্দ কী!','{bowl}-এর এই বলে ব্যাটিং দলের প্রাপ্তি দুই।','রানের ঝুলিতে একসঙ্গে দুটি যোগ হলো।','{bat} দুই রান নিয়ে ইনিংস সচল রাখলেন।','এই ডেলিভারি থেকে বেশ কার্যকর দুই রান।','দুই রান, ব্যাটিং দলের জন্য ছোট্ট স্বস্তি।','এক নয়, দুই! স্কোর আরও এগিয়ে গেল।','রানের হিসাবের খাতায় আরও দুই জমা।'],
 three: ['{bat} তিন রান তুলে নিলেন, বেশ কার্যকর বল।','স্কোরে একসঙ্গে তিন যোগ হলো।','চারের চেয়ে এক কম, তবু দারুণ প্রাপ্তি!','{bowl}-এর এই ডেলিভারিতে তিন রান।','ব্যাটিং শিবিরের ঝুলিতে আরও তিন।','{bat} বলটির ভালো ব্যবহার করলেন, তিন রান।','তিন রান! স্কোরবোর্ডের আজ বেশ ব্যস্ততা।','ইনিংসকে তিন ধাপ এগিয়ে দিলেন {bat}।','বাউন্ডারি ছাড়াও রান তোলার দারুণ উদাহরণ, তিন।','এই বলে তিন রান পেয়ে ব্যাটিং দলের মুখে হাসি।'],
 four: ['চার! {bat}-এর ব্যাটে বাউন্ডারির আনন্দ।','সীমানা পেরোল বল, স্কোরে চার যোগ।','{bowl}-এর জন্য ব্যয়বহুল ডেলিভারি, চার রান।','বাউন্ডারি! ব্যাটিং শিবিরে নতুন উদ্দীপনা।','{bat} চার রান নিয়ে দর্শকদের আনন্দ দিলেন।','স্কোরবোর্ডকে এবার একটু বেশি কাজ করতে হলো, চার!','বল সীমানা ছুঁয়েছে, চার রান যোগ হলো।','এক বলেই চার, ইনিংসের জন্য দারুণ প্রাপ্তি।','{bat}-এর সংগ্রহে আরও একটি বাউন্ডারি।','রানের গতি বাড়ল, চার রান যোগ হলো।'],
 six: ['বিশাল ছক্কা! {bat} গ্যালারি মাতালেন।','ছয়! {bowl}-এর জন্য এই বলটি ভুলে যাওয়াই ভালো।','দুর্দান্ত শটে ছয় রান তুলে নিলেন।','এক বলেই ছয়, কী দুর্দান্ত প্রাপ্তি!','{bat}-এর ব্যাটে আজ যেন আতশবাজি। ছক্কা!','গ্যালারির দর্শকদের জন্য উপহার, ছয় রান।','সীমানার দড়িকে কোনো গুরুত্বই দিলেন না {bat}।','সীমানা পেরিয়ে ছয় রান।','ব্যাটিং শিবিরে উৎসব, স্কোরে আরও ছয়।','{bat} ছয় রান তুলে এই মুহূর্তটি স্মরণীয় করলেন।'],
 wicket: ['{bowl} পেলেন গুরুত্বপূর্ণ উইকেট! {bat} ফিরছেন {fig} করে।','শেষ হলো {bat}-এর ইনিংস, সংগ্রহ {fig}।','ব্যাটিং শিবিরে ধাক্কা! {bat}-এর বিদায় {fig} রানে।','{bat}-এর ইনিংস শেষ। সংগ্রহ {fig}।','ম্যাচে নতুন মোড়, {bowl}-এর বলে {bat} আউট। করেছেন {fig}।','পরবর্তী ব্যাটারের প্রস্তুতির সময়! {bat} ফিরলেন {fig} করে।','{bowl} এই লড়াইয়ে এগিয়ে গেলেন। {bat}-এর ইনিংস থামল {fig}-এ।','ব্যাটিং পরিকল্পনা এবার নতুন করে সাজাতে হবে, {bat} আউট {fig} করে।','গ্যালারিতে উত্তেজনা! {bat}-এর বিদায়ী স্কোর {fig}।','উইকেটের খাতায় নতুন দাগ, {bat} থামলেন {fig}-এ।'],
 wide: ['ওয়াইড! অতিরিক্ত {ex} রান।','{bowl}-এর বলে ওয়াইড, স্কোরে {ex} যোগ।','ব্যাটিং দলের জন্য বিনা পরিশ্রমে {ex} ওয়াইড রান।','আম্পায়ারের সংকেত, ওয়াইডে {ex}।','বলটি আবার করতে হবে, ওয়াইডে {ex} রান।','বোলিং শিবিরের ছোট্ট উপহার, {ex} ওয়াইড।','বৈধ বল না বাড়লেও স্কোর বাড়ল {ex}, ওয়াইড।','ওয়াইডের খাতায় আরও {ex}।','{bowl} এই বলে দিলেন {ex} ওয়াইড রান।','স্কোরবোর্ডে বিনামূল্যের {ex} রান, ওয়াইড!'],
 noball: ['নো বল! অতিরিক্ত {ex} রান।','আম্পায়ারের সংকেত নো বল, {ex} অতিরিক্ত।','{bowl}-এর এই বল বৈধ নয়, {ex} অতিরিক্ত।','আরেকটি বল করতে হবে, নো বলে {ex} অতিরিক্ত।','ব্যাটিং দলের ঝুলিতে {ex} নো বল অতিরিক্ত।','নো বলের কারণে স্কোরে {ex} অতিরিক্ত যোগ।','বোলিং দলের জন্য ব্যয়বহুল ভুল, {ex} অতিরিক্ত।','বৈধ বলের হিসাব বাড়ল না, নো বলে {ex} অতিরিক্ত।','অতিরিক্ত রানের খাতায় {ex}, নো বল।','{ex} অতিরিক্ত রান পেল ব্যাটিং দল, নো বলের সৌজন্যে।'],
 bye: ['বাই থেকে {ex} রান।','স্কোরে {ex} বাই যোগ হলো।','অতিরিক্তের খাতায় {ex} বাই।','ব্যাটিং দলের সংগ্রহ বাড়ল {ex} বাইয়ে।','ব্যাটের রান নয়, {ex} বাই।','{ex} বাই নিয়ে ইনিংস এগোল।','বাইয়ের সৌজন্যে আরও {ex}।','দলের জন্য কাজে লাগল {ex} বাই।','{ex} বাই পেল ব্যাটিং দল।','স্কোরের ঝুলিতে {ex} বাই জমা।'],
 legbye: ['লেগ বাই থেকে {ex} রান।','স্কোরে {ex} লেগ বাই যোগ।','অতিরিক্তের খাতায় {ex} লেগ বাই।','ব্যাটিং দল পেল {ex} লেগ বাই।','লেগ বাইয়ের সৌজন্যে আরও {ex}।','{ex} লেগ বাই নিয়ে স্কোর এগোল।','দলের সংগ্রহে {ex} লেগ বাই।','ব্যাটের রান নয়, {ex} লেগ বাই।','লেগ বাই থেকে মূল্যবান {ex} রান।','স্কোরের ঝুলিতে {ex} লেগ বাই জমা।'],
 runs: ['{bat} {r} রান যোগ করলেন।','এই বলে প্রাপ্তি {r} রান।','স্কোর এগোল আরও {r} রান।','{bat}-এর সংগ্রহে আরও {r}।','ব্যাটিং দলের ঝুলিতে {r} রান।','{r} রান তুলে বলটি কাজে লাগালেন {bat}।','{bowl}-এর বলে ব্যাট থেকে {r} রান।','রানের খাতায় আরও {r} জমা।','ইনিংস এগিয়ে গেল {r} রান।','{bat} এই ডেলিভারি থেকে পেলেন {r} রান।']
 }
} satisfies Record<CommentaryLang, Record<CommentaryTag, string[]>>;

export function chaseMessage(ball:ReplayBall,match:ReplayMatch,lang:CommentaryLang,limit:number) {
  if(ball.inningsIndex!==1)return '';
  const need=match.innings[0].total+1-ball.score, left=limit*6-ball.legalBalls;
  if(need<=0 || left<=0 || ball.wickets>=match.innings[1].wickets && ball.ballInInnings===match.innings[1].deliveries?.length)return '';
  if(left>12 && !/\bhvm\b/i.test(match.title||''))return '';
  if(left>12 && need>left*3)return '';
  const bn=[`জয়ের সমীকরণ ${left} বলে ${need}।`,`${need} রান চাই, হাতে ${left} বল। এখন প্রতিটি বল গুরুত্বপূর্ণ।`,`শেষের লড়াই জমছে। ${left} বলে দরকার ${need}।`,`হিসাবটা স্পষ্ট: ${need} রান, ${left} বল।`,`চাপের এই মুহূর্তে ${left} বলে ${need} রান তুলতে হবে।`,`দর্শকদের চোখ এখন সমীকরণে—${need} রান, ${left} বল।`,`আর ${left} বলের সুযোগ, জয়ের জন্য ${need} রান।`,`ম্যাচের অঙ্ক বদলেছে: ${left} বলে ${need}।`,`সময় কমছে, বাকি ${left} বলে চাই ${need}।`,`জয়ের পথ এখনও খোলা, ${left} বলে ${need} রান দরকার।`];
  const en=[`${need} needed from ${left} balls.`, `The equation is ${need} runs, ${left} deliveries.`, `Every ball matters now: ${need} from ${left}.`, `The chase tightens, ${need} required off ${left}.`, `The batting side has ${left} balls to find ${need}.`, `All eyes on the equation: ${need} off ${left}.`, `The target is within the contest: ${need} from ${left}.`, `The clock is ticking, ${need} needed in ${left} balls.`, `The new equation reads ${need} from ${left}.`, `There are ${left} balls left to collect ${need}.`];
  return (lang==='bn'?bn:en)[(ball.ballInInnings-1)%10];
}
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

const HUMOR = {
 en: {dot:['The scoreboard is taking a coffee break!','No entry in the run ledger today!','The scoreboard can keep its eyes closed for this one.'],single:['One coin in the run bank; no loose change wasted!','No express delivery needed, a single will do.'],two:['A double serving, please!','Two runs, and no need for a receipt!'],three:['Three on the menu; the boundary can wait!','The scoreboard is getting a workout!'],four:['The boundary rope deserves a day off!','Four runs, no discount at the boundary today!','That ball has a one-way ticket to the rope.'],six:['Someone check whether the ball has a return ticket!','Do we need a search committee for that ball?','The ball might need its own boarding pass!','The boundary rope has become decorative!'],wicket:['The pavilion has a new visitor!','Time for the next batter to clock in!','The batting plan needs a software update!','The wicket column is working overtime!'],wide:['A free gift, no wrapping required!'],noball:['The bowling side owes a replacement delivery!'],bye:['The extras account is open for business!'],legbye:['The pads have joined the scoring department!'],runs:['The scoreboard is earning its salary today!']},
 bn: {dot:['স্কোরবোর্ড আপাতত চা-বিরতিতে!','রানের বাজারে এই বলে কোনো লেনদেন হলো না!','স্কোরবোর্ডের ঘুম ভাঙাতে পরের বলের অপেক্ষা!'],single:['রানের ব্যাংকে এক টাকা জমা, সঞ্চয়ই শক্তি!','এক রানও কিন্তু বিনা সুদে ফেরত দেওয়ার নয়!'],two:['একটা কিনলে আরেকটা ফ্রি নয়, দুটোই কষ্টের রান!','রানের দোকানে এবার ডাবল অর্ডার!'],three:['চারের দোকান বন্ধ থাকলেও তিনের দোকান খোলা!','স্কোরবোর্ডের আজ বেশ ব্যস্ততা!'],four:['সীমানার দড়ি আজ ছুটির আবেদন করতে পারে!','চার রান, বাউন্ডারিতে কোনো ডিসকাউন্ট নেই!','বলটা যেন সীমানার ঠিকানাই মুখস্থ করে এসেছে!'],six:['বলটার ফেরার টিকিট কাটা আছে তো?','বল খুঁজতে আলাদা কমিটি লাগবে নাকি!','বলটা মনে হয় পাসপোর্ট নিয়েই মাঠে এসেছিল!','সীমানার দড়ি আজ শুধু সাজসজ্জার জন্য!'],wicket:['ড্রেসিংরুমে চায়ের কাপটা প্রস্তুত রাখুন!','পরের ব্যাটারের ডিউটি শুরু হয়ে গেল!','ব্যাটিং পরিকল্পনায় এবার সফটওয়্যার আপডেট লাগবে!','উইকেটের খাতা আজ ওভারটাইম করছে!'],wide:['বিনা মূল্যে রান, সঙ্গে আরেকটা বলও ফ্রি!'],noball:['এই ডেলিভারির বদলি ডেলিভারি লাগবে!'],bye:['অতিরিক্ত রানের দোকান খোলা আছে!'],legbye:['প্যাডও আজ স্কোরিং বিভাগে চাকরি নিয়েছে!'],runs:['স্কোরবোর্ড আজ বেতনের পুরো কাজটাই করছে!']}
} satisfies Record<CommentaryLang,Record<CommentaryTag,string[]>>;

export function commentaryFor(ball: ReplayBall, lang: CommentaryLang = 'en', match?: ReplayMatch, balls:ReplayBall[] = [], limit=match?.maxOvers ?? 0): BallCommentary {
  const tag=ballTag(ball), bn=lang==='bn', batter=ball.batter.replace(/\*$/,''), bowler=ball.bowler;
  const ordinal=eventOrdinal(ball,balls,tag), pool=POOLS[lang][tag];
  const values:Record<string,string>={bat:batter,bowl:bowler,fig:`${ball.batterRuns} (${ball.batterBalls})`,ex:String(ball.extras??1),r:String(ball.runs)};
  let detail=pool[ordinal%pool.length].replace(/\{(\w+)\}/g,(_,key:string)=>values[key]??'');
  const lead=bn?`${bowler}-এর বলে ${batter}`:`${bowler} to ${batter}`;
  const headline=tag==='runs'?`${ball.runs} ${HEAD[lang][tag]}`:HEAD[lang][tag];
  let big:string=BIG[lang][tag];
  const tele=deliveryDetail(ball,match);
  const T=bn?BN:EN;
  // Descriptive shot/line is illustrative, and only added for reconstructed balls.
  if(ball.simulated && !ball.commentary && !ball.extras && ['dot','single','two','three','four','six','runs'].includes(tag)){
    const shotPool=T[tag as 'dot'|'single'|'two'|'three'|'four'|'six'|'runs'];
    const shot=shotPool[ordinal%shotPool.length];
    const length=T.length[ordinal%T.length.length];
    const line=T.line[(ordinal+Math.floor(ordinal/T.length.length))%T.line.length];
    detail=bn?`${length} ডেলিভারি, ${line}। ${batter} ${shot}। ${detail}`:`${length[0].toUpperCase()+length.slice(1)} delivery, ${line}. ${batter} ${shot}. ${detail}`;
    detail=detail.replace(/[!?।.]([।.])/g,m=>m[0]);
  }
  const jokes=HUMOR[lang][tag];
  const humor=!ball.commentary && (ordinal%3===1 || ((tag==='six'||tag==='wicket') && ordinal%3===0)) ? jokes[Math.floor(ordinal/3)%jokes.length] : undefined;
  if(ball.commentary) detail=ball.commentary;
  if(tag==='six' && !ball.commentary){
    big+=` · ${tele.distance}m`;
    const distance=bn?[`দূরত্ব প্রায় ${tele.distance} মিটার।`,`রিপ্লের হিসাবে ${tele.distance} মিটার দূরে বল।`,`আনুমানিক ${tele.distance} মিটারের উড়ান!`]:[`An estimated ${tele.distance} metres.`,`The virtual replay puts it at ${tele.distance} metres.`,`A projected flight of ${tele.distance} metres.`];
    detail+=' '+distance[ordinal%3];
  }
  if(tag==='wicket' && ball.simulated && !ball.commentary && !ball.runs && ball.legal){
    const d=tele.dismissal;
    const desc=bn?(d==='bowled'?`প্রায় ${tele.speed} কিমি/ঘণ্টার গতির বলে স্টাম্প উড়ল!`:d==='caught & bowled'?`${bowler} নিজের বলেই ক্যাচটি নিলেন।`:d==='caught'?`${tele.fielder||'একজন ফিল্ডার'} ক্যাচটি তালুবন্দি করলেন।`:d==='lbw'?'এলবিডব্লিউর ফাঁদে পড়লেন।':'স্টাম্পিংয়ে শেষ হলো লড়াই।'):(d==='bowled'?`The stumps fly at an estimated ${tele.speed} km/h!`:d==='caught & bowled'?`${bowler} holds a return catch.`:d==='caught'?`${tele.fielder||'A fielder'} holds the catch.`:d==='lbw'?'Trapped LBW.':'Stumped!');
    detail+=' '+desc;
  }
  if(tag==='wicket'&&!ball.commentary) detail+=bn?` দলীয় স্কোর ${ball.score}/${ball.wickets}।`:` The score is ${ball.score}/${ball.wickets}.`;
  if(ball.runs>0 && ['wide','noball','wicket'].includes(tag) && !ball.commentary) detail+=bn?` ব্যাট থেকে ${ball.runs} রানও যোগ হয়েছে।`:` ${ball.runs} runs off the bat also count.`;
  if(match){const m=milestoneAt(ball,balls,match); detail+=m.map(e=>' '+(bn?e.detailBn:e.detailEn)).join(''); const chase=chaseMessage(ball,match,lang,limit);if(chase && (ball.legal || ball.wicket))detail+=' '+chase;}
  const badge:BallCommentary['badge']=tag==='wicket'?'W':tag==='six'?'6':tag==='four'?'4':'';
  return {tag,badge,big,lead,headline,detail,humor,speak:[lead,headline,detail,humor].filter(Boolean).join(". ")};
}
