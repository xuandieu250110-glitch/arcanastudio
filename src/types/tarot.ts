export type ShuffleMethod = 'three_piles' | 'rectangle' | 'arc';

export type DeckType =
  | 'tarot'
  | 'lenormand'
  | 'playing_cards'
  | 'sakura'
  | 'custom';

export type TarotArcana = 'major' | 'minor';

export type TarotSuit = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles';

export type ElementType = 'Lửa' | 'Nước' | 'Khí' | 'Đất' | 'Tinh thần' | string;

export interface CardCombinationNote {
  withCard: string;
  meaning: string;
}

export interface TarotCardData {
  id: string;
  number: number;
  roman: string;
  nameEn: string;
  nameVi: string;
  arcana: TarotArcana;
  suit: TarotSuit;
  element: ElementType;
  groupLabel?: string;
  keywordsUpright: string[];
  keywordsReversed: string[];
  meaningUpright: string;
  meaningReversed: string;
  combinationMeanings?: CardCombinationNote[];
  directionCue?: string;
  advice: string;
  supplementalMeaning?: string;
  imageUrl?: string;
}

export interface SpiritualDeckDefinition {
  id: string;
  deckType: DeckType;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  rulesSummary: string;
  defaultAllowReversed: boolean;
  isCustom?: boolean;
  cards: TarotCardData[];
}

export interface DeckCard {
  card: TarotCardData;
  isReversed: boolean;
  deckIndex: number;
}

export interface SpreadPositionConfig {
  id: string;
  index: number;
  title: string;
  meaning: string;
}

export interface SpreadPreset {
  id: string;
  name: string;
  description: string;
  additionRule: string;
  positions: Omit<SpreadPositionConfig, 'id'>[];
}

export interface DrawnCardPosition {
  index: number;
  title: string;
  meaning: string;
  cardId: string;
  cardNameVi: string;
  cardNameEn: string;
  roman: string;
  arcana: TarotArcana;
  suit: TarotSuit;
  element: ElementType;
  groupLabel?: string;
  cardMeaningUpright?: string;
  cardMeaningReversed?: string;
  cardAdvice?: string;
  combinationMeanings?: CardCombinationNote[];
  directionCue?: string;
  supplementalMeaning?: string;
  imageUrl?: string;
  isReversed: boolean;
  isRevealed: boolean;
}

export interface FollowUpEntry {
  id: string;
  question: string;
  answer: string;
  focusCardIds: string[];
  createdAtIso: string;
}

export interface SavedReading {
  id: string;
  uid: string;
  deckType: DeckType;
  deckName: string;
  question: string;
  spreadName: string;
  additionRule: string;
  shuffleMethod: ShuffleMethod;
  allowReversed: boolean;
  directionReading?: boolean;
  positions: DrawnCardPosition[];
  interpretation: string;
  extendedInterpretation?: string;
  extendedSourceTitles?: string[];
  personalNotes: string;
  followUps: FollowUpEntry[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  birthDate: string;
  age: number | null;
  bio: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface KnowledgeDocument {
  id: string;
  uid: string;
  title: string;
  fileName: string;
  fileType: string;
  deckTags: DeckType[];
  summary: string;
  content: string;
  charCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedSpreadTemplate {
  id: string;
  uid: string;
  name: string;
  description: string;
  additionRule: string;
  positions: { index: number; title: string; meaning: string }[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedCustomDeck {
  id: string;
  uid: string;
  name: string;
  description: string;
  rulesSummary: string;
  cards: TarotCardData[];
  createdAtMs: number;
  updatedAtMs: number;
}

export type CardSupplementMap = Record<string, string>;

export type CardImageMap = Record<string, string>;

export type AppView = 'reading' | 'deck' | 'history' | 'library' | 'profile';

export type ReadingStage = 'setup' | 'shuffle' | 'interpret';

export const BLUEPRINT_LIMITS = {
  MAX_QUESTION_LEN: 1200,
  MAX_SPREAD_NAME_LEN: 120,
  MAX_DECK_NAME_LEN: 120,
  MAX_SPREAD_DESC_LEN: 600,
  MAX_ADDITION_RULE_LEN: 1200,
  MAX_POSITIONS: 12,
  MIN_POSITIONS: 1,
  MAX_POSITION_TITLE_LEN: 80,
  MAX_POSITION_MEANING_LEN: 400,
  MAX_INTERPRETATION_LEN: 20000,
  MAX_NOTES_LEN: 5000,
  MAX_SUPPLEMENT_LEN: 2000,
  MAX_CARD_IMAGE_URL_LEN: 25000,
  MAX_CUSTOM_DECK_CARDS: 150,
  MAX_FOLLOWUPS: 20,
  MAX_DISPLAY_NAME_LEN: 120,
  MAX_PHOTO_URL_LEN: 25000,
  MAX_BIRTH_DATE_LEN: 20,
  MAX_BIO_LEN: 1000,
  MAX_KNOWLEDGE_TITLE_LEN: 160,
  MAX_KNOWLEDGE_FILENAME_LEN: 180,
  MAX_KNOWLEDGE_SUMMARY_LEN: 400,
  MAX_KNOWLEDGE_CONTENT_LEN: 40000,
} as const;
