import type { ReplayBall, ReplayMatch } from './matchReplay';
import { stripDiacritics } from './nameNormalize';
import { inningsLeadTrail, isTestMatch, oppositionTeamOf, powerplayAt } from './matchReplay';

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
  telemetry?: string;
  verdict?: string;
  verdictTitle?: string;
  verdictTone?: "good" | "support" | "funny";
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
function isSamePlayerName(a?: string, b?: string): boolean {
  const norm = (v?: string) =>
    stripDiacritics(String(v || ''))
      .replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi, '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const tx = x.split(' ').filter(Boolean);
  const ty = y.split(' ').filter(Boolean);
  const [small, big] = tx.length <= ty.length ? [tx, ty] : [ty, tx];
  if (small.length >= 2 && small.every(t => big.includes(t))) return true;
  return false;
}

export function deliveryDetail(ball: ReplayBall, match?: ReplayMatch) {
  const rnd = (n:number) => replayRandom(ball,n,match?.id);
  const clean = (v:string) => stripDiacritics(v).replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi,'').trim().toLowerCase();
  const team = match ? oppositionTeamOf(match, ball.inningsIndex) : undefined;
  const squad = Object.entries(match?.squads ?? {}).find(([k])=>clean(k)===clean(team||''))?.[1] ?? [];
  const fielders = squad.filter(n => !isSamePlayerName(n, ball.bowler) && !isSamePlayerName(n, ball.batter));
  const types = ['bowled','caught','caught','caught','lbw','caught & bowled','stumped','runout'] as const;
  const dismissal = types[Math.floor(rnd(21)*types.length)];
  const rawFielder = fielders.length ? fielders[Math.floor(rnd(51)*fielders.length)] : undefined;
  const fielder = rawFielder ? rawFielder.replace(/\s*\((?:c|vc|wk|c\/wk)\)/gi, '').trim() : undefined;
  return { distance:90+Math.floor(rnd(31)*61), speed:140+Math.floor(rnd(41)*11), dismissal, fielder };
}
export type ReplayCelebration = { title:string; name:string; stat:string; detailEn:string; detailBn:string; estimated?:boolean };
export function milestoneAt(ball:ReplayBall, balls:ReplayBall[], match:ReplayMatch): ReplayCelebration[] {
  const events:ReplayCelebration[]=[];
  const add=(title:string,name:string,stat:string,en:string,bn:string,estimated=ball.simulated)=>events.push({title,name,stat,detailEn:en,detailBn:bn,estimated});
  for(const n of [50,100]) if(ball.batterRuns>=n && ball.batterRuns-(ball.creditedRuns??ball.runs)<n) add(n===50?'HALF CENTURY':'CENTURY',ball.batter,`${ball.batterRuns} (${ball.batterBalls})`, `What an innings! ${ball.batter} reaches ${n} runs. Take a bow!`,`অসাধারণ ইনিংস! ${ball.batter} ${n} রান পূর্ণ করলেন। অভিনন্দন!`);
  if(ball.wicket){
    const prev=balls.filter(b=>b.inningsIndex===ball.inningsIndex && b.ballInInnings<=ball.ballInInnings && b.bowler===ball.bowler);
    const count=prev.filter(b=>b.wicket).length;
    if(count===3) add('3-WICKET HAUL',ball.bowler,'3 WICKETS',`${ball.bowler} claims three wickets in the innings!`,`তিন উইকেট! ${ball.bowler}-এর অসাধারণ বোলিং।`);
    const overCount=prev.filter(b=>b.wicket && b.overIndex===ball.overIndex).length;
    if(overCount>=3) add(overCount===3?'TRIPLE STRIKE':`${overCount} WICKETS IN ONE OVER`,ball.bowler,`${overCount} WICKETS IN ONE OVER`,`An extraordinary over from ${ball.bowler}!`,`এক ওভারে ${overCount} উইকেট! ব্যাটিং শিবিরে ভূমিকম্প!`);
    if(count===5) add('FIVE WICKET HAUL',ball.bowler,'5 WICKETS',`${ball.bowler} has five wickets! A brilliant bowling performance.`,`পাঁচ উইকেট! ${ball.bowler}-এর দুর্দান্ত বোলিং। অভিনন্দন!`);

    const innFigs = match.innings[ball.inningsIndex]?.bowlingFigures ?? [];
    const bowlerFigs = innFigs.filter(f => f.name.trim().toLowerCase() === ball.bowler.trim().toLowerCase());
    const hasHatTrickTag = bowlerFigs.some(f => (f as { hatTrick?: boolean }).hatTrick || /\b(?:h|hat[\s-]*trick)\b/i.test(f.remark || ''));
    const totalInningsWickets = balls.filter(b => b.inningsIndex === ball.inningsIndex && b.bowler === ball.bowler && b.wicket).length;
    const last=prev.filter(b=>b.legal).slice(-3);
    const consecutiveThree = ball.legal && last.length===3 && last.every(b=>b.wicket) && !prev.some(b=>!b.legal && b.ballInInnings>=last[0].ballInInnings);

    if (hasHatTrickTag) {
      if (totalInningsWickets >= 3) {
        if (count === 3) add('HAT-TRICK', ball.bowler, '3 CONSECUTIVE WICKETS', `Hat-trick! ${ball.bowler} claims three consecutive wickets in this match!`, `হ্যাটট্রিক! ${ball.bowler} এই ম্যাচেই টানা তিন বলে তিন উইকেট পূর্ণ করলেন!`);
      } else if (totalInningsWickets > 0 && count === totalInningsWickets) {
        add('CROSS-MATCH HAT-TRICK', ball.bowler, '3 CONSECUTIVE BALLS (2 MATCHES)', `Historic Hat-trick! ${ball.bowler} completes a cross-match hat-trick carrying over from the previous match!`, `ঐতিহাসিক হ্যাটট্রিক! ${ball.bowler} আগের ম্যাচের ধারাবাহিকতায় দুই ম্যাচ মিলিয়ে হ্যাটট্রিক পূর্ণ করলেন!`);
      }
    } else if (consecutiveThree) {
      add('HAT-TRICK',ball.bowler,'3 CONSECUTIVE WICKETS',`${ball.bowler} takes a hat-trick in this replay! Three in a row.`,`হ্যাটট্রিক! ${ball.bowler} পরপর তিন বলে তিন উইকেট!`);
    }
  }
  if (ball.legal && ball.ballInOver === 6) {
    const overBalls = balls.filter(b => b.inningsIndex === ball.inningsIndex && b.overIndex === ball.overIndex && b.ballInInnings <= ball.ballInInnings);
    const overRuns = overBalls.reduce((s, b) => s + b.teamRuns, 0);
    const overWkts = overBalls.filter(b => b.wicket).length;
    if (overBalls.filter(b => b.legal).length === 6 && overRuns === 0) {
      add(
        overWkts > 0 ? 'WICKET MAIDEN' : 'MAIDEN OVER',
        ball.bowler,
        `1.0 - 1 - 0 - ${overWkts}`,
        `Brilliant discipline! ${ball.bowler} bowls a ${overWkts > 0 ? 'wicket maiden' : 'maiden over'} without conceding a single run!`,
        `দুর্দান্ত নিয়ন্ত্রণ! ${ball.bowler} কোনো রান না দিয়েই ${overWkts > 0 ? 'উইকেট মেডেন' : 'মেডেন ওভার'} পূর্ণ করলেন!`
      );
    }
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
  const lt = inningsLeadTrail(match, ball.inningsIndex, ball.score);
  if (!lt.isChase || lt.target === null) return '';
  const maxBalls = isTestMatch(match)
    ? (match.maxDays || 5) * (match.oversPerDay || 20) * 6 - match.innings.slice(0, ball.inningsIndex).reduce((s, i) => { const [o, b = 0] = i.overs.split('.').map(Number); return s + (o || 0) * 6 + (b || 0); }, 0)
    : limit * 6;
  const need = lt.target - ball.score, left = maxBalls - ball.legalBalls;
  const curInn = match.innings[ball.inningsIndex];
  if (need <= 0 || left <= 0 || (curInn && ball.wickets >= curInn.wickets && ball.ballInInnings === curInn.deliveries?.length)) return '';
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

const SLEDGE = {"dot": [["ব্যাটসম্যান সাহেব, এটা টি-টোয়েন্টি ম্যাচ। পাঁচ দিনের টেস্ট ম্যাচ নয়!", "স্কোরবোর্ড অপারেটর ভাবছেন, আজ কি তাঁর ছুটি ঘোষণা করা হয়েছে?", "ব্যাট ব্যবহারের নিয়মটা মনে হয় ভুলে গেছেন!", "এতক্ষণ বল দেখছেন, মনে হচ্ছে বলের ব্র্যান্ড যাচাই করছেন!", "এই ধৈর্য দেখে টেস্ট ক্রিকেট বোর্ড নিশ্চয়ই যোগাযোগ করবে!"], ["This is a short-format match, not a five-day Test!", "The scoreboard operator is wondering if today is a holiday.", "Perhaps the bat came without instructions!", "Inspecting the brand of the ball, are we?", "The Test selectors will appreciate that patience!"]], "six": [["বোলার সাহেব, পরের বলটা করার আগে গুগল ম্যাপে আগের বলটার লোকেশন দেখে আসুন!", "এই ছক্কার পর বোলারের উচিত ব্যাটসম্যানের বিরুদ্ধে বল পাচারের মামলা করা!", "ব্যাটসম্যান কি ক্রিকেট খেলতে এসেছেন, নাকি মহাকাশ গবেষণার দায়িত্ব পেয়েছেন?", "বলটা এত দূরে গেছে যে ফেরত আসার সময় হয়তো পাসপোর্ট লাগবে!", "ক্যাপ্টেন ফিল্ডিং পরিবর্তন করবেন কীভাবে? স্টেডিয়ামের বাইরে তো ফিল্ডার রাখা যায় না!"], ["Bowler, check Google Maps before delivering the next ball!", "The bowler might file a missing-ball report!", "Cricket or a space research mission?", "That ball may need a passport to return!", "How can the captain set a field outside the stadium?"]], "four": [["ফিল্ডাররা মনে হয় আজ ম্যাচ দেখতে ফ্রি টিকিট পেয়েছেন!", "বল বাউন্ডারিতে পৌঁছে গেল, ফিল্ডার এখনো সিদ্ধান্ত নিচ্ছেন দৌড়াবেন কি না!", "এত বড় গ্যাপ! ব্যাটসম্যানের জন্য বিশেষ অফার চলছে।", "বোলারের পরিকল্পনা সুন্দর ছিল, শুধু ব্যাটসম্যানকে জানাতে ভুলে গেছেন!", "বাউন্ডারির সঙ্গে মাসিক চুক্তি আছে মনে হচ্ছে!"], ["The fielders seem to have free spectator tickets!", "The ball has arrived while the fielder is deciding whether to run!", "That gap looks like a special offer for the batter.", "Lovely plan; somebody forgot to inform the batter!", "Is there a monthly subscription to the boundary?"]], "wicket": [["পরিচয় শেষ হওয়ার আগেই বিদায় অনুষ্ঠান!", "আজ ব্যাটিংয়ের হাজিরা দিয়ে গেলেন!", "ড্রেসিংরুম থেকে আসতে ব্যাটিংয়ের চেয়েও বেশি সময় লাগল মনে হয়!", "বোলার সাহেবের আজ ফেরত পাঠানোর বিশেষ ব্যবস্থা আছে!", "এই রিপ্লে রাতে না দেখাই ভালো, ঘুম নষ্ট হতে পারে!"], ["The farewell arrived rather quickly!", "Attendance marked; back to the pavilion!", "That walk to the middle felt longer than the innings!", "The bowler is running a very efficient return service!", "Perhaps avoid watching this replay before bedtime!"]], "single": [["এক রান নিয়ে দায়িত্বটা সঙ্গীর ঘাড়ে তুলে দিলেন!", "স্কোরবোর্ডে অবশেষে একটা নোটিফিকেশন!", "এক রানও আজ মূল্যবান সম্পত্তি!", "ব্যাটসম্যান আজ খুচরা রান সংগ্রহে ব্যস্ত!", "বাউন্ডারির দোকান বন্ধ, খুচরা বিক্রি চলছে!"], ["One run and the responsibility is handed over!", "Finally, a notification for the scoreboard!", "Even one run is valuable property today!", "Collecting small change in the run bank!", "The boundary shop is closed; singles are on sale!"]], "two": [["একটির সঙ্গে আরেকটি ফ্রি!", "দুই রান, ফিল্ডিং দলের জন্য ডাবল বিল!", "ব্যাটসম্যানের আজ দুইয়ের নামতা চলছে!", "দুই রান নিয়ে হিসাবটা একটু সুন্দর করলেন!", "স্কোরবোর্ডে ডাবল এন্ট্রি!"], ["Buy one, get one free!", "A double bill for the fielding side!", "The batter is practising the two-times table!", "Two runs make the accounts look better!", "Double entry in the scoreboard ledger!"]], "three": [["চার হতে এক রান কম, ডিসকাউন্ট চলছে!", "তিন রান, আজ দৌড়ের পরীক্ষা!", "স্কোরবোর্ডে তিনের বিশেষ অফার!", "ব্যাটসম্যানের রান সংগ্রহে ট্রিপল প্যাকেজ!", "বাউন্ডারি না হলেও তিন রান মন্দ ব্যবসা নয়!"], ["One short of four; a boundary discount!", "Three runs, a fitness test included!", "A special triple offer on the scoreboard!", "A triple package for the batting side!", "Not a boundary, but decent business!"]], "wide": [["স্টাম্পের ঠিকানা ভুল হয়ে গেল!", "বলটা অন্য রাস্তায় চলে গেল!", "ব্যাটসম্যানকে ছাড়াই স্কোরবোর্ড কাজ করছে!", "বোলারের আজ ফ্রি ডেলিভারি অফার!", "আম্পায়ারের হাতের ব্যায়াম হয়ে গেল!"], ["Wrong address for the stumps!", "The ball took the scenic route!", "The scoreboard works without the batter!", "Free delivery offer from the bowler!", "A little arm exercise for the umpire!"]], "noball": [["বোলারের পা আজ নিয়মের বাইরে!", "এক্সট্রার দোকান খুলে গেল!", "বিনা আমন্ত্রণে উপহার চলে এল!", "ক্রিজের দাগের সঙ্গে একটু ভুল বোঝাবুঝি!", "ব্যাটিং দলের জন্য বোনাস!"], ["The bowler’s foot has crossed the terms and conditions!", "The extras shop is open!", "An unsolicited gift arrives!", "A misunderstanding with the crease!", "Bonus points for the batting side!"]], "bye": [["ব্যাটের সহযোগিতা ছাড়াই রান!", "স্কোরবোর্ড নিজেই ব্যবসা করছে!", "ব্যাট আজ ছুটিতে, রান কিন্তু কাজে!", "এক্সট্রার খাতায় নতুন জমা!", "ব্যাটসম্যানের ব্যাটের আজ কোনো কমিশন নেই!"], ["Runs without assistance from the bat!", "The scoreboard is doing its own business!", "The bat is on leave, the runs are not!", "A new deposit in the extras account!", "No commission for the bat on that one!"]], "legbye": [["ব্যাট নয়, প্যাডের অবদান!", "প্যাড আজ রান সংগ্রহের দায়িত্ব নিল!", "স্কোরবোর্ডের বিকল্প আয়ের উৎস!", "ব্যাটের খাতায় নয়, দলের খাতায়!", "প্যাডের জন্যও আজ করতালি!"], ["The pad contributes instead of the bat!", "The pad takes charge of scoring!", "An alternative income stream for the scoreboard!", "Not in the bat’s account, but in the team’s!", "A round of applause for the pads!"]], "runs": [["চার হতে এক রান কম, ডিসকাউন্ট চলছে!", "তিন রান, আজ দৌড়ের পরীক্ষা!", "স্কোরবোর্ডে তিনের বিশেষ অফার!", "ব্যাটসম্যানের রান সংগ্রহে ট্রিপল প্যাকেজ!", "বাউন্ডারি না হলেও তিন রান মন্দ ব্যবসা নয়!"], ["One short of four; a boundary discount!", "Three runs, a fitness test included!", "A special triple offer on the scoreboard!", "A triple package for the batting side!", "Not a boundary, but decent business!"]]} as const;
const DISMISSAL_JOKES = {"bowled": [["ব্যাটসম্যান বলটা দেখেছেন কি না সন্দেহ আছে, তবে স্টাম্প যে দেখেছে সেটা নিশ্চিত!", "ব্যাট নামাতে নামাতে স্টাম্পের বিদায় অনুষ্ঠান শেষ!", "বোলার বল করেছেন, স্টাম্প উড়েছে, ব্যাটসম্যান এখনো ঘটনার তদন্ত করছেন!", "ব্যাটের বিরুদ্ধে দায়িত্বে অবহেলার অভিযোগ আনা যেতে পারে!", "স্টাম্প তিনটা একসঙ্গে ছিল, বোলার তাদের পারিবারিক সম্পর্কটাই নষ্ট করে দিলেন!"], ["Not sure the batter saw it, but the stumps certainly did!", "The farewell ceremony for the stumps finished before the bat came down!", "The stumps are gone; the batter is still investigating!", "The bat may face a negligence inquiry!", "The bowler broke up the family of three stumps!"]], "caught": [["ছক্কার পরিকল্পনা ছিল, ফিল্ডার উপহারটা গ্রহণ করলেন!", "এত সুন্দর ক্যাচ প্র্যাকটিস, ফিল্ডিং কোচ নিশ্চয়ই খুশি!", "বল ও আত্মবিশ্বাস দুটোই একসঙ্গে নিচে নামল!", "ফিল্ডারের জন্মদিন না হলেও উপহার দিয়ে গেলেন!", "মনে হচ্ছে দুজন একই দলের হয়ে অনুশীলন করছেন!"], ["Planned a six, delivered a gift!", "The fielding coach will love that catching practice!", "The ball and the confidence came down together!", "A birthday gift even without a birthday!", "Was that a catching drill for the same team?"]], "lbw": [["ক্রিকেট খেলতে এসে ফুটবলের চেষ্টা করলেন!", "ব্যাট হাতে, বল আটকানোর দায়িত্ব পায়ের ওপর!", "আম্পায়ারের আঙুল উঠল, সব যুক্তি নিচে নেমে গেল!", "স্টাম্পের নিরাপত্তারক্ষী হয়ে দাঁড়ালেন!", "পা আজ দলের জন্য বড় সিদ্ধান্ত নিয়ে ফেলল!"], ["A football moment in a cricket match!", "The bat delegated its job to the pads!", "The finger went up and the arguments went down!", "The batter became a security guard for the stumps!", "The pads made a big decision for the team!"]]} as const;
const VERDICT = {"golden": [["আজকের হাইলাইটস খুঁজতে এডিটর নিজেই বিপদে!", "পরিচয় শেষ হওয়ার আগেই বিদায়!", "একটি বল, একটি উইকেট, বিপক্ষ দলের মুখে হাসি!", "দর্শকরা ক্যামেরা অন করতে করতে ড্রেসিংরুমে পৌঁছে গেলেন!", "মনে হচ্ছে মোবাইল চার্জে রেখে এসেছিলেন!", "ব্যাট আজও নতুন অবস্থায় রয়েছে!", "যাতায়াত খরচ ফেরতের আবেদন করা যায়!", "ইনিংস বিশ্লেষণে একটা স্ক্রিনশটই যথেষ্ট!", "ক্যালকুলেটরও বলছে—আমাকে কেন ডাকলেন?", "সোনার পদক নয়, সোনালি হাঁস নিয়ে ফেরার ব্যবস্থা!"], ["The editor cannot find enough footage for the highlights!", "The introduction was longer than the innings!", "One ball, one wicket, a smile for the opposition!", "The cameras were still loading when the batter returned!", "Perhaps the phone was left charging in the pavilion!", "The bat is still in mint condition!", "A travel expense refund might be in order!", "One screenshot is enough for the innings analysis!", "Even the calculator asks why it was summoned!", "No gold medal, but a golden duck to take home!"]], "duck": [["স্কোরবোর্ডের সঙ্গে আজ সম্পর্ক তৈরি হলো না!", "রান করার দায়িত্ব পরের ব্যাটসম্যানের জন্য রেখে গেলেন!", "আজ শূন্যের বিশেষ চ্যালেঞ্জ ছিল নাকি!", "স্কোরবোর্ড অপারেটরের কাজ সহজ করে গেলেন!", "বলগুলো স্মৃতি হিসেবে রেখে গেলেন!"], ["No relationship with the scoreboard today!", "Scoring duties passed to the next batter!", "Was there a special zero-run challenge?", "Made life easy for the scoreboard operator!", "Those deliveries became souvenirs!"]], "slow": [["রানের গতি বাড়ানোর সুযোগ ছিল, আজ ছন্দটা মিলল না।", "কঠিন ইনিংস, পরের ম্যাচে ঘুরে দাঁড়ানোর সুযোগ আছে।", "রান ও বলের সংখ্যায় বেশ দূরত্ব তৈরি হলো!", "ম্যাচের ওভার বাড়ানোর আবেদন করা যায় নাকি!", "আজ টাইমিংটা সঙ্গ দেয়নি।"], ["The tempo never quite arrived today.", "A difficult innings, with another chance next match.", "Runs and balls developed a long-distance relationship!", "Perhaps an application for more overs is needed!", "Timing did not quite come together today."]], "good": [["অবশেষে উইকেট! বিপক্ষের বোলাররা এখন নিশ্চিন্তে পানি খেতে পারবেন!", "বোলিং ইকোনমির চিকিৎসা এখনো বাকি!", "বিপক্ষের পরিকল্পনার পোস্টমর্টেম করে গেলেন!", "ক্যাপ্টেনের মুখে অবশেষে স্বস্তি!", "বোলারদের জন্য যথেষ্ট স্মৃতি রেখে গেলেন!"], ["Finally! The opposition bowlers can take a water break!", "The economy rates still need medical attention!", "That innings performed a post-mortem on the bowling plan!", "Relief at last for the opposing captain!", "Plenty of memories left for the bowlers!"]], "support": [["আজ নিজের ছন্দটা খুঁজে পাননি, সামনে আরও সুযোগ।", "একটি ইনিংস দিয়ে সামর্থ্য বিচার করা যায় না।", "চেষ্টা ছিল, পরের ম্যাচে নতুন শুরু হোক।", "ক্রিকেটে এমন দিন সবারই আসে।", "এই অভিজ্ঞতা পরবর্তী ইনিংসে কাজে লাগবে।"], ["The rhythm was missing today; more opportunities await.", "One innings does not define a player.", "A fresh start awaits in the next match.", "Every cricketer has days like this.", "This experience can help in the next innings."]]} as const;

const SINGLE_TROLLS = {"bn": ["এক রান! কিবোর্ডে ছয় সংখ্যাটা কি ছুটিতে?", "এক রান! এক রান দিয়ে স্কোরবোর্ডের হাজিরা দিলেন!", "এক রান! রানের বাজেট আজ খুব সীমিত!", "এক রান! বোলারকে সান্ত্বনা পুরস্কার দিলেন!", "এক রান! এক রান করে সেঞ্চুরির মহাপরিকল্পনা!", "এক রান! খুচরা রানের দোকান খুলেছেন মনে হয়!", "এক রান! ছয়ের বদলে এক, কী অসাধারণ ছাড়!", "এক রান! এত হিসাবের পর মাত্র এক!", "এক রান! বিপক্ষের পক্ষ থেকে আন্তরিক ধন্যবাদ!", "এক রান! আজ সংখ্যার মধ্যে এক নম্বরটাই সবচেয়ে প্রিয়!", "মাত্র এক! কিবোর্ডে ছয় সংখ্যাটা কি ছুটিতে?", "মাত্র এক! এক রান দিয়ে স্কোরবোর্ডের হাজিরা দিলেন!", "মাত্র এক! রানের বাজেট আজ খুব সীমিত!", "মাত্র এক! বোলারকে সান্ত্বনা পুরস্কার দিলেন!", "মাত্র এক! এক রান করে সেঞ্চুরির মহাপরিকল্পনা!", "মাত্র এক! খুচরা রানের দোকান খুলেছেন মনে হয়!", "মাত্র এক! ছয়ের বদলে এক, কী অসাধারণ ছাড়!", "মাত্র এক! এত হিসাবের পর মাত্র এক!", "মাত্র এক! বিপক্ষের পক্ষ থেকে আন্তরিক ধন্যবাদ!", "মাত্র এক! আজ সংখ্যার মধ্যে এক নম্বরটাই সবচেয়ে প্রিয়!", "ব্রেকিং নিউজ—এক রান! কিবোর্ডে ছয় সংখ্যাটা কি ছুটিতে?", "ব্রেকিং নিউজ—এক রান! এক রান দিয়ে স্কোরবোর্ডের হাজিরা দিলেন!", "ব্রেকিং নিউজ—এক রান! রানের বাজেট আজ খুব সীমিত!", "ব্রেকিং নিউজ—এক রান! বোলারকে সান্ত্বনা পুরস্কার দিলেন!", "ব্রেকিং নিউজ—এক রান! এক রান করে সেঞ্চুরির মহাপরিকল্পনা!", "ব্রেকিং নিউজ—এক রান! খুচরা রানের দোকান খুলেছেন মনে হয়!", "ব্রেকিং নিউজ—এক রান! ছয়ের বদলে এক, কী অসাধারণ ছাড়!", "ব্রেকিং নিউজ—এক রান! এত হিসাবের পর মাত্র এক!", "ব্রেকিং নিউজ—এক রান! বিপক্ষের পক্ষ থেকে আন্তরিক ধন্যবাদ!", "ব্রেকিং নিউজ—এক রান! আজ সংখ্যার মধ্যে এক নম্বরটাই সবচেয়ে প্রিয়!", "স্কোরবোর্ডে এক যোগ! কিবোর্ডে ছয় সংখ্যাটা কি ছুটিতে?", "স্কোরবোর্ডে এক যোগ! এক রান দিয়ে স্কোরবোর্ডের হাজিরা দিলেন!", "স্কোরবোর্ডে এক যোগ! রানের বাজেট আজ খুব সীমিত!", "স্কোরবোর্ডে এক যোগ! বোলারকে সান্ত্বনা পুরস্কার দিলেন!", "স্কোরবোর্ডে এক যোগ! এক রান করে সেঞ্চুরির মহাপরিকল্পনা!", "স্কোরবোর্ডে এক যোগ! খুচরা রানের দোকান খুলেছেন মনে হয়!", "স্কোরবোর্ডে এক যোগ! ছয়ের বদলে এক, কী অসাধারণ ছাড়!", "স্কোরবোর্ডে এক যোগ! এত হিসাবের পর মাত্র এক!", "স্কোরবোর্ডে এক যোগ! বিপক্ষের পক্ষ থেকে আন্তরিক ধন্যবাদ!", "স্কোরবোর্ডে এক যোগ! আজ সংখ্যার মধ্যে এক নম্বরটাই সবচেয়ে প্রিয়!", "আবারও এক! কিবোর্ডে ছয় সংখ্যাটা কি ছুটিতে?", "আবারও এক! এক রান দিয়ে স্কোরবোর্ডের হাজিরা দিলেন!", "আবারও এক! রানের বাজেট আজ খুব সীমিত!", "আবারও এক! বোলারকে সান্ত্বনা পুরস্কার দিলেন!", "আবারও এক! এক রান করে সেঞ্চুরির মহাপরিকল্পনা!", "আবারও এক! খুচরা রানের দোকান খুলেছেন মনে হয়!", "আবারও এক! ছয়ের বদলে এক, কী অসাধারণ ছাড়!", "আবারও এক! এত হিসাবের পর মাত্র এক!", "আবারও এক! বিপক্ষের পক্ষ থেকে আন্তরিক ধন্যবাদ!", "আবারও এক! আজ সংখ্যার মধ্যে এক নম্বরটাই সবচেয়ে প্রিয়!"], "en": ["One run! Is the number six on holiday?", "One run! Attendance marked on the scoreboard!", "One run! The run budget looks very tight!", "One run! A consolation prize for the bowler!", "One run! A century in one-run installments!", "One run! The batter has opened a small-change shop!", "One run! One instead of six: what a generous discount!", "One run! All that calculation for just one!", "One run! Warm regards from the opposition!", "One run! Number one is clearly the favorite today!", "Just one! Is the number six on holiday?", "Just one! Attendance marked on the scoreboard!", "Just one! The run budget looks very tight!", "Just one! A consolation prize for the bowler!", "Just one! A century in one-run installments!", "Just one! The batter has opened a small-change shop!", "Just one! One instead of six: what a generous discount!", "Just one! All that calculation for just one!", "Just one! Warm regards from the opposition!", "Just one! Number one is clearly the favorite today!", "Breaking news: one run! Is the number six on holiday?", "Breaking news: one run! Attendance marked on the scoreboard!", "Breaking news: one run! The run budget looks very tight!", "Breaking news: one run! A consolation prize for the bowler!", "Breaking news: one run! A century in one-run installments!", "Breaking news: one run! The batter has opened a small-change shop!", "Breaking news: one run! One instead of six: what a generous discount!", "Breaking news: one run! All that calculation for just one!", "Breaking news: one run! Warm regards from the opposition!", "Breaking news: one run! Number one is clearly the favorite today!", "One added to the board! Is the number six on holiday?", "One added to the board! Attendance marked on the scoreboard!", "One added to the board! The run budget looks very tight!", "One added to the board! A consolation prize for the bowler!", "One added to the board! A century in one-run installments!", "One added to the board! The batter has opened a small-change shop!", "One added to the board! One instead of six: what a generous discount!", "One added to the board! All that calculation for just one!", "One added to the board! Warm regards from the opposition!", "One added to the board! Number one is clearly the favorite today!", "Another single! Is the number six on holiday?", "Another single! Attendance marked on the scoreboard!", "Another single! The run budget looks very tight!", "Another single! A consolation prize for the bowler!", "Another single! A century in one-run installments!", "Another single! The batter has opened a small-change shop!", "Another single! One instead of six: what a generous discount!", "Another single! All that calculation for just one!", "Another single! Warm regards from the opposition!", "Another single! Number one is clearly the favorite today!"]};

// V76: Format-Aware Real Cricket Commentary + Varied Phrasing + Bold Names & Red Culprit Fielders
type FormatKind = 'test' | 'odi' | 't20';

function detectFormatKind(match?: ReplayMatch, limit = 0): FormatKind {
  if (match && isTestMatch(match)) return 'test';
  const fmt = (match?.format || '').toLowerCase();
  if (/odi|one[\s-]*day|50[\s-]*over/i.test(fmt) || limit >= 15) return 'odi';
  return 't20';
}

const TEST_DOT_BN = [
  'নিখুঁত ফরোয়ার্ড ডিফেন্স! টেস্ট মেজাজে শান্ত মাথায় বলটা আটকে দিলেন **{bat}**।',
  'অফ স্টাম্পের বাইরের বল—কোনো ঝুঁকি না নিয়ে সুন্দরভাবে ছেড়ে দিলেন **{bat}**। এটাই আসল টেস্ট ক্রিকেট!',
  'সলিড ডিফেন্স! **{bowl}**-এর গুড লেংথ বলের প্রতি পূর্ণ সম্মান দেখালেন **{bat}**।',
  'ধৈর্যের পরীক্ষা চলছে! রান না এলেও উইকেটটা আগলে রেখেছেন **{bat}**।',
  'স্লিপে ফিল্ডার দাঁড়ানো, কিন্তু **{bat}** একদম নিখুঁত নিয়ন্ত্রণে খেলে বলটা মাটিতে নামিয়ে দিলেন।',
  'টানটান টেস্ট সেশন! **{bowl}** দারুণ লাইন-লেংথ ধরে রেখেছেন, **{bat}**-ও এক ইঞ্চি ছাড় দিচ্ছেন না।',
  'বলটাকে চোখের সামনে আসতে দিয়ে ধীরস্থির হাতে ব্লক করলেন **{bat}**—টেস্ট ব্যাটিংয়ের দারুণ নমুনা।',
  'কভারের দিকে আলতো ঠেলে দিলেন **{bat}**, ফিল্ডার দ্রুত কুড়িয়ে নেওয়ায় কোনো রান হলো না।',
  'ব্যাটের মাঝখান দিয়েই রক্ষণ করলেন **{bat}**—কোনো তাড়াহুড়ো নেই, পুরোপুরি লাল বলের ছন্দ।',
];
const TEST_DOT_EN = [
  'Textbook forward defence! **{bat}** plays it with a dead straight bat and pure Test temperament.',
  'Good leave outside off! **{bat}** knows exactly where the off stump is — proper red-ball discipline.',
  'Solid block right under the eyes. **{bowl}** asks the question, **{bat}** answers with patience.',
  'No rush at all — this is Test cricket, and **{bat}** is happy to absorb the pressure.',
  'Calm control into the off side! **{bat}** keeps it down well away from the slip cordon.',
  'Absorbing contest! **{bowl}** hits a probing length and **{bat}** defends with calm authority.',
  'Left alone with confidence. Every dot ball builds the tension in this Test session.',
  'Played late with steady wrists by **{bat}** — straight to cover, no run.',
];

const TEST_SINGLE_BN = [
  'সফট হ্যান্ডে গ্যাপে ঠেলে দিয়েই স্মার্ট সিঙ্গেল নিলেন **{bat}**! টেস্টে এভাবেই স্কোরবোর্ড সচল রাখতে হয়।',
  'কব্জির মোচড়ে মিড-উইকেটে ১ রান—দারুণ স্ট্রাইক রোটেশন **{bat}**-এর!',
  'পয়েন্টের ফাঁক দিয়ে শান্ত ১ রান! তাড়াহুড়ো নেই, একদম টেস্ট মেজাজে ইনিংস গড়ছেন **{bat}**।',
  'হালকা টোকা দিয়েই দ্রুত সিঙ্গেল! **{bowl}**-এর ছন্দটা একটু নষ্ট করে দিলেন **{bat}**।',
  'কভারের দিকে ঠেলে ১ রান। টেস্ট ক্রিকেটে এই সিঙ্গেলগুলোই বড় জুটির ভিত গড়ে দেয়।',
  'ফাইন লেগের দিকে আলতো গ্লান্স করে ১ রান চুরি করে নিলেন **{bat}**—চমৎকার রানিং বিটুইন দ্য উইকেট!',
  'মিড-অনের পাশ দিয়ে ঠেলে দিয়েই দৌড়ে ১ রান! **{bat}** একদম ঠান্ডা মাথায় ব্যাটিং করছেন।',
];
const TEST_SINGLE_EN = [
  'Guided with soft hands into the gap for a smart single — classic Test strike rotation from **{bat}**.',
  'Worked off the hips into the leg side for one. Keeps the scoreboard ticking calmly.',
  'Dabbed past point for a composed single — **{bat}** is building this innings brick by brick.',
  'Gentle tap into the covers and they stroll through for one. Good, sensible batting from **{bat}**.',
  'Smart cricket! **{bat}** tucks it away for a single and refuses to let **{bowl}** settle on one line.',
  'Glanced neatly down to fine leg for an easy single by **{bat}**.',
];

const ODI_DOT_BN = [
  'ডট বল! **{bowl}** সুন্দরভাবে গতি কমিয়ে **{bat}**-কে বেঁধে রাখলেন।',
  'স্ট্রেট টু দ্য ফিল্ডার—কোনো রান নেই। ওডিআইতে গ্যাপ খুঁজে বের করাটাই আসল।',
  'টাইট লাইন **{bowl}**-এর! রান বের করার কোনো জায়গা পেলেন না **{bat}**।',
  'রক্ষণের পথ বেছে নিলেন **{bat}**—মাঝের ওভারে একটু সময় নিয়ে সেট হচ্ছেন।',
];
const ODI_DOT_EN = [
  'Dot ball! **{bowl}** takes the pace off nicely and keeps **{bat}** quiet.',
  'Straight to the fielder — no run. Good disciplined ODI bowling from **{bowl}**.',
  'Tight line from **{bowl}**, giving **{bat}** zero room to free the arms.',
  'Defended back down the track. **{bat}** is taking a breath to rebuild the tempo.',
];

const ODI_SINGLE_BN = [
  'গ্যাপে ঠেলে চমৎকার ১ রান! ওডিআইতে এভাবেই স্ট্রাইক রোটেট করতে হয়।',
  'মিড-অনের পাশ দিয়ে স্মার্ট সিঙ্গেল—স্কোরবোর্ড সচল রাখলেন **{bat}**।',
  'কোনো ঝুঁকি ছাড়াই ১ রান আদায় করে নিলেন **{bat}**।',
];
const ODI_SINGLE_EN = [
  'Milked into the gap for a smart single — textbook ODI strike rotation from **{bat}**.',
  'Pushed past mid-on for one, keeping the scoreboard ticking over.',
  'Risk-free single from **{bat}**. Good middle-overs craft.',
];

const T20_DOT_BN = [
  'ডট বল! টি-টোয়েন্টিতে একটা ডট বল মানেই সোনার হরিণ **{bowl}**-এর জন্য!',
  'ব্যাট ছোঁয়াতেই পারলেন না **{bat}**! শর্ট ফরম্যাটে এই ডট বলটা কিন্তু চাপ বাড়াচ্ছে!',
  'চমৎকার ডেলিভারি **{bowl}**-এর! বড় শট খেলতে গিয়েও মিস করলেন **{bat}**।',
  'কোনো রান নেই! টি-টোয়েন্টি ম্যাচে এত শান্ত থাকলে কিন্তু গ্যালারি ঘুমিয়ে পড়বে!',
];
const T20_DOT_EN = [
  'Dot ball! Pure gold for **{bowl}** in this format!',
  'Swing and a miss! Every dot ball cranks up the pressure on **{bat}**.',
  'Clever delivery from **{bowl}** — **{bat}** went looking for the big shot and found thin air.',
  'No run! Careful now, this is a fast-paced game — the crowd wants fireworks!',
];

const SLEDGE_BEFORE_BIG_BN = [
  '🔥 ডট বলের পরপরই **{bowl}** এগিয়ে এসে **{bat}**-কে কিছু একটা বললেন—মাঠে হালকা স্লেজিংয়ের উত্তাপ!',
  '😏 বলটা করেই **{bat}**-এর চোখে চোখ রাখলেন **{bowl}**! মনে হচ্ছে হালকা খোঁচা দিলেন—“ব্যাটটা কি শুধু সাজিয়ে রাখার জন্য?”',
  '⚡ ডট বল! **{bowl}** মুচকি হেসে **{bat}**-কে উদ্দেশ্য করে কিছু একটা ছুড়ে দিলেন—দেখা যাক পরের বলে কী হয়!',
];
const SLEDGE_BEFORE_BIG_EN = [
  '🔥 **{bowl}** walks right down the pitch and has a cheeky word with **{bat}** — proper cricket sledging out there!',
  '😏 A fierce stare and a few choice words from **{bowl}** after that dot ball! Tension is rising!',
  '⚡ **{bowl}** gives **{bat}** a playful chirp on the follow-through — let us see how the batter responds!',
];

const SLEDGE_REPLY_SIX_BN = [
  '💥 আগের বলেই স্লেজিং করেছিলেন **{bowl}**—পরের বলেই **{bat}**-এর ব্যাট থেকে বিশাল ছক্কার কড়া জবাব! মুখ একদম বন্ধ!',
  '🔥 কথার জবাব দিলেন ব্যাট দিয়ে! ডট বলের খোঁচা হজম করেই **{bowl}**-কে গ্যালারিতে পাঠালেন **{bat}**!',
  '😎 স্লেজিং ব্যাকফায়ার করল! **{bowl}** আগের বলে যা-ই বলে থাকুন, **{bat}** ছক্কা মেরে হিসাব চুকিয়ে দিলেন!',
];
const SLEDGE_REPLY_SIX_EN = [
  '💥 **{bowl}** had plenty to say on the previous ball — and **{bat}** answers with a MONSTER SIX! Talk with the bat!',
  '🔥 Sledging instantly backfires! **{bat}** launches **{bowl}** deep into the stands to silence the chatter!',
  '😎 What a reply! After that dot-ball chirp, **{bat}** sends **{bowl}** straight into orbit!',
];

const SLEDGE_REPLY_FOUR_BN = [
  '💥 আগের ডট বলের খোঁচাটা ভালোভাবে নেননি **{bat}**—দুর্দান্ত চারে **{bowl}**-কে জবাব দিয়ে দিলেন!',
  '🔥 স্লেজিংয়ের পরের বলেই দারুণ বাউন্ডারি! **{bat}** বুঝিয়ে দিলেন চাপ তিনি নিতে জানেন!',
];
const SLEDGE_REPLY_FOUR_EN = [
  '💥 **{bat}** did not appreciate that previous-ball banter — crisp FOUR right back past **{bowl}**!',
  '🔥 Instant answer! Right after the dot-ball stare, **{bat}** threads the gap for FOUR!',
];

const BATTER_SLEDGE_BEFORE_WICKET_BN = [
  '😎 বাউন্ডারি মেরেই **{bowl}**-এর দিকে তাকিয়ে মুচকি হাসলেন **{bat}**—ব্যাটারের দিক থেকে হালকা স্লেজিং! **{bowl}**-এর কিন্তু বেশ খারাপ লেগেছে!',
  '🔥 দারুণ শট মেরেই **{bowl}**-কে উদ্দেশ্য করে কিছু একটা বললেন **{bat}**! মাঠে উত্তাপ বাড়ছে—দেখা যাক পরের বলে **{bowl}** কী জবাব দেন!',
  '😏 চার-ছক্কা মেরে একটু বেশিই উত্তেজিত **{bat}**—বোলারের সামনে গিয়ে খোঁচা দিলেন! **{bowl}** চুপচাপ রানআপে ফিরে যাচ্ছেন...',
];
const BATTER_SLEDGE_BEFORE_WICKET_EN = [
  '😎 **{bat}** flashes a cheeky grin and has a word with **{bowl}** right after that boundary — **{bowl}** is fired up now!',
  '🔥 Big shot and a bit of banter from **{bat}**! **{bowl}** clearly did not like that — watch the next delivery!',
  '😏 **{bat}** gives **{bowl}** a playful chirp after the boundary! Let us see if **{bowl}** hits back!',
];

const BOWLER_REVENGE_WICKET_BN = [
  '🔥 আউট!! কী দারুণ প্রতিশোধ! আগের বলেই চার-ছক্কা মেরে স্লেজিং করেছিলেন **{bat}**—পরের বলেই সোজা প্যাভিলিয়নে পাঠিয়ে দিলেন **{bowl}**!',
  '💥 বোলারের কড়া জবাব!! আগের বলের খোঁচা হজম না করেই **{bat}**-কে আউট করে দিলেন **{bowl}**—এবার ড্রেসিংরুমের পথ দেখালেন!',
  '⚡ স্লেজিংয়ের চরম শাস্তি! আগের বলে বাউন্ডারি মেরে হাসছিলেন **{bat}**, আর এই বলেই উইকেট নিয়ে শেষ হাসি হাসলেন **{bowl}**!',
];
const BOWLER_REVENGE_WICKET_EN = [
  '🔥 OUT!! SWEET REVENGE! **{bat}** had plenty to say after the previous boundary — and **{bowl}** sends him packing the very next ball!',
  '💥 Instant payback! **{bowl}** answers the batter’s sledging with a massive wicket — what a fiery send-off!',
  '⚡ Talk about backfiring! One ball after chirping at **{bowl}**, **{bat}** has to walk back to the pavilion!',
];

const FOUR_MISFIELD_FUNNY_BN = [
  '😂 ফিল্ডার !!{f}!! বলটা ধরতে গিয়ে মিসফিল্ড করে ফেললেন—বলের বদলে ঘাস ধরে বসে আছেন! ফ্রি চার পেলেন **{bat}**!',
  '😅 ওহো! !!{f}!!-এর পায়ের ফাঁক দিয়ে বেরিয়ে গেল বল—বাউন্ডারি! **{bowl}** কিন্তু হতাশ চোখে !!{f}!!-এর দিকে তাকাচ্ছেন!',
  '😂 !!{f}!! দৌড়ে গিয়েও হাত ফসকে চার বানিয়ে দিলেন! আজকে ড্রেসিংরুমে !!{f}!!-কে নিয়ে ভালোই মজা হবে!',
  '🤦‍♂️ সহজ ক্যাচ/স্টপ ছিল, কিন্তু !!{f}!! মিস করে বসলেন—বাউন্ডারি! ক্যাপ্টেন মাথায় হাত দিয়ে বসেছেন!',
];
const FOUR_MISFIELD_FUNNY_EN = [
  '😂 Oh no! !!{f}!! fumbles it at the fence and watches it trickle over — **{bowl}** cannot believe it! Free FOUR!',
  '😅 Through the legs of !!{f}!!! That will be clipped and shared in the group chat tonight — FOUR runs!',
  '😂 !!{f}!! chased it down, dived, and somehow nudged it onto the rope! Costly misfield, FOUR to **{bat}**!',
  '🤦‍♂️ Routine stop turned into a gift! !!{f}!! lets it slip under the hands — captain is shaking his head!',
];

const DROP_CATCH_BN = [
  '😱 ক্যাচ মিস!! সহজ ক্যাচ হাতছাড়া করলেন !!{f}!!—জীবন পেলেন **{bat}**! **{bowl}** বিশ্বাসই করতে পারছেন না!',
  '🤦‍♂️ ওহো! একদম হাতের মুঠোয় আসা ক্যাচ ফেলে দিলেন !!{f}!!—এই মিসটা ম্যাচের মোড় ঘুরিয়ে দিতে পারে!',
  '😅 ক্যাচ ড্রপ করলেন !!{f}!!—হাতে কি আজ তেল মেখে নেমেছেন? বেঁচে গেলেন **{bat}**!',
];
const DROP_CATCH_EN = [
  '😱 DROPPED!! !!{f}!! puts down a sitter — huge lifeline for **{bat}**! **{bowl}** has hands on head!',
  '🤦‍♂️ Oh dear! Straight in and straight out of the hands of !!{f}!! — how costly will that drop prove?',
  '😅 Catch spilled by !!{f}!! — **{bat}** gets a massive reprieve!',
];

const FOUR_GREAT_TRY_BN = [
  '👏 বাউন্ডারি লাইনে অসাধারণ ডাইভ দিয়েছিলেন **{f}**! সেরা চেষ্টা ছিল, কিন্তু বলটা সীমানা পেরিয়েই গেল—চার!',
  '🔥 দারুণ এফোর্ট ছিল **{f}**-এর! শেষ মুহূর্তে হাত লাগিয়েও ঠেকাতে পারলেন না—দুর্দান্ত বাউন্ডারি **{bat}**-এর!',
];
const FOUR_GREAT_TRY_EN = [
  '👏 Brilliant diving effort on the rope by **{f}**! Gave it everything, just could not reel it in — FOUR!',
  '🔥 Top commitment from **{f}** in the deep! Gets fingertips to it, but the timing from **{bat}** beats him for FOUR!',
];

const SIX_ROPE_DRAMA_BN = [
  '😱 বাউন্ডারি লাইনের একদম ওপরে জাম্প দিয়ে ক্যাচ ধরার চেষ্টা করেছিলেন **{f}**! দুর্দান্ত ট্রাই ছিল **{f}**-এর, কিন্তু আনফরচুনেটলি ছক্কা হয়ে গেল!',
  '🔥 ওহ! শূন্যে ভেসে বলটা প্রায় ধরেই ফেলেছিলেন **{f}**, কিন্তু ভারসাম্য রাখতে গিয়ে সীমানার ওপারে—অসাধারণ চেষ্টা, তবুও ছক্কা!',
  '😱 ওহো! বাউন্ডারি লাইনে ক্যাচটা প্রায় মুঠোয় নিয়েও হাত ফসকে ছক্কা বানিয়ে দিলেন !!{f}!!—জীবন পেলেন **{bat}**!',
];
const SIX_ROPE_DRAMA_EN = [
  '😱 What an athletic leap on the boundary rope by **{f}**! Almost pulled off a screamer, but it sails over for SIX!',
  '🔥 **{f}** launches into the air at the fence — valiant effort, fingertips on it, unfortunately it is SIX!',
  '😱 Oh no! !!{f}!! had it in his palms on the rope and parried it over for SIX — **{bat}** survives!',
];

const stripRichTags = (s: string) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/!!(.+?)!!/g, '$1');

export function commentaryFor(
  ball: ReplayBall,
  lang: CommentaryLang = 'en',
  match?: ReplayMatch,
  balls: ReplayBall[] = [],
  limit = match?.maxOvers ?? 0,
  nickFn?: (name: string, team?: string) => string,
): BallCommentary {
  const tag = ballTag(ball), bn = lang === 'bn';
  const rawBatter = ball.batter.replace(/\*$/, '').trim();
  const rawBowler = ball.bowler.trim();
  const batTeam = match?.innings[ball.inningsIndex]?.team;
  const bowlTeam = match ? oppositionTeamOf(match, ball.inningsIndex) : undefined;
  const batter = nickFn ? nickFn(rawBatter, batTeam) : rawBatter;
  const bowler = nickFn ? nickFn(rawBowler, bowlTeam) : rawBowler;
  const ordinal = eventOrdinal(ball, balls, tag), pool = POOLS[lang][tag];
  const fmt = detectFormatKind(match, limit);
  const tele = deliveryDetail(ball, match);
  const fName = tele.fielder
    ? (nickFn ? nickFn(tele.fielder, bowlTeam) : tele.fielder)
    : (bn ? 'একজন ফিল্ডার' : 'a fielder');
  const values: Record<string, string> = {
    bat: batter,
    bowl: bowler,
    f: fName,
    fig: `${ball.batterRuns} (${ball.batterBalls})`,
    ex: String(ball.extras ?? 1),
    r: String(ball.runs),
  };
  const fill = (s?: string) => (typeof s === 'string' ? s : '').replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

  // Check previous & next legal balls in the same innings for real-time sledging & comeback arcs
  const innBalls = balls.filter(x => x.inningsIndex === ball.inningsIndex && !x.penaltyEvent);
  const posInInn = innBalls.findIndex(x => x.ballInInnings === ball.ballInInnings);
  const prevBall = posInInn > 0 ? innBalls[posInInn - 1] : undefined;
  const nextBall = posInInn >= 0 && posInInn < innBalls.length - 1 ? innBalls[posInInn + 1] : undefined;
  const samePairPrev = !!prevBall && isSamePlayerName(prevBall.batter, rawBatter) && isSamePlayerName(prevBall.bowler, rawBowler);
  const samePairNext = !!nextBall && isSamePlayerName(nextBall.batter, rawBatter) && isSamePlayerName(nextBall.bowler, rawBowler);

  // Per-over sledging budget (max 2 sledging moments per over, so Bat PP / boundary-heavy overs stay crisp & realistic)
  const overBallsSoFar = innBalls.filter(x => x.overIndex === ball.overIndex && x.ballInInnings < ball.ballInInnings);
  const priorBoundariesInOver = overBallsSoFar.filter(x => !x.wicket && (x.runs === 4 || x.runs === 6)).length;
  const allowSledgeInOver = priorBoundariesInOver < 2;

  const nextIsBig = allowSledgeInOver && samePairNext && !nextBall.wicket && (nextBall.runs === 6 || (nextBall.runs === 4 && ordinal % 2 === 0));
  const prevWasDot = samePairPrev && !prevBall.wicket && prevBall.runs === 0 && !prevBall.extras;
  const prevDotSledged = prevWasDot && (ball.runs === 6 || (ball.runs === 4 && (ordinal - 1) % 2 === 0));
  const nextIsWicket = samePairNext && !!nextBall.wicket;
  const prevWasBig = samePairPrev && !prevBall.wicket && (prevBall.runs === 4 || prevBall.runs === 6);

  let detail = fill(pool?.length ? pool[ordinal % pool.length] : '');
  const lead = bn ? `${bowler}-এর বলে ${batter}` : `${bowler} to ${batter}`;
  const headline = tag === 'runs' ? `${ball.runs} ${HEAD[lang][tag]}` : HEAD[lang][tag];
  let big: string = BIG[lang][tag];
  const T = bn ? BN : EN;

  if (!ball.commentary && !ball.extras) {
    if (tag === 'dot') {
      if (nextIsBig) {
        detail = fill((bn ? SLEDGE_BEFORE_BIG_BN : SLEDGE_BEFORE_BIG_EN)[ordinal % 3]);
      } else if (fmt === 'test') {
        detail = fill((bn ? TEST_DOT_BN : TEST_DOT_EN)[ordinal % TEST_DOT_BN.length]);
      } else if (fmt === 'odi') {
        detail = fill((bn ? ODI_DOT_BN : ODI_DOT_EN)[ordinal % ODI_DOT_BN.length]);
      } else {
        detail = fill((bn ? T20_DOT_BN : T20_DOT_EN)[ordinal % T20_DOT_BN.length]);
      }
    } else if (tag === 'single') {
      if (tele.fielder && ordinal % 9 === 4) {
        detail = fill((bn ? DROP_CATCH_BN : DROP_CATCH_EN)[ordinal % DROP_CATCH_BN.length]);
      } else if (fmt === 'test') {
        detail = fill((bn ? TEST_SINGLE_BN : TEST_SINGLE_EN)[ordinal % TEST_SINGLE_BN.length]);
      } else if (fmt === 'odi') {
        detail = fill((bn ? ODI_SINGLE_BN : ODI_SINGLE_EN)[ordinal % ODI_SINGLE_BN.length]);
      } else if (ball.simulated) {
        const shot = T.single[ordinal % T.single.length];
        detail = bn ? `**${batter}** ${shot}।` : `**${batter}** ${shot}.`;
      }
    } else if (tag === 'two' && tele.fielder && ordinal % 7 === 3) {
      detail = fill((bn ? DROP_CATCH_BN : DROP_CATCH_EN)[ordinal % DROP_CATCH_BN.length]);
    } else if (tag === 'four') {
      const roll = ordinal % 6;
      if (nextIsWicket) {
        detail = fill((bn ? BATTER_SLEDGE_BEFORE_WICKET_BN : BATTER_SLEDGE_BEFORE_WICKET_EN)[ordinal % BATTER_SLEDGE_BEFORE_WICKET_BN.length]);
      } else if (prevDotSledged && allowSledgeInOver) {
        detail = fill((bn ? SLEDGE_REPLY_FOUR_BN : SLEDGE_REPLY_FOUR_EN)[ordinal % 2]);
      } else if (tele.fielder && (roll === 1 || roll === 4)) {
        detail = fill((bn ? FOUR_MISFIELD_FUNNY_BN : FOUR_MISFIELD_FUNNY_EN)[ordinal % FOUR_MISFIELD_FUNNY_BN.length]);
      } else if (tele.fielder && roll === 2) {
        detail = fill((bn ? FOUR_GREAT_TRY_BN : FOUR_GREAT_TRY_EN)[ordinal % FOUR_GREAT_TRY_BN.length]);
      } else if (ball.simulated) {
        const shot = T.four[ordinal % T.four.length];
        const length = T.length[ordinal % T.length.length];
        const line = T.line[(ordinal + Math.floor(ordinal / T.length.length)) % T.line.length];
        detail = bn ? `${length} ডেলিভারি, ${line}। **${batter}** ${shot}।` : `${length[0].toUpperCase() + length.slice(1)} delivery, ${line}. **${batter}** ${shot}.`;
      }
    } else if (tag === 'six') {
      const roll = ordinal % 5;
      if (nextIsWicket) {
        detail = fill((bn ? BATTER_SLEDGE_BEFORE_WICKET_BN : BATTER_SLEDGE_BEFORE_WICKET_EN)[ordinal % BATTER_SLEDGE_BEFORE_WICKET_BN.length]);
      } else if (prevDotSledged && allowSledgeInOver) {
        detail = fill((bn ? SLEDGE_REPLY_SIX_BN : SLEDGE_REPLY_SIX_EN)[ordinal % SLEDGE_REPLY_SIX_BN.length]);
      } else if (tele.fielder && (roll === 1 || roll === 3)) {
        detail = fill((bn ? SIX_ROPE_DRAMA_BN : SIX_ROPE_DRAMA_EN)[ordinal % SIX_ROPE_DRAMA_BN.length]);
      } else if (ball.simulated) {
        const shot = T.six[ordinal % T.six.length];
        const length = T.length[ordinal % T.length.length];
        const line = T.line[(ordinal + Math.floor(ordinal / T.length.length)) % T.line.length];
        detail = bn ? `${length} ডেলিভারি, ${line}। **${batter}** ${shot}।` : `${length[0].toUpperCase() + length.slice(1)} delivery, ${line}. **${batter}** ${shot}.`;
      }
    } else if (tag === 'wicket' && prevWasBig) {
      detail = fill((bn ? BOWLER_REVENGE_WICKET_BN : BOWLER_REVENGE_WICKET_EN)[ordinal % BOWLER_REVENGE_WICKET_BN.length]);
    } else if (ball.simulated && ['two', 'three', 'runs'].includes(tag)) {
      const shotPool = T[tag as 'two' | 'three' | 'runs'];
      const shot = shotPool[ordinal % shotPool.length];
      const length = T.length[ordinal % T.length.length];
      const line = T.line[(ordinal + Math.floor(ordinal / T.length.length)) % T.line.length];
      detail = bn ? `${length} ডেলিভারি, ${line}। **${batter}** ${shot}। ${detail}` : `${length[0].toUpperCase() + length.slice(1)} delivery, ${line}. **${batter}** ${shot}. ${detail}`;
    }
    detail = detail.replace(/[!?।.]([।.])/g, m => m[0]);
  }

  // Format-respecting humor / banter
  const funny = ordinal % 2 === 1;
  const jokeIndex = Math.floor(ordinal / 2) % 5;
  const eligibleDismissal = tag === 'wicket' && ball.simulated && !ball.commentary && !ball.runs && ball.legal;
  const jokes = eligibleDismissal && (tele.dismissal === 'bowled' || tele.dismissal === 'caught' || tele.dismissal === 'lbw')
    ? DISMISSAL_JOKES[tele.dismissal]
    : SLEDGE[tag];
  let humor: string | undefined;
  if (!ball.commentary) {
    if (fmt === 'test') {
      if (['four', 'six', 'wicket', 'wide', 'noball'].includes(tag) && funny && !prevWasDot) {
        humor = jokes[bn ? 0 : 1][jokeIndex];
      }
    } else if (fmt === 'odi') {
      if (tag !== 'dot' && tag !== 'single' && funny && !prevWasDot) {
        humor = jokes[bn ? 0 : 1][jokeIndex];
      }
    } else {
      humor = tag === 'single' ? SINGLE_TROLLS[lang][ordinal % 50] : (funny && !prevWasDot && !nextIsBig ? jokes[bn ? 0 : 1][jokeIndex] : undefined);
    }
  }

  let telemetry: string | undefined, verdict: string | undefined, verdictTitle: string | undefined, verdictTone: BallCommentary['verdictTone'];
  if (tag === 'wicket') {
    const r = ball.batterRuns, b = ball.batterBalls, sr = b ? r * 100 / b : 0;
    const isSlow = fmt === 'test' ? (b >= 25 && sr < 25) : fmt === 'odi' ? (b >= 10 && sr < 65) : (b >= 5 && sr < 100);
    const isGood = fmt === 'test' ? (r >= 40 || (r >= 25 && b >= 20)) : (r >= 50 || (r >= 15 && sr >= 200));
    const kind = r === 0 && b === 1 ? 'golden' : r === 0 ? 'duck' : isGood ? 'good' : isSlow ? 'slow' : 'support';
    const previous = balls.filter(x => x.wicket && (x.inningsIndex < ball.inningsIndex || (x.inningsIndex === ball.inningsIndex && x.ballInInnings < ball.ballInInnings))).length;
    const options = VERDICT[kind][bn ? 0 : 1];
    verdict = kind === 'golden' || kind === 'support' || funny
      ? options[previous % options.length]
      : kind === 'good'
        ? (bn ? 'দলের জন্য গুরুত্বপূর্ণ অবদান রেখে গেলেন।' : 'A valuable contribution to the team.')
        : (bn ? 'আজ প্রত্যাশিত ছন্দ আসেনি, পরের ইনিংসে ঘুরে দাঁড়ানোর সুযোগ আছে।' : 'A tough outing; another chance awaits in the next innings.');
    verdictTitle = `${kind === 'golden' ? 'GOLDEN DUCK' : kind === 'duck' ? 'DUCK' : kind === 'good' ? (r >= 100 ? 'CENTURY' : r >= 50 ? 'HALF CENTURY' : fmt === 'test' ? 'GRITTY KNOCK' : 'EXPLOSIVE INNINGS') : kind === 'slow' ? 'SLOW INNINGS' : 'INNINGS VERDICT'} · ${r} (${b}) · SR ${sr.toFixed(2)}`;
    verdictTone = kind === 'good' ? 'good' : kind === 'support' ? 'support' : 'funny';
  }

  if (ball.penaltyEvent) {
    const seed = Math.abs(ball.ballInInnings * 13 + ball.overIndex * 7 + (ball.score || 0) * 3);
    if ((ball.extras ?? 0) > 5) {
      const posEx = ball.extras ?? 10;
      const enBig = [
        `Heavy penalty alert! ${posEx} bonus penalty runs awarded to the batting side for repeated slow over-rate.`,
        `Umpire awards ${posEx} penalty runs to the batting team — costly delay by the bowling side!`,
        `Massive ${posEx}-run penalty added directly to the batting team's total!`,
      ];
      const bnBig = [
        `বড় পেনাল্টি অ্যালার্ট! স্লো বোলিংয়ের কারণে ব্যাটিং দলের স্কোরে ${posEx} পেনাল্টি রান যোগ হলো!`,
        `আম্পায়ারের সিগন্যাল — বোলিং দলের বিলম্বের কারণে ব্যাটিং দল পেল অতিরিক্ত ${posEx} রান (পেনাল্টি)!`,
        `ব্যাটিং দলের খাতায় সরাসরি ${posEx} রান পেনাল্টি বোনাস যুক্ত হলো!`,
      ];
      detail = (bn ? bnBig : enBig)[seed % enBig.length];
    } else if ((ball.extras ?? 0) === 5) {
      const enPool = [
        `Wide and four byes! Way down the leg side, beats the keeper and races to the rope — 5 bonus runs (Penalty) to the batting side!`,
        `Oh, wayward delivery! Wide plus four byes — the keeper had no chance, 5 extra runs (Penalty) added!`,
        `Five wides! Strays well down leg and runs away for four more — costly 5-run Penalty extra!`,
        `Bonus five runs! Wide and four byes through the keeper's gloves — huge boost (Penalty) for the chasing side!`,
        `Way too wide and past the keeper for four! Five extra runs (Penalty) gifted to the batting team!`,
      ];
      const bnPool = [
        `ওয়াইড আর চার বাই! কিপারের নাগালের বাইরে দিয়ে বাউন্ডারি — ব্যাটিং দল পেল ৫টি অতিরিক্ত রান (পেনাল্টি)!`,
        `নিয়ন্ত্রণহীন বল! ওয়াইডের সাথে চার রান বাই — বিনা বলেই স্কোরে যোগ হলো ৫ রান (পেনাল্টি)!`,
        `পাঁচ ওয়াইড! লেগ সাইডের অনেক বাইরে দিয়ে বল চলে গেল বাউন্ডারিতে — ৫ রানের পেনাল্টি এক্সট্রা!`,
        `বোনাস ৫ রান! ওয়াইড ও চার বাই মিলিয়ে ব্যাটিং দলের খাতায় দারুণ ৫ রান (পেনাল্টি) যোগ!`,
        `কিপারের পাশ দিয়ে সোজা চার, সাথে ওয়াইড! অতিরিক্ত ৫ রান (পেনাল্টি) পেল ব্যাটিং দল!`,
      ];
      detail = (bn ? bnPool : enPool)[seed % enPool.length];
    } else if ((ball.extras ?? 0) < 0) {
      const absEx = Math.abs(ball.extras ?? 5);
      const enNeg = [
        `Penalty alert! ${absEx} runs deducted from the batting team's total for slow batting.`,
        `Umpire signals a ${absEx}-run batting penalty — ${absEx} runs taken off the scoreboard!`,
        `Costly delay at the crease! ${absEx} runs deducted (Penalty) from the team score.`,
      ];
      const bnNeg = [
        `পেনাল্টি অ্যালার্ট! স্লো ব্যাটিংয়ের কারণে ব্যাটিং দলের স্কোর থেকে ${absEx} রান কাটা হলো।`,
        `আম্পায়ারের পেনাল্টি সিগন্যাল — দলীয় স্কোর থেকে ${absEx} রান মাইনাস করা হয়েছে!`,
        `সময়ের মধ্যে ব্যাটিং না করায় ${absEx} রান পেনাল্টি কাটা হলো দলীয় সংগ্রহ থেকে।`,
      ];
      detail = (bn ? bnNeg : enNeg)[seed % enNeg.length];
    }
  }
  if (ball.commentary) detail = ball.commentary;

  if (tag === 'six' && !ball.commentary) {
    big += ` · ${tele.distance}m`;
    const distance = bn
      ? [`দূরত্ব প্রায় ${tele.distance} মিটার।`, `রিপ্লের হিসাবে ${tele.distance} মিটার দূরে বল।`, `আনুমানিক ${tele.distance} মিটারের উড়ান!`]
      : [`An estimated ${tele.distance} metres.`, `The virtual replay puts it at ${tele.distance} metres.`, `A projected flight of ${tele.distance} metres.`];
    telemetry = distance[ordinal % 3];
  }

  // Vivid wicket descriptions with bold hero player names
  if (tag === 'wicket' && ball.simulated && !ball.commentary && !ball.runs && ball.legal) {
    const d = tele.dismissal;
    const catchStyle = ordinal % 4;
    let desc = '';
    if (d === 'bowled') {
      desc = bn
        ? `প্রায় ${tele.speed} কিমি/ঘণ্টার গতির বলে স্টাম্প উড়ল!`
        : `The stumps fly at an estimated ${tele.speed} km/h!`;
      telemetry = bn ? `আনুমানিক বোলিং গতি — ${tele.speed} কিমি/ঘণ্টা` : `Estimated bowling speed — ${tele.speed} km/h`;
    } else if (d === 'caught & bowled') {
      desc = bn ? `**${bowler}** নিজের বলেই ক্ষিপ্রগতিতে ক্যাচটি লুফে নিলেন!` : `**${bowler}** takes a sharp return catch off his own bowling!`;
    } else if (d === 'runout') {
      desc = bn
        ? `⚡ দুর্দান্ত ডিরেক্ট হিটে রান আউট করলেন **${fName}**! ক্রিজের বাইরেই আটকে গেলেন **${batter}**!`
        : `⚡ Direct hit! Brilliant run-out by **${fName}** — **${batter}** is caught well short of the crease!`;
    } else if (d === 'caught') {
      if (catchStyle === 0) {
        desc = bn
          ? `🔥 অবিশ্বাস্য! বাউন্ডারি লাইন থেকে অসাধারণ এক জাম্প দিয়ে ক্যাচটি লুফে নিলেন **${fName}**!`
          : `🔥 Unbelievable! **${fName}** leaps high right on the boundary rope to pull off a stunner!`;
      } else if (catchStyle === 1) {
        desc = bn
          ? `👏 স্লিপে ডাইভ দিয়ে দুর্দান্ত এক ক্যাচ তালুবন্দি করলেন **${fName}**!`
          : `👏 Sharp diving catch in the slips by **${fName}**!`;
      } else if (catchStyle === 2) {
        desc = bn
          ? `মিড-অনে শান্ত মাথায় নিখুঁত ক্যাচটি ধরে ফেললেন **${fName}**।`
          : `Safe pair of hands! **${fName}** settles underneath it and completes a clean catch.`;
      } else {
        desc = bn
          ? `ডিপ মিড-উইকেটে দারুণ জাজমেন্টে ক্যাচটি নিলেন **${fName}**!`
          : `Judged to perfection in the deep by **${fName}**!`;
      }
    } else if (d === 'lbw') {
      desc = bn ? 'সরাসরি প্যাডে আঘাত — এলবিডব্লিউর ফাঁদে পড়লেন!' : 'Dead in front — trapped plumb LBW!';
    } else {
      desc = bn ? 'ক্রিজের বাইরে পা, বিদ্যুৎগতিতে স্টাম্পিংয়ে শেষ হলো লড়াই!' : 'Stepped out, missed it — lightning-fast stumping!';
    }
    detail = `${detail} ${desc}`;
  }

  if (tag === 'wicket' && !ball.commentary) detail += bn ? ` দলীয় স্কোর ${ball.score}/${ball.wickets}।` : ` The score is ${ball.score}/${ball.wickets}.`;
  if (ball.runs > 0 && ['wide', 'noball', 'wicket'].includes(tag) && !ball.commentary) detail += bn ? ` ব্যাট থেকে ${ball.runs} রানও যোগ হয়েছে।` : ` ${ball.runs} runs off the bat also count.`;
  if (match) {
    const m = milestoneAt(ball, balls, match);
    detail += m.map(e => ' ' + (bn ? e.detailBn : e.detailEn)).join('');
    const chase = chaseMessage(ball, match, lang, limit);
    if (chase && (ball.legal || ball.wicket)) detail += ' ' + chase;
  }
  if (match) {
    const pp = powerplayAt(match, ball.overIndex, ball.inningsIndex);
    if (pp) {
      const r = ball.creditedRuns ?? ball.runs;
      detail += bn ? ` ${pp.toUpperCase()}: এই বলে ${r} রান গণনা।` : ` ${pp.toUpperCase()}: ${r} credited runs on this ball.`;
    }
  }
  const badge: BallCommentary['badge'] = tag === 'wicket' ? 'W' : tag === 'six' ? '6' : tag === 'four' ? '4' : '';
  const speak = stripRichTags([lead, headline, detail, telemetry, humor, verdictTitle, verdict].filter(Boolean).join('. '));
  return { tag, badge, big, lead, headline, detail, humor, telemetry, verdict, verdictTitle, verdictTone, speak };
}

export function powerplayIntro(mode: NonNullable<ReturnType<typeof powerplayAt>>, lang: CommentaryLang) {
  const labels = {'bat-pp':'BAT PP','bowl-pp':'BOWL PP','bat-spp':'BAT SPP','bowl-spp':'BOWL SPP'};
  const rules = {'bat-pp':'Batter unrestricted · Bowler: max 3 fours/sixes','bowl-pp':'Bowler unrestricted · Batter: max 3 fours/sixes','bat-spp':'DOUBLE RUNS · 2×','bowl-spp':'HALF RUNS · 0.5× · Rounded up at .5'};
  const bnRules = {'bat-pp':'ব্যাটার স্বাধীন, বোলারের সর্বোচ্চ তিনটি ৪/৬','bowl-pp':'বোলার স্বাধীন, ব্যাটারের সর্বোচ্চ তিনটি ৪/৬','bat-spp':'এই ওভারের রান দ্বিগুণ','bowl-spp':'এই ওভারের রান অর্ধেক, .৫ হলে পূর্ণ সংখ্যায়'};
  const hype = lang==='bn'?'প্রস্তুত থাকুন! এবার শুরু হচ্ছে':'SIT TIGHT! IT’S TIME FOR';
  const outro = lang==='bn'?'উপভোগ করুন এই উত্তেজনাপূর্ণ ওভার!':'LET’S ENJOY THE ACTION!';
  const rule = lang==='bn'?bnRules[mode]:rules[mode];
  return {label:labels[mode],hype,outro,rule,speak:`${hype} ${labels[mode]}. ${rule}. ${outro}`};
}


export function testBreakIntro(kind: 'dinner' | 'tea', lang: CommentaryLang) {
  if (kind === 'dinner') {
    return lang === 'bn'
      ? { label: 'DINNER BREAK', rule: '৬ ওভার শেষে ১৫ মিনিটের নির্ধারিত বিরতি', outro: 'সময় শেষে খেলা পুনরায় শুরু হবে।' }
      : { label: 'DINNER BREAK', rule: '15-minute scheduled break after Over 6', outro: 'Play resumes automatically after the break.' };
  }
  return lang === 'bn'
    ? { label: 'TEA BREAK', rule: '১৩ ওভার শেষে ৫ মিনিটের নির্ধারিত বিরতি', outro: 'সময় শেষে দিনের শেষ সেশন শুরু হবে।' }
    : { label: 'TEA BREAK', rule: '5-minute scheduled break after Over 13', outro: 'Final session of the day resumes shortly.' };
}
