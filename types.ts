export enum Language {
  English = 'English',
  Spanish = 'Spanish',
  Chinese = 'Chinese',
  French = 'French',
  German = 'German',
  Japanese = 'Japanese',
  Korean = 'Korean',
  Portuguese = 'Portuguese',
  Russian = 'Russian',
  Hindi = 'Hindi'
}

export interface WordEntry {
  id: string;
  originalText: string;
  sourceLang: Language;
  targetLang: Language;
  definition: string; // In native language
  examples: {
    target: string;
    native: string;
  }[];
  usageGuide: string; // Fun, chatty explanation
  imageUrl?: string;
  timestamp: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export enum AppView {
  Home = 'Home',
  Notebook = 'Notebook',
  Flashcards = 'Flashcards',
  Story = 'Story'
}