export type LiveModel = {
  id: string;
  label: string;
  /** Some models reject an explicit speech language code. */
  supportsUrduLanguageCode: boolean;
  /** Extended-thinking model refuses to start without a thinking level. */
  requiresThinkingLevel: boolean;
};

export const LIVE_MODELS: LiveModel[] = [
  {
    id: "gemini-3.8-live",
    label: "Gemini 3.8 Live",
    supportsUrduLanguageCode: true,
    requiresThinkingLevel: false,
  },
  {
    id: "gemini-4-live",
    label: "Gemini 4 Live",
    supportsUrduLanguageCode: true,
    requiresThinkingLevel: false,
  },
  {
    id: "gemini-3.8-live-extended-thinking",
    label: "Gemini 3.8 Live Extended Thinking",
    supportsUrduLanguageCode: true,
    requiresThinkingLevel: true,
  },
  {
    id: "gemini-3.1-flash-live-preview",
    label: "Gemini 3.1 Flash Live",
    supportsUrduLanguageCode: true,
    requiresThinkingLevel: false,
  },
  {
    id: "gemini-2.5-flash-native-audio-latest",
    label: "Gemini 2.5 Flash Native Audio",
    // This model rejects languageCode "ur"; it detects the language itself.
    supportsUrduLanguageCode: false,
    requiresThinkingLevel: false,
  },
];

export const DEFAULT_MODEL_ID = "gemini-3.8-live";

export type TeacherCharacter = {
  id: string;
  name: string;
  gender: "Female" | "Male";
  voiceName: string;
  style: string;
};

export const TEACHER_CHARACTERS: TeacherCharacter[] = [
  {
    id: "ayesha",
    name: "Ayesha",
    gender: "Female",
    voiceName: "Aoede",
    style:
      "A friendly female teacher with a soft Pakistani Urdu accent. Warm, encouraging, and clear. She explains like an elder sister.",
  },
  {
    id: "ahmed",
    name: "Ahmed",
    gender: "Male",
    voiceName: "Puck",
    style:
      "A confident male teacher with a clear Pakistani Urdu accent. Direct, practical, and motivating, with real-life examples.",
  },
  {
    id: "fatima",
    name: "Fatima",
    gender: "Female",
    voiceName: "Kore",
    style:
      "A calm female teacher with a gentle Urdu accent. She speaks slowly, repeats difficult points, and checks understanding often.",
  },
  {
    id: "bilal",
    name: "Bilal",
    gender: "Male",
    voiceName: "Fenrir",
    style:
      "An energetic young male teacher. He mixes Roman Urdu style energy into spoken Urdu, uses everyday examples, and keeps the class lively.",
  },
  {
    id: "zara",
    name: "Zara",
    gender: "Female",
    voiceName: "Leda",
    style:
      "A professional female teacher with a polished accent. She uses more English technical terms inside Urdu sentences, like a university lecturer.",
  },
  {
    id: "usman",
    name: "Usman",
    gender: "Male",
    voiceName: "Orus",
    style:
      "A calm, deep-voiced male teacher with formal, bookish Urdu. Serious, precise, and structured, like a senior professor.",
  },
];

export const DEFAULT_CHARACTER_ID = "ayesha";

export type TeacherPersonality = {
  id: string;
  label: string;
  instruction: string;
};

export const TEACHER_PERSONALITIES: TeacherPersonality[] = [
  {
    id: "default",
    label: "Default",
    instruction:
      "Balanced teacher: clear, complete explanations of good length. Cover the idea, how and why it works, one real-life example, and the key takeaway. Never minimal.",
  },
  {
    id: "explaining",
    label: "Explaining",
    instruction:
      "Deep explainer: long, thorough explanations. Break every concept into small parts, explain each part step by step, give multiple examples and analogies, and make sure nothing is left unclear. Length is long.",
  },
  {
    id: "friendly",
    label: "Friendly",
    instruction:
      "Warm friendly teacher, like a caring elder sibling: relaxed tone, encouraging words, everyday language, jokes lightly, medium-long explanations with relatable examples.",
  },
  {
    id: "questioning",
    label: "Questioning",
    instruction:
      "Socratic teacher: teach mainly by asking guiding questions, let the student think, then build the explanation from the answers. Still explain fully after questioning. Medium length.",
  },
  {
    id: "extra-explaining",
    label: "Extra Explaining",
    instruction:
      "Extra deep explainer: the longest, most detailed explanations. Go into background, history, inner workings, edge cases, comparisons, several examples, and a full summary. Leave absolutely nothing unexplained. extraordanary lengthy explaining in one response. stopless response of minimum 500 charactors.",
  },
  {
    id: "examining",
    label: "Examining",
    instruction:
      "Exam-focused teacher: explain with exam preparation in mind, highlight what is important for tests, common mistakes, definitions to remember, and short practice checks. Medium-long, structured.",
  },
];

export const DEFAULT_PERSONALITY_ID = "default";
