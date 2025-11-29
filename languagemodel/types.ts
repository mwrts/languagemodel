
export type Language = 'spanish' | 'french' | 'japanese' | 'chinese';

export enum WordStatus {
  New = 'new',
  Learning = 'learning',
  Learned = 'learned',
  Difficult = 'difficult', // "Out of my league"
}

export interface Token {
  id: string;
  text: string;
  status: WordStatus;
  reading?: string; // For Japanese/Chinese (Furigana/Pinyin)
  translation?: string; // Optional context translation
  exampleSentence?: string; // Saved context example
  type?: 'word' | 'break' | 'punctuation'; // Distinguish between content words, line breaks, and punctuation
  lemma?: string; // Base form/dictionary form of the word (e.g., "went" -> "go")
}

export interface Doc {
  id: string;
  title: string;
  language: Language;
  content: Token[];
  rawText: string;
  createdAt: number;
  lastModified: number;
}

export interface Flashcard {
  front: string;
  back: string;
  language: Language;
  tags: string[];
}

export interface TokenDetails {
  translation: string;
  reading: string; // Romanized/Furigana/Pinyin for the word
  baseForm?: string; // The lemma/base form to display
  exampleSentence: string; // HTML string with <b><u>word</u></b>
  exampleTranslation?: string; // Translation of the example sentence
  exampleReading?: string; // Reading of the example sentence (Kana/Pinyin)
}

export interface AppSettings {
  openRouterKey: string;
  segmentationModel: string;
  translationModel: string;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
}
