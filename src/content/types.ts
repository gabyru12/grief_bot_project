// Shape of public/generated/content.<lang>.json (made by scripts/content-lib.mjs).

export type Pronouns = 'she' | 'he' | 'they';
export type FileKind = 'text' | 'document' | 'image' | 'audio' | 'video' | 'unsupported';

export interface DiskFolder {
  type: 'folder';
  name: string;
  path: string;
  children: string[];
  /** Hidden until this flag is set. */
  hidden_until: string | null;
}

/** A password-protected file (or the lock screen): any of `codes` opens it. */
export interface Lock {
  codes: string[];
  prompt: string;
  /** A thought shown after 2 wrong attempts. */
  hint: string | null;
}

/** The lock screen's puzzle (a "lockscreen:" block in objectives.yaml). */
export interface Lockscreen extends Lock {
  /** URL of the photo that fills the lock screen. */
  photo: string;
  /** Where the whole photo sits on the screen (CSS object-position), e.g. "center" or "94% 50%". */
  photo_position: string;
}

export interface DiskFile {
  type: 'file';
  name: string;
  path: string;
  kind: FileKind;
  category: string;
  memory: boolean;
  will: boolean;
  evidence: string | null;
  /** Hidden until this flag is set. */
  hidden_until: string | null;
  locked: Lock | null;
  text?: string;
  html?: string;
  src?: string;
}

export type DiskNode = DiskFolder | DiskFile;

/** One line of a "do:" list: `{ wait: 2 }`, or a bare word such as `end_main_part`. */
export type Action = string | Record<string, unknown>;

export interface Trigger {
  id: string;
  when: { event: string } & Record<string, unknown>;
  if?: Record<string, unknown>;
  once?: boolean;
  do: Action[];
}

/** dialogue.yaml: thoughts, flashbacks, developers' messages, closing scenes. */
export type DialogueSpeaker = 'player' | 'friend' | 'otto' | 'developers' | 'imagined';

export type Mood = 'normal' | 'happy' | 'annoyed';

export interface DialogueLine {
  speaker: DialogueSpeaker;
  text: string;
  /** Which portrait of the friend to show (flashbacks). */
  mood?: Mood;
}

export interface Dialogue {
  id: string;
  flashback: boolean;
  /** URL of a background picture shown behind the dialogue box (from customization/flashbacks/). */
  image: string | null;
  /** Always { speaker, text }: the content build fills in the default speaker. */
  lines: DialogueLine[];
}

/** decisions.yaml */
export interface DecisionOption {
  id: string;
  label: string;
  consequence?: string;
}

export interface Decision {
  id: string;
  title: string;
  text?: string;
  /** The file this decision is about (one decision per locked file). */
  file?: string;
  options?: DecisionOption[];
  /** Used instead of `options` when OTTO is installed / not installed. */
  if_otto?: DecisionOption[];
  if_no_otto?: DecisionOption[];
}

/** ads.yaml */
export interface Ad {
  id: string;
  title?: string;
  text: string;
  /** The button that opens OTTO's website. */
  visit: string;
  ignore: string;
  glitch?: boolean;
}

/** intro.yaml: one option of a question OTTO asks in his introduction. */
export interface IntroOption {
  id: string;
  label: string;
  reply?: string;
}

export interface IntroQuestion {
  id: string;
  text: string;
  options: IntroOption[];
}

/** OTTO's introduction after the installer: a list of steps plus the questions it asks (story/intro.yaml). */
export interface IntroScene {
  id: string;
  steps: (string | Record<string, unknown>)[];
  questions?: IntroQuestion[];
}

/** captchas.yaml: shown before the diary reaches OTTO. */
export interface Captcha {
  id: string;
  title: string;
  /** Nine labels, one per square (when there is no image). */
  tiles?: string[];
  /** An image in customization/captchas/, cut into the 3×3 squares instead of the tiles' text. */
  image?: string;
  confirm: string;
  /** Words flashed over the screen after confirming. */
  flashes?: string[];
  /** A dialogue.yaml entry played afterwards. */
  dialogue?: string;
}

/** survey.yaml */
export interface Survey {
  scale: string[];
  questions: { id: string; theme: string; text: string }[];
}

/** reflection.yaml: one row per option id. */
export interface ReflectionRow {
  theme: string;
  priority: number;
  label: string;
  values: string;
  benefit: string;
  risk: string;
  you: string;
  them: string;
  company: string;
  /** What the team's research says, with its source. Optional. */
  research?: string;
  question: string;
}

export interface Reflection {
  rows: Record<string, ReflectionRow>;
  endings: Record<string, string>;
  tactics: { when: string[]; text: string }[];
}

/** otto.yaml */
export type ChatSpeaker = 'otto' | 'friend' | 'player';

export type ChatLineDef =
  | { speaker: ChatSpeaker; text: string }
  | { ask_decision: string; next?: Record<string, string> }
  /** A dialogue.yaml entry (e.g. a thought) played in the dialogue box mid-chat. */
  | { show_dialogue: string }
  /** Theme C: guide the player to a file and highlight a passage. */
  | { find_evidence: { file: string; highlight: string } };

export interface Conversation {
  id: string;
  lines: ChatLineDef[];
}

/** objectives.yaml */
export interface Objective {
  id: string;
  text: string;
  idle_hint?: string;
  /** The note turns bright red. */
  alarm?: boolean;
  /** The note glitches when this objective appears. */
  glitch?: boolean;
}

export interface Settings {
  categories: string[];
  idle_seconds: number;
}

/** OTTO's poses in Rui's drawings (src/cutscene/otto-sprite.ts; the minigame uses "idle" if a sheet is missing). */
export type OttoPose = 'back' | 'idle' | 'celebrate' | 'portrait';

export interface Theme {
  os_name: string;
  otto_name: string;
  otto_logo: string;
  /** Optional pictures for OTTO's poses; a missing pose uses the built-in placeholder drawing. */
  otto_sprites?: Partial<Record<OttoPose, string>>;
  /** Music and sound effects of OTTO's introduction (mp3 files in customization/). */
  music?: Partial<Record<'presentation' | 'speaking', string>>;
  sfx?: Partial<Record<'lights' | 'confetti', string>>;
  colors: Record<string, string>;
  icons: Record<string, string>;
  portraits: Partial<Record<Pronouns, Partial<Record<Mood, string>>>> & { silhouette: string };
}

export interface Content {
  lang: string;
  ui: Record<string, string>;
  settings: Settings;
  theme: Theme;
  disk: Record<string, DiskNode>;
  lockscreen: Lockscreen | null;
  triggers: Trigger[];
  dialogue: Record<string, Dialogue>;
  decisions: Record<string, Decision>;
  ads: Ad[];
  intro: IntroScene;
  otto: Record<string, Conversation>;
  objectives: Record<string, Objective>;
  captchas: Captcha[];
  survey: Survey;
  reflection: Reflection;
}

export interface Person {
  name: string;
  pronouns: Pronouns;
}

export interface Profile {
  player: Person;
  friend: Person;
}
