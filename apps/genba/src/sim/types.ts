/** ゲームのルールで使う型。DOM に触れない純粋なデータだけ */
export type SkillId = 'chousa' | 'jissou' | 'test' | 'sekkei' | 'kaiwa' | 'ai';
export type Skills = Record<SkillId, number>;
/** 行動の 5 つの軸（正しく動けたかを見る） */
export type AxisId = 'hou' | 'mamoru' | 'jisou' | 'mitate' | 'taichou';
export type ProjectId = 'bank' | 'maker' | 'web';
export type PersonId = 'newbie' | 'mid' | 'vet';
export type CompanyId = 'table' | 'kangen' | 'free';
export type Style = 'office' | 'remote';
/** 1 = 新人 / 2 = 一人前 / 3 = リーダー。仕事の深さが変わる */
export type Grade = 1 | 2 | 3;
export type Pace = 'calm' | 'normal' | 'busy';

export type Effect = {
  hp?: number;
  mp?: number;
  client?: number;
  home?: number;
  /** かかる時間（分） */
  min?: number;
  flag?: string;
  skill?: Partial<Skills>;
};
/** 行動の評価: 2 = 適切 / 1 = 悪くない / 0 = まずい */
export type Mark = { axis: AxisId; g: 0 | 1 | 2; why: string };
export type Choice = Effect & {
  label: string;
  mark?: Mark;
  /** チャットで、選んだあとに届く相手の返事 */
  then?: string;
  /** 続けて開く場面 */
  next?: string;
  /** 特別な動き */
  do?: 'leave' | 'overtime' | 'office' | 'remote';
};
export type Art = 'room' | 'platform' | 'train' | 'gate' | 'desk' | 'meeting' | 'lunch' | 'night' | 'home';

export type Who = 'leader' | 'sales' | 'boss' | 'senpai' | 'kouhai' | 'member' | 'jousys' | 'bot';
export type Ctx = { grade: Grade; project: ProjectId; style: Style; month: number; flags: Record<string, boolean>; gap: number; t: number; company: CompanyId; tasksDone: number; tasksLeft: number };

export type SceneDef = { id: string; art: Art; title: string; text: (c: Ctx) => string[]; choices: (c: Ctx) => Choice[] };
export type EventDef = {
  id: string;
  /** chat = チャットで届く / scene = 割り込みの場面（時計が止まる） */
  kind: 'chat' | 'scene';
  from?: Who;
  at: [number, number];
  /** 必ず起きる（false なら候補から選ばれる） */
  always?: boolean;
  when?: (c: Ctx) => boolean;
  text?: (c: Ctx) => string;
  choices?: (c: Ctx) => Choice[];
  /** 返事の期限（分）。過ぎると late が起きる */
  due?: number;
  late?: Effect & { text: string };
  scene?: string;
};

type TaskBase = {
  id: string;
  project: ProjectId;
  title: string;
  ticket: string;
  from: Who;
  skill: SkillId;
  brief: (g: Grade) => string[];
  hints: string[];
  /** AI の答え。どれも「ほぼ正しいが、どこかが違う」 */
  ai: { text: string; check: string; secret?: string };
  explain: string[];
};
export type Question = { q: string; options: string[]; answer: number; why: string };
export type LogTask = TaskBase & { type: 'log'; files: { name: string; lines: string[] }[]; evidence: { file: number; line: number }[]; questions: Question[] };
export type Issue = { lines: number[]; reason: number; why: string };
export type ReviewTask = TaskBase & { type: 'review'; doc: string; lines: string[]; reasons: string[]; issues: Issue[] };
export type FormField = { id: string; label: string; kind: 'number' | 'select'; options?: string[]; init: string };
export type TestCase = { desc: string; input: Record<string, string>; expect: string };
export type TestTask = TaskBase & {
  type: 'test';
  screen: string;
  fields: FormField[];
  /** 画面の動き（不具合を含む） */
  run: (v: Record<string, string>) => string;
  /** 仕様どおりの正しい結果 */
  spec: (v: Record<string, string>) => string;
  specText: string[];
  cases: TestCase[];
};
export type Cond = { label: string; sql: string; pass: (r: Record<string, string | number>) => boolean; need: boolean };
export type ExtractTask = TaskBase & { type: 'extract'; table: string; columns: { id: string; label: string }[]; rows: Record<string, string | number>[]; conds: Cond[]; clarify: string };
export type EstItem = { label: string; need: boolean; days: number; why: string };
export type EstimateTask = TaskBase & { type: 'estimate'; items: EstItem[]; clarify: string; buffer: Question; push: Question };
export type Task = LogTask | ReviewTask | TestTask | ExtractTask | EstimateTask;

/** 仕事ごとの途中経過（保存できる形だけ） */
export type TaskState = {
  id: string;
  grade: Grade;
  at: number;
  due: number;
  status: 'hidden' | 'todo' | 'back' | 'done';
  spent: number;
  opened: boolean;
  hints: number;
  clarified: boolean;
  ai: 'none' | 'wait' | 'ready';
  aiAt: number;
  score: number;
  tries: number;
  /** log: 選んだ行 / review: 指摘 / extract・estimate: 選んだ項目 / 質問の答え */
  pick: { file: number; line: number } | null;
  answers: number[];
  notes: { line: number; reason: number }[];
  checks: number[];
  runs: { input: Record<string, string>; out: string; at: number }[];
  results: { judge: '' | 'ok' | 'ng'; proof: boolean }[];
  report: number;
  feedback: string[];
  seen: { file: number }[];
};
export type Msg = {
  id: number;
  who: Who | 'me';
  t: number;
  text: string;
  /** 返事を待っている（未回答） */
  ev?: string;
  dueAt?: number;
  late?: boolean;
  choices?: Choice[];
  read?: boolean;
};
export type Sheet = { cStart: string; cEnd: string; hStart: string; hEnd: string; brk: string; report: number };
export type Day = {
  v: 1;
  seed: number;
  month: number;
  grade: Grade;
  project: ProjectId;
  company: CompanyId;
  skills: Skills;
  style: Style;
  phase: 'morning' | 'work' | 'close' | 'done';
  t: number;
  hp: number;
  mp: number;
  client: number;
  home: number;
  clockIn: number;
  clockOut: number;
  scene: string | null;
  queue: string[];
  plan: { at: number; ev: string }[];
  later: { at: number; who: Who; text: string; eff?: Effect }[];
  msgs: Msg[];
  nextId: number;
  tasks: TaskState[];
  current: string | null;
  flags: Record<string, boolean>;
  marks: (Mark & { label: string })[];
  gain: Partial<Skills>;
  rests: number;
  down: boolean;
  sheet: Sheet | null;
};
export type Action =
  | { k: 'tick'; m: number }
  | { k: 'scene'; i: number }
  | { k: 'reply'; id: number; i: number }
  | { k: 'read' }
  | { k: 'open'; id: string }
  | { k: 'close' }
  | { k: 'rest' }
  | { k: 'wait' }
  | { k: 'leave' }
  | { k: 'hint' }
  | { k: 'clarify' }
  | { k: 'ai'; mask: boolean }
  | { k: 'file'; file: number }
  | { k: 'grep' }
  | { k: 'pick'; file: number; line: number }
  | { k: 'answer'; q: number; a: number }
  | { k: 'note'; line: number; reason: number }
  | { k: 'unnote'; line: number }
  | { k: 'check'; i: number }
  | { k: 'run'; input: Record<string, string> }
  | { k: 'judge'; i: number; v: '' | 'ok' | 'ng' }
  | { k: 'proof'; i: number }
  | { k: 'report'; run: number }
  | { k: 'submit' }
  | { k: 'sheet'; sheet: Sheet };
