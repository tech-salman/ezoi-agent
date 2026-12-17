export type LessonStep = {
  title: string;
  narrationUrdu: string;
  keyPoints: string[];
  diagram: {
    title: string;
    nodes: { label: string; detail: string }[];
  };
};

export type Lesson = {
  title: string;
  steps: LessonStep[];
};

export type ChatMessage = {
  id: string;
  role: "student" | "teacher";
  text: string;
  live?: boolean;
  image?: string;
};

export type VoiceStatus = "idle" | "connecting" | "live" | "error";

export type SessionRecord = {
  id: string;
  title: string;
  topic: string;
  lesson: Lesson | null;
  stepIndex: number;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
};
