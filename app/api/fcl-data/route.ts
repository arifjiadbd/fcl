import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import * as XLSX from "xlsx";

// নতুন প্লেয়ার বা ছবি যোগ করলে যাতে পুরনো ক্যাশ আটকে না থাকে
export const revalidate = 3600;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toNum(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? "").replace(/,/g, "").trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formatExcelDate(val: any): string {
  if (!val) return "";
  const num = Number(val);
  if (!isNaN(num) && num > 20000 && num < 60000) {
    const utcDays = Math.floor(num - 25569);
    const dateInfo = new Date(utcDays * 86400 * 1000);
    return `${MONTHS[dateInfo.getUTCMonth()]} ${dateInfo.getUTCFullYear()}`;
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    return `${MONTHS[val.getMonth()]} ${val.getFullYear()}`;
  }
  const str = String(val).trim();
  const strNum = parseFloat(str);
  if (!isNaN(strNum) && strNum > 20000 && strNum < 60000) {
    const utcDays = Math.floor(strNum - 25569);
    const dateInfo = new Date(utcDays * 86400 * 1000);
    return `${MONTHS[dateInfo.getUTCMonth()]} ${dateInfo.getUTCFullYear()}`;
  }
  return str.slice(0, 10);
}

function formatBirthday(rawVal: any, formattedVal?: string): string {
  const fmt = String(formattedVal ?? "").trim();
  if (fmt && fmt !== "—" && !/^\d{5}(?:\.\d+)?$/.test(fmt)) {
    return fmt;
  }
  if (!rawVal) return "—";
  const num = Number(rawVal);
  if (!isNaN(num) && num > 1 && num < 60000) {
    const utcDays = Math.floor(num - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!isNaN(d.getTime())) {
      return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`;
    }
  }
  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    return `${rawVal.getDate()}-${MONTHS[rawVal.getMonth()]}`;
  }
  const str = String(rawVal).trim();
  return str || "—";
}

function getRowValue(row: any, ...targetKeys: string[]): string {
  if (!row || typeof row !== "object") return "";
  for (const k of targetKeys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") {
      return String(row[k]).trim();
    }
  }
  const normalizedTargets = targetKeys.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const actualKey of Object.keys(row)) {
    const norm = actualKey.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (
      normalizedTargets.includes(norm) &&
      row[actualKey] !== undefined &&
      row[actualKey] !== null &&
      String(row[actualKey]).trim() !== ""
    ) {
      return String(row[actualKey]).trim();
    }
  }
  return "";
}

/**
 * Excel শিটে AutoFilter বা Table রেঞ্জ লক থাকলে (!ref পুরনো রো-তে আটকে থাকলে)
 * সব আসল সেল স্ক্যান করে ডায়নামিকভাবে পুরো রেঞ্জ আনলক করে।
 */
function expandSheetRange(sheet: XLSX.WorkSheet | undefined) {
  if (!sheet) return;
  let minR = Infinity;
  let minC = Infinity;
  let maxR = -1;
  let maxC = -1;

  for (const key of Object.keys(sheet)) {
    if (key.startsWith("!")) continue;
    try {
      const addr = XLSX.utils.decode_cell(key);
      if (addr.r < minR) minR = addr.r;
      if (addr.c < minC) minC = addr.c;
      if (addr.r > maxR) maxR = addr.r;
      if (addr.c > maxC) maxC = addr.c;
    } catch {
      // Ignore non-cell keys
    }
  }

  if (maxR >= 0 && maxC >= 0) {
    sheet["!ref"] = XLSX.utils.encode_range({
      s: { r: Math.min(minR, 0), c: Math.min(minC, 0) },
      e: { r: maxR, c: maxC },
    });
  }
}

/**
 * Vercel/Linux কেস-সেন্সিটিভ হওয়ায় public/players ফোল্ডারে ফাইলের আসল নাম ম্যাচ করে।
 */
function createPhotoResolver(): (raw: string) => string {
  const playersDir = path.join(process.cwd(), "public", "players");
  const exactSet = new Set<string>();
  const lowerMap = new Map<string, string>();
  const stemMap = new Map<string, string>();

  try {
    if (fs.existsSync(playersDir)) {
      const files = fs.readdirSync(playersDir);
      for (const file of files) {
        exactSet.add(file);
        const lower = file.toLowerCase();
        lowerMap.set(lower, file);
        const dotIdx = lower.lastIndexOf(".");
        if (dotIdx > 0) {
          const stem = lower.slice(0, dotIdx);
          if (!stemMap.has(stem)) stemMap.set(stem, file);
        }
      }
    }
  } catch {
    // Fallback to raw filename if directory scan is unavailable
  }

  return (raw: string): string => {
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed === "—" ||
      trimmed.startsWith("/") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("data:")
    ) {
      return trimmed;
    }
    if (exactSet.has(trimmed)) return trimmed;
    const lower = trimmed.toLowerCase();
    if (lowerMap.has(lower)) return lowerMap.get(lower)!;
    const dotIdx = lower.lastIndexOf(".");
    const stem = dotIdx > 0 ? lower.slice(0, dotIdx) : lower;
    if (stemMap.has(stem)) return stemMap.get(stem)!;
    return trimmed;
  };
}

// 🌟 প্লেয়ার পেজের সাথে হুবহু মিল রেখে সঠিক রোল ডিটেকশন ফাংশন
function calculateAutomaticRole(runAvg: number, wkAvg: number, matches: number, manualRole?: string): string {
  if (matches === 0) return manualRole || "Promising Player";

  if (runAvg >= 13 && wkAvg >= 1.5) {
    return "VIP All-Rounder";
  } else if (runAvg >= 9 && wkAvg >= 1.2) {
    return "Bowling All-Rounder";
  } else if (runAvg >= 9 && wkAvg >= 0.8) {
    return "All-Rounder";
  } else if (runAvg > 10 && wkAvg < 0.8) {
    return "Batsman";
  } else if (runAvg < 10 && wkAvg >= 1.0) {
    return "Bowler";
  } else {
    return "Promising Player";
  }
}

export async function GET() {
  try {
    const filePath = path.join(process.cwd(), "public", "fcl-data.xlsx");

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "fcl-data.xlsx file not found" }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(filePath);
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });
    const resolvePhoto = createPhotoResolver();

    // ১. Overall শিট (ডায়নামিক রেঞ্জ — নতুন যত রো যোগ হবে সব অটোমেটিক রিড হবে)
    const overallSheetName = workbook.SheetNames.includes("Overall") ? "Overall" : workbook.SheetNames[0];
    const overallSheet = workbook.Sheets[overallSheetName];
    expandSheetRange(overallSheet);

    const rawOverall: any[] = XLSX.utils.sheet_to_json(overallSheet, { defval: "" });
    const formattedOverall: any[] = XLSX.utils.sheet_to_json(overallSheet, { defval: "", raw: false });

    const players = rawOverall
      .map((row, idx) => ({ row, fmtRow: formattedOverall[idx] || {} }))
      .filter(({ row }) => {
        const fullName = getRowValue(row, "Full Name", "Name", "Player Name");
        const nickName = getRowValue(row, "FCL Player Nick Name", "Nick Name", "Nickname", "Players");
        const photoVal = getRowValue(row, "Player Image", "PlayerImage", "Photo", "Photo URL", "Image");
        return Boolean(fullName || nickName || photoVal);
      })
      .map(({ row, fmtRow }, index) => {
        const fullName = getRowValue(row, "Full Name", "Name", "Player Name");
        const nickName = getRowValue(row, "FCL Player Nick Name", "Nick Name", "Nickname", "Players");
        const displayName = fullName || nickName || `Player ${index + 1}`;

        const matches = toNum(getRowValue(row, "Total Match", "Total Matches", "Matches", "M"));
        const runs = toNum(getRowValue(row, "Total Runs", "Runs", "RUN"));
        const wickets = toNum(getRowValue(row, "Total Wickets", "Wickets", "W"));
        const innings = toNum(getRowValue(row, "Innings", "IN"));
        const notOut = toNum(getRowValue(row, "Not Out", "NO"));

        // বোলিং এভারেজ
        const rawWk = getRowValue(row, "Wk Avg.", "Wk Avg", "Bowling Avg", "Wicket Avg");
        let wkAvgNum = 0;
        if (rawWk && !isNaN(Number(rawWk)) && Number(rawWk) > 0) {
          wkAvgNum = Number(rawWk);
        } else if (matches > 0 && wickets > 0) {
          wkAvgNum = wickets / matches;
        }
        const wkAvg = wkAvgNum.toFixed(2);

        // ব্যাটিং এভারেজ
        const rawRun = getRowValue(row, "Run Avg.", "Run Avg", "Batting Avg");
        let runAvgNum = 0;
        if (rawRun && !isNaN(Number(rawRun)) && Number(rawRun) > 0) {
          runAvgNum = Number(rawRun);
        } else if (runs > 0) {
          const dismissals = innings - notOut;
          runAvgNum = dismissals > 0 ? runs / dismissals : (innings > 0 ? runs / innings : 0);
        }
        const runAvg = runAvgNum.toFixed(2);

        // 🌟 সঠিক রোল ক্যালকুলেট করা হলো (খেলার ডাটা না থাকলেও Promising Player / ম্যানুয়াল রোল থাকবে)
        const manualRole = getRowValue(row, "Player Role", "Role");
        const role = calculateAutomaticRole(runAvgNum, wkAvgNum, matches, manualRole);

        // 🌟 এক্সেলের 'Player Image' বা ছবির নাম রিড করা ও ফাইলের সঠিক নাম ম্যাচ করা
        const rawPhoto = getRowValue(row, "Player Image", "PlayerImage", "Photo", "Photo URL", "Image") || "";
        const photoVal = resolvePhoto(rawPhoto);

        // 🌟 বার্থডে বা জন্মতারিখ রিড করা (টেক্সট বা Excel Date যেভাবেই থাকুক সুন্দর ফরম্যাটে আসবে)
        const rawBirthday = getRowValue(row, "Birthday", "Birth Date", "DOB", "BirthDay");
        const fmtBirthday = getRowValue(fmtRow, "Birthday", "Birth Date", "DOB", "BirthDay");
        const birthdayVal = formatBirthday(rawBirthday, fmtBirthday);

        const facebookLink = getRowValue(row, "Facebook Link", "Facebook", "FB Link") || "";

        return {
          id: index + 1,
          name: displayName,
          nickName,
          role,
          totalTournament: toNum(getRowValue(row, "Total Tournament", "Total Tournaments")),
          matches,
          runs,
          wickets,
          innings,
          notOut,
          fours: toNum(getRowValue(row, "Total 4's", "4's", "Fours")),
          sixes: toNum(getRowValue(row, "Total 6's", "6's", "Sixes")),
          hatTricks: toNum(getRowValue(row, "Hat-Trick", "HatTrick", "Hat Tricks")),
          mom: toNum(getRowValue(row, "MOM (Man Of The Match)", "MOM")),
          cpom: toNum(getRowValue(row, "CPOM (T (Cool Player Of The Match) 2nd Position Of MOM", "CPOM")),
          mot: toNum(getRowValue(row, "MOT (Man Of The Tournament)", "MOT")),
          cpot: toNum(getRowValue(row, "CPOT (Cool Player Of The Tournament) 2nd Position Of MOT", "CPOT")),
          champion: toNum(getRowValue(row, "Champion")),
          runnersUp: toNum(getRowValue(row, "Runner-Up", "Runners-Up", "Runner Up")),
          totalFinal: toNum(getRowValue(row, "Total Final", "Total Finals")),
          lastPlayed: getRowValue(row, "Last Played Tournament", "Last Played") || "—",
          highestRunScorer: toNum(getRowValue(row, "Highest Run Scorer")),
          topWicketTaker: toNum(getRowValue(row, "Top Wicket Taker")),
          debutYear: formatExcelDate(getRowValue(row, "Dabut Year (Month/Year)", "Debut Year", "Debut Date")),
          debutTournament: getRowValue(row, "Dabut Tournament:", "Dabut Tournament", "Debut Tournament:", "Debut Tournament") || "—",
          debutTeam: getRowValue(row, "Dabut Team Name", "Debut Team Name", "Debut Team") || "—",
          maxRuns: toNum(getRowValue(row, "Max Runs In Tournament")),
          maxWickets: toNum(getRowValue(row, "Max Wickets In Tournament")),
          runAvg,
          wkAvg,
          birthday: birthdayVal, // 🌟 বার্থডে প্রপার্টি যুক্ত করা হলো
          facebookLink,
          photo: photoVal,
          photoUrl: photoVal,
        };
      });

    // ২. Tournaments শিট (ডায়নামিক রেঞ্জ)
    let tournamentsData: any[] = [];
    if (workbook.SheetNames.includes("Tournaments")) {
      const tourSheet = workbook.Sheets["Tournaments"];
      expandSheetRange(tourSheet);
      const rawTour: any[] = XLSX.utils.sheet_to_json(tourSheet, { defval: "" });

      // Tournaments শিটে প্লেয়ারের নাম থাকে Name কলামে (nickname);
      // PLAYERS কলাম পুরোপুরি ফাঁকা। আগে playerName শুধু PLAYERS থেকে
      // নেওয়ায় সবসময় "" আসত — Records পেজে 0 Players, ফাঁকা squad,
      // Top Scorer/Wicket/MOT/CPOT "—" দেখাত। এখন Name-এ fallback।
      // Team-header row (নাম = দলের নাম / "#..." / "TEAM ..." এবং
      // ম্যাচ সংখ্যা নেই) প্লেয়ার নয় — সেগুলোর playerName ফাঁকা থাকবে,
      // যাতে দলের নাম প্লেয়ার হিসেবে গোনা না হয়।
      // "→ → #চিটাগং ভিক্টোরিয়ান্স ← ←" ধরনের header-ও ধরতে হবে —
      // তীর/# সব বাদ দিয়ে শুধু অক্ষর/সংখ্যা রাখলে দলের নামের সাথে মেলে।
      const normName = (v: string) =>
        v
          .replace(/[^\p{L}\p{N}]+/gu, " ")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();

      tournamentsData = rawTour
        .filter((row) => getRowValue(row, "PLAYERS", "Name", "Player Name"))
        .map((row) => {
          const rowName = getRowValue(row, "Name");
          const teamName = getRowValue(row, "Team Name Of The Player", "Team");
          // M কলামে header row-তে "-" বা "Team : ..." লেখা থাকে —
          // শুধু সংখ্যা থাকলেই আসল প্লেয়ার row (0 ম্যাচের squad সদস্যও ধরা হবে)
          const hasMatches =
            row["M"] !== undefined &&
            row["M"] !== null &&
            String(row["M"]).trim() !== "" &&
            Number.isFinite(Number(row["M"]));
          const isTeamHeader =
            !hasMatches &&
            (normName(rowName) === normName(teamName) ||
              /^[^\p{L}\p{N}]*#/u.test(rowName.trim()) ||
              /^team\b/i.test(rowName.trim()) ||
              /^replacement hire$/i.test(rowName.trim()));
          return {
          name: rowName,
          playerName:
            getRowValue(row, "PLAYERS", "Player Name") ||
            (isTeamHeader ? "" : rowName),
          tournament: getRowValue(row, "TOURNAMENT", "Tournament"),
          team: getRowValue(row, "Team Name Of The Player", "Team"),
          matches: toNum(row["M"]),
          runs: toNum(row["RUN"]),
          wickets: toNum(row["W"]),
          innings: toNum(row["IN"]),
          notOut: toNum(row["NO"]),
          fours: toNum(row["4's"]),
          sixes: toNum(row["6's"]),
          hatTrick: toNum(row["Hat-Trick"]),
          mom: toNum(row["MOM"]),
          cpom: toNum(row["CPOM/SAPOM"]),
          motCpot: getRowValue(row, "MOT/CPOT"),
          chamRu: getRowValue(row, "Cham/RU"),
          time: formatExcelDate(row["TOURNAMENT TIME (Month-Year)"]),
          topScorer: toNum(row["TOP SCORER"]),
          topWicket: toNum(row["TOP WICKET"]),
          };
        });
    }

    return NextResponse.json(
      { players, tournaments: tournamentsData },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error: any) {
    console.error("Error reading fcl-data.xlsx:", error);
    return NextResponse.json({ error: "Failed to parse excel file" }, { status: 500 });
  }
}
