import { TAROT_DECK } from '../data/tarotDeck';
import {
  BLUEPRINT_LIMITS,
  type DeckCard,
  type DeckType,
  type DrawnCardPosition,
  type FollowUpEntry,
  type ShuffleMethod,
  type SpreadPositionConfig,
  type TarotCardData,
} from '../types/tarot';

export function createShuffledDeck(
  allowReversed: boolean,
  rng: () => number = Math.random,
  sourceCards: TarotCardData[] = TAROT_DECK
): DeckCard[] {
  const copy = sourceCards.map((card, idx) => ({
    card,
    isReversed: allowReversed ? rng() < 0.35 : false,
    deckIndex: idx,
  }));

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }

  return copy.map((item, idx) => ({
    ...item,
    deckIndex: idx,
  }));
}

export function splitIntoThreePiles(deck: DeckCard[]): [DeckCard[], DeckCard[], DeckCard[]] {
  const pileA: DeckCard[] = [];
  const pileB: DeckCard[] = [];
  const pileC: DeckCard[] = [];

  deck.forEach((card, index) => {
    const mod = index % 3;
    if (mod === 0) pileA.push(card);
    else if (mod === 1) pileB.push(card);
    else pileC.push(card);
  });

  return [pileA, pileB, pileC];
}

export function reassembleThreePiles(
  piles: [DeckCard[], DeckCard[], DeckCard[]],
  order: [number, number, number]
): DeckCard[] {
  const uniqueOrder = Array.from(new Set(order));
  if (uniqueOrder.length !== 3 || uniqueOrder.some((idx) => idx < 0 || idx > 2)) {
    throw new Error('Thứ tự ghép 3 cọc bài không hợp lệ.');
  }
  const merged = [
    ...piles[order[0]],
    ...piles[order[1]],
    ...piles[order[2]],
  ];
  return merged.map((item, idx) => ({
    ...item,
    deckIndex: idx,
  }));
}

export function riffleMixDeck(
  deck: DeckCard[],
  allowReversed: boolean,
  rng: () => number = Math.random
): DeckCard[] {
  const mid = Math.floor(deck.length / 2);
  const left = deck.slice(0, mid);
  const right = deck.slice(mid);
  const mixed: DeckCard[] = [];

  let li = 0;
  let ri = 0;
  while (li < left.length || ri < right.length) {
    const pickLeft =
      ri >= right.length || (li < left.length && rng() < 0.52);
    const chosen = pickLeft ? left[li++] : right[ri++];
    const flip = allowReversed && rng() < 0.2 ? !chosen.isReversed : chosen.isReversed;
    mixed.push({
      ...chosen,
      isReversed: allowReversed ? flip : false,
    });
  }

  return mixed.map((item, idx) => ({
    ...item,
    deckIndex: idx,
  }));
}

export interface RectangleSlotState {
  slotIndex: number;
  deckCard: DeckCard;
  pickedOrder: number | null; // 1-based position index if picked, null if still available
}

/**
 * Keeps every card anchored to its original grid slot after picking,
 * preventing unpicked cards from shifting upward/left when a slot is picked.
 */
export function buildRectangleSlots(
  deck: DeckCard[],
  drawnCards: Pick<DrawnCardPosition, 'cardId'>[]
): RectangleSlotState[] {
  const orderMap = new Map<string, number>();
  drawnCards.forEach((d, idx) => {
    orderMap.set(d.cardId, idx + 1);
  });
  return deck.map((deckCard, slotIndex) => ({
    slotIndex,
    deckCard,
    pickedOrder: orderMap.get(deckCard.card.id) ?? null,
  }));
}

export interface ArcTransform {
  angleDeg: number;
  xPercent: number;
  yOffsetPx: number;
}

export function computeArcCardTransform(index: number, total: number): ArcTransform {
  if (total <= 1) {
    return { angleDeg: 0, xPercent: 50, yOffsetPx: 0 };
  }
  const t = index / (total - 1); // 0 to 1
  const centered = t - 0.5; // -0.5 to 0.5
  const maxSpreadDeg = 52;
  const angleDeg = centered * maxSpreadDeg;
  const xPercent = 6 + t * 88;
  // Parabolic arc: highest (smallest yOffsetPx) at center, drops gently at edges
  const yOffsetPx = Math.round(centered * centered * 150);
  return { angleDeg, xPercent, yOffsetPx };
}

export function computeRectangleGridCols(total: number): number {
  if (total <= 9) return Math.max(total, 3);
  if (total <= 36) return 9;
  return 13;
}

export interface SpreadSetupValidationInput {
  question: string;
  spreadName: string;
  additionRule: string;
  positions: SpreadPositionConfig[];
  deckSize?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSpreadSetup(input: SpreadSetupValidationInput): ValidationResult {
  const errors: string[] = [];
  const q = input.question.trim();
  const sName = input.spreadName.trim();
  const addRule = input.additionRule.trim();

  if (q.length === 0) {
    errors.push('Vui lòng nhập câu hỏi hoặc mô tả vấn đề trước khi xào bài.');
  } else if (q.length > BLUEPRINT_LIMITS.MAX_QUESTION_LEN) {
    errors.push(`Câu hỏi vượt quá giới hạn ${BLUEPRINT_LIMITS.MAX_QUESTION_LEN} ký tự.`);
  }

  if (sName.length === 0) {
    errors.push('Vui lòng đặt tên cho kiểu trải bài.');
  } else if (sName.length > BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN) {
    errors.push(`Tên kiểu trải bài vượt quá ${BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN} ký tự.`);
  }

  if (addRule.length > BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN) {
    errors.push(`Phần cách ghép bài vượt quá ${BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN} ký tự.`);
  }

  if (
    input.positions.length < BLUEPRINT_LIMITS.MIN_POSITIONS ||
    input.positions.length > BLUEPRINT_LIMITS.MAX_POSITIONS
  ) {
    errors.push(
      `Số lượng vị trí trải bài phải từ ${BLUEPRINT_LIMITS.MIN_POSITIONS} đến ${BLUEPRINT_LIMITS.MAX_POSITIONS} lá.`
    );
  }

  if (typeof input.deckSize === 'number' && input.positions.length > input.deckSize) {
    errors.push(
      `Bộ bài hiện tại có ${input.deckSize} lá, không đủ để trải ${input.positions.length} vị trí.`
    );
  }

  input.positions.forEach((pos, idx) => {
    const title = pos.title.trim();
    const meaning = pos.meaning.trim();
    if (!title) {
      errors.push(`Vị trí số ${idx + 1} chưa có tên.`);
    }
    if (!meaning) {
      errors.push(`Vị trí "${title || `số ${idx + 1}`}" chưa có mô tả ý nghĩa.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function sanitizeReadingPayload(params: {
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
}) {
  return {
    uid: params.uid.slice(0, 128),
    deckType: params.deckType,
    deckName: params.deckName.trim().slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN) || 'Tarot Rider-Waite-Smith',
    question: params.question.trim().slice(0, BLUEPRINT_LIMITS.MAX_QUESTION_LEN),
    spreadName: params.spreadName.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN),
    additionRule: params.additionRule.trim().slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
    shuffleMethod: params.shuffleMethod,
    allowReversed: Boolean(params.allowReversed),
    ...(params.deckType === 'lenormand'
      ? { directionReading: Boolean(params.directionReading) }
      : {}),
    positions: params.positions.slice(0, BLUEPRINT_LIMITS.MAX_POSITIONS).map((p, idx) => ({
      index: idx + 1,
      title: p.title.trim().slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN),
      meaning: p.meaning.trim().slice(0, BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN),
      cardId: p.cardId,
      cardNameVi: p.cardNameVi,
      cardNameEn: p.cardNameEn,
      roman: p.roman,
      arcana: p.arcana,
      suit: p.suit,
      element: p.element,
      ...(p.groupLabel ? { groupLabel: p.groupLabel.slice(0, 80) } : {}),
      ...(p.cardMeaningUpright ? { cardMeaningUpright: p.cardMeaningUpright.slice(0, 1200) } : {}),
      ...(p.cardMeaningReversed ? { cardMeaningReversed: p.cardMeaningReversed.slice(0, 1200) } : {}),
      ...(p.cardAdvice ? { cardAdvice: p.cardAdvice.slice(0, 500) } : {}),
      ...(p.supplementalMeaning
        ? { supplementalMeaning: p.supplementalMeaning.slice(0, BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN) }
        : {}),
      ...(p.imageUrl
        ? { imageUrl: p.imageUrl.slice(0, BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN) }
        : {}),
      isReversed: Boolean(p.isReversed),
      isRevealed: Boolean(p.isRevealed),
    })),
    interpretation: params.interpretation.slice(0, BLUEPRINT_LIMITS.MAX_INTERPRETATION_LEN),
    ...(params.extendedInterpretation !== undefined
      ? {
          extendedInterpretation: params.extendedInterpretation.slice(
            0,
            BLUEPRINT_LIMITS.MAX_INTERPRETATION_LEN
          ),
        }
      : {}),
    ...(params.extendedSourceTitles !== undefined
      ? {
          extendedSourceTitles: params.extendedSourceTitles
            .slice(0, 20)
            .map((t) => t.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN)),
        }
      : {}),
    personalNotes: params.personalNotes.slice(0, BLUEPRINT_LIMITS.MAX_NOTES_LEN),
    followUps: params.followUps.slice(-BLUEPRINT_LIMITS.MAX_FOLLOWUPS).map((f) => ({
      id: f.id.slice(0, 64),
      question: f.question.slice(0, 600),
      answer: f.answer.slice(0, 4000),
      focusCardIds: f.focusCardIds.slice(0, 12),
      createdAtIso: f.createdAtIso.slice(0, 40),
    })),
  };
}

export function computeAgeFromBirthDate(
  birthDate: string,
  referenceDate: Date = new Date()
): number | null {
  const clean = birthDate.trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  let age = referenceDate.getFullYear() - year;
  const currentMonth = referenceDate.getMonth() + 1;
  const currentDay = referenceDate.getDate();
  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    age -= 1;
  }
  if (age < 0 || age > 150) return null;
  return age;
}

const VALID_KNOWLEDGE_TAGS: DeckType[] = [
  'tarot',
  'lenormand',
  'playing_cards',
  'sakura',
  'custom',
];

export function normalizeKnowledgeTags(tags: unknown): DeckType[] {
  if (!Array.isArray(tags)) return ['tarot'];
  const unique = Array.from(
    new Set(
      tags.filter((t): t is DeckType => VALID_KNOWLEDGE_TAGS.includes(t as DeckType))
    )
  ).slice(0, 5);
  return unique.length > 0 ? unique : ['tarot'];
}

export function filterKnowledgeDocsForDeck<T extends { deckTags: DeckType[] }>(
  docs: T[],
  deckType: DeckType
): T[] {
  return docs.filter((doc) => doc.deckTags.includes(deckType));
}
