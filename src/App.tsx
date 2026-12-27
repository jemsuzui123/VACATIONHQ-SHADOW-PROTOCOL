import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Activity, Award, BookOpen, CalendarDays, Check, CheckCircle2,
  ChevronRight, Circle, Compass, Crown, Flame, Footprints, Gamepad2,
  KeyRound, LayoutDashboard, LogOut, Pencil, Plus, Settings2, Shield, Sparkles, Swords,
  Target, Trash2, Upload, X, Zap,
} from 'lucide-react';
import {
  ANIME_RANKS, buildLedger, createId, displayDate, emptyData, getAchievements, getActiveStreak, getAnimeRank,
  getActivityEvents, getLeetCodeDailyXp, getLeetCodeRewardByEntry, isValidDateKey, levelForXp, localDateKey, parseImportedData, readData, STORAGE_KEY,
  vacationProgress, type LeetCodeEntry, type LedgerEntry, type Quest, type QuestCategory, type VacationData,
} from './lib/model';
import SkillsPage from './SkillsPage';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

type Page = 'Dashboard' | 'Daily Quests' | 'Skills' | 'Settings';
type AuthStatus = 'checking' | 'locked' | 'authenticated' | 'unconfigured' | 'error';
const categories: QuestCategory[] = ['Main Quest', 'Side Quest', 'Daily Habit', 'Optional Quest'];

function App() {
  const [data, setData] = useState<VacationData>(readData);
  const [page, setPage] = useState<Page>('Dashboard');
  const [editingQuest, setEditingQuest] = useState<Quest | null>(null);
  const [questModalOpen, setQuestModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [today, setToday] = useState(localDateKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [authError, setAuthError] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (import.meta.env.DEV) {
      setAuthStatus('authenticated');
      return;
    }
    let active = true;
    fetch('/api/auth', { method: 'GET', credentials: 'same-origin', cache: 'no-store' })
      .then((response) => {
        if (!active) return;
        if (response.ok) setAuthStatus('authenticated');
        else if (response.status === 503) setAuthStatus('unconfigured');
        else setAuthStatus('locked');
      })
      .catch(() => { if (active) setAuthStatus('error'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDateKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      setToast('Could not save to local storage. Export a backup before continuing.');
    }
  }, [data, authStatus]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const ledger = useMemo(() => buildLedger(data), [data]);
  const activityEvents = useMemo(() => getActivityEvents(data), [data]);
  const totalXp = ledger.reduce((sum, item) => sum + item.xp, 0);
  const level = levelForXp(totalXp);
  const completedQuestDates = data.quests.filter((quest) => !quest.deletedAt).flatMap((quest) => quest.completedDates);
  const streak = getActiveStreak(activityEvents, today, completedQuestDates);
  const achievements = getAchievements(activityEvents, today, completedQuestDates);
  const vacation = vacationProgress(data.vacationStart, data.vacationEnd, today);
  const quests = data.quests.filter((quest) => !quest.deletedAt);
  const todayQuests = quests.filter((quest) => quest.kind === 'daily' || quest.completedDates.length === 0 || quest.completedDates.includes(today));
  const completedToday = quests.filter((quest) => quest.completedDates.includes(today)).length;
  const leetcodeSolvedToday = data.leetcodeEntries.filter((entry) => entry.solved && entry.date === today).length;
  const dailyXp = useMemo(() => {
    const events = activityEvents.filter((activity) => activity.date === today);
    return {
      walking: events.filter((activity) => activity.kind === 'walking_goal').reduce((sum, activity) => sum + activity.xp, 0),
      ml: events.filter((activity) => activity.kind === 'ml').reduce((sum, activity) => sum + activity.xp, 0),
      leetcode: events.filter((activity) => activity.kind === 'leetcode').reduce((sum, activity) => sum + activity.xp, 0),
    };
  }, [activityEvents, today]);

  const weeklyChart = useMemo(() => {
    return Array.from({ length: 7 }, (_, offset) => {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - (6 - offset));
      const key = localDateKey(date);
      const xp = ledger.filter((item) => item.date === key).reduce((sum, item) => sum + item.xp, 0);
      return { day: date.toLocaleDateString(undefined, { weekday: 'short' }), xp };
    });
  }, [ledger, today]);

  const activityStats = useMemo(() => {
    const thisWeekStart = new Date();
    thisWeekStart.setHours(0, 0, 0, 0);
    thisWeekStart.setDate(thisWeekStart.getDate() - 6);
    const startKey = localDateKey(thisWeekStart);
    const inWeek = activityEvents.filter((activity) => activity.date >= startKey && activity.date <= today);
    const count = (kinds: string[], date?: string) => activityEvents.filter((activity) => kinds.includes(activity.kind) && (!date || activity.date === date)).length;
    const walkingDays = new Set(inWeek.filter((activity) => activity.kind === 'walking_goal').map((activity) => activity.date)).size;
    const walkingToday = new Set(activityEvents.filter((activity) => activity.kind === 'walking_goal' && activity.date === today).map((activity) => activity.date)).size;
    return [
      { title: 'Coding', icon: BookOpen, tone: 'crimson', today: count(['leetcode'], today), week: inWeek.filter((item) => item.kind === 'leetcode').length, suffix: 'problems' },
      { title: 'Machine learning', icon: Sparkles, tone: 'gold', today: count(['ml'], today), week: inWeek.filter((item) => item.kind === 'ml').length, suffix: 'sessions' },
      { title: 'Movement', icon: Footprints, tone: 'green', today: walkingToday, week: walkingDays, suffix: 'goal days' },
      { title: 'Life & play', icon: Gamepad2, tone: 'blue', today: count(['chess', 'journal', 'recreation'], today), week: inWeek.filter((item) => ['chess', 'journal', 'recreation'].includes(item.kind)).length, suffix: 'moments' },
    ];
  }, [activityEvents, today]);

  const onboarding = !isValidDateKey(data.vacationStart) || !isValidDateKey(data.vacationEnd);

  function saveVacationDates(start: string, end: string) {
    if (!isValidDateKey(start) || !isValidDateKey(end) || start > end) {
      setToast('Choose valid dates. Vacation end must be on or after the start date.');
      return false;
    }
    setData((current) => ({ ...current, vacationStart: start, vacationEnd: end }));
    setToast('Vacation dates saved.');
    return true;
  }

  function toggleQuest(quest: Quest) {
    const isDoneToday = quest.completedDates.includes(today);
    if (quest.kind === 'once' && quest.completedDates.length > 0) return;
    setData((current) => ({
      ...current,
      quests: current.quests.map((item) => {
        if (item.id !== quest.id) return item;
        const completedDates = isDoneToday
          ? item.completedDates.filter((date) => date !== today)
          : [...item.completedDates, today];
        return { ...item, completedDates };
      }),
    }));
    setToast(isDoneToday ? 'Quest marked open for today.' : `Quest complete · +${quest.xp} XP`);
  }

  function toggleLeetCodeFromDashboard(entry: LeetCodeEntry) {
    const before = getLeetCodeDailyXp(data.leetcodeEntries, entry.date);
    const nextEntries = data.leetcodeEntries.map((item) => item.id === entry.id ? { ...item, solved: !item.solved } : item);
    const delta = getLeetCodeDailyXp(nextEntries, entry.date) - before;
    setData((current) => ({ ...current, leetcodeEntries: current.leetcodeEntries.map((item) => item.id === entry.id ? { ...item, solved: !item.solved } : item) }));
    setToast(delta > 0 ? `Daily LeetCode reward +${delta} XP.` : delta < 0 ? `Daily LeetCode reward −${Math.abs(delta)} XP.` : entry.solved ? 'Problem marked unsolved; meter and ledger recalculated.' : `Problem solved · ${nextEntries.filter((item) => item.solved && item.date === entry.date).length}/3 toward the daily reward.`);
  }

  function saveQuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const description = String(form.get('description') ?? '').trim();
    const category = String(form.get('category') ?? 'Side Quest') as QuestCategory;
    const xp = Number(form.get('xp'));
    if (!title) return setToast('Give your quest a title.');
    if (!categories.includes(category) || !Number.isInteger(xp) || xp < 0 || xp > 10000) return setToast('Enter a valid XP reward from 0 to 10,000.');
    if (editingQuest) {
      setData((current) => ({
        ...current,
        quests: current.quests.map((quest) => quest.id === editingQuest.id
          ? { ...quest, title, description, category, kind: category === 'Daily Habit' ? 'daily' : 'once', xp }
          : quest),
      }));
      setToast('Quest updated. XP and achievements recalculated.');
    } else {
      const quest: Quest = {
        id: createId(), title, description, category,
        kind: category === 'Daily Habit' ? 'daily' : 'once',
        xp, completedDates: [], createdAt: new Date().toISOString(),
      };
      setData((current) => ({ ...current, quests: [...current.quests, quest] }));
      setToast('Quest added to your board.');
    }
    setQuestModalOpen(false);
    setEditingQuest(null);
  }

  function deleteQuest(quest: Quest) {
    if (!window.confirm(`Delete “${quest.title}”? Its XP will be removed, while its completion history is kept.`)) return;
    setData((current) => ({
      ...current,
      quests: current.quests.map((item) => item.id === quest.id ? { ...item, deletedAt: new Date().toISOString() } : item),
    }));
    setToast('Quest deleted. XP and achievements recalculated.');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vacation-hq-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setToast('Backup exported.');
  }

  async function importData(file?: File) {
    if (!file) return;
    try {
      const incoming = parseImportedData(JSON.parse(await file.text()));
      if (!window.confirm('Replace current Vacation HQ data with this backup?')) return;
      setData(incoming);
      setToast('Backup restored. XP and achievements recalculated.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not read that backup file.');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function signIn(password: string) {
    setAuthError('');
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        setAuthStatus('authenticated');
        setToast('Signed in. Your local data is ready.');
      } else if (response.status === 503) {
        setAuthStatus('unconfigured');
      } else {
        setAuthError('That password did not match. Try again.');
      }
    } catch {
      setAuthError('Could not reach the sign-in service. Try again in a moment.');
    }
  }

  async function signOut() {
    try { await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' }); } catch { /* The local data remains available on this browser. */ }
    setAuthStatus('locked');
    setPage('Dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  if (authStatus === 'checking') return <AuthLoading />;
  if (authStatus !== 'authenticated') return <LoginPage status={authStatus} error={authError} onSubmit={signIn} />;

  if (onboarding) return <Onboarding onSave={saveVacationDates} />;

  function navigateTo(nextPage: Page) {
    setPage(nextPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: data.reducedMotion ? 'auto' : 'smooth' });
  }

  const navItems: { label: Page; icon: typeof LayoutDashboard }[] = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Daily Quests', icon: Swords },
    { label: 'Skills', icon: BookOpen },
    { label: 'Settings', icon: Settings2 },
  ];

  function openNewQuest() {
    setEditingQuest(null);
    setQuestModalOpen(true);
  }

  return (
    <div className={`app-shell${data.reducedMotion ? ' reduced-motion' : ''}`}>
      <aside className={`sidebar${mobileMenuOpen ? ' sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Shield size={19} strokeWidth={1.7} /></div>
          <div><div className="brand-name">VACATION<span>HQ</span></div><div className="brand-subtitle">SHADOW PROTOCOL</div></div>
        </div>
        <div className="nav-caption">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Primary navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-link${page === label ? ' active' : ''}`} aria-label={label} aria-current={page === label ? 'page' : undefined} onClick={() => navigateTo(label)}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>{page === label && <span className="nav-active-line" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-vacation">
          <div className="sidebar-vacation-icon"><Compass size={16} /></div>
          <div className="sidebar-vacation-copy">
            <span>VACATION WINDOW</span>
            <strong>{displayDate(data.vacationStart)} — {displayDate(data.vacationEnd)}</strong>
          </div>
          <button className="icon-button tiny" aria-label="Edit vacation dates" onClick={() => navigateTo('Settings')}><ChevronRight size={15} /></button>
        </div>
        <div className="sidebar-foot">A quieter kind of progress.</div>
      </aside>
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navItems.map(({ label, icon: Icon }) => <button key={label} className={`mobile-nav-item${page === label ? ' active' : ''}`} aria-label={label} aria-current={page === label ? 'page' : undefined} onClick={() => navigateTo(label)}><Icon size={17} strokeWidth={1.8} /><span>{label === 'Daily Quests' ? 'Quests' : label}</span></button>)}
      </nav>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu-button icon-button" aria-label="Toggle navigation" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><LayoutDashboard size={18} /></button>
          <div className="mobile-wordmark"><strong>VHQ</strong><i />{page.toUpperCase()}</div>
          <div className="breadcrumb"><span>VACATION HQ</span><b>/</b><strong>{page.toUpperCase()}</strong></div>
          <div className="topbar-right"><span className="today-pill"><span className="live-dot" /> LOCAL DATE</span><span className="today-date">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><div className="topbar-divider" /><div className="avatar">V</div></div>
        </header>

        {page === 'Dashboard' && <Dashboard
      today={today} totalXp={totalXp} ledger={ledger} level={level} streak={streak} vacation={vacation}
          activities={activityStats} weeklyChart={weeklyChart} todayQuests={todayQuests} completedToday={completedToday} leetcodeSolvedToday={leetcodeSolvedToday} dailyXp={dailyXp} leetcodeEntries={data.leetcodeEntries}
          achievements={achievements} onNavigate={navigateTo} onToggleQuest={toggleQuest} onAddQuest={openNewQuest}
          onEditQuest={(quest) => { setEditingQuest(quest); setQuestModalOpen(true); }} onToggleLeetCode={toggleLeetCodeFromDashboard}
        />}
        {page === 'Daily Quests' && <QuestsPage quests={quests} today={today} totalXp={totalXp} leetcodeSolvedToday={leetcodeSolvedToday} onNavigate={navigateTo} onToggle={toggleQuest} onAdd={openNewQuest}
          onEdit={(quest) => { setEditingQuest(quest); setQuestModalOpen(true); }} onDelete={deleteQuest} />}
        {page === 'Skills' && <SkillsPage data={data} today={today} onUpdate={setData} />}
        {page === 'Settings' && <SettingsPage data={data} onSaveDates={saveVacationDates} onExport={exportData}
          onImport={() => importRef.current?.click()} onReset={() => {
            if (window.confirm('Reset all Vacation HQ data? This permanently removes your quests, history, and settings.')) {
              setData(emptyData());
              setToast('Local data reset.');
            }
          }} onReducedMotion={(value) => setData((current) => ({ ...current, reducedMotion: value }))}
          onPlaylistTotal={(value) => setData((current) => ({ ...current, mlPlaylistTotalVideos: value }))}
          onSignOut={signOut} showSignOut={!import.meta.env.DEV} />}

        <footer className="page-footer"><span>VACATION HQ <i>·</i> LOCAL SAVE ENABLED</span><span>YOUR PACE. YOUR PROTOCOL.</span></footer>
      </main>

      <input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={(event) => void importData(event.target.files?.[0])} />
      {questModalOpen && <QuestModal initial={editingQuest} onClose={() => { setQuestModalOpen(false); setEditingQuest(null); }} onSubmit={saveQuest} />}
      <div className={`toast${toast ? ' toast-visible' : ''}`} role="status" aria-live="polite"><CheckCircle2 size={17} />{toast}</div>
    </div>
  );
}

function Dashboard(props: {
  today: string; totalXp: number; ledger: LedgerEntry[]; level: ReturnType<typeof levelForXp>; streak: number;
  vacation: ReturnType<typeof vacationProgress>; activities: { title: string; icon: typeof Activity; tone: string; today: number; week: number; suffix: string }[];
  weeklyChart: { day: string; xp: number }[]; todayQuests: Quest[]; completedToday: number;
  leetcodeSolvedToday: number;
  dailyXp: { walking: number; ml: number; leetcode: number };
  leetcodeEntries: LeetCodeEntry[];
  achievements: ReturnType<typeof getAchievements>; onNavigate: (page: Page) => void; onToggleQuest: (quest: Quest) => void;
  onAddQuest: () => void; onEditQuest: (quest: Quest) => void; onToggleLeetCode: (entry: LeetCodeEntry) => void;
}) {
  const { today, totalXp, ledger, level, streak, vacation, activities, weeklyChart, todayQuests, completedToday, achievements, leetcodeSolvedToday, dailyXp, leetcodeEntries } = props;
  const animeRank = getAnimeRank(level.level, level.progress);
  return <div className="content-wrap">
    <section className="hero-row">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL PROGRESSION SYSTEM</div>
        <h1>Your vacation.<br /><em>Your next chapter.</em></h1>
        <p className="hero-subtitle">Your vacation. Your quests. Your progress.</p>
        <div className="hero-meta"><span><CalendarDays size={15} />{displayDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</span><i />
          <span><Compass size={15} />{vacation ? `DAY ${vacation.day} OF ${vacation.total}` : 'VACATION DATES NEEDED'}</span></div>
      </div>
      <div className="hero-level-card">
        <div className="level-card-top"><span className="eyebrow-small">ANIME RANK · {animeRank.index + 1} / {animeRank.total}</span><div className="rank-emblem"><Crown size={18} /></div></div>
        <div className="level-number">LEVEL <strong>{String(level.level).padStart(2, '0')}</strong></div>
        <div className="rank-name">{animeRank.current.title}</div>
        <div className="rank-series">{animeRank.current.anime}</div>
        <div className="xp-track"><div className="xp-fill" style={{ width: `${level.progress}%` }} /></div>
        <div className="xp-meta"><span>{level.currentXp} / {level.nextLevelXp} XP</span><span>{totalXp.toLocaleString()} TOTAL</span></div>
        <div className="rank-advance"><span>RANK PROGRESS</span><strong>{animeRank.progressToNext}%</strong></div>
        <div className="rank-progress-track"><i style={{ width: `${animeRank.progressToNext}%` }} /></div>
        <div className="level-card-bottom"><Zap size={14} /> {animeRank.next ? `NEXT: ${animeRank.next.title.toUpperCase()} · LEVEL ${String(animeRank.next.level).padStart(2, '0')}` : 'TOP RANK · KEEP YOUR LEGEND GROWING'}</div>
      </div>
    </section>

    <section className="rank-path-section panel">
      <div className="panel-header rank-path-header"><div><div className="eyebrow-small">YOUR NEXT EVOLUTION</div><h2>Anime rank path</h2></div><span>{animeRank.index + 1} / {animeRank.total} RANKS</span></div>
      <p className="rank-path-copy">Ranks follow your ledger-based level, so XP edits and deleted activities update your standing automatically.</p>
      <div className="rank-path-grid" aria-label="Anime rank progression">
        {ANIME_RANKS.map((rank, index) => {
          const unlocked = level.level >= rank.level;
          const current = index === animeRank.index;
          return <article className={`rank-step${unlocked ? ' rank-step-unlocked' : ''}${current ? ' rank-step-current' : ''}`} key={`${rank.anime}-${rank.title}`}>
            <div className="rank-step-top"><span>{current ? <Crown size={15} /> : unlocked ? <Check size={15} /> : <Circle size={15} />}</span><small>LEVEL {String(rank.level).padStart(2, '0')}</small></div>
            <strong>{rank.title}</strong><span className="rank-step-anime">{rank.anime}</span>
            {current && <span className="rank-current-label">CURRENT RANK</span>}
          </article>;
        })}
      </div>
    </section>

    <section className="stats-section">
      <div className="section-heading"><div><div className="eyebrow-small">THE DAILY BALANCE</div><h2>Today in motion</h2></div><div className="streak-badge"><Flame size={16} /> <strong>{streak}</strong> DAY STREAK</div></div>
      <div className="stats-grid">
        {activities.map(({ title, icon: Icon, tone, today: todayCount, week, suffix }) => <article className="stat-card" key={title}>
          <div className={`stat-icon ${tone}`}><Icon size={17} /></div><div className="stat-title">{title}</div>
          <div className="stat-value-row"><strong>{todayCount}</strong><span>{suffix} today</span></div>
          <div className="stat-foot"><span>THIS WEEK</span><b>{week} {suffix}</b></div>
          <div className={`stat-progress ${tone}`}><span style={{ width: `${Math.min(100, todayCount * 25)}%` }} /></div>
        </article>)}
      </div>
      <DailyLeetCodeMeter count={leetcodeSolvedToday} onClick={() => props.onNavigate('Skills')} compact />
      <DailyProblemChecklist entries={leetcodeEntries.filter((entry) => entry.date === today)} onToggle={props.onToggleLeetCode} onAdd={() => props.onNavigate('Skills')} />
      <DailyXpMeter dailyXp={dailyXp} />
    </section>

    <div className="dashboard-grid">
      <section className="panel quest-panel">
        <div className="panel-header"><div><div className="eyebrow-small">TODAY'S OBJECTIVES</div><h2>Quest board</h2></div><button className="text-button" onClick={() => props.onNavigate('Daily Quests')}>ALL QUESTS <ChevronRight size={15} /></button></div>
        <div className="quest-progress-line"><span>{completedToday} / {todayQuests.length} COMPLETE</span><div><i style={{ width: `${todayQuests.length ? completedToday / todayQuests.length * 100 : 0}%` }} /></div></div>
        {todayQuests.length === 0 ? <EmptyState icon={<Swords size={20} />} title="Your board is clear" body="Add a quest to give today a little shape." action="Create your first quest" onClick={props.onAddQuest} /> :
          <div className="quest-list compact-list">{todayQuests.slice(0, 5).map((quest) => <QuestRow key={quest.id} quest={quest} today={today} onToggle={props.onToggleQuest} onEdit={props.onEditQuest} compact />)}</div>}
        {todayQuests.length > 5 && <button className="text-button quest-more" onClick={() => props.onNavigate('Daily Quests')}>VIEW {todayQuests.length - 5} MORE QUESTS <ChevronRight size={15} /></button>}
      </section>

      <section className="panel xp-panel">
        <div className="panel-header"><div><div className="eyebrow-small">EARNED, NOT IMAGINED</div><h2>XP ledger</h2></div><div className="mini-total"><Zap size={15} /> {totalXp} XP</div></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={weeklyChart} margin={{ top: 8, right: 0, bottom: 0, left: -20 }}>
          <CartesianGrid vertical={false} stroke="#252d39" strokeDasharray="3 5" />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#778293', fontSize: 11, fontFamily: 'DM Mono' }} dy={9} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#778293', fontSize: 10, fontFamily: 'DM Mono' }} />
          <Tooltip cursor={{ fill: '#ffffff08' }} contentStyle={{ background: '#11151d', border: '1px solid #303a48', borderRadius: 8, color: '#e9edf3', fontSize: 12 }} formatter={(value) => [`${value} XP`, 'Earned']} />
          <Bar dataKey="xp" fill="#c94b55" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart></ResponsiveContainer></div>
        {!weeklyChart.some((day) => day.xp > 0) && <div className="chart-empty">Your first completed quest will appear here.</div>}
        <div className="chart-footer"><span><i className="legend-dot" /> QUEST & ACTIVITY XP</span><button className="text-button" onClick={() => props.onNavigate('Daily Quests')}>VIEW LEDGER <ChevronRight size={14} /></button></div>
        <div className="recent-ledger">
          <div className="recent-ledger-heading">RECENT XP AWARDS <span>{ledger.length} TOTAL</span></div>
          {ledger.length === 0 ? <p className="ledger-empty">Your completed quests and logged activities will be listed here.</p> : [...ledger].reverse().slice(0, 4).map((entry) => <div className="ledger-row" key={entry.id}>
            <span>{entry.label}</span><time>{displayDate(entry.date)}</time><strong>+{entry.xp} XP</strong>
          </div>)}
        </div>
      </section>
    </div>

    <section className="achievement-section">
      <div className="section-heading achievement-heading"><div><div className="eyebrow-small">MILESTONES IN THE MAKING</div><h2>Achievements</h2></div><span className="achievement-count">{achievements.filter((achievement) => achievement.unlocked).length} / {achievements.length} UNLOCKED</span></div>
      <div className="achievement-grid">{achievements.map((achievement, index) => <article className={`achievement-card${achievement.unlocked ? ' unlocked' : ''}`} key={achievement.id}>
        <div className="achievement-icon">{achievement.unlocked ? <Award size={18} /> : index === 2 ? <Footprints size={18} /> : index === 3 ? <Swords size={18} /> : <Target size={18} />}</div>
        <div><strong>{achievement.name}</strong><p>{achievement.detail}</p></div><div className="achievement-state">{achievement.unlocked ? <Check size={14} /> : <span>LOCKED</span>}</div>
      </article>)}</div>
    </section>
    <div className="closing-line"><span /> <p>“Progress is earned, not imagined.”</p> <span /></div>
  </div>;
}

function QuestRow({ quest, today, onToggle, onEdit, compact = false, onDelete }: {
  quest: Quest; today: string; onToggle: (quest: Quest) => void; onEdit: (quest: Quest) => void; compact?: boolean; onDelete?: (quest: Quest) => void;
}) {
  const done = quest.completedDates.includes(today);
  const onceDone = quest.kind === 'once' && quest.completedDates.length > 0;
  return <article className={`quest-row${done || onceDone ? ' quest-complete' : ''}${compact ? ' quest-row-compact' : ''}`}>
    <button className="quest-check" aria-label={`${done || onceDone ? 'Completed' : 'Complete'} ${quest.title}`} aria-pressed={done || onceDone} disabled={onceDone} onClick={() => onToggle(quest)}>{done || onceDone ? <Check size={15} /> : <Circle size={19} />}</button>
    <div className="quest-main"><div className="quest-title-line"><h3>{quest.title}</h3><span className={`category-tag ${quest.category.toLowerCase().replace(/ /g, '-')}`}>{quest.category}</span></div>
      {!compact && quest.description && <p className="quest-description">{quest.description}</p>}
      <div className="quest-row-meta"><span>{quest.kind === 'daily' ? 'RESETS DAILY' : onceDone ? `CLEARED ${displayDate(quest.completedDates[0])}` : 'ONE-TIME QUEST'}</span>{quest.completedDates.length > 1 && <span>· {quest.completedDates.length} DAYS IN HISTORY</span>}</div>
    </div>
    <div className="quest-reward"><Zap size={14} /><span>{quest.xp}</span><small>XP</small></div>
    <div className="quest-actions"><button className="icon-button tiny" aria-label={`Edit ${quest.title}`} onClick={() => onEdit(quest)}><Pencil size={14} /></button>{onDelete && <button className="icon-button tiny danger" aria-label={`Delete ${quest.title}`} onClick={() => onDelete(quest)}><Trash2 size={14} /></button>}</div>
  </article>;
}

function DailyLeetCodeMeter({ count, onClick, compact = false }: { count: number; onClick: () => void; compact?: boolean }) {
  const target = 3;
  const width = Math.min(100, count / target * 100);
  return <section className={`daily-problem-meter${compact ? ' meter-compact' : ''}`}>
    <div className="problem-meter-symbol"><BookOpen size={17} /></div>
    <div className="problem-meter-copy"><div className="problem-meter-kicker">DAILY LEETCODE QUEST <span>+25 AT 3 · +10 EACH AFTER</span></div><div className="problem-meter-title">Solve 3 problems</div><div className="problem-meter-track"><i style={{ width: `${width}%` }} /></div><div className="problem-meter-foot"><span>{Math.min(count, target)} / {target} SOLVED TODAY</span><span>{count >= target ? `${count - target} EXTRA` : `${target - count} TO GO`}</span></div></div>
    <button className="meter-action" onClick={onClick}>{compact ? 'LOG' : 'OPEN TRACKER'} <ChevronRight size={14} /></button>
  </section>;
}

function DailyXpMeter({ dailyXp }: { dailyXp: { walking: number; ml: number; leetcode: number } }) {
  const earned = dailyXp.walking + dailyXp.ml + dailyXp.leetcode;
  return <div className="daily-xp-meter"><div className="daily-xp-heading"><span>DAILY XP TARGET</span><strong>{earned} <small>/ 100 XP</small></strong></div><div className="daily-xp-track"><i style={{ width: `${Math.min(100, earned)}%` }} /></div><div className="daily-xp-breakdown"><span><i className="xp-walk-dot" /> WALK <b>{Math.min(50, dailyXp.walking)} / 50</b></span><span><i className="xp-ml-dot" /> ML <b>{Math.min(25, dailyXp.ml)} / 25</b></span><span><i className="xp-code-dot" /> LEETCODE <b>{dailyXp.leetcode} XP</b></span></div></div>;
}

function DailyProblemChecklist({ entries, onToggle, onAdd }: { entries: LeetCodeEntry[]; onToggle: (entry: LeetCodeEntry) => void; onAdd: () => void }) {
  const recent = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rewardByEntry = getLeetCodeRewardByEntry(entries);
  return <div className="dashboard-problem-list"><div className="problem-list-heading"><span>TODAY'S PROBLEMS</span><button className="text-button" onClick={onAdd}>ADD <Plus size={13} /></button></div>
    {recent.length === 0 ? <button className="problem-list-empty" onClick={onAdd}>Add a problem, then check solved to advance this meter. <ChevronRight size={13} /></button> : recent.map((entry) => { const xp = rewardByEntry.get(entry.id) ?? 0; return <div className="dashboard-problem-row" key={entry.id}><button className="entry-solved-check" aria-label={`${entry.solved ? 'Unmark' : 'Mark'} ${entry.name} solved`} aria-pressed={entry.solved} onClick={() => onToggle(entry)}>{entry.solved && <Check size={13} />}</button><span>{entry.name}</span><small>{entry.difficulty}</small><b>{xp ? `+${xp} XP` : entry.solved ? 'GOAL 3' : 'OPEN'}</b></div>; })}
  </div>;
}

function QuestsPage({ quests, today, totalXp, leetcodeSolvedToday, onNavigate, onToggle, onAdd, onEdit, onDelete }: {
  quests: Quest[]; today: string; totalXp: number; leetcodeSolvedToday: number; onNavigate: (page: Page) => void; onToggle: (quest: Quest) => void; onAdd: () => void; onEdit: (quest: Quest) => void; onDelete: (quest: Quest) => void;
}) {
  return <div className="content-wrap subpage-wrap">
    <div className="subpage-title-row"><div><div className="eyebrow"><span className="eyebrow-line" /> STRUCTURE FOR THE DAY</div><h1>Daily quests</h1><p className="hero-subtitle">Small promises, kept one at a time.</p></div><button className="primary-button" onClick={onAdd}><Plus size={17} /> NEW QUEST</button></div>
    <DailyLeetCodeMeter count={leetcodeSolvedToday} onClick={() => onNavigate('Skills')} />
    <div className="quest-summary-strip"><div><Swords size={17} /><span>{quests.length} ACTIVE QUESTS</span></div><div><CheckCircle2 size={17} /><span>{quests.filter((quest) => quest.completedDates.includes(today)).length} CLEARED TODAY</span></div><div><Zap size={17} /><span>{totalXp.toLocaleString()} TOTAL XP</span></div></div>
    {quests.length === 0 ? <section className="panel full-empty"><EmptyState icon={<Swords size={22} />} title="No quests on the board yet" body="Make a one-time objective or a Daily Habit. Daily Habits reset each local day; every other quest can be cleared once." action="Add a quest" onClick={onAdd} /></section> : <div className="quest-groups">
      {categories.map((category) => {
        const group = quests.filter((quest) => quest.category === category);
        if (!group.length) return null;
        return <section className="panel quest-group" key={category}><div className="panel-header"><div><div className="eyebrow-small">{category === 'Daily Habit' ? 'RESETS EACH LOCAL DAY' : 'COMPLETE ONCE'}</div><h2>{category}</h2></div><span className="group-count">{group.filter((quest) => quest.kind === 'daily' ? quest.completedDates.includes(today) : quest.completedDates.length > 0).length} / {group.length} DONE</span></div>
          <div className="quest-list">{group.map((quest) => <QuestRow key={quest.id} quest={quest} today={today} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />)}</div>
        </section>;
      })}
    </div>}
  </div>;
}

function SettingsPage({ data, onSaveDates, onExport, onImport, onReset, onReducedMotion, onPlaylistTotal, onSignOut, showSignOut }: {
  data: VacationData; onSaveDates: (start: string, end: string) => boolean; onExport: () => void; onImport: () => void; onReset: () => void; onReducedMotion: (value: boolean) => void; onPlaylistTotal: (value: number) => void; onSignOut: () => void; showSignOut: boolean;
}) {
  const [start, setStart] = useState(data.vacationStart);
  const [end, setEnd] = useState(data.vacationEnd);
  const [playlistTotal, setPlaylistTotal] = useState(String(data.mlPlaylistTotalVideos));
  useEffect(() => { setStart(data.vacationStart); setEnd(data.vacationEnd); setPlaylistTotal(String(data.mlPlaylistTotalVideos)); }, [data.vacationStart, data.vacationEnd, data.mlPlaylistTotalVideos]);
  function submitDates(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSaveDates(start, end); }
  return <div className="content-wrap subpage-wrap">
    <div className="subpage-title-row"><div><div className="eyebrow"><span className="eyebrow-line" /> PERSONALIZE YOUR RUN</div><h1>Settings</h1><p className="hero-subtitle">Your dates, your data, your pace.</p></div></div>
    <section className="panel settings-panel"><div className="panel-header"><div><div className="eyebrow-small">THE WINDOW</div><h2>Vacation dates</h2></div><CalendarDays size={19} className="muted-icon" /></div><p className="settings-description">Vacation day counts use your device's local date.</p>
      <form className="date-form" onSubmit={submitDates}><label>START DATE<input type="date" value={start} onChange={(event) => setStart(event.target.value)} required /></label><label>END DATE<input type="date" value={end} min={start} onChange={(event) => setEnd(event.target.value)} required /></label><button className="secondary-button" type="submit">SAVE DATES</button></form>
    </section>
    <section className="panel settings-panel"><div className="panel-header"><div><div className="eyebrow-small">LEARNING PLAN</div><h2>Playlist size</h2></div><BookOpen size={19} className="muted-icon" /></div><p className="settings-description">Set the total number of videos in your ML playlist. Progress and remaining videos use this value.</p><label className="playlist-total-label">TOTAL PLAYLIST VIDEOS<input type="number" min="1" max="10000" step="1" value={playlistTotal} onChange={(event) => setPlaylistTotal(event.target.value)} onBlur={() => { const value = Number(playlistTotal); if (Number.isInteger(value) && value > 0 && value <= 10000) onPlaylistTotal(value); else setPlaylistTotal(String(data.mlPlaylistTotalVideos)); }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label></section>
    <section className="panel settings-panel"><div className="panel-header"><div><div className="eyebrow-small">COMFORT</div><h2>Motion</h2></div><Activity size={19} className="muted-icon" /></div><label className="toggle-row"><span><strong>Reduced motion</strong><small>Limit transition and completion effects.</small></span><input type="checkbox" checked={data.reducedMotion} onChange={(event) => onReducedMotion(event.target.checked)} /><i className="toggle-switch" /></label></section>
    <section className="panel settings-panel"><div className="panel-header"><div><div className="eyebrow-small">YOUR RECORD</div><h2>Data & backups</h2></div><Shield size={19} className="muted-icon" /></div><p className="settings-description">Your data is stored in this browser. Export a JSON backup to keep a copy or move it to another device.</p>
      <div className="backup-actions"><button className="secondary-button" onClick={onExport}><DownloadIcon /> EXPORT JSON</button><button className="secondary-button" onClick={onImport}><Upload size={16} /> IMPORT JSON</button></div>
      <div className="storage-note"><span className="live-dot" /> VERSIONED LOCAL SAVE <span>·</span> {data.quests.length} QUESTS <span>·</span> {data.leetcodeEntries.length + data.mlSessions.length + data.walkingLogs.length + data.activities.length} ACTIVITY LOGS</div>
    </section>
    {showSignOut && <section className="panel settings-panel signout-panel"><div><div className="eyebrow-small">SINGLE-USER ACCESS</div><h2>Sign out</h2><p className="settings-description">Signing out locks the app on this browser. Your saved vacation data stays in local storage.</p></div><button className="secondary-button" onClick={onSignOut}><LogOut size={15} /> SIGN OUT</button></section>}
    <section className="panel danger-zone"><div><div className="eyebrow-small danger-text">DESTRUCTIVE ACTION</div><h2>Reset local data</h2><p>This permanently removes your vacation dates, quests, activity history, and preferences from this browser.</p></div><button className="danger-button" onClick={onReset}><Trash2 size={15} /> RESET DATA</button></section>
  </div>;
}

function DownloadIcon() { return <span className="download-icon" aria-hidden="true">↓</span>; }

function QuestModal({ initial, onClose, onSubmit }: { initial: Quest | null; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [category, setCategory] = useState<QuestCategory>(initial?.category ?? 'Side Quest');
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="quest-modal-title">
      <div className="modal-heading"><div><div className="eyebrow-small">QUEST ARCHIVE</div><h2 id="quest-modal-title">{initial ? 'Edit quest' : 'Create a quest'}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <form onSubmit={onSubmit} className="quest-form"><label>QUEST TITLE<input name="title" maxLength={72} defaultValue={initial?.title ?? ''} placeholder="e.g. Take a long walk" autoFocus required /></label>
        <label>DESCRIPTION <span className="optional-label">OPTIONAL</span><textarea name="description" rows={3} maxLength={240} defaultValue={initial?.description ?? ''} placeholder="What does completing this look like?" /></label>
        <div className="form-two-col"><label>CATEGORY<select name="category" value={category} onChange={(event) => setCategory(event.target.value as QuestCategory)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>XP REWARD<input name="xp" type="number" min={0} max={10000} step={1} defaultValue={initial?.xp ?? 20} required /></label></div>
        <div className="quest-kind-note"><span className="live-dot" />{category === 'Daily Habit' ? 'This habit can be completed again each local day.' : 'This quest can be completed one time.'}</div>
        <div className="modal-actions"><button className="secondary-button" type="button" onClick={onClose}>CANCEL</button><button className="primary-button" type="submit">{initial ? 'SAVE CHANGES' : 'ADD TO BOARD'} <ChevronRight size={16} /></button></div>
      </form>
    </section>
  </div>;
}

function Onboarding({ onSave }: { onSave: (start: string, end: string) => boolean }) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (onSave(start, end)) return; }
  return <main className="onboarding-shell"><div className="onboarding-orbit orbit-one" /><div className="onboarding-orbit orbit-two" />
    <section className="onboarding-card"><div className="brand-lockup onboarding-brand"><div className="brand-mark"><Shield size={19} /></div><div><div className="brand-name">VACATION<span>HQ</span></div><div className="brand-subtitle">SHADOW PROTOCOL</div></div></div>
      <div className="eyebrow"><span className="eyebrow-line" /> BEGIN YOUR NEXT CHAPTER</div><h1>Make this time<br /><em>your own.</em></h1><p className="onboarding-copy">Set your vacation window. Your local day, streaks, and quest resets will follow the date on this device.</p>
      <form className="onboarding-form" onSubmit={submit}><label>VACATION START<input type="date" value={start} onChange={(event) => setStart(event.target.value)} required /></label><label>VACATION END<input type="date" value={end} min={start} onChange={(event) => setEnd(event.target.value)} required /></label><button className="primary-button onboarding-submit" type="submit">SET MY DATES <ChevronRight size={17} /></button></form>
      <div className="onboarding-footer"><span><span className="live-dot" /> YOUR DATA STAYS ON THIS DEVICE</span><span>01 / 04</span></div>
    </section>
  </main>;
}

function EmptyState({ icon, title, body, action, onClick }: { icon: React.ReactNode; title: string; body: string; action: string; onClick: () => void }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{body}</p><button className="text-button" onClick={onClick}>{action.toUpperCase()} <ChevronRight size={14} /></button></div>;
}

function AuthLoading() {
  return <main className="login-shell"><section className="login-card login-loading"><div className="brand-lockup login-brand"><div className="brand-mark"><Shield size={19} /></div><div><div className="brand-name">VACATION<span>HQ</span></div><div className="brand-subtitle">SHADOW PROTOCOL</div></div></div><span className="live-dot" /> CHECKING PRIVATE ACCESS</section></main>;
}

function LoginPage({ status, error, onSubmit }: { status: AuthStatus; error: string; onSubmit: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    try { await onSubmit(password); } finally { setBusy(false); }
  }
  const configurationMissing = status === 'unconfigured';
  return <main className="login-shell"><div className="login-orbit login-orbit-one" /><div className="login-orbit login-orbit-two" />
    <section className="login-card"><div className="brand-lockup login-brand"><div className="brand-mark"><Shield size={19} /></div><div><div className="brand-name">VACATION<span>HQ</span></div><div className="brand-subtitle">SHADOW PROTOCOL</div></div></div>
      <div className="eyebrow"><span className="eyebrow-line" /> PRIVATE PERSONAL SPACE</div><h1>Welcome<br /><em>back.</em></h1><p className="login-copy">Sign in to return to your vacation progress.</p>
      {configurationMissing ? <div className="login-config-message"><KeyRound size={18} /><div><strong>One setup step remains</strong><p>Add <code>VACATION_HQ_PASSWORD</code> in your Vercel project’s Environment Variables, then redeploy. Your password stays server-side.</p></div></div> : <form className="login-form" onSubmit={(event) => void submit(event)}>
        <label htmlFor="login-password">PASSWORD</label><input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your private access password" required />
        {(error || status === 'error') && <p className="login-error" role="alert">{error || 'Could not check the sign-in service. Try again.'}</p>}
        <button className="primary-button login-submit" disabled={busy}>{busy ? 'SIGNING IN…' : 'SIGN IN'} <ChevronRight size={16} /></button>
      </form>}
      <div className="login-note"><Shield size={14} /><span>Single-user access. Your activity data stays in this browser and is not moved or reset by signing in.</span></div>
      <div className="onboarding-footer"><span><span className="live-dot" /> YOUR DATA REMAINS ON THIS DEVICE</span><span>PRIVATE ACCESS</span></div>
    </section>
  </main>;
}

export default App;
