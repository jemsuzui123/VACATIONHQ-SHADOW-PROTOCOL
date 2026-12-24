import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Check, ChevronRight, Clock3, Footprints, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  createId, displayDate, getLeetCodeDailyXp, getLeetCodeRewardByEntry, localDateKey, type LeetCodeDifficulty, type LeetCodeEntry,
  type MLSession, type VacationData, type WalkingLog,
} from './lib/model';

type Tab = 'LeetCode' | 'Machine Learning' | 'Walking';
const topics = ['Arrays', 'Strings', 'Hash Maps', 'Binary Search', 'Sorting', 'Recursion', 'Linked Lists', 'Trees', 'Graphs', 'Dynamic Programming', 'Bit Manipulation', 'Stack and Queue', 'Other'];
const mlCategories = ['Python', 'NumPy', 'Pandas', 'Data Cleaning', 'Data Visualization', 'Statistics', 'Mathematics', 'Machine Learning Algorithms', 'Model Evaluation', 'Feature Engineering', 'Deep Learning', 'Other'];
const difficultyPoints: Record<LeetCodeDifficulty, number> = { Easy: 1, Medium: 1.5, Hard: 3 };

export default function SkillsPage({ data, today, onUpdate }: { data: VacationData; today: string; onUpdate: (updater: (current: VacationData) => VacationData) => void }) {
  const [tab, setTab] = useState<Tab>('LeetCode');
  const [editingLeetCode, setEditingLeetCode] = useState<LeetCodeEntry | null | 'new'>(null);
  const [editingML, setEditingML] = useState<MLSession | null | 'new'>(null);
  const [editingWalk, setEditingWalk] = useState<WalkingLog | null | 'new'>(null);
  const [notice, setNotice] = useState('');

  const solvedToday = data.leetcodeEntries.filter((entry) => entry.solved && entry.date === today);
  const pointsToday = solvedToday.reduce((sum, entry) => sum + difficultyPoints[entry.difficulty], 0);
  const leetcodeRewardByEntry = useMemo(() => getLeetCodeRewardByEntry(data.leetcodeEntries), [data.leetcodeEntries]);
  const stepsToday = data.walkingLogs.filter((log) => log.date === today).reduce((sum, log) => sum + log.steps, 0);
  const weekStart = useMemo(() => {
    const date = new Date(); date.setDate(date.getDate() - 6); return localDateKey(date);
  }, [today]);
  const weeklyProblems = data.leetcodeEntries.filter((entry) => entry.solved && entry.date >= weekStart && entry.date <= today).length;
  const weeklyMLMinutes = data.mlSessions.filter((session) => session.completed && session.date >= weekStart && session.date <= today).reduce((sum, session) => sum + session.durationMinutes, 0);
  const playlistCompleted = data.mlSessions.filter((session) => session.completed && session.dayNumber).reduce((unique, session) => unique.add(session.dayNumber!), new Set<number>()).size;

  function notify(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 2600); }

  function saveLeetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get('name') ?? '').trim();
    const date = String(values.get('date') ?? '');
    if (!name || !date) return notify('Enter a problem name and solve date.');
    const initial = editingLeetCode && editingLeetCode !== 'new' ? editingLeetCode : undefined;
    const entry: LeetCodeEntry = {
      id: initial?.id ?? createId(), name, number: String(values.get('number') ?? '').trim(),
      difficulty: String(values.get('difficulty')) as LeetCodeDifficulty,
      topic: String(values.get('topic') ?? 'Other'), date,
      solved: values.get('solved') === 'on',
      durationMinutes: values.get('duration') ? Number(values.get('duration')) : undefined,
      independent: values.get('independent') === 'on',
      notes: String(values.get('notes') ?? '').trim(),
      understanding: String(values.get('understanding') ?? 'Solid'),
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      linkedQuestId: initial?.linkedQuestId,
    };
    onUpdate((current) => ({ ...current, leetcodeEntries: initial
      ? current.leetcodeEntries.map((item) => item.id === initial.id ? entry : item)
      : [...current.leetcodeEntries, entry] }));
    setEditingLeetCode(null);
    notify(initial ? 'Problem updated; XP and meter recalculated.' : 'Problem added to your log.');
  }

  function toggleLeetCode(entry: LeetCodeEntry) {
    const before = getLeetCodeDailyXp(data.leetcodeEntries, entry.date);
    const nextEntries = data.leetcodeEntries.map((item) => item.id === entry.id ? { ...item, solved: !item.solved } : item);
    const delta = getLeetCodeDailyXp(nextEntries, entry.date) - before;
    onUpdate((current) => ({ ...current, leetcodeEntries: current.leetcodeEntries.map((item) => item.id === entry.id ? { ...item, solved: !item.solved } : item) }));
    notify(delta > 0 ? `Daily LeetCode reward +${delta} XP.` : delta < 0 ? `Daily LeetCode reward −${Math.abs(delta)} XP.` : entry.solved ? 'Problem marked unsolved; meter and ledger recalculated.' : `Problem solved · ${nextEntries.filter((item) => item.solved && item.date === entry.date).length}/3 toward the daily reward.`);
  }

  function removeLeetCode(entry: LeetCodeEntry) {
    if (!window.confirm(`Delete “${entry.name}”? Its XP and daily progress will be recalculated.`)) return;
    onUpdate((current) => ({ ...current, leetcodeEntries: current.leetcodeEntries.filter((item) => item.id !== entry.id) }));
    notify('Problem deleted; XP and meter recalculated.');
  }

  function saveML(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const title = String(values.get('title') ?? '').trim();
    const date = String(values.get('date') ?? '');
    const durationMinutes = Number(values.get('duration'));
    if (!title || !date || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return notify('Enter a title, date, and duration greater than zero.');
    const initial = editingML && editingML !== 'new' ? editingML : undefined;
    const rawDay = String(values.get('dayNumber') ?? '').trim();
    if (rawDay && (!Number.isInteger(Number(rawDay)) || Number(rawDay) < 1)) return notify('Playlist day must be a positive whole number.');
    const session: MLSession = {
      id: initial?.id ?? createId(), date, dayNumber: rawDay ? Number(rawDay) : undefined,
      title, category: String(values.get('category') ?? 'Other'), durationMinutes,
      completed: values.get('completed') === 'on', notes: String(values.get('notes') ?? '').trim(),
      confidence: Number(values.get('confidence') ?? 3), revisionRequired: values.get('revision') === 'on',
      createdAt: initial?.createdAt ?? new Date().toISOString(), linkedQuestId: initial?.linkedQuestId,
    };
    onUpdate((current) => ({ ...current, mlSessions: initial
      ? current.mlSessions.map((item) => item.id === initial.id ? session : item)
      : [...current.mlSessions, session] }));
    setEditingML(null);
    notify(initial ? 'ML session updated; XP recalculated.' : 'ML session added.');
  }

  function toggleML(session: MLSession) {
    onUpdate((current) => ({ ...current, mlSessions: current.mlSessions.map((item) => item.id === session.id ? { ...item, completed: !item.completed } : item) }));
    notify(session.completed ? 'Session marked incomplete; XP recalculated.' : 'ML session complete · daily reward checked.');
  }

  function removeML(session: MLSession) {
    if (!window.confirm(`Delete “${session.title}”? Its study time and XP will be removed.`)) return;
    onUpdate((current) => ({ ...current, mlSessions: current.mlSessions.filter((item) => item.id !== session.id) }));
    notify('ML session deleted; XP recalculated.');
  }

  function saveWalk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const date = String(values.get('date') ?? '');
    const steps = Number(values.get('steps'));
    const durationMinutes = Number(values.get('duration'));
    if (!date || !Number.isInteger(steps) || steps < 0 || !Number.isFinite(durationMinutes) || durationMinutes < 0) return notify('Enter a valid date, step count, and duration.');
    const initial = editingWalk && editingWalk !== 'new' ? editingWalk : undefined;
    const rawDistance = String(values.get('distance') ?? '').trim();
    if (rawDistance && (!Number.isFinite(Number(rawDistance)) || Number(rawDistance) < 0)) return notify('Distance must be zero or greater.');
    const log: WalkingLog = {
      id: initial?.id ?? createId(), date, steps, durationMinutes,
      distanceKm: rawDistance ? Number(rawDistance) : undefined,
      createdAt: initial?.createdAt ?? new Date().toISOString(), linkedQuestId: initial?.linkedQuestId,
    };
    onUpdate((current) => ({ ...current, walkingLogs: initial
      ? current.walkingLogs.map((item) => item.id === initial.id ? log : item)
      : [...current.walkingLogs, log] }));
    setEditingWalk(null);
    notify(initial ? 'Walking log updated; XP recalculated.' : 'Walking log added.');
  }

  function removeWalk(log: WalkingLog) {
    if (!window.confirm(`Delete the ${log.steps.toLocaleString()} step log from ${displayDate(log.date)}?`)) return;
    onUpdate((current) => ({ ...current, walkingLogs: current.walkingLogs.filter((item) => item.id !== log.id) }));
    notify('Walking log deleted; XP recalculated.');
  }

  const tabs: { name: Tab; icon: typeof BookOpen; detail: string }[] = [
    { name: 'LeetCode', icon: BookOpen, detail: `${weeklyProblems} solved this week` },
    { name: 'Machine Learning', icon: Sparkles, detail: `${(weeklyMLMinutes / 60).toFixed(1)}h this week` },
    { name: 'Walking', icon: Footprints, detail: `${Math.min(100, Math.round(stepsToday / 10000 * 100))}% today` },
  ];

  return <div className="content-wrap subpage-wrap skills-wrap">
    <div className="subpage-title-row"><div><div className="eyebrow"><span className="eyebrow-line" /> THE PRACTICE HALL</div><h1>Skills & movement</h1><p className="hero-subtitle">Log the work. Watch the evidence stack up.</p></div></div>
    <nav className="skill-tabs" aria-label="Trackers">{tabs.map(({ name, icon: Icon, detail }) => <button className={`skill-tab${tab === name ? ' active' : ''}`} key={name} onClick={() => setTab(name)}><Icon size={17} /><span><strong>{name}</strong><small>{detail}</small></span>{tab === name && <ChevronRight size={15} className="skill-tab-arrow" />}</button>)}</nav>
    {tab === 'LeetCode' && <section className="panel skill-panel">
      <div className="panel-header"><div><div className="eyebrow-small">DAILY PROBLEM TRACKER</div><h2>LeetCode</h2></div><button className="primary-button" onClick={() => setEditingLeetCode('new')}><Plus size={16} /> ADD PROBLEM</button></div>
      <div className="leetcode-progress-card"><div className="leetcode-progress-top"><div><span className="eyebrow-small">PROBLEMS SOLVED TODAY</span><div className="leetcode-progress-number">{solvedToday.length}<small> / 3 problems</small></div></div><div className="leetcode-points"><span>LEETCODE POINTS</span><strong>{Math.min(3, pointsToday)}<small> / 3</small></strong><span className="point-caption">Easy 1 · Medium 1.5 · Hard 3</span></div></div>
        <div className="problem-meter-track full-meter"><i style={{ width: `${Math.min(100, solvedToday.length / 3 * 100)}%` }} /></div>
        <div className="leetcode-progress-bottom"><span>+25 XP at 3 solved · +10 XP for each after 3</span><strong>{solvedToday.length >= 3 ? `${solvedToday.length - 3} EXTRA` : `${3 - solvedToday.length} MORE FOR TARGET`}</strong></div>
      </div>
      {editingLeetCode && <LeetCodeForm initial={editingLeetCode === 'new' ? null : editingLeetCode} today={today} onSubmit={saveLeetCode} onClose={() => setEditingLeetCode(null)} />}
      <div className="entry-list-heading"><span>PROBLEM LOG</span><span>{data.leetcodeEntries.length} ENTRIES</span></div>
      {data.leetcodeEntries.length === 0 ? <div className="tracker-empty"><BookOpen size={20} /><strong>No problems logged yet</strong><span>Add a problem, then check its solved box to advance today's meter.</span></div> : <div className="tracker-list">{[...data.leetcodeEntries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).map((entry) => { const xp = leetcodeRewardByEntry.get(entry.id) ?? 0; return <article className={`tracker-entry${entry.solved ? ' tracker-entry-complete' : ''}`} key={entry.id}>
        <button className="entry-solved-check" aria-label={`${entry.solved ? 'Unmark' : 'Mark'} ${entry.name} solved`} aria-pressed={entry.solved} onClick={() => toggleLeetCode(entry)}>{entry.solved && <Check size={15} />}</button>
        <div className="entry-main"><div className="entry-title-row"><strong>{entry.name}</strong><span className={`difficulty-pill ${entry.difficulty.toLowerCase()}`}>{entry.difficulty}</span><span className="topic-pill">{entry.topic}</span></div><div className="entry-meta"><span>{displayDate(entry.date, { year: 'numeric', month: 'short', day: 'numeric' })}</span>{entry.number && <span>LC #{entry.number}</span>}{entry.durationMinutes !== undefined && <span>{entry.durationMinutes} min</span>}{entry.independent && <span>Independent</span>}</div>{entry.notes && <p>{entry.notes}</p>}</div>
        {entry.solved && <span className="entry-xp">{xp ? `+${xp} XP` : 'GOAL 3'}</span>}
        <div className="entry-actions"><button className="icon-button tiny" aria-label={`Edit ${entry.name}`} onClick={() => setEditingLeetCode(entry)}><Pencil size={14} /></button><button className="icon-button tiny danger" aria-label={`Delete ${entry.name}`} onClick={() => removeLeetCode(entry)}><Trash2 size={14} /></button></div>
      </article>; })}</div>}
    </section>}
    {tab === 'Machine Learning' && <section className="panel skill-panel">
      <div className="panel-header"><div><div className="eyebrow-small">CAMPUSX PLAYLIST</div><h2>Machine learning</h2></div><a className="secondary-button playlist-link" href="https://youtube.com/playlist?list=PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH" target="_blank" rel="noreferrer">OPEN PLAYLIST <ChevronRight size={15} /></a></div>
      <div className="ml-progress-card"><div><span className="eyebrow-small">PLAYLIST PROGRESS</span><strong>{playlistCompleted}<small> / {data.mlPlaylistTotalVideos} videos</small></strong></div><div className="ml-hours"><Clock3 size={16} /><span>{(weeklyMLMinutes / 60).toFixed(1)}h<small>THIS WEEK</small></span></div><div className="problem-meter-track full-meter"><i style={{ width: `${Math.min(100, playlistCompleted / data.mlPlaylistTotalVideos * 100)}%` }} /></div><p>{Math.max(0, data.mlPlaylistTotalVideos - playlistCompleted)} videos remaining · playlist total is editable in Settings</p></div>
      <div className="panel-header ml-log-heading"><div><div className="eyebrow-small">DATED LEARNING LOG</div><h2>Sessions</h2></div><button className="primary-button" onClick={() => setEditingML('new')}><Plus size={16} /> LOG SESSION</button></div>
      {editingML && <MLForm initial={editingML === 'new' ? null : editingML} today={today} onSubmit={saveML} onClose={() => setEditingML(null)} />}
      {data.mlSessions.length === 0 ? <div className="tracker-empty"><Sparkles size={20} /><strong>No sessions logged yet</strong><span>Each session needs a date and study duration.</span></div> : <div className="tracker-list">{[...data.mlSessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).map((session) => <article className={`tracker-entry${session.completed ? ' tracker-entry-complete' : ''}`} key={session.id}>
        <button className="entry-solved-check" aria-label={`${session.completed ? 'Mark incomplete' : 'Mark complete'} ${session.title}`} aria-pressed={session.completed} onClick={() => toggleML(session)}>{session.completed && <Check size={15} />}</button>
        <div className="entry-main"><div className="entry-title-row"><strong>{session.title}</strong>{session.dayNumber && <span className="topic-pill">DAY {session.dayNumber}</span>}<span className="topic-pill gold-pill">{session.category}</span></div><div className="entry-meta"><span>{displayDate(session.date, { year: 'numeric', month: 'short', day: 'numeric' })}</span><span>{session.durationMinutes} min</span><span>Confidence {session.confidence}/5</span>{session.revisionRequired && <span className="revision-flag">REVISION</span>}</div>{session.notes && <p>{session.notes}</p>}</div>
        {session.completed && <span className="entry-xp">+25 XP</span>}<div className="entry-actions"><button className="icon-button tiny" aria-label={`Edit ${session.title}`} onClick={() => setEditingML(session)}><Pencil size={14} /></button><button className="icon-button tiny danger" aria-label={`Delete ${session.title}`} onClick={() => removeML(session)}><Trash2 size={14} /></button></div>
      </article>)}</div>}
    </section>}
    {tab === 'Walking' && <section className="panel skill-panel">
      <div className="panel-header"><div><div className="eyebrow-small">DAILY MOVEMENT</div><h2>Walking</h2></div><div className="walk-reward"><Footprints size={16} /> +50 XP AT 10,000 STEPS</div></div>
      <div className="walk-progress-card"><div><span className="eyebrow-small">TODAY'S STEPS</span><strong>{stepsToday.toLocaleString()}<small> / 10,000</small></strong></div><div className="walk-percent">{Math.min(100, Math.round(stepsToday / 10000 * 100))}%</div><div className="problem-meter-track full-meter"><i style={{ width: `${Math.min(100, stepsToday / 10000 * 100)}%` }} /></div><p>Walking XP is awarded once on a date when the 10,000 step goal is reached.</p></div>
      <div className="panel-header walk-log-heading"><div><div className="eyebrow-small">DATED ACTIVITY LOG</div><h2>Walks</h2></div><button className="primary-button" onClick={() => setEditingWalk('new')}><Plus size={16} /> LOG WALK</button></div>
      {editingWalk && <WalkingForm initial={editingWalk === 'new' ? null : editingWalk} today={today} onSubmit={saveWalk} onClose={() => setEditingWalk(null)} />}
      {data.walkingLogs.length === 0 ? <div className="tracker-empty"><Footprints size={20} /><strong>No walks logged yet</strong><span>Log steps, duration, and optional distance. Goal completion is based on your total steps for the local date.</span></div> : <div className="tracker-list">{[...data.walkingLogs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).map((log) => <article className="tracker-entry" key={log.id}><div className="walk-entry-icon"><Footprints size={16} /></div><div className="entry-main"><div className="entry-title-row"><strong>{log.steps.toLocaleString()} steps</strong>{log.steps >= 10000 && <span className="difficulty-pill easy">GOAL REACHED</span>}</div><div className="entry-meta"><span>{displayDate(log.date, { year: 'numeric', month: 'short', day: 'numeric' })}</span><span>{log.durationMinutes} min</span>{log.distanceKm !== undefined && <span>{log.distanceKm} km</span>}</div></div><div className="entry-actions"><button className="icon-button tiny" aria-label="Edit walk" onClick={() => setEditingWalk(log)}><Pencil size={14} /></button><button className="icon-button tiny danger" aria-label="Delete walk" onClick={() => removeWalk(log)}><Trash2 size={14} /></button></div></article>)}</div>}
    </section>}
    <div className={`toast skills-toast${notice ? ' toast-visible' : ''}`} role="status" aria-live="polite"><Check size={16} />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={13} /></button></div>
  </div>;
}

function LeetCodeForm({ initial, today, onSubmit, onClose }: { initial: LeetCodeEntry | null; today: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void }) {
  return <form className="tracker-form" onSubmit={onSubmit}><div className="form-heading"><strong>{initial ? 'EDIT PROBLEM' : 'NEW PROBLEM'}</strong><button className="icon-button tiny" type="button" aria-label="Close form" onClick={onClose}><X size={15} /></button></div>
    <div className="tracker-form-grid"><label>PROBLEM NAME<input name="name" maxLength={100} defaultValue={initial?.name ?? ''} placeholder="e.g. Two Sum" required /></label><label>LEETCODE #<input name="number" inputMode="numeric" defaultValue={initial?.number ?? ''} placeholder="Optional" /></label><label>DIFFICULTY<select name="difficulty" defaultValue={initial?.difficulty ?? 'Easy'}><option>Easy</option><option>Medium</option><option>Hard</option></select></label><label>TOPIC<select name="topic" defaultValue={initial?.topic ?? 'Arrays'}>{topics.map((topic) => <option key={topic}>{topic}</option>)}</select></label><label>DATE SOLVED<input type="date" name="date" defaultValue={initial?.date ?? today} required /></label><label>TIME TAKEN · MIN<input type="number" name="duration" min="0" step="1" defaultValue={initial?.durationMinutes ?? ''} placeholder="Optional" /></label><label>UNDERSTANDING<select name="understanding" defaultValue={initial?.understanding ?? 'Solid'}><option>Solid</option><option>Needs review</option><option>With hints</option></select></label><label className="form-check-label"><input type="checkbox" name="independent" defaultChecked={initial?.independent ?? true} /> Solved independently</label><label className="form-check-label solved-form-check"><input type="checkbox" name="solved" defaultChecked={initial?.solved ?? false} /> Mark solved · counts toward 3</label></div>
    <label className="wide-form-label">NOTES<textarea name="notes" rows={2} maxLength={500} defaultValue={initial?.notes ?? ''} /></label><div className="tracker-form-actions"><button type="button" className="secondary-button" onClick={onClose}>CANCEL</button><button type="submit" className="primary-button">{initial ? 'SAVE PROBLEM' : 'ADD PROBLEM'}</button></div>
  </form>;
}

function MLForm({ initial, today, onSubmit, onClose }: { initial: MLSession | null; today: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void }) {
  return <form className="tracker-form" onSubmit={onSubmit}><div className="form-heading"><strong>{initial ? 'EDIT ML SESSION' : 'NEW ML SESSION'}</strong><button className="icon-button tiny" type="button" aria-label="Close form" onClick={onClose}><X size={15} /></button></div>
    <div className="tracker-form-grid"><label>TOPIC / VIDEO TITLE<input name="title" maxLength={100} defaultValue={initial?.title ?? ''} placeholder="Enter the topic you studied" required /></label><label>PLAYLIST DAY #<input type="number" name="dayNumber" min="1" max="10000" defaultValue={initial?.dayNumber ?? ''} placeholder="Optional" /></label><label>CATEGORY<select name="category" defaultValue={initial?.category ?? 'Machine Learning Algorithms'}>{mlCategories.map((category) => <option key={category}>{category}</option>)}</select></label><label>DATE<input type="date" name="date" defaultValue={initial?.date ?? today} required /></label><label>STUDY DURATION · MIN<input type="number" name="duration" min="1" max="1440" defaultValue={initial?.durationMinutes ?? ''} required /></label><label>CONFIDENCE · 1–5<select name="confidence" defaultValue={initial?.confidence ?? 3}><option value="1">1 · New</option><option value="2">2 · Shaky</option><option value="3">3 · Getting there</option><option value="4">4 · Confident</option><option value="5">5 · Strong</option></select></label><label className="form-check-label"><input type="checkbox" name="completed" defaultChecked={initial?.completed ?? true} /> Session completed · daily XP</label><label className="form-check-label"><input type="checkbox" name="revision" defaultChecked={initial?.revisionRequired ?? false} /> Add to revision queue</label></div>
    <label className="wide-form-label">NOTES<textarea name="notes" rows={2} maxLength={500} defaultValue={initial?.notes ?? ''} /></label><div className="tracker-form-actions"><button type="button" className="secondary-button" onClick={onClose}>CANCEL</button><button type="submit" className="primary-button">{initial ? 'SAVE SESSION' : 'ADD SESSION'}</button></div>
  </form>;
}

function WalkingForm({ initial, today, onSubmit, onClose }: { initial: WalkingLog | null; today: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void }) {
  return <form className="tracker-form" onSubmit={onSubmit}><div className="form-heading"><strong>{initial ? 'EDIT WALK' : 'NEW WALK'}</strong><button className="icon-button tiny" type="button" aria-label="Close form" onClick={onClose}><X size={15} /></button></div>
    <div className="tracker-form-grid"><label>DATE<input type="date" name="date" defaultValue={initial?.date ?? today} required /></label><label>STEP COUNT<input type="number" name="steps" min="0" step="1" defaultValue={initial?.steps ?? ''} required /></label><label>DURATION · MIN<input type="number" name="duration" min="0" step="1" defaultValue={initial?.durationMinutes ?? ''} required /></label><label>DISTANCE · KM <span className="optional-label">OPTIONAL</span><input type="number" name="distance" min="0" step="0.1" defaultValue={initial?.distanceKm ?? ''} /></label></div>
    <div className="tracker-form-actions"><button type="button" className="secondary-button" onClick={onClose}>CANCEL</button><button type="submit" className="primary-button">{initial ? 'SAVE WALK' : 'ADD WALK'}</button></div>
  </form>;
}
