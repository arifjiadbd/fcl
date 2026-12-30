'use client';

import { useState, useEffect, useRef } from 'react';
import NewspaperForm from './NewspaperForm';
import { SITE_THEME_LIST, SITE_THEMES, TOURNAMENT_PRESET_LIST, DEFAULT_TOURNAMENT_CONFIG, normalizeShowcaseImageUrl, resolveEffectiveThemeId } from '@/lib/siteThemes';

export default function SuperAdminHub() {

  const [enteredPin, setEnteredPin] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | success | error
  const [rotation, setRotation] = useState(0);
  const [mounted, setMounted] = useState(false); // ✅ হাইড্রেশন ফিক্স
  const inputRef = useRef(null);

  useEffect(() => {
    let alive = true;
    localStorage.removeItem('fcl_admin_auth');
    fetch('/api/newspaper', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'session'})})
      .then(r => r.json()).then(d => { if(alive) setIsAuthenticated(d.authenticated === true); })
      .catch(() => {}).finally(() => { if(alive) setMounted(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (enteredPin.length !== 6) return;
    let alive = true;
    setStatus('checking');
    fetch('/api/newspaper', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'login',pin:enteredPin})})
      .then(async r => { const d = await r.json(); if(!r.ok) throw Error(d.message); if(alive){setStatus('success');setIsAuthenticated(true);setEnteredPin('');} })
      .catch(err => { if(alive){setStatus('error');setEnteredPin('');setRotation(0);alert(err.message || 'Login failed');setStatus('idle');} });
    return () => {alive=false;};
  }, [enteredPin]);

  // মোবাইলে কীবোর্ড খোলা রাখার জন্য অটো-ফোকাস
  useEffect(() => {
    if (mounted && !isAuthenticated && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isAuthenticated, mounted]);

  const [selectedForm, setSelectedForm] = useState('memories');
  const [mode, setMode] = useState('add');
  const [existingRecords, setExistingRecords] = useState([]);
  const [selectedRowIndex, setSelectedRowIndex] = useState(null);
  const [searchQuery, setSearchQuery] = useState(''); // 🌟 সার্চ কুয়েরির জন্য স্টেট

  // ✅ সমস্ত শিটের স্ক্রিপ্ট ইউআরএল
  const MEMORIES_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx3Zz8Vbr3r8aTtlpxmslqiyDXpGciX_g5NUIvDjDHK2hpxAWfBXeULtEPU4ICXYMf9uw/exec";
  const THRILLERS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzz_E-ynaL_pajp7l36WWBF7p1VvwWMhev4xTzH66A36hKg6G3Up1mNIQHBWaG9s6fA/exec";
  const FCL_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwMzgj1DMlIk45ZXw9L9Qb-e44GGFBOM0epr0zGN4TtOP2uc6cqe_nJhyBFOAf-4o2PmQ/exec";
  const FCL_MATCHES_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwn6-BfO0b2jxco5csvSx7ymSafVPmvbhwKP-2Uh2-COdCDNMNl1VLloEZjR3uh7fonvw/exec"; // 🌟 fcl-matches Script URL

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // 🎨 Central Event Theme Engine State (All Days, Custom Messages & 100% Custom Tournament Mode)
  const [siteThemeId, setSiteThemeId] = useState('new_year_2027');
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [calendarGiftEnabled, setCalendarGiftEnabled] = useState(true);
  const [customMsgTitle, setCustomMsgTitle] = useState('');
  const [customMsgText, setCustomMsgText] = useState('');
  const [tournamentCfg, setTournamentCfg] = useState({ ...DEFAULT_TOURNAMENT_CONFIG });
  const [tourImgInput, setTourImgInput] = useState('');
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeStatus, setThemeStatus] = useState('');
  const [themeStorage, setThemeStorage] = useState('');
  const tourFileRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch('/api/site-config', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (typeof d?.activeTheme === 'string' && SITE_THEMES[d.activeTheme]) {
          setSiteThemeId(d.activeTheme);
        } else if (typeof d?.newYear2027 === 'boolean') {
          setSiteThemeId(d.newYear2027 ? 'new_year_2027' : 'none');
        }
        if (typeof d?.autoSchedule === 'boolean') setAutoSchedule(d.autoSchedule);
        if (typeof d?.calendarGiftEnabled === 'boolean') setCalendarGiftEnabled(d.calendarGiftEnabled);
        if (typeof d?.customMessageTitle === 'string') setCustomMsgTitle(d.customMessageTitle);
        if (typeof d?.customMessageText === 'string') setCustomMsgText(d.customMessageText);
        if (d?.tournament && typeof d.tournament === 'object') {
          setTournamentCfg({
            ...DEFAULT_TOURNAMENT_CONFIG,
            ...d.tournament,
            images: Array.isArray(d.tournament.images) ? d.tournament.images.slice(0, 3) : [],
          });
        }
        if (d?.storage) setThemeStorage(d.storage);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleAddTournamentImgUrl = () => {
    const clean = tourImgInput.trim();
    if (!clean) return;
    setTournamentCfg(prev => {
      const existing = Array.isArray(prev.images) ? prev.images : [];
      if (existing.length >= 3) return prev;
      return { ...prev, images: [...existing, clean] };
    });
    setTourImgInput('');
  };

  // Compress uploaded mini badge to a crisp ~84x84 JPEG (< 2.2 KB) so Google Apps Script PropertiesService always saves cleanly
  const handleUploadTournamentMiniPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if ((tournamentCfg.images || []).length >= 3) {
      setThemeStatus('⚠️ সর্বোচ্চ ৩টি ছোট ছবি যোগ করা যাবে (ডিজাইন ক্লিন রাখার জন্য)।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 84;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
        setTournamentCfg(prev => ({
          ...prev,
          images: [...(prev.images || []).slice(0, 2), dataUrl],
        }));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveTournamentImg = (idx) => {
    setTournamentCfg(prev => ({
      ...prev,
      images: (prev.images || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSaveSiteTheme = async () => {
    setThemeSaving(true);
    setThemeStatus('');
    try {
      const payload = {
        activeTheme: siteThemeId,
        autoSchedule,
        calendarGiftEnabled,
        customMessageTitle: customMsgTitle.trim(),
        customMessageText: customMsgText.trim(),
        tournament: {
          ...tournamentCfg,
          images: (tournamentCfg.images || []).slice(0, 3),
        },
        newYear2027: siteThemeId === 'new_year_2027',
      };
      const res = await fetch('/api/site-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data?.status !== 'success') {
        throw new Error(data?.message || 'Save failed');
      }
      if (data?.storage) setThemeStorage(data.storage);
      window.dispatchEvent(new CustomEvent('fcl-site-config-changed', { detail: payload }));
      const effId = resolveEffectiveThemeId({ activeTheme: siteThemeId, autoSchedule });
      const effTheme = SITE_THEMES[effId] || SITE_THEMES.none;
      const liveLabel = effId === 'fcl_special'
        ? `🏆 ${(tournamentCfg.title || '').trim() || 'Tournament Mode'}`
        : `${effTheme.emoji} ${effTheme.labelBn}`;
      setThemeStatus(
        effId === 'none'
          ? '✅ Saved! সব ইভেন্ট থিম OFF — সাইট এখন ক্লিন নরমাল মোডে আছে।'
          : `✅ Saved! এখন পুরো সাইটে চালু আছে: ${liveLabel}`
      );
    } catch (err) {
      setThemeStatus('❌ ' + (err instanceof Error ? err.message : 'Save failed'));
    } finally {
      setThemeSaving(false);
    }
  };

  // 🌟 ডেট সুন্দরভাবে ফরম্যাট করার হেল্পার ফাংশন
  const formatDateDisplay = (dateString) => {
    if (!dateString) return '';
    if (!dateString.includes('T')) return dateString;
    
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      
      const day = d.getUTCDate();
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = months[d.getUTCMonth()];
      const year = String(d.getUTCFullYear()).slice(-2);
      
      return `${day}-${month}-${year}`;
    } catch (e) {
      return dateString;
    }
  };

  const [memoriesData, setMemoriesData] = useState({
    sheetType: 'Memories',
    category: 'স্মৃতিচারণ (Memories / Nostalgia)',
    title: '', author: '', date: '', fbPostUrl: '', content: ''
  });

  const [extraData, setExtraData] = useState({
    sheetType: 'Extraordinary Performance',
    part: '', matchYear: '', playerName: '', performanceTitle: '', tournamentMatch: '', description: '', facebookLink: '', photo: ''
  });

  const [hvmData, setHvmData] = useState({
    sheetType: 'High Voltage Matches',
    matchTitle: '', tournament: '', date: '', description: '', facebookLink: '', thumbnail: ''
  });

  // 🌟 FCL Overall Players Data (ইনঅ্যাক্টিভ হিসেবে কোডে রাখা হলো)
  const [fclOverallData, setFclOverallData] = useState({
    sheetType: 'Overall',
    'FCL Player Nick Name': '',
    'Full Name': '',
    'Total Tournament': '',
    'Total Match': '',
    'Total Runs': '',
    'Total Wickets': '',
    'Innings': '',
    'Not Out': '',
    "Total 4's": '',
    "Total 6's": '',
    'Hat-Trick': '',
    'MOM (Man Of The Match)': '',
    'CPOM (T (Cool Player Of The Match) 2nd Position Of MOM': '',
    'MOT (Man Of The Tournament)': '',
    'CPOT (Cool Player Of The Tournament) 2nd Position Of MOT': '',
    'Champion': '',
    'Runner-Up': '',
    'Total Final': '',
    'Last Played Tournament': '',
    'Highest Run Scorer': '',
    'Top Wicket Taker': '',
    'Dabut Year (Month/Year)': '',
    'Dabut Tournament:': '',
    'Dabut Team Name': '',
    'Max Runs In Tournament': '',
    'Max Wickets In Tournament': '',
    'Player Image': '',
    'Birthday': ''
  });

  // 🌟 FCL Tournaments Data (ইনঅ্যাক্টিভ হিসেবে কোডে রাখা হলো)
  const [fclTourData, setFclTourData] = useState({
    sheetType: 'Tournaments',
    'Name': '',
    'PLAYERS': '',
    'TOURNAMENT': '',
    'Team Name Of The Player': '',
    'M': '',
    'RUN': '',
    'W': '',
    'IN': '',
    'NO': '',
    "4's": '',
    "6's": '',
    'Hat-Trick': '',
    'MOM': '',
    'CPOM/SAPOM': '',
    'MOT/CPOT': '',
    'Cham/RU': '',
    'TOURNAMENT TIME (Month-Year)': '',
    'TOP SCORER': '',
    'TOP WICKET': ''
  });

  // 🌟 FCL Matches Data
  const [fclMatchesData, setFclMatchesData] = useState({
    date: '',
    year: '',
    month: '',
    matchTitle: '',
    category: 'Friendly Match', // ডিফল্ট ফিক্সড ক্যাটাগরি
    format: '', // Blank = automatic detection
    event: '', // Series / Tournament Event name (Column I)
    summary: '',
    link: ''
  });

  const categoriesList = ["স্মৃতিচারণ (Memories / Nostalgia)", "গান (Song)", "কবিতা (Poem)", "গল্প (Story)", "কৌতুক (Humor)"];
  const matchCategoriesList = ["Friendly Match", "Series Match", "Series Home", "Tournament Match", "Tournament Home", "Test Match", "Special Match"];

  useEffect(() => {
    if (isAuthenticated && selectedForm !== 'newspaper') {
      let url = MEMORIES_SCRIPT_URL;
      if (selectedForm === 'extraordinary' || selectedForm === 'hvm') {
        url = THRILLERS_SCRIPT_URL;
      } else if (selectedForm === 'fcl_overall' || selectedForm === 'fcl_tournaments') {
        url = FCL_SCRIPT_URL;
      } else if (selectedForm === 'fcl_matches') {
        url = FCL_MATCHES_SCRIPT_URL;
      }

      fetch(url)
        .then(res => res.json())
        .then(data => {
          let fetched = [];
          if (selectedForm === 'memories') fetched = data.memories || [];
          if (selectedForm === 'extraordinary') fetched = data.extraordinary || [];
          if (selectedForm === 'hvm') fetched = data.highVoltage || [];
          if (selectedForm === 'fcl_overall') fetched = data.players || [];
          if (selectedForm === 'fcl_tournaments') fetched = data.tournaments || [];
          if (selectedForm === 'fcl_matches') fetched = data.matches || [];

          // 🌟 লেটেস্ট রেকর্ড সবার উপরে দেখানোর জন্য রিভার্স করা হলো
          setExistingRecords([...fetched].reverse());
        })
        .catch(err => console.error("Error fetching sheet data:", err));
    }
  }, [isAuthenticated, selectedForm, message]);

  const matchFormatOptions = Array.from(new Set([
    'ODI', 'ODI+', 'T10', 'T10+', 'T20', 'T20+', 'Test', 'Tournament', 'Series',
    ...(selectedForm === 'fcl_matches' ? existingRecords.map(r => String(r.Format ?? r.format ?? r['Match Format'] ?? '').trim()).filter(Boolean) : [])
  ])).filter(f => f.toLowerCase() !== 'all');
  const normalizeManualFormat = (value) => {
    const v = String(value || '').trim().replace(/\s+/g, ' ');
    const compact = v.replace(/\s+/g, '').toUpperCase();
    if (/^(?:ODI|T\d+)\+?$/.test(compact)) return compact;
    return matchFormatOptions.find(f => f.toLowerCase() === v.toLowerCase()) || v;
  };

  const matchEventOptions = selectedForm === 'fcl_matches'
    ? Array.from(new Set(
        existingRecords.flatMap(r => {
          const ev = String(r.Event ?? r.event ?? '').trim();
          const cat = String(r.Category ?? r.category ?? '').toLowerCase();
          const title = String(r['Match Title'] ?? r.matchTitle ?? '').trim();
          const vals = [];
          if (ev) vals.push(ev);
          if ((cat.includes('home') || cat === 'series' || cat === 'tournament') && title) vals.push(title);
          return vals;
        }).filter(v => v && v.toLowerCase() !== 'all')
      ))
    : [];

  const normalizeEventName = (value) => {
    const v = String(value || '').trim().replace(/\s+/g, ' ');
    return matchEventOptions.find(ev => ev.toLowerCase() === v.toLowerCase()) || v;
  };

  // 🌟 ফিল্টার করা রেকর্ডস (সার্চ কুয়েরির জন্য)
  const filteredRecords = existingRecords.filter((rec) => {
    const titleText = rec['title'] || rec['Performance Title'] || rec['Match Title'] || rec['Full Name'] || rec['name'] || rec['PLAYERS'] || rec['matchTitle'] || '';
    const authorText = rec['author'] || rec['Player Name'] || rec['Tournament'] || rec['event'] || rec['Event'] || rec['category'] || rec['summary'] || '';
    const dateText = formatDateDisplay(rec['date'] || rec['Date'] || '');
    const combined = `${dateText} ${titleText} (${authorText})`.toLowerCase();
    return combined.includes(searchQuery.toLowerCase());
  });

  const handleRecordSelect = (e) => {
    const rowIndexVal = e.target.value;
    if (rowIndexVal === "add") {
      setMode('add');
      setSelectedRowIndex(null);
      resetForms();
    } else {
      setMode('edit');
      const record = existingRecords.find(r => String(r.rowIndex) === String(rowIndexVal));
      if (!record) return;
      setSelectedRowIndex(record.rowIndex);

      if (selectedForm === 'memories') {
        setMemoriesData({
          sheetType: 'Memories',
          category: record['category'] || categoriesList[0],
          title: record['title'] || '',
          author: record['author'] || '',
          date: formatDateDisplay(record['date'] || ''),
          fbPostUrl: record['fbPostUrl'] || '',
          content: record['content'] || ''
        });
      } else if (selectedForm === 'extraordinary') {
        setExtraData({
          sheetType: 'Extraordinary Performance',
          part: record['Part'] || '',
          matchYear: record['Match Year'] || '',
          playerName: record['Player Name'] || '',
          performanceTitle: record['Performance Title'] || '',
          tournamentMatch: record['Tournament & Match'] || '',
          description: record['Description'] || '',
          facebookLink: record['Facebook Link'] || '',
          photo: record['Photo'] || ''
        });
      } else if (selectedForm === 'hvm') {
        setHvmData({
          sheetType: 'High Voltage Matches',
          matchTitle: record['Match Title'] || '',
          tournament: record['Tournament'] || '',
          date: formatDateDisplay(record['Date'] || ''),
          description: record['Description'] || '',
          facebookLink: record['Facebook Link'] || '',
          thumbnail: record['Thumbnail / Photo'] || ''
        });
      } else if (selectedForm === 'fcl_overall') {
        setFclOverallData({
          sheetType: 'Overall',
          'FCL Player Nick Name': record['FCL Player Nick Name'] || record['nickName'] || record['Nick Name'] || '',
          'Full Name': record['Full Name'] || record['name'] || '',
          'Total Tournament': record['Total Tournament'] || record['totalTournament'] || record['Total Tournaments'] || '',
          'Total Match': record['Total Match'] || record['matches'] || '',
          'Total Runs': record['Total Runs'] || record['runs'] || '',
          'Total Wickets': record['Total Wickets'] || record['wickets'] || '',
          'Innings': record['Innings'] || record['innings'] || '',
          'Not Out': record['Not Out'] || record['notOut'] || '',
          "Total 4's": record["Total 4's"] || record['fours'] || '',
          "Total 6's": record["Total 6's"] || record['sixes'] || '',
          'Hat-Trick': record['Hat-Trick'] || record['hatTricks'] || '',
          'MOM (Man Of The Match)': record['MOM (Man Of The Match)'] || record['mom'] || '',
          'CPOM (T (Cool Player Of The Match) 2nd Position Of MOM': record['CPOM (T (Cool Player Of The Match) 2nd Position Of MOM'] || record['cpom'] || '',
          'MOT (Man Of The Tournament)': record['MOT (Man Of The Tournament)'] || record['mot'] || '',
          'CPOT (Cool Player Of The Tournament) 2nd Position Of MOT': record['CPOT (Cool Player Of The Tournament) 2nd Position Of MOT'] || record['cpot'] || '',
          'Champion': record['Champion'] || record['champion'] || '',
          'Runner-Up': record['Runner-Up'] || record['runnersUp'] || '',
          'Total Final': record['Total Final'] || record['totalFinal'] || '',
          'Last Played Tournament': record['Last Played Tournament'] || record['lastPlayed'] || '',
          'Highest Run Scorer': record['Highest Run Scorer'] || record['highestRunScorer'] || '',
          'Top Wicket Taker': record['Top Wicket Taker'] || record['topWicketTaker'] || '',
          'Dabut Year (Month/Year)': record['Dabut Year (Month/Year)'] || record['debutYear'] || '',
          'Dabut Tournament:': record['Dabut Tournament:'] || record['debutTournament'] || '',
          'Dabut Team Name': record['Dabut Team Name'] || record['debutTeam'] || '',
          'Max Runs In Tournament': record['Max Runs In Tournament'] || record['maxRuns'] || '',
          'Max Wickets In Tournament': record['Max Wickets In Tournament'] || record['maxWickets'] || '',
          'Player Image': record['Player Image'] || record['photoUrl'] || '',
          'Birthday': record['Birthday'] || record['birthday'] || ''
        });
      } else if (selectedForm === 'fcl_tournaments') {
        setFclTourData({
          sheetType: 'Tournaments',
          'Name': record['Name'] || record['name'] || '',
          'PLAYERS': record['PLAYERS'] || record['playerName'] || '',
          'TOURNAMENT': record['TOURNAMENT'] || record['tournament'] || '',
          'Team Name Of The Player': record['Team Name Of The Player'] || record['team'] || '',
          'M': record['M'] || record['matches'] || '',
          'RUN': record['RUN'] || record['runs'] || '',
          'W': record['W'] || record['wickets'] || '',
          'IN': record['IN'] || record['innings'] || '',
          'NO': record['NO'] || record['notOut'] || '',
          "4's": record["4's"] || record['fours'] || '',
          "6's": record["6's"] || record['sixes'] || '',
          'Hat-Trick': record['Hat-Trick'] || record['hatTrick'] || '',
          'MOM': record['MOM'] || record['mom'] || '',
          'CPOM/SAPOM': record['CPOM/SAPOM'] || record['cpom'] || '',
          'MOT/CPOT': record['MOT/CPOT'] || record['motCpot'] || '',
          'Cham/RU': record['Cham/RU'] || record['chamRu'] || '',
          'TOURNAMENT TIME (Month-Year)': record['TOURNAMENT TIME (Month-Year)'] || record['time'] || '',
          'TOP SCORER': record['TOP SCORER'] || record['topScorer'] || '',
          'TOP WICKET': record['TOP WICKET'] || record['topWicket'] || ''
        });
      } else if (selectedForm === 'fcl_matches') {
        setFclMatchesData({
          date: formatDateDisplay(record['date'] || ''),
          year: record['year'] || '',
          month: record['month'] || '',
          matchTitle: record['matchTitle'] || '',
          category: record['category'] || matchCategoriesList[0],
          format: String(record.Format ?? record.format ?? record['Match Format'] ?? '').trim(),
          event: String(record.Event ?? record.event ?? '').trim(),
          summary: record['summary'] || '',
          link: record['link'] || ''
        });
      }
    }
  };

  const resetForms = () => {
    setMemoriesData({ sheetType: 'Memories', category: categoriesList[0], title: '', author: '', date: '', fbPostUrl: '', content: '' });
    setExtraData({ sheetType: 'Extraordinary Performance', part: '', matchYear: '', playerName: '', performanceTitle: '', tournamentMatch: '', description: '', facebookLink: '', photo: '' });
    setHvmData({ sheetType: 'High Voltage Matches', matchTitle: '', tournament: '', date: '', description: '', facebookLink: '', thumbnail: '' });
    setFclOverallData({
      sheetType: 'Overall', 'FCL Player Nick Name': '', 'Full Name': '', 'Total Tournament': '', 'Total Match': '', 'Total Runs': '', 'Total Wickets': '', 'Innings': '', 'Not Out': '', "Total 4's": '', "Total 6's": '', 'Hat-Trick': '', 'MOM (Man Of The Match)': '', 'CPOM (T (Cool Player Of The Match) 2nd Position Of MOM': '', 'MOT (Man Of The Tournament)': '', 'CPOT (Cool Player Of The Tournament) 2nd Position Of MOT': '', 'Champion': '', 'Runner-Up': '', 'Total Final': '', 'Last Played Tournament': '', 'Highest Run Scorer': '', 'Top Wicket Taker': '', 'Dabut Year (Month/Year)': '', 'Dabut Tournament:': '', 'Dabut Team Name': '', 'Max Runs In Tournament': '', 'Max Wickets In Tournament': '', 'Player Image': '', 'Birthday': ''
    });
    setFclTourData({
      sheetType: 'Tournaments', 'Name': '', 'PLAYERS': '', 'TOURNAMENT': '', 'Team Name Of The Player': '', 'M': '', 'RUN': '', 'W': '', 'IN': '', 'NO': '', "4's": '', "6's": '', 'Hat-Trick': '', 'MOM': '', 'CPOM/SAPOM': '', 'MOT/CPOT': '', 'Cham/RU': '', 'TOURNAMENT TIME (Month-Year)': '', 'TOP SCORER': '', 'TOP WICKET': ''
    });
    setFclMatchesData({ date: '', year: '', month: '', matchTitle: '', category: matchCategoriesList[0], format: '', event: '', summary: '', link: '' });
  };

  const getTargetUrl = () => {
    if (selectedForm === 'memories') return MEMORIES_SCRIPT_URL;
    if (selectedForm === 'extraordinary' || selectedForm === 'hvm') return THRILLERS_SCRIPT_URL;
    if (selectedForm === 'fcl_overall' || selectedForm === 'fcl_tournaments') return FCL_SCRIPT_URL;
    if (selectedForm === 'fcl_matches') return FCL_MATCHES_SCRIPT_URL;
    return MEMORIES_SCRIPT_URL;
  };

  const handleSubmit = async (e, payload) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const targetUrl = getTargetUrl();
    const bodyData = { ...payload, action: mode, rowIndex: selectedRowIndex };
    if (selectedForm === 'fcl_matches') {
      bodyData.format = normalizeManualFormat(payload.format);
      bodyData.event = normalizeEventName(payload.event);
      if (bodyData.format.toLowerCase() === 'all' || /^[=+@-]/.test(bodyData.format)) {
        setMessage('এই Format নামটি গ্রহণযোগ্য নয়। অন্য নাম লিখুন।');
        setLoading(false);
        return;
      }
      if (bodyData.event.length > 160 || bodyData.event.toLowerCase() === 'all' || /^[=+@-]/.test(bodyData.event)) {
        setMessage('এই Event নামটি গ্রহণযোগ্য নয়। অন্য নাম লিখুন (সর্বোচ্চ ১৬০ অক্ষর)।');
        setLoading(false);
        return;
      }
    }

    try {
      await fetch(targetUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });

      // no-cors returns an opaque response; confirm the saved format & event by reading it back.
      if (selectedForm === 'fcl_matches' && (bodyData.format || bodyData.event || mode === 'edit')) {
        const previousRows = new Set(existingRecords.map(r => String(r.rowIndex)));
        let confirmed = false;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            const res = await fetch('/api/matches', { cache: 'no-store' });
            const data = await res.json();
            confirmed = res.ok && (data.matches || []).some(r =>
              (mode === 'edit' ? String(r.rowIndex) === String(selectedRowIndex) : !previousRows.has(String(r.rowIndex))) &&
              r.title === String(payload.matchTitle).trim() &&
              String(r.format || '').trim() === bodyData.format &&
              String(r.event || '').trim() === bodyData.event &&
              String(r.summary || '').trim() === String(payload.summary || '').trim()
            );
          } catch { /* retry read-back */ }
          if (confirmed) break;
          await new Promise(resolve => setTimeout(resolve, 900));
        }
        if (!confirmed) {
          setMessage('সেভ নিশ্চিত করা যায়নি। Google Sheet / Apps Script যাচাই করুন; পুনরায় সাবমিটের আগে রেকর্ডটি দেখে নিন।');
          return;
        }
      }
      setMessage(mode === 'edit' ? 'সফলভাবে আপডেট হয়েছে!' : 'সফলভাবে নতুন ডাটা যোগ হয়েছে!');
      setMode('add');
      setSelectedRowIndex(null);
      resetForms();
    } catch (error) {
      console.error('Error:', error);
      setMessage('দুঃখিত, ডাটা প্রসেস করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedRowIndex) return;
    if (!confirm("আপনি কি নিশ্চিত এই রেকর্ডটি ডিলিট করতে চান?")) return;

    setLoading(true);
    const targetUrl = getTargetUrl();
    const currentSheetType = selectedForm === 'memories' ? 'Memories' : selectedForm === 'extraordinary' ? 'Extraordinary Performance' : selectedForm === 'hvm' ? 'High Voltage Matches' : selectedForm === 'fcl_overall' ? 'Overall' : selectedForm === 'fcl_tournaments' ? 'Tournaments' : 'Matches';

    try {
      await fetch(targetUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetType: currentSheetType, action: 'delete', rowIndex: selectedRowIndex }),
      });

      setMessage('সফলভাবে ডিলিট করা হয়েছে!');
      setMode('add');
      setSelectedRowIndex(null);
      resetForms();
    } catch (error) {
      console.error('Error:', error);
      setMessage('ডিলিট করা সম্ভব হয়নি।');
    } finally {
      setLoading(false);
    }
  };

  // ============ 🔵 ROTARY DIAL লজিক ============
  const DIAL_SIZE = 280;
  const CENTER = DIAL_SIZE / 2;
  const RADIUS = 108;
  const DIGIT_SIZE = 46;

  function shortestRotation(current, target) {
    let diff = (target - current) % 360;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    return current + diff;
  }

  const handleDigitInput = (digitChar) => {
    if (status !== 'idle' || enteredPin.length >= 6) return;
    const d = parseInt(digitChar, 10);
    setEnteredPin(enteredPin + digitChar);
    setRotation((prev) => shortestRotation(prev, -(d * 36)));
  };

  const handleBackspace = () => {
    if (status !== 'idle' || enteredPin.length === 0) return;
    const newPin = enteredPin.slice(0, -1);
    setEnteredPin(newPin);
    if (newPin.length > 0) {
      const lastD = parseInt(newPin[newPin.length - 1], 10);
      setRotation((prev) => shortestRotation(prev, -(lastD * 36)));
    } else {
      setRotation((prev) => shortestRotation(prev, 0));
    }
  };

  const handleHiddenInputKeyDown = (e) => {
    if (status !== 'idle') { e.preventDefault(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); handleDigitInput(e.key); }
  };

  const ringColor = status === 'success' ? '#22c55e' : status === 'error' ? '#ef4444' : '#2563eb';
  const lastDigit = enteredPin.length > 0 ? parseInt(enteredPin[enteredPin.length - 1], 10) : null;

  let statusText = 'কীবোর্ড দিয়ে ৬-ডিজিটের পিন দিন';
  let statusColor = '#64748b';
  if (status === 'success') { statusText = '✅ সঠিক পিন! প্রবেশ করানো হচ্ছে...'; statusColor = '#16a34a'; }
  if (status === 'error') { statusText = '❌ ভুল পিন! আবার চেষ্টা করুন'; statusColor = '#dc2626'; }
  // ============================================

  const handleLogout = async () => {
    try { const r = await fetch('/api/newspaper',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})}); if(!r.ok) throw Error('Logout failed'); } catch(e) { alert(e.message); return; }
    localStorage.removeItem('fcl_admin_auth');
    setIsAuthenticated(false);
    setStatus('idle');
    setEnteredPin('');
    setRotation(0);
  };

  if (!isAuthenticated) {
    if (!mounted) {
      return (
        <div style={{ width: '100%', maxWidth: '420px', margin: '96px auto 80px', minHeight: '560px' }} />
      );
    }

    return (
      <div style={{ width: '100%', maxWidth: '420px', margin: '96px auto 80px', padding: '35px 25px', background: '#ffffff', borderRadius: '20px', boxShadow: '0 10px 40px rgba(37,99,235,0.12)', border: '1px solid #dbeafe', textAlign: 'center', boxSizing: 'border-box' }}>

        <h2 style={{ marginBottom: '6px', color: '#1d4ed8', fontSize: '22px', fontWeight: 800, letterSpacing: '0.5px' }}>🔐 Super Admin Access</h2>
        <p style={{ marginBottom: '25px', fontSize: '13px', color: '#64748b' }}>নিরাপত্তা যাচাইয়ের জন্য ৬-ডিজিটের পিন দিন</p>

        {/* Dial */}
        <div
          onClick={() => inputRef.current && inputRef.current.focus()}
          style={{
            position: 'relative',
            width: `${DIAL_SIZE}px`,
            height: `${DIAL_SIZE}px`,
            margin: '0 auto',
            borderRadius: '50%',
            background: 'linear-gradient(145deg,#ffffff,#eff6ff)',
            border: `5px solid ${ringColor}`,
            boxShadow: status === 'idle'
              ? '0 0 0 6px #eff6ff, 0 8px 25px rgba(37,99,235,0.15)'
              : `0 0 0 6px ${ringColor}22, 0 8px 25px ${ringColor}33`,
            cursor: 'pointer',
            transition: 'border-color .4s, box-shadow .4s'
          }}
          className={status === 'success' ? 'dial-success' : ''}
        >
          {/* Pointer */}
          <div style={{
            position: 'absolute', top: '-15px', left: '50%', transform: 'translateX(-50%)',
            width: 0, height: 0,
            borderLeft: '9px solid transparent',
            borderRight: '9px solid transparent',
            borderTop: `15px solid ${ringColor}`,
            zIndex: 6, transition: 'border-color .4s'
          }} />

          {/* Rotor */}
          <div style={{
            position: 'absolute', inset: 0,
            transform: `rotate(${rotation}deg)`,
            transition: 'transform 0.55s cubic-bezier(0.34,1.56,0.64,1)'
          }}>
            {Array.from({ length: 10 }).map((_, d) => {
              const theta = d * 36;
              const rad = theta * Math.PI / 180;
              const x = CENTER + RADIUS * Math.sin(rad);
              const y = CENTER - RADIUS * Math.cos(rad);
              const active = d === lastDigit;
              return (
                <div
                  key={d}
                  onClick={(e) => { e.stopPropagation(); handleDigitInput(String(d)); }}
                  style={{
                    position: 'absolute',
                    left: `${x}px`, top: `${y}px`,
                    width: `${DIGIT_SIZE}px`, height: `${DIGIT_SIZE}px`,
                    transform: `translate(-50%,-50%) rotate(${-rotation}deg)`,
                    borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '17px', fontWeight: 800, cursor: 'pointer', userSelect: 'none',
                    background: active ? ringColor : '#ffffff',
                    color: active ? '#ffffff' : '#1d4ed8',
                    border: `2px solid ${active ? ringColor : '#bfdbfe'}`,
                    boxShadow: active ? `0 0 12px ${ringColor}88` : '0 2px 4px rgba(0,0,0,0.05)',
                    transition: 'all .3s'
                  }}
                >
                  {d}
                </div>
              );
            })}
          </div>

          {/* Center display */}
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
            width: '92px', height: '92px', borderRadius: '50%', background: '#ffffff',
            border: `3px solid ${ringColor}`, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', zIndex: 5,
            boxShadow: '0 2px 10px rgba(0,0,0,0.08)', transition: 'border-color .4s'
          }}>
            <span style={{ fontSize: '26px', lineHeight: 1 }}>
              {status === 'success' ? '✅' : status === 'error' ? '❌' : '🔒'}
            </span>
            <span style={{ fontSize: '13px', fontWeight: 800, color: ringColor, marginTop: '4px' }}>
              {enteredPin.length}/6
            </span>

          </div>
        </div>

        {/* Progress boxes */}
        <div className={status === 'error' ? 'pin-shake' : ''} style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '28px' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{
              width: '36px', height: '44px', borderRadius: '8px',
              border: `2px solid ${i < enteredPin.length ? ringColor : '#cbd5e1'}`,
              background: i < enteredPin.length ? '#eff6ff' : '#f8fafc',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '20px', color: ringColor, fontWeight: 900, transition: 'all .25s'
            }}>
              {i < enteredPin.length ? '●' : ''}
            </div>
          ))}
        </div>

        <p style={{ marginTop: '18px', fontSize: '13px', fontWeight: 700, color: statusColor, minHeight: '18px', transition: 'color .3s' }}>
          {statusText}
        </p>

        {/* Hidden input */}
        <input
          ref={inputRef}
          type="tel"
          inputMode="numeric"
          autoFocus
          value=""
          onChange={() => {}}
          onKeyDown={handleHiddenInputKeyDown}
          onBlur={() => setTimeout(() => inputRef.current && inputRef.current.focus(), 50)}
          style={{ position: 'absolute', opacity: 0, width: 0, height: 0, border: 'none', outline: 'none' }}
        />

        <style jsx>{`
          @keyframes shakeAnim {
            0%, 100% { transform: translateX(0); }
            20% { transform: translateX(-10px); }
            40% { transform: translateX(10px); }
            60% { transform: translateX(-6px); }
            80% { transform: translateX(6px); }
          }
          .pin-shake { animation: shakeAnim 0.5s ease; }

          @keyframes successGlow {
            0%, 100% { box-shadow: 0 0 0 6px #dcfce7, 0 8px 25px rgba(34,197,94,0.25); }
            50% { box-shadow: 0 0 0 10px #bbf7d0, 0 8px 35px rgba(34,197,94,0.4); }
          }
          .dial-success { animation: successGlow 0.8s ease infinite; }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', maxWidth: '700px', margin: '96px auto 110px', padding: '24px 20px', background: '#ffffff', color: '#333333', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', border: '1px solid #e0e0e0', boxSizing: 'border-box' }}>

      {/* 🎨 Central Event Theme Engine — All Festivals & National Days in One Place */}
      {(() => {
        const pickedTheme = SITE_THEMES[siteThemeId] || SITE_THEMES.none;
        const liveEffectiveId = resolveEffectiveThemeId({ activeTheme: siteThemeId, autoSchedule });
        const liveEffectiveTheme = SITE_THEMES[liveEffectiveId] || SITE_THEMES.none;
        return (
          <div style={{ marginBottom: '22px', padding: '16px', borderRadius: '12px', border: liveEffectiveId !== 'none' ? '2px solid #f59e0b' : '2px solid #94a3b8', boxShadow: liveEffectiveId !== 'none' ? '0 6px 18px rgba(245,158,11,0.16)' : 'none', background: liveEffectiveId !== 'none' ? 'linear-gradient(135deg, #fffbeb 0%, #f0f9ff 100%)' : '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: '14.5px', color: '#0f172a', letterSpacing: '0.02em' }}>
                  🎨 EVENT THEME ENGINE — GLOBAL SITE CONTROL
                </div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                  যেকোনো দিবস বা উৎসব সিলেক্ট করে Save করলেই পুরো সাইট (Home + Navbar + Footer) সাথে সাথে বদলে যাবে।
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '999px', background: '#ffffff', border: '1px solid #cbd5e1', fontSize: '11px', fontWeight: 800, color: '#0f172a' }}>
                {pickedTheme.swatches.map((hex, si) => (
                  <span key={si} style={{ width: '10px', height: '10px', borderRadius: '50%', background: hex, border: '1px solid rgba(0,0,0,0.2)', display: 'inline-block' }} />
                ))}
                <span style={{ marginLeft: '4px' }}>{pickedTheme.scheduleHint}</span>
              </div>
            </div>

            {/* Theme Selector Dropdown + Save Button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
              <select
                value={siteThemeId}
                onChange={(e) => setSiteThemeId(e.target.value)}
                style={{ flex: '1 1 260px', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: '13.5px', fontWeight: 800, cursor: 'pointer' }}
              >
                {SITE_THEME_LIST.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.emoji} {th.labelBn}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={themeSaving}
                onClick={handleSaveSiteTheme}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: themeSaving ? 'wait' : 'pointer',
                  background: '#1d4ed8',
                  color: '#ffffff',
                  whiteSpace: 'nowrap',
                }}
              >
                {themeSaving ? 'Saving...' : '💾 Save Theme'}
              </button>
            </div>

            {/* Selected Theme Description */}
            <div style={{ fontSize: '12px', color: '#334155', background: 'rgba(255,255,255,0.8)', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', marginBottom: '12px' }}>
              <strong>{pickedTheme.emoji} {pickedTheme.name}:</strong> {pickedTheme.descriptionBn}
            </div>

            {/* 💬 Custom Bottom-Corner Message (Works for EVERY Event! Blank = Auto) */}
            <div style={{ marginBottom: '12px', padding: '11px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.85)', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
                  💬 নিজস্ব কর্নার মেসেজ (ঐচ্ছিক — খালি রাখলে অটো মেসেজ দেখাবে)
                </span>
                {(customMsgTitle || customMsgText) && (
                  <button
                    type="button"
                    onClick={() => { setCustomMsgTitle(''); setCustomMsgText(''); }}
                    style={{ border: '1px solid #cbd5e1', background: '#f1f5f9', color: '#334155', borderRadius: '6px', padding: '3px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    ↺ Clear (Use Auto)
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                <input
                  type="text"
                  value={customMsgTitle}
                  onChange={(e) => setCustomMsgTitle(e.target.value)}
                  placeholder="কাস্টম টাইটেল (যেমন: শুভ নববর্ষ ২০২৭ · FCL!)"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                />
                <input
                  type="text"
                  value={customMsgText}
                  onChange={(e) => setCustomMsgText(e.target.value)}
                  placeholder="কাস্টম মেসেজ (যেমন: আজ রাত ৯টায় ফাইনাল ম্যাচ!)"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12.5px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            {/* 🏆 Full Tournament / Series Customizer (Shown when Tournament Mode is selected) */}
            {siteThemeId === 'fcl_special' && (
              <div style={{ marginBottom: '12px', padding: '12px 13px', borderRadius: '10px', background: 'linear-gradient(135deg, #eff6ff 0%, #fefce8 100%)', border: '1.5px solid #38bdf8' }}>
                <div style={{ fontSize: '13px', fontWeight: 900, color: '#0c4a6e', marginBottom: '8px' }}>
                  🏆 TOURNAMENT / SERIES CUSTOMIZER (সম্পূর্ণ আপনার কন্ট্রোলে)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '3px' }}>টুর্নামেন্ট / সিরিজের নাম</label>
                    <input
                      type="text"
                      value={tournamentCfg.title}
                      onChange={(e) => setTournamentCfg(p => ({ ...p, title: e.target.value }))}
                      placeholder="যেমন: বিজয় দিবস কাপ ২০২৬"
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12.5px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '3px' }}>ট্যাগলাইন / ম্যাচ স্ট্যাটাস</label>
                    <input
                      type="text"
                      value={tournamentCfg.subtitle}
                      onChange={(e) => setTournamentCfg(p => ({ ...p, subtitle: e.target.value }))}
                      placeholder="যেমন: Bengal Patriots vs Victory Legends · Live"
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12.5px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '3px' }}>বাম ফ্ল্যাগের লেখা (কমা দিয়ে লাইন)</label>
                    <input
                      type="text"
                      value={tournamentCfg.leftFlagText}
                      onChange={(e) => setTournamentCfg(p => ({ ...p, leftFlagText: e.target.value }))}
                      placeholder="যেমন: বিজয়, কাপ"
                      style={{ width: '100%', padding: '7px 9px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '3px' }}>ডান ফ্ল্যাগের লেখা (কমা দিয়ে লাইন)</label>
                    <input
                      type="text"
                      value={tournamentCfg.rightFlagText}
                      onChange={(e) => setTournamentCfg(p => ({ ...p, rightFlagText: e.target.value }))}
                      placeholder="যেমন: LIVE, SERIES"
                      style={{ width: '100%', padding: '7px 9px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '3px' }}>উপরের বেন্টিং (সর্বোচ্চ ৭ অক্ষর)</label>
                    <input
                      type="text"
                      value={tournamentCfg.buntingText}
                      onChange={(e) => setTournamentCfg(p => ({ ...p, buntingText: e.target.value }))}
                      placeholder="যেমন: ★FCL★ বা বি,জ,য়"
                      style={{ width: '100%', padding: '7px 9px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12px', color: '#0f172a', background: '#ffffff', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Color Preset Picker */}
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>কালার থিম ও নিয়ন ভাইব বেছে নিন</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {TOURNAMENT_PRESET_LIST.map((pr) => {
                      const active = tournamentCfg.preset === pr.id;
                      return (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => setTournamentCfg(p => ({ ...p, preset: pr.id }))}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '5px 10px',
                            borderRadius: '999px',
                            border: active ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                            background: active ? '#dbeafe' : '#ffffff',
                            color: '#0f172a',
                            fontSize: '11px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          <span style={{ display: 'inline-flex', gap: '2px' }}>
                            {pr.swatches.map((hex, si) => (
                              <span key={si} style={{ width: '8px', height: '8px', borderRadius: '50%', background: hex, display: 'inline-block' }} />
                            ))}
                          </span>
                          <span>{pr.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Small Tournament Photos / Logos (Max 3) */}
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#334155', marginBottom: '4px' }}>
                    ছোট টুর্নামেন্ট ছবি / টিম লোগো (সর্বোচ্চ ৩টি — পিসি ফ্ল্যাগের নিচে ও কর্নার কার্ডে ক্লিনভাবে দেখাবে)
                  </label>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '7px' }}>
                    <input
                      type="text"
                      value={tourImgInput}
                      onChange={(e) => setTourImgInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTournamentImgUrl(); } }}
                      placeholder="ছবির URL বা /fcl-logo.png বা প্লেয়ার ফাইলের নাম..."
                      style={{ flex: '1 1 200px', padding: '6px 9px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '12px', color: '#0f172a', background: '#ffffff' }}
                    />
                    <button
                      type="button"
                      disabled={(tournamentCfg.images || []).length >= 3}
                      onClick={handleAddTournamentImgUrl}
                      style={{ padding: '6px 11px', borderRadius: '7px', border: 'none', background: '#0284c7', color: '#ffffff', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', opacity: (tournamentCfg.images || []).length >= 3 ? 0.5 : 1 }}
                    >
                      + Add URL
                    </button>
                    <input
                      ref={tourFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadTournamentMiniPhoto}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      disabled={(tournamentCfg.images || []).length >= 3}
                      onClick={() => tourFileRef.current?.click()}
                      style={{ padding: '6px 11px', borderRadius: '7px', border: '1px solid #0284c7', background: '#ffffff', color: '#0369a1', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', opacity: (tournamentCfg.images || []).length >= 3 ? 0.5 : 1 }}
                    >
                      📷 Upload Mini Photo
                    </button>
                  </div>

                  {(tournamentCfg.images || []).length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      {(tournamentCfg.images || []).map((imgRaw, ii) => (
                        <div key={ii} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 8px 4px 4px', borderRadius: '999px', background: '#ffffff', border: '1px solid #cbd5e1' }}>
                          <img
                            src={normalizeShowcaseImageUrl(imgRaw)}
                            alt=""
                            style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', background: '#e2e8f0' }}
                          />
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#334155' }}>Photo #{ii + 1}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTournamentImg(ii)}
                            style={{ border: 'none', background: '#fee2e2', color: '#dc2626', borderRadius: '50%', width: '18px', height: '18px', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Independent Controls: Auto-Date BST Schedule + 2027 Calendar Gift Toggle */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setAutoSchedule(v => !v)}
                  title="Normal (Off) থাকলে ২১শে ফেব্রুয়ারি, ২৬শে মার্চ, পহেলা বৈশাখ, ১৬ই ডিসেম্বর ও ১-৭ জানুয়ারি বাংলাদেশ সময় অনুযায়ী অটো চালু হবে"
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: autoSchedule ? '1.5px solid #16a34a' : '1.5px solid #cbd5e1',
                    background: autoSchedule ? '#dcfce7' : '#f1f5f9',
                    color: autoSchedule ? '#166534' : '#475569',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  🗓️ Auto-Date (BST): {autoSchedule ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => setCalendarGiftEnabled(v => !v)}
                  title="ন্যাভবার, ফুটার ও হোম ব্যানারে 2027 Calendar Gift বাটন আলাদাভাবে ON/OFF করুন"
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: calendarGiftEnabled ? '1.5px solid #d97706' : '1.5px solid #cbd5e1',
                    background: calendarGiftEnabled ? '#fef3c7' : '#f1f5f9',
                    color: calendarGiftEnabled ? '#92400e' : '#475569',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  🎁 2027 Calendar Gift: {calendarGiftEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <span style={{ fontSize: '11px', fontWeight: 800, color: '#0369a1' }}>
                Live Now: {liveEffectiveTheme.emoji} {liveEffectiveTheme.name}
              </span>
            </div>

            {themeStatus && (
              <div style={{ marginTop: '9px', fontSize: '12px', fontWeight: 700, color: themeStatus.startsWith('✅') ? '#15803d' : '#dc2626' }}>
                {themeStatus}
              </div>
            )}
            {themeStorage === 'local' && (
              <div style={{ marginTop: '6px', fontSize: '11px', color: '#64748b' }}>
                ℹ️ Tip: Vercel-এ পার্মানেন্ট গ্লোবাল সেভের জন্য Vercel Env-এ <code>SITE_CONFIG_SCRIPT_URL</code> যুক্ত করুন।
              </div>
            )}
          </div>
        );
      })()}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px', borderBottom: '1px solid #eee', paddingBottom: '15px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h2 style={{ color: '#0070f3', fontSize: '20px', margin: 0 }}>Super Admin Hub</h2>
          <button
            onClick={handleLogout}
            title="লগআউট করুন"
            style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            🔒 Logout
          </button>
        </div>

        <div>
          <select
            value={selectedForm}
            onChange={(e) => { setSelectedForm(e.target.value); setMode('add'); setSelectedRowIndex(null); setSearchQuery(''); resetForms(); setMessage(''); }}
            style={{ padding: '8px 12px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            <option value="newspaper">📰 FCL Newspaper</option>
            <option value="memories">📝 Memories & Literary Archive</option>
            <option value="extraordinary">🔥 Extraordinary Performance Form</option>
            <option value="hvm">⚡ High Voltage Match Form</option>
            {/* 🌟 fcl_overall এবং fcl_tournaments অপশন দুটি সাময়িকভাবে ড্রপডাউন থেকে হাইড করা হলো */}
            {/* <option value="fcl_overall">🏏 FCL Overall Players Data</option> */}
            {/* <option value="fcl_tournaments">🏆 FCL Tournaments Data</option> */}
            <option value="fcl_matches">🏟️ FCL Matches Archive</option>
          </select>
        </div>
      </div>

      {selectedForm === 'newspaper' && <NewspaperForm />}
      {selectedForm !== 'newspaper' && <>
      {/* 🌟 সার্চ বক্স এবং ড্রপডাউন সেকশন */}
      <div style={{ marginBottom: '20px', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold', fontSize: '13px', color: '#334155' }}>নাম বা তারিখ দিয়ে খুঁজুন (Search Record):</label>
          <input
            type="text"
            placeholder="এখানে নাম বা তারিখ লিখে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', boxSizing: 'border-box' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold', fontSize: '13px', color: '#334155' }}>রেকর্ড সিলেক্ট করুন (এডিট বা ডিলিটের জন্য):</label>
          <select onChange={handleRecordSelect} value={selectedRowIndex !== null ? selectedRowIndex : "add"} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontWeight: '600' }}>
            <option value="add">➕ নতুন রেকর্ড যোগ করুন (Add New)</option>
            {filteredRecords.map((rec, i) => {
              const dateVal = formatDateDisplay(rec['date'] || rec['Date'] || '');
              const yearVal = rec['year'] || '';
              const titleVal = rec['matchTitle'] || rec['title'] || rec['Performance Title'] || rec['Match Title'] || rec['Full Name'] || rec['Name'] || '';
              const authorVal = rec['author'] || rec['Player Name'] || rec['Tournament'] || rec['PLAYERS'] || '';

              let displayLabel = `Record #${existingRecords.length - i}`;
              if (selectedForm === 'fcl_matches') {
                const datePart = dateVal ? `📅 [${dateVal}${yearVal ? `, ${yearVal}` : ''}]` : '';
                const evVal = String(rec['event'] || rec['Event'] || '').trim();
                const catVal = String(rec['category'] || rec['Category'] || '').trim();
                const extraTag = [catVal, evVal].filter(Boolean).join(' · ');
                displayLabel = `${datePart} - ${titleVal}${extraTag ? ` [${extraTag}]` : ''}`;
              } else if (selectedForm === 'fcl_overall') {
                const fullName = rec['Full Name'] || rec['name'] || '';
                const nickName = rec['FCL Player Nick Name'] || rec['nickName'] || '';
                displayLabel = nickName ? `${fullName} [নিকনেম: ${nickName}]` : fullName;
              } else if (selectedForm === 'fcl_tournaments') {
                const tourName = rec['Name'] || rec['TOURNAMENT'] || '';
                const playerName = rec['PLAYERS'] || '';
                displayLabel = `${tourName} — [প্লেয়ার: ${playerName}]`;
              } else {
                displayLabel = authorVal ? `${titleVal} — [লেখক/প্লেয়ার: ${authorVal}]` : titleVal;
              }

              return (
                <option key={i} value={rec.rowIndex}>
                  {displayLabel}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {message && (
        <div style={{ padding: '10px', marginBottom: '20px', background: '#e6ffed', border: '1px solid #b7eb8f', color: '#52c41a', borderRadius: '6px', textAlign: 'center', fontWeight: 'bold' }}>
          {message}
        </div>
      )}

      {selectedForm === 'memories' && (
        <form onSubmit={(e) => handleSubmit(e, memoriesData)} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Category:</label>
            <select
              value={memoriesData.category}
              onChange={(e) => setMemoriesData({ ...memoriesData, category: e.target.value })}
              required
              style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
            >
              {categoriesList.map((cat, idx) => (
                <option key={idx} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Title:</label>
            <input type="text" placeholder="যেমন: আমার স্মৃতির পাতা" value={memoriesData.title} onChange={(e) => setMemoriesData({ ...memoriesData, title: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Author:</label>
            <input type="text" placeholder="যেমন: Arif Ziad" value={memoriesData.author} onChange={(e) => setMemoriesData({ ...memoriesData, author: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Date:</label>
            <input type="text" placeholder="যেমন: 7-Oct-26" value={memoriesData.date} onChange={(e) => setMemoriesData({ ...memoriesData, date: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Facebook Post URL:</label>
            <input type="url" placeholder="যেমন: https://www.facebook.com/share/p/..." value={memoriesData.fbPostUrl} onChange={(e) => setMemoriesData({ ...memoriesData, fbPostUrl: e.target.value })} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Content:</label>
            <textarea placeholder="এখানে বিস্তারিত স্মৃতিচারণ বা লেখা লিখুন..." value={memoriesData.content} onChange={(e) => setMemoriesData({ ...memoriesData, content: e.target.value })} rows={5} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'vertical', boxSizing: 'border-box' }}></textarea>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" disabled={loading} style={{ background: mode === 'edit' ? '#d97706' : '#0070f3', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>
              {loading ? 'Processing...' : mode === 'edit' ? 'Update Record' : 'Add New Record'}
            </button>
            {mode === 'edit' && (
              <button type="button" onClick={handleDelete} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer' }}>
                Delete
              </button>
            )}
          </div>
        </form>
      )}

      {selectedForm === 'extraordinary' && (
        <form onSubmit={(e) => handleSubmit(e, extraData)} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Part:</label>
              <input type="text" placeholder="যেমন: Part 01" value={extraData.part} onChange={(e) => setExtraData({ ...extraData, part: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Match Year:</label>
              <input type="text" placeholder="যেমন: 2026" value={extraData.matchYear} onChange={(e) => setExtraData({ ...extraData, matchYear: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Player Name:</label>
            <input type="text" placeholder="যেমন: মো: আশিকুর রহমান তন্ময়" value={extraData.playerName} onChange={(e) => setExtraData({ ...extraData, playerName: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Performance Title:</label>
            <input type="text" placeholder="যেমন: Brilliant Hat-Trick & 4 Wickets" value={extraData.performanceTitle} onChange={(e) => setExtraData({ ...extraData, performanceTitle: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Tournament & Match:</label>
            <input type="text" placeholder="যেমন: FCL Special Friendly Match" value={extraData.tournamentMatch} onChange={(e) => setExtraData({ ...extraData, tournamentMatch: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Description:</label>
            <textarea placeholder="এখানে পারফরম্যান্সের বিস্তারিত বিবরণ লিখুন..." value={extraData.description} onChange={(e) => setExtraData({ ...extraData, description: e.target.value })} rows={4} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'vertical', boxSizing: 'border-box' }}></textarea>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Facebook Link:</label>
            <input type="url" placeholder="যেমন: https://www.facebook.com/share/p/..." value={extraData.facebookLink} onChange={(e) => setExtraData({ ...extraData, facebookLink: e.target.value })} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" disabled={loading} style={{ background: mode === 'edit' ? '#d97706' : '#0070f3', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>
              {loading ? 'Processing...' : mode === 'edit' ? 'Update Record' : 'Add New Record'}
            </button>
            {mode === 'edit' && (
              <button type="button" onClick={handleDelete} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer' }}>
                Delete
              </button>
            )}
          </div>
        </form>
      )}

      {selectedForm === 'hvm' && (
        <form onSubmit={(e) => handleSubmit(e, hvmData)} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Match Title:</label>
            <input type="text" placeholder="যেমন: The 1-Wicket Thriller" value={hvmData.matchTitle} onChange={(e) => setHvmData({ ...hvmData, matchTitle: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Tournament:</label>
              <input type="text" placeholder="যেমন: Facebook Cricket League" value={hvmData.tournament} onChange={(e) => setHvmData({ ...hvmData, tournament: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Date:</label>
              <input type="text" placeholder="যেমন: 25-Feb-15" value={hvmData.date} onChange={(e) => setHvmData({ ...hvmData, date: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Description:</label>
            <textarea placeholder="🔥 ম্যাচের রোমাঞ্চকর বিবরণ এখানে লিখুন..." value={hvmData.description} onChange={(e) => setHvmData({ ...hvmData, description: e.target.value })} rows={4} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'vertical', boxSizing: 'border-box' }}></textarea>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Facebook Link:</label>
            <input type="url" placeholder="যেমন: https://www.facebook.com/share/p/..." value={hvmData.facebookLink} onChange={(e) => setHvmData({ ...hvmData, facebookLink: e.target.value })} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" disabled={loading} style={{ background: mode === 'edit' ? '#d97706' : '#7c3aed', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>
              {loading ? 'Processing...' : mode === 'edit' ? 'Update Record' : 'Add New Record'}
            </button>
            {mode === 'edit' && (
              <button type="button" onClick={handleDelete} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer' }}>
                Delete
              </button>
            )}
          </div>
        </form>
      )}

      {/* 🌟 FCL Matches Form with Textarea for Summary */}
      {selectedForm === 'fcl_matches' && (
        <form onSubmit={(e) => handleSubmit(e, fclMatchesData)} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Date:</label>
              <input type="text" placeholder="যেমন: 7-Oct-26" value={fclMatchesData.date} onChange={(e) => setFclMatchesData({ ...fclMatchesData, date: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Year:</label>
              <input type="text" placeholder="যেমন: 2026" value={fclMatchesData.year} onChange={(e) => setFclMatchesData({ ...fclMatchesData, year: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Month:</label>
              <input type="text" placeholder="যেমন: October" value={fclMatchesData.month} onChange={(e) => setFclMatchesData({ ...fclMatchesData, month: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Match Title:</label>
              <input type="text" placeholder="যেমন: Official Friendly" value={fclMatchesData.matchTitle} onChange={(e) => setFclMatchesData({ ...fclMatchesData, matchTitle: e.target.value })} required style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Category:</label>
              <select
                value={fclMatchesData.category}
                onChange={(e) => setFclMatchesData({ ...fclMatchesData, category: e.target.value })}
                required
                style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
              >
                {fclMatchesData.category && !matchCategoriesList.includes(fclMatchesData.category) && (
                  <option value={fclMatchesData.category}>{fclMatchesData.category}</option>
                )}
                {matchCategoriesList.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 🏆 Event / Series / Tournament Grouping (Column I) */}
          <div style={{ padding: '12px', border: '1px solid #fde68a', borderRadius: '8px', background: '#fffbeb' }}>
            <label htmlFor="archive-event" style={{ display: 'block', marginBottom: '6px', fontWeight: '700', fontSize: '13px', color: '#92400e' }}>🏆 Event / Series / Tournament Name (Column I)</label>
            <select
              aria-label="Choose existing event or series"
              value={matchEventOptions.includes(fclMatchesData.event) ? fclMatchesData.event : ''}
              onChange={e => setFclMatchesData(prev => ({ ...prev, event: e.target.value }))}
              style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', marginBottom: '8px' }}
            >
              <option value="">— কোনো Event নেই / নতুন নাম নিচে লিখুন —</option>
              {matchEventOptions.map(ev => <option key={ev} value={ev}>{ev}</option>)}
            </select>
            <input
              id="archive-event"
              type="text"
              maxLength={160}
              placeholder="যেমন: FCL Birthday Special Series 2026 (October Month)"
              value={fclMatchesData.event}
              onChange={e => setFclMatchesData(prev => ({ ...prev, event: e.target.value }))}
              style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', fontSize: '15px' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setFclMatchesData(prev => ({ ...prev, event: '' }))} style={{ color: '#b45309', fontSize: '12px', fontWeight: 'bold', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>↺ Clear Event</button>
              {fclMatchesData.matchTitle && /home/i.test(fclMatchesData.category) && !fclMatchesData.event && (
                <button type="button" onClick={() => setFclMatchesData(prev => ({ ...prev, event: prev.matchTitle.trim() }))} style={{ color: '#1d4ed8', fontSize: '12px', fontWeight: 'bold', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>✨ Use Match Title as Event</button>
              )}
            </div>
            <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#78350f' }}>Series Match / Tournament Match এবং ওই সিরিজের Home Post-এ একই Event নাম দিন—তাহলে ম্যাচ ডিরেক্টরিতে অটোমেটিক একই ফোল্ডারে গ্রুপ হবে। Friendly বা Test Match-এ ফাঁকা রাখুন।</p>
          </div>

          <div style={{ padding: '12px', border: '1px solid #bfdbfe', borderRadius: '8px', background: '#eff6ff' }}>
            <label htmlFor="archive-format" style={{ display: 'block', marginBottom: '6px', fontWeight: '700', fontSize: '13px', color: '#1e40af' }}>🏏 Match Format (Manual)</label>
            <select aria-label="Choose existing match format" value={matchFormatOptions.includes(fclMatchesData.format) ? fclMatchesData.format : ''} onChange={e => setFclMatchesData(prev => ({ ...prev, format: e.target.value }))} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', marginBottom: '8px' }}>
              <option value="">Auto Detect / Choose Format</option>
              {matchFormatOptions.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
            <input id="archive-format" type="text" maxLength={80} placeholder="নতুন ফরম্যাট লিখুন / Existing format edit করুন" value={fclMatchesData.format} onChange={e => setFclMatchesData(prev => ({ ...prev, format: e.target.value }))} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', fontSize: '16px' }} />
            <button type="button" onClick={() => setFclMatchesData(prev => ({ ...prev, format: '' }))} style={{ marginTop: '8px', color: '#1d4ed8', fontSize: '12px', fontWeight: 'bold' }}>↺ Reset to Auto Detect</button>
            <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#475569' }}>ফাঁকা রাখলে Summary থেকে ফরম্যাট নির্ধারণ হবে। নতুন নাম লিখে ম্যাচ সেভ করলে Directory-এর Filter-এ যুক্ত হবে। Category ও Summary অপরিবর্তিত থাকবে।</p>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Summary (Description / Emojis):</label>
            <textarea
              placeholder="যেমন: 🌟 OFFICIAL FRIENDLY MATCH"
              value={fclMatchesData.summary}
              onChange={(e) => setFclMatchesData({ ...fclMatchesData, summary: e.target.value })}
              rows={4}
              required
              style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'vertical', boxSizing: 'border-box' }}
            ></textarea>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', fontSize: '13px' }}>Link (Facebook Post URL):</label>
            <input type="url" placeholder="যেমন: https://www.facebook.com/share/p/..." value={fclMatchesData.link} onChange={(e) => setFclMatchesData({ ...fclMatchesData, link: e.target.value })} style={{ width: '100%', padding: '10px', background: '#fff', color: '#000', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }} />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" disabled={loading} style={{ background: mode === 'edit' ? '#d97706' : '#2563eb', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>
              {loading ? 'Processing...' : mode === 'edit' ? 'Update Match Record' : 'Add New Match Record'}
            </button>
            {mode === 'edit' && (
              <button type="button" onClick={handleDelete} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '12px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer' }}>
                Delete
              </button>
            )}
          </div>
        </form>
      )}

      </>}
    </div>
  );
}