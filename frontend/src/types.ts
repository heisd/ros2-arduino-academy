export type TrackId = 'ros2' | 'arduino' | 'embedded' | 'bridge';

export type Difficulty = '入门' | '进阶' | '实战';

export interface CodeAnnotation {
  id: string;
  title: string;
  startLine: number;
  endLine: number;
  explanation: string;
  proTip?: string;
}

export interface CodeFile {
  id: string;
  label: string;
  filename: string;
  language: 'python' | 'cpp' | 'c' | 'xml' | 'yaml' | 'bash';
  code: string;
  annotations: CodeAnnotation[];
}

export interface WiringRow {
  modulePin: string;
  mcuPin: string;
  signalType: string;
  note: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel: string;
  kind: 'node' | 'topic' | 'hardware' | 'bus' | 'mcu';
}

export interface Lesson {
  slug: string;
  number: string;
  track: TrackId;
  title: string;
  subtitle: string;
  difficulty: Difficulty;
  duration: string;
  summary: string;
  concepts: string[];
  architectureFlow: DiagramNode[];
  files: CodeFile[];
  terminalCommands: { label: string; command: string }[];
  wiring?: WiringRow[];
  quiz: QuizQuestion[];
}

export interface LearnerProgressRecord {
  lesson_slug: string;
  completed: boolean;
  quiz_score: number;
  updated_at: string;
}

export interface LearnerNoteRecord {
  lesson_slug: string;
  content: string;
  updated_at: string;
}

export interface DiscussionItem {
  id: number;
  lesson_slug: string;
  author_name: string;
  question: string;
  code_snippet: string;
  created_at: string;
}

export interface PracticeAttemptRecord {
  question_id: string;
  selected_index: number;
  is_correct: boolean;
  updated_at: string;
}

export interface ApiHealth {
  status: string;
  service: string;
  storage: 'neon-postgres' | 'local-memory' | 'offline';
  timestamp: string;
}
