export const STORAGE_KEY = 'vacation-hq:data';
export const SCHEMA_VERSION = 2;

export type QuestCategory = 'Main Quest' | 'Side Quest' | 'Daily Habit' | 'Optional Quest';
export type QuestKind = 'daily' | 'once';
export type ActivityKind =
  | 'leetcode'
  | 'ml'
  | 'walking'
  | 'walking_goal'
  | 'chess'
  | 'journal'
  | 'weekly_review'
  | 'recreation'
  | 'opening_learned';

export interface Quest {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  kind: QuestKind;
  xp: number;
  completedDates: string[];
  createdAt: string;
  deletedAt?: string;
}

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  date: string;
  xp: number;
  label: string;
  linkedQuestId?: string;
  completed?: boolean;
}

export type LeetCodeDifficulty = 'Easy' | 'Medium' | 'Hard';
export interface LeetCodeEntry {
  id: string;
  name: string;
  number: string;
  difficulty: LeetCodeDifficulty;
  topic: string;
  date: string;
  solved: boolean;
  durationMinutes?: number;
  independent: boolean;
  notes: string;
  understanding: string;
  createdAt: string;
  linkedQuestId?: string;
}

export interface MLSession {
  id: string;
  date: string;
  dayNumber?: number;
  title: string;
  category: string;
  durationMinutes: number;
  completed: boolean;
  notes: string;
  confidence: number;
  revisionRequired: boolean;
  createdAt: string;
  linkedQuestId?: string;
}

export interface WalkingLog {
  id: string;
  date: string;
  steps: number;
  durationMinutes: number;
  distanceKm?: number;
  createdAt: string;
  linkedQuestId?: string;
}

export interface VacationData {
  schemaVersion: number;
  vacationStart: string;
  vacationEnd: string;
  quests: Quest[];
  activities: ActivityEvent[];
  leetcodeEntries: LeetCodeEntry[];
  mlSessions: MLSession[];
  walkingLogs: WalkingLog[];
  mlPlaylistTotalVideos: number;
  reducedMotion: boolean;
}

export interface LedgerEntry {
  id: string;
  date: string;
  xp: number;
  source: 'quest' | 'activity';
  label: string;
}

export interface AnimeRank {
  level: number;
  title: string;
  anime: string;
}

export const ANIME_RANKS: AnimeRank[] = [
  { level: 1, title: 'Academy Student', anime: 'Naruto' },
  { level: 2, title: 'Genin', anime: 'Naruto' },
  { level: 4, title: 'Chunin', anime: 'Naruto' },
  { level: 7, title: 'Jonin', anime: 'Naruto' },
  { level: 10, title: 'Hashira', anime: 'Demon Slayer' },
  { level: 14, title: 'Pro Hero', anime: 'My Hero Academia' },
  { level: 19, title: 'Special Grade', anime: 'Jujutsu Kaisen' },
  { level: 25, title: 'Supernova', anime: 'One Piece' },
  { level: 32, title: 'Yonko', anime: 'One Piece' },
  { level: 40, title: 'Hokage', anime: 'Naruto' },
  { level: 50, title: 'Pirate King', anime: 'One Piece' },
];

export function getAnimeRank(level: number, levelProgress = 0): {
  current: AnimeRank;
  next: AnimeRank | null;
  index: number;
  total: number;
  progressToNext: number;
} {
  const boundedLevel = Math.max(1, Math.floor(level));
  const index = ANIME_RANKS.reduce((currentIndex, rank, rankIndex) => rank.level <= boundedLevel ? rankIndex : currentIndex, 0);
  const current = ANIME_RANKS[index];
  const next = ANIME_RANKS[index + 1] ?? null;
  const progress = Math.min(99.999, Math.max(0, levelProgress)) / 100;
  const levelsSinceRank = boundedLevel - current.level + progress;
  const rankSpan = next ? next.level - current.level : 1;
  return {
    current,
    next,
    index,
    total: ANIME_RANKS.length,
    progressToNext: next ? Math.min(100, Math.round((levelsSinceRank / rankSpan) * 100)) : 100,
  };
}

export const emptyData = (): VacationData => ({
  schemaVersion: SCHEMA_VERSION,
  vacationStart: '',
  vacationEnd: '',
  quests: [],
  activities: [],
  leetcodeEntries: [],
  mlSessions: [],
  walkingLogs: [],
  mlPlaylistTotalVideos: 100,
  reducedMotion: false,
});

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function displayDate(key: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return parseDateKey(key).toLocaleDateString(undefined, options);
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseDateKey(value);
  return localDateKey(date) === value;
}

export function createId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function readData(): VacationData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return parseImportedData(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

export function parseImportedData(input: unknown): VacationData {
  if (!input || typeof input !== 'object') throw new Error('This file is not a Vacation HQ backup.');
  const value = input as Partial<VacationData>;
  if (value.schemaVersion !== 1 && value.schemaVersion !== SCHEMA_VERSION) throw new Error('This backup uses an unsupported data version.');
  if (!Array.isArray(value.quests) || !Array.isArray(value.activities)) throw new Error('The backup is missing quest or activity data.');
  if (typeof value.vacationStart !== 'string' || typeof value.vacationEnd !== 'string') throw new Error('The backup has invalid vacation dates.');
  if ((value.vacationStart && !isValidDateKey(value.vacationStart)) || (value.vacationEnd && !isValidDateKey(value.vacationEnd))) throw new Error('The backup has invalid vacation dates.');
  if (value.vacationStart && value.vacationEnd && value.vacationStart > value.vacationEnd) throw new Error('Vacation end must be on or after the start date.');
  const quests = value.quests.filter(isQuest);
  const activities = value.activities.filter(isActivity);
  if (quests.length !== value.quests.length || activities.length !== value.activities.length) throw new Error('The backup contains malformed records.');
  const leetcodeEntries = Array.isArray(value.leetcodeEntries) ? value.leetcodeEntries.filter(isLeetCodeEntry) : [];
  const mlSessions = Array.isArray(value.mlSessions) ? value.mlSessions.filter(isMLSession) : [];
  const walkingLogs = Array.isArray(value.walkingLogs) ? value.walkingLogs.filter(isWalkingLog) : [];
  if (Array.isArray(value.leetcodeEntries) && leetcodeEntries.length !== value.leetcodeEntries.length) throw new Error('The backup contains malformed LeetCode records.');
  if (Array.isArray(value.mlSessions) && mlSessions.length !== value.mlSessions.length) throw new Error('The backup contains malformed ML records.');
  if (Array.isArray(value.walkingLogs) && walkingLogs.length !== value.walkingLogs.length) throw new Error('The backup contains malformed walking records.');
  const mlPlaylistTotalVideos = Number.isInteger(value.mlPlaylistTotalVideos) && Number(value.mlPlaylistTotalVideos) > 0
    ? Math.min(10000, Number(value.mlPlaylistTotalVideos))
    : 100;
  return {
    schemaVersion: SCHEMA_VERSION,
    vacationStart: value.vacationStart,
    vacationEnd: value.vacationEnd,
    quests,
    activities,
    leetcodeEntries,
    mlSessions,
    walkingLogs,
    mlPlaylistTotalVideos,
    reducedMotion: value.reducedMotion === true,
  };
}

function isLeetCodeEntry(value: unknown): value is LeetCodeEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as LeetCodeEntry;
  return typeof entry.id === 'string'
    && typeof entry.name === 'string'
    && typeof entry.number === 'string'
    && ['Easy', 'Medium', 'Hard'].includes(entry.difficulty)
    && typeof entry.topic === 'string'
    && isValidDateKey(entry.date)
    && typeof entry.solved === 'boolean'
    && (entry.durationMinutes === undefined || (Number.isFinite(entry.durationMinutes) && entry.durationMinutes >= 0))
    && typeof entry.independent === 'boolean'
    && typeof entry.notes === 'string'
    && typeof entry.understanding === 'string'
    && typeof entry.createdAt === 'string'
    && (entry.linkedQuestId === undefined || typeof entry.linkedQuestId === 'string');
}

function isMLSession(value: unknown): value is MLSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as MLSession;
  return typeof session.id === 'string'
    && isValidDateKey(session.date)
    && (session.dayNumber === undefined || (Number.isInteger(session.dayNumber) && session.dayNumber > 0))
    && typeof session.title === 'string'
    && typeof session.category === 'string'
    && Number.isFinite(session.durationMinutes) && session.durationMinutes > 0
    && typeof session.completed === 'boolean'
    && typeof session.notes === 'string'
    && Number.isInteger(session.confidence) && session.confidence >= 1 && session.confidence <= 5
    && typeof session.revisionRequired === 'boolean'
    && typeof session.createdAt === 'string'
    && (session.linkedQuestId === undefined || typeof session.linkedQuestId === 'string');
}

function isWalkingLog(value: unknown): value is WalkingLog {
  if (!value || typeof value !== 'object') return false;
  const log = value as WalkingLog;
  return typeof log.id === 'string'
    && isValidDateKey(log.date)
    && Number.isInteger(log.steps) && log.steps >= 0
    && Number.isFinite(log.durationMinutes) && log.durationMinutes >= 0
    && (log.distanceKm === undefined || (Number.isFinite(log.distanceKm) && log.distanceKm >= 0))
    && typeof log.createdAt === 'string'
    && (log.linkedQuestId === undefined || typeof log.linkedQuestId === 'string');
}

function isQuest(value: unknown): value is Quest {
  if (!value || typeof value !== 'object') return false;
  const quest = value as Quest;
  return typeof quest.id === 'string'
    && typeof quest.title === 'string'
    && typeof quest.description === 'string'
    && ['Main Quest', 'Side Quest', 'Daily Habit', 'Optional Quest'].includes(quest.category)
    && ['daily', 'once'].includes(quest.kind)
    && Number.isFinite(quest.xp) && quest.xp >= 0
    && Array.isArray(quest.completedDates) && quest.completedDates.every(isValidDateKey)
    && typeof quest.createdAt === 'string'
    && (quest.deletedAt === undefined || typeof quest.deletedAt === 'string');
}

function isActivity(value: unknown): value is ActivityEvent {
  if (!value || typeof value !== 'object') return false;
  const activity = value as ActivityEvent;
  return typeof activity.id === 'string'
    && ['leetcode', 'ml', 'walking', 'walking_goal', 'chess', 'journal', 'weekly_review', 'recreation', 'opening_learned'].includes(activity.kind)
    && isValidDateKey(activity.date)
    && Number.isFinite(activity.xp) && activity.xp >= 0
    && typeof activity.label === 'string'
    && (activity.completed === undefined || typeof activity.completed === 'boolean')
    && (activity.linkedQuestId === undefined || typeof activity.linkedQuestId === 'string');
}

export function getActivityEvents(data: VacationData): ActivityEvent[] {
  const leetcodeXp = getLeetCodeRewardByEntry(data.leetcodeEntries);
  const leetcode = data.leetcodeEntries.filter((entry) => entry.solved).map((entry): ActivityEvent => ({
    id: `leetcode:${entry.id}`, kind: 'leetcode', date: entry.date, xp: leetcodeXp.get(entry.id) ?? 0,
    label: entry.name || `LeetCode #${entry.number}`, linkedQuestId: entry.linkedQuestId,
  }));
  const mlByDate = new Set<string>();
  const ml = [...data.mlSessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((session): ActivityEvent => {
    const alreadyRewarded = mlByDate.has(session.date);
    if (session.completed) mlByDate.add(session.date);
    return {
      id: `ml:${session.id}`, kind: 'ml', date: session.date,
      xp: session.completed && !alreadyRewarded ? 25 : 0,
      label: session.title || 'ML learning session', linkedQuestId: session.linkedQuestId, completed: session.completed,
    };
  });
  const stepsByDate = new Map<string, number>();
  for (const log of data.walkingLogs) stepsByDate.set(log.date, (stepsByDate.get(log.date) ?? 0) + log.steps);
  const walkingByDate = new Set<string>();
  const walking = [...data.walkingLogs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((log): ActivityEvent => {
    const alreadyRewarded = walkingByDate.has(log.date);
    const goalReached = (stepsByDate.get(log.date) ?? 0) >= 10_000;
    if (goalReached) walkingByDate.add(log.date);
    return {
      id: `walk:${log.id}`, kind: goalReached ? 'walking_goal' : 'walking', date: log.date,
      xp: goalReached && !alreadyRewarded ? 50 : 0,
      label: `${log.steps.toLocaleString()} steps`, linkedQuestId: log.linkedQuestId,
    };
  });
  return [...data.activities, ...leetcode, ...ml, ...walking];
}

export function getLeetCodeDailyXp(entries: LeetCodeEntry[], date: string): number {
  const solvedCount = entries.filter((entry) => entry.solved && entry.date === date).length;
  return solvedCount < 3 ? 0 : 25 + (solvedCount - 3) * 10;
}

export function getLeetCodeRewardByEntry(entries: LeetCodeEntry[]): Map<string, number> {
  const rewards = new Map(entries.map((entry) => [entry.id, 0]));
  const byDate = new Map<string, LeetCodeEntry[]>();
  for (const entry of entries) {
    if (!entry.solved) continue;
    const dayEntries = byDate.get(entry.date) ?? [];
    dayEntries.push(entry);
    byDate.set(entry.date, dayEntries);
  }
  for (const dayEntries of byDate.values()) {
    if (dayEntries.length < 3) continue;
    dayEntries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    dayEntries.slice(0, 3).forEach((entry) => rewards.set(entry.id, 0));
    rewards.set(dayEntries[2].id, 25);
    dayEntries.slice(3).forEach((entry) => rewards.set(entry.id, 10));
  }
  return rewards;
}

export function buildLedger(data: VacationData): LedgerEntry[] {
  const events = getActivityEvents(data);
  const linkedCompletions = new Set(
    events
      .filter((activity) => activity.linkedQuestId)
      .map((activity) => `${activity.linkedQuestId}:${activity.date}`),
  );
  const questEntries: LedgerEntry[] = data.quests
    .filter((quest) => !quest.deletedAt)
    .flatMap((quest) => quest.completedDates
      .filter((date, index, all) => all.indexOf(date) === index)
      .filter((date) => !linkedCompletions.has(`${quest.id}:${date}`))
      .map((date) => ({
        id: `quest:${quest.id}:${date}`,
        date,
        xp: quest.xp,
        source: 'quest' as const,
        label: quest.title,
      })));
  const activityEntries: LedgerEntry[] = events.filter((activity) => activity.xp > 0).map((activity) => ({
    id: `activity:${activity.id}`,
    date: activity.date,
    xp: activity.xp,
    source: 'activity',
    label: activity.label,
  }));
  return [...questEntries, ...activityEntries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function levelForXp(totalXp: number): { level: number; currentXp: number; nextLevelXp: number; progress: number } {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let requirement = 100;
  while (remaining >= requirement) {
    remaining -= requirement;
    level += 1;
    requirement = level * 100;
  }
  return { level, currentXp: remaining, nextLevelXp: requirement, progress: Math.min(100, (remaining / requirement) * 100) };
}

export function getActiveStreak(activities: ActivityEvent[], today = localDateKey(), questDates: string[] = []): number {
  const activeDays = new Set([...activities.map((activity) => activity.date), ...questDates]);
  let cursor = parseDateKey(today);
  if (!activeDays.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (activeDays.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getAchievements(activities: ActivityEvent[], today = localDateKey(), questDates: string[] = []): { id: string; name: string; detail: string; unlocked: boolean }[] {
  const datesFor = (kind: ActivityKind) => new Set(activities.filter((activity) => activity.kind === kind).map((activity) => activity.date));
  const walkingDates = datesFor('walking_goal');
  const streak = getActiveStreak(activities, today, questDates);
  const byDate = new Map<string, Set<ActivityKind>>();
  for (const activity of activities) {
    const kinds = byDate.get(activity.date) ?? new Set<ActivityKind>();
    kinds.add(activity.kind);
    byDate.set(activity.date, kinds);
  }
  const balanced = [...byDate.values()].some((kinds) =>
    [...kinds].some((kind) => ['leetcode', 'ml'].includes(kind))
    && kinds.has('walking_goal')
    && kinds.has('recreation'));
  return [
    { id: 'first-blood', name: 'First Blood', detail: 'Log your first solved LeetCode problem.', unlocked: activities.some((activity) => activity.kind === 'leetcode') },
    { id: 'scholar', name: 'Scholar', detail: 'Complete your first ML session.', unlocked: activities.some((activity) => activity.kind === 'ml' && activity.completed !== false) },
    { id: 'iron-will', name: 'Iron Will', detail: 'Reach seven walking goals.', unlocked: walkingDates.size >= 7 },
    { id: 'strategist', name: 'Strategist', detail: 'Mark a chess opening as Learned.', unlocked: activities.some((activity) => activity.kind === 'opening_learned') },
    { id: 'consistency', name: 'Consistency', detail: 'Build a seven-day activity streak.', unlocked: streak >= 7 },
    { id: 'balanced-soul', name: 'Balanced Soul', detail: 'Log learning, movement, and recreation on one day.', unlocked: balanced },
  ];
}

export function vacationProgress(start: string, end: string, today = localDateKey()): { day: number; total: number; percent: number } | null {
  if (!isValidDateKey(start) || !isValidDateKey(end) || start > end) return null;
  const total = Math.round((parseDateKey(end).getTime() - parseDateKey(start).getTime()) / 86_400_000) + 1;
  const day = Math.max(0, Math.min(total, Math.round((parseDateKey(today).getTime() - parseDateKey(start).getTime()) / 86_400_000) + 1));
  return { day, total, percent: (day / total) * 100 };
}
