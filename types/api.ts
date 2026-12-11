/**
 * Domain types for the org-agenda-api HTTP protocol.
 * Re-exported from `@/services/api` for convenience.
 */

export type RepeaterType = "+" | "++" | ".+";
export type RepeaterUnit = "d" | "w" | "m" | "y";

export interface Repeater {
  type: RepeaterType;
  value: number;
  unit: RepeaterUnit;
}

// Unified timestamp structure for scheduled/deadline
export interface Timestamp {
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM (optional)
  repeater?: Repeater; // (optional)
}

// Logbook entry types
export interface LogbookEntry {
  type: "state-change" | "note" | "clock";
  timestamp: string;
  // For state changes
  fromState?: string;
  toState?: string;
  // For notes
  note?: string;
  // For clock entries
  duration?: string;
}

export interface Todo {
  todo: string;
  title: string;
  tags: string[] | null;
  level: number;
  scheduled: Timestamp | null;
  deadline: Timestamp | null;
  priority: string | null;
  file: string | null;
  pos: number | null;
  id: string | null;
  olpath: string[] | null;
  notifyBefore: number[] | null;
  category: string | null;
  effectiveCategory: string | null;
  body?: string | null;
  // Org-mode properties drawer key-value pairs
  properties?: Record<string, string> | null;
  // Org-mode logbook entries (state changes, notes, clock entries)
  logbook?: LogbookEntry[] | null;
  // Habit fields (present when isWindowHabit is true)
  isWindowHabit?: boolean;
  habitSummary?: HabitSummary;
}

export type DateRelevance =
  "scheduled" | "deadline" | "overdue" | "habit_required" | "completed";

export interface AgendaEntry extends Todo {
  agendaLine: string;
  completedAt?: string | null;
  dateRelevance?: DateRelevance;
  habitCompletedOnQueryDate?: boolean;
}

// Habit types
export interface MiniGraphEntry {
  date: string;
  conformingRatio: number;
  completed: boolean;
  completionNeededToday?: boolean;
  conformingRatioWith?: number;
}

export interface WindowSpecStatus {
  conformingRatio: number;
  completionsInWindow: number;
  targetRepetitions: number;
  duration: Record<string, number>;
  conformingValue: number;
  windowStart: string;
  windowEnd: string;
}

export interface HabitSummary {
  conformingRatio: number;
  aggregatedConformingRatio?: number;
  completionNeededToday: boolean;
  nextRequiredInterval: string;
  completionsInWindow: number;
  targetRepetitions: number;
  windowSpecsStatus?: WindowSpecStatus[];
  miniGraph: MiniGraphEntry[];
}

export interface HabitConfig {
  status: string;
  enabled: boolean;
  colors?: {
    conforming: string;
    notConforming: string;
    requiredCompletionForeground: string;
    nonRequiredCompletionForeground: string;
    requiredCompletionTodayForeground: string;
  };
  display?: {
    precedingIntervals: number;
    followingDays: number;
    completionNeededTodayGlyph: string;
    completedGlyph: string;
  };
}

export interface HabitStatusGraphEntry {
  date: string;
  assessmentStart: string;
  assessmentEnd: string;
  conformingRatioWithout: number;
  conformingRatioWith: number;
  completionCount: number;
  status: "past" | "present" | "future";
  completionExpectedToday: boolean;
}

export interface HabitStatus {
  status: string;
  id: string;
  title: string;
  habit: {
    assessmentInterval: Record<string, number>;
    rescheduleInterval: Record<string, number>;
    rescheduleThreshold: number;
    maxRepetitionsPerInterval: number;
    startTime: string;
    windowSpecs: {
      duration: Record<string, number>;
      targetRepetitions: number;
      conformingValue: number;
    }[];
  };
  currentState: HabitSummary;
  doneTimes: string[];
  graph: HabitStatusGraphEntry[];
}

export interface AllHabitStatusesResponse {
  status: string;
  habits: HabitStatus[];
}

export interface NotificationDefaults {
  notifyBefore: number[];
}

export type NotificationType = "relative" | "absolute" | "day-wide";
export type TimestampType = "deadline" | "scheduled" | "timestamp";

export interface ServerNotification {
  title: string;
  notifyAt: string;
  type: NotificationType;
  timestampType?: TimestampType;
  eventTime?: string;
  eventTimeString?: string;
  minutesBefore?: number;
  file: string;
  pos: number;
  id?: string;
  allTimes?: { timestampType: string; timestampString: string }[];
}

export interface NotificationsResponse {
  count: number;
  withinMinutes: number | null;
  defaultNotifyBefore: number[];
  notifications: ServerNotification[];
}

export interface GetAllTodosResponse {
  defaults: NotificationDefaults;
  todos: Todo[];
}

// Single-day agenda response (span=day)
export interface SingleDayAgendaResponse {
  span: "day";
  date: string;
  entries: AgendaEntry[];
}

// Multi-day agenda response (span=week or custom date range)
export interface MultiDayAgendaResponse {
  span: "week" | "custom";
  startDate: string;
  endDate: string;
  today: string;
  days: Record<string, AgendaEntry[]>;
}

export type AgendaResponse = SingleDayAgendaResponse | MultiDayAgendaResponse;

export interface CompleteTodoResponse {
  status: string;
  title?: string;
  oldState?: string;
  newState?: string;
  message?: string;
}

export interface TodoUpdates {
  new_title?: string;
  state?: string; // Backend expects "state", not "new_state"
  scheduled?: Timestamp | null;
  deadline?: Timestamp | null;
  priority?: string | null;
  body?: string | null;
  properties?: Record<string, string> | null;
  tags?: string[] | null;
}

export interface UpdateTodoResponse {
  status: string;
  title?: string;
  updates?: TodoUpdates;
  message?: string;
}

export interface DeleteTodoResponse {
  deleted?: boolean;
  status?: string;
  title?: string;
  message?: string;
}

export interface DeleteLogbookEntryResponse {
  status: string;
  title?: string;
  date?: string;
  deletedEntry?: string;
  message?: string;
}

export interface TodoStatesResponse {
  active: string[];
  done: string[];
}

export interface TemplatePrompt {
  name: string;
  type: "string" | "date" | "tags";
  required: boolean;
}

export interface Template {
  name: string;
  prompts: TemplatePrompt[];
}

export interface TemplatesResponse {
  [key: string]: Template;
}

export interface CaptureResponse {
  status: string;
  template?: string;
  message?: string;
}

export interface CategoryType {
  name: string;
  hasCategories: boolean;
  captureTemplate: string;
  prompts: TemplatePrompt[];
}

export interface CategoryTypesResponse {
  types: CategoryType[];
}

export interface CategoriesResponse {
  type: string;
  categories: string[];
  todoFiles: string[];
}

export interface CategoryCaptureResponse {
  status: string;
  category?: string;
  title?: string;
  file?: string;
  pos?: number;
  message?: string;
}

export interface CustomView {
  key: string;
  name: string;
}

export interface ExposedFunction {
  id: string;
  name: string;
}

export interface CallFunctionResponse {
  status: string;
  function?: string;
  message?: string;
}

export interface CustomViewsResponse {
  views: CustomView[];
}

export interface CustomViewResponse {
  key: string;
  name: string;
  entries: AgendaEntry[];
}

export interface VersionResponse {
  version: string;
  // Backend may return either camelCase or snake_case
  gitCommit?: string;
  git_commit?: string;
}

export interface AgendaFileInfo {
  path: string;
  exists: boolean;
  readable: boolean;
}

export interface AgendaFilesResponse {
  count: number;
  files: AgendaFileInfo[];
}

export interface FilterOptionsResponse {
  todoStates: string[];
  priorities: string[];
  tags: string[];
  categories: string[];
}

/** org-mode settings the client mirrors locally. */
export interface OrgConfig {
  /** `org-extend-today-until`: hour before which "today" is still yesterday. */
  extendTodayUntil: number;
}

export interface MetadataResponse {
  templates: TemplatesResponse | null;
  filterOptions: FilterOptionsResponse | null;
  todoStates: TodoStatesResponse | null;
  customViews: CustomViewsResponse | null;
  categoryTypes: CategoryTypesResponse | null;
  habitConfig: HabitConfig | null;
  /** Absent on servers older than org-agenda-api 4.6.0. */
  orgConfig?: OrgConfig | null;
  exposedFunctions: ExposedFunction[] | null;
  /** Server-stored app config blobs, keyed by namespace. */
  appConfig?: Record<string, unknown> | null;
  errors: string[];
}

export interface AppConfigResponse {
  namespace: string;
  exists: boolean;
  config: unknown;
}

export interface AppConfigWriteResponse {
  status: string;
  namespace?: string;
  message?: string;
}

export interface ApiClientOptions {
  onUnauthorized?: () => void;
  /**
   * Request timeout (ms). Applies to each attempt (including retries).
   * Default: 15000ms.
   */
  timeoutMs?: number;
  /**
   * Maximum number of attempts for retryable failures.
   * Default: 2.
   */
  maxAttempts?: number;
  /**
   * Base delay (ms) for retry backoff.
   * Default: 500ms.
   */
  retryBaseDelayMs?: number;
}

export interface NoteSummary {
  /** "id:<uuid>" for headings and files with an ID, otherwise "file:<path>". */
  ref: string;
  id: string | null;
  file: string;
  fileRef: string;
  title: string;
  /** Titles of the headings above this one; empty for whole files. */
  olp: string[];
  /** 0 for a whole file, otherwise the heading level. */
  level: number;
  todo: string | null;
  tags: string[];
  /** File modification time, in seconds since the epoch. */
  mtime: number;
  backlinkCount: number;
  /** Excerpt around a body match; only on search results. */
  snippet?: string;
  /** The line holding the link; only on backlinks. */
  context?: string;
}

export interface NotesResponse {
  total: number;
  notes: NoteSummary[];
}

export type NoteInline =
  | { t: "text" | "code" | "timestamp"; v: string }
  | {
      t: "bold" | "italic" | "underline" | "strike-through";
      c: NoteInline[];
    }
  | { t: "link"; href: string; ref: string | null; c: NoteInline[] };

export interface NoteListItem {
  checkbox: "on" | "off" | "trans" | null;
  tag: NoteInline[] | null;
  blocks: NoteBlock[];
}

export type NoteBlock =
  | { type: "paragraph" | "verse"; content: NoteInline[] }
  | { type: "list"; ordered: boolean; items: NoteListItem[] }
  | { type: "src"; language: string | null; value: string }
  | { type: "example"; value: string }
  | { type: "quote"; blocks: NoteBlock[] }
  | { type: "table"; header: boolean; rows: NoteInline[][][] }
  | { type: "rule" }
  | { type: "planning"; text: string }
  | { type: "footnote"; label: string; blocks: NoteBlock[] };

export interface NoteHeading extends NoteContent {
  level: number;
  title: NoteInline[];
  todo: string | null;
  priority: string | null;
  tags: string[];
  ref: string | null;
}

export interface NoteContent {
  blocks: NoteBlock[];
  children: NoteHeading[];
}

export interface NoteBacklinkOccurrence {
  /** Headings above the link in the linking note's file. */
  olp: string[];
  /** The heading, list item, paragraph or table holding the link. */
  preview: NoteBlock[];
}

export interface NoteBacklink extends NoteSummary {
  /** One per link; absent on servers older than org-agenda-api 4.9. */
  occurrences?: NoteBacklinkOccurrence[];
}

export interface NoteResponse {
  note: NoteSummary;
  content: NoteContent;
  links: NoteSummary[];
  backlinks: NoteBacklink[];
  /** Notes mentioning the title without linking; absent on older servers. */
  unlinked?: NoteSummary[];
}

export interface NoteGraphNode {
  /** The note's ref. */
  id: string;
  title: string;
  file: string;
  olp: string[];
  level: number;
  tags: string[];
}

export interface NoteGraphLink {
  source: string;
  target: string;
  /** "parent" joins a heading note to the note enclosing it. */
  type: "link" | "parent";
}

export interface NoteGraphResponse {
  nodes: NoteGraphNode[];
  links: NoteGraphLink[];
}
