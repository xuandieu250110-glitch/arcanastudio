import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type CardImageMap,
  type CardSupplementMap,
  type DeckType,
  type FollowUpEntry,
  type KnowledgeDocument,
  type SavedCustomDeck,
  type SavedReading,
  type SavedSpreadTemplate,
  type SpiritualDeckDefinition,
  type TarotCardData,
  type UserProfileData,
} from '../types/tarot';
import { normalizeKnowledgeTags, sanitizeReadingPayload } from '../utils/tarotEngine';

const LOCAL_DECKS_KEY = 'arcana_local_custom_decks_v1';
const LOCAL_SUPPLEMENTS_KEY = 'arcana_local_card_supplements_v1';
const LOCAL_CARD_IMAGES_KEY = 'arcana_local_card_images_v1';
const LOCAL_KNOWLEDGE_KEY = 'arcana_local_knowledge_docs_v1';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return Date.now();
}

function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function makeSupplementKey(deckId: string, cardId: string): string {
  return `${deckId}::${cardId}`;
}

function makeFirestoreSupplementId(uid: string, deckId: string, cardId: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 36);
  const safeDeck = deckId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 36);
  const safeCard = cardId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 44);
  return `supp-${safeUid}-${safeDeck}-${safeCard}`.slice(0, 128);
}

// ============================================================================
// LOCAL STORAGE HELPERS (Immediate support for guests / offline preview)
// ============================================================================

export function loadLocalCustomDecks(): SpiritualDeckDefinition[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SpiritualDeckDefinition[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomDecks(decks: SpiritualDeckDefinition[]): void {
  try {
    window.localStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(decks));
  } catch {
    // Ignore quota errors on local fallback
  }
}

export function loadLocalCardSupplements(): CardSupplementMap {
  try {
    const raw = window.localStorage.getItem(LOCAL_SUPPLEMENTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CardSupplementMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalCardSupplements(map: CardSupplementMap): void {
  try {
    window.localStorage.setItem(LOCAL_SUPPLEMENTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalCardImages(): CardImageMap {
  try {
    const raw = window.localStorage.getItem(LOCAL_CARD_IMAGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CardImageMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalCardImages(map: CardImageMap): void {
  try {
    window.localStorage.setItem(LOCAL_CARD_IMAGES_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalKnowledgeDocs(): KnowledgeDocument[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_KNOWLEDGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as KnowledgeDocument[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalKnowledgeDocs(docs: KnowledgeDocument[]): void {
  try {
    window.localStorage.setItem(LOCAL_KNOWLEDGE_KEY, JSON.stringify(docs));
  } catch {
    // Ignore quota errors
  }
}

// ============================================================================
// USER PROFILE & READINGS
// ============================================================================

export async function ensureUserProfile(user: User): Promise<UserProfileData> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const initialProfile = {
        uid: user.uid,
        displayName: (user.displayName || 'Người đọc bài').slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME_LEN),
        email: (user.email || '').slice(0, 200),
        photoURL: (user.photoURL || '').slice(0, BLUEPRINT_LIMITS.MAX_PHOTO_URL_LEN),
        birthDate: '',
        age: null as number | null,
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, initialProfile);
      return {
        uid: user.uid,
        displayName: initialProfile.displayName,
        email: initialProfile.email,
        photoURL: initialProfile.photoURL,
        birthDate: '',
        age: null,
        bio: '',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } else {
      const data = snap.data();
      // Preserve user-customized displayName, photoURL, birthDate, age, bio!
      const cleanEmail = (user.email || String(data.email || '')).slice(0, 200);
      if (cleanEmail !== String(data.email || '')) {
        await updateDoc(userRef, {
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'Người đọc bài'),
        email: cleanEmail,
        photoURL: String(data.photoURL ?? user.photoURL ?? ''),
        birthDate: String(data.birthDate || ''),
        age: typeof data.age === 'number' ? data.age : null,
        bio: String(data.bio || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    photoURL: string;
    birthDate: string;
    age: number | null;
    bio: string;
  }
): Promise<UserProfileData> {
  const path = `users/${uid}`;
  const cleanName =
    updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME_LEN) || 'Người đọc bài';
  const cleanPhoto = updates.photoURL.trim().slice(0, BLUEPRINT_LIMITS.MAX_PHOTO_URL_LEN);
  const cleanBirthDate = updates.birthDate.trim().slice(0, BLUEPRINT_LIMITS.MAX_BIRTH_DATE_LEN);
  const cleanAge =
    typeof updates.age === 'number' && Number.isFinite(updates.age) && updates.age >= 0 && updates.age <= 150
      ? Math.round(updates.age)
      : null;
  const cleanBio = updates.bio.trim().slice(0, BLUEPRINT_LIMITS.MAX_BIO_LEN);

  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      displayName: cleanName,
      photoURL: cleanPhoto,
      birthDate: cleanBirthDate,
      age: cleanAge,
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(userRef);
    const data = snap.data() || {};
    return {
      uid,
      displayName: cleanName,
      email: String(data.email || ''),
      photoURL: cleanPhoto,
      birthDate: cleanBirthDate,
      age: cleanAge,
      bio: cleanBio,
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserReadings(uid: string): Promise<SavedReading[]> {
  const path = 'readings';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(50));
    const snapshot = await getDocs(q);
    const items: SavedReading[] = snapshot.docs.map((d) => {
      const data = d.data();
      const rawDeckType = String(data.deckType || 'tarot');
      const normalizedDeckType: DeckType =
        rawDeckType === 'tarot' ||
        rawDeckType === 'lenormand' ||
        rawDeckType === 'playing_cards' ||
        rawDeckType === 'sakura' ||
        rawDeckType === 'custom'
          ? rawDeckType
          : 'custom';
      return {
        id: d.id,
        uid: String(data.uid || uid),
        deckType: normalizedDeckType,
        deckName: String(data.deckName || 'Tarot Rider-Waite-Smith (78 lá)'),
        question: String(data.question || ''),
        spreadName: String(data.spreadName || ''),
        additionRule: String(data.additionRule || ''),
        shuffleMethod: data.shuffleMethod,
        allowReversed: Boolean(data.allowReversed),
        directionReading: Boolean(data.directionReading),
        positions: Array.isArray(data.positions) ? data.positions : [],
        interpretation: String(data.interpretation || ''),
        extendedInterpretation: String(data.extendedInterpretation || ''),
        extendedSourceTitles: Array.isArray(data.extendedSourceTitles)
          ? data.extendedSourceTitles.map(String)
          : [],
        personalNotes: String(data.personalNotes || ''),
        followUps: Array.isArray(data.followUps) ? data.followUps : [],
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNewReading(
  input: Omit<SavedReading, 'id' | 'createdAtMs' | 'updatedAtMs'>
): Promise<SavedReading> {
  const readingId = generateDocId('reading');
  const path = `readings/${readingId}`;
  const clean = sanitizeReadingPayload(input);
  try {
    await setDoc(doc(db, 'readings', readingId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      ...clean,
      id: readingId,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedReading(
  readingId: string,
  updates: {
    interpretation?: string;
    extendedInterpretation?: string;
    extendedSourceTitles?: string[];
    personalNotes?: string;
    followUps?: FollowUpEntry[];
  }
): Promise<void> {
  const path = `readings/${readingId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.interpretation !== undefined) {
    payload.interpretation = updates.interpretation.slice(0, BLUEPRINT_LIMITS.MAX_INTERPRETATION_LEN);
  }
  if (updates.extendedInterpretation !== undefined) {
    payload.extendedInterpretation = updates.extendedInterpretation.slice(
      0,
      BLUEPRINT_LIMITS.MAX_INTERPRETATION_LEN
    );
  }
  if (updates.extendedSourceTitles !== undefined) {
    payload.extendedSourceTitles = updates.extendedSourceTitles
      .slice(0, 20)
      .map((t) => t.slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN));
  }
  if (updates.personalNotes !== undefined) {
    payload.personalNotes = updates.personalNotes.slice(0, BLUEPRINT_LIMITS.MAX_NOTES_LEN);
  }
  if (updates.followUps !== undefined) {
    payload.followUps = updates.followUps.slice(-BLUEPRINT_LIMITS.MAX_FOLLOWUPS).map((f) => ({
      id: f.id.slice(0, 64),
      question: f.question.slice(0, 600),
      answer: f.answer.slice(0, 4000),
      focusCardIds: f.focusCardIds.slice(0, 12),
      createdAtIso: f.createdAtIso.slice(0, 40),
    }));
  }

  try {
    await updateDoc(doc(db, 'readings', readingId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedReading(readingId: string): Promise<void> {
  const path = `readings/${readingId}`;
  try {
    await deleteDoc(doc(db, 'readings', readingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// SPREAD TEMPLATES
// ============================================================================

export async function listUserSpreadTemplates(uid: string): Promise<SavedSpreadTemplate[]> {
  const path = 'spreadTemplates';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(30));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || uid),
          name: String(data.name || ''),
          description: String(data.description || ''),
          additionRule: String(data.additionRule || ''),
          positions: Array.isArray(data.positions) ? data.positions : [],
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSpreadTemplate(input: {
  uid: string;
  name: string;
  description: string;
  additionRule: string;
  positions: { index: number; title: string; meaning: string }[];
}): Promise<SavedSpreadTemplate> {
  const templateId = generateDocId('spread');
  const path = `spreadTemplates/${templateId}`;
  const cleanPositions = input.positions
    .slice(0, BLUEPRINT_LIMITS.MAX_POSITIONS)
    .map((p, idx) => ({
      index: idx + 1,
      title: p.title.trim().slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN),
      meaning: p.meaning.trim().slice(0, BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN),
    }));
  try {
    await setDoc(doc(db, 'spreadTemplates', templateId), {
      uid: input.uid.slice(0, 128),
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN),
      description: input.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN),
      additionRule: input.additionRule.trim().slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
      positions: cleanPositions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: templateId,
      uid: input.uid,
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN),
      description: input.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN),
      additionRule: input.additionRule.trim().slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
      positions: cleanPositions,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSpreadTemplate(templateId: string): Promise<void> {
  const path = `spreadTemplates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'spreadTemplates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// CUSTOM SPIRITUAL DECKS & PER-CARD SUPPLEMENTAL GUIDEBOOK MEANINGS
// ============================================================================

export async function listUserCustomDecks(uid: string): Promise<SpiritualDeckDefinition[]> {
  const path = 'customDecks';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(25));
    const snapshot = await getDocs(q);
    const items: SavedCustomDeck[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || uid),
        name: String(data.name || 'Bộ bài tự nhập'),
        description: String(data.description || ''),
        rulesSummary: String(data.rulesSummary || ''),
        cards: Array.isArray(data.cards) ? (data.cards as TarotCardData[]) : [],
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return items
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .map((item) => ({
        id: item.id,
        deckType: 'custom' as const,
        name: item.name,
        shortName: item.name.slice(0, 28),
        subtitle: `${item.cards.length} lá · Tự nhập`,
        description: item.description,
        rulesSummary: item.rulesSummary,
        defaultAllowReversed: true,
        isCustom: true,
        cards: item.cards,
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserCustomDeck(input: {
  uid: string;
  name: string;
  description: string;
  rulesSummary: string;
  cards: TarotCardData[];
}): Promise<SpiritualDeckDefinition> {
  const deckId = generateDocId('deck');
  const path = `customDecks/${deckId}`;
  const cleanCards = input.cards.slice(0, BLUEPRINT_LIMITS.MAX_CUSTOM_DECK_CARDS).map((c, idx) => ({
    id: String(c.id || `custom-card-${idx + 1}`).slice(0, 80),
    number: Number(c.number ?? idx + 1),
    roman: String(c.roman || String(idx + 1).padStart(2, '0')).slice(0, 24),
    nameEn: String(c.nameEn || c.nameVi || `Card ${idx + 1}`).slice(0, 100),
    nameVi: String(c.nameVi || `Lá bài ${idx + 1}`).slice(0, 100),
    arcana: c.arcana === 'minor' ? 'minor' : 'major',
    suit: c.suit || 'major',
    element: String(c.element || 'Tinh thần').slice(0, 40),
    groupLabel: String(c.groupLabel || 'Bộ bài tự nhập').slice(0, 80),
    keywordsUpright: (c.keywordsUpright || []).slice(0, 6),
    keywordsReversed: (c.keywordsReversed || []).slice(0, 6),
    meaningUpright: String(c.meaningUpright || '').slice(0, 1200),
    meaningReversed: String(c.meaningReversed || '').slice(0, 1200),
    advice: String(c.advice || '').slice(0, 500),
    supplementalMeaning: String(c.supplementalMeaning || '').slice(
      0,
      BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN
    ),
    ...(typeof c.imageUrl === 'string' && c.imageUrl.trim()
      ? { imageUrl: c.imageUrl.trim().slice(0, BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN) }
      : {}),
  }));

  try {
    await setDoc(doc(db, 'customDecks', deckId), {
      uid: input.uid.slice(0, 128),
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN),
      description: input.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN),
      rulesSummary: input.rulesSummary.trim().slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
      cards: cleanCards,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: deckId,
      deckType: 'custom',
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN),
      shortName: input.name.trim().slice(0, 28),
      subtitle: `${cleanCards.length} lá · Tự nhập`,
      description: input.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN),
      rulesSummary: input.rulesSummary.trim().slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
      defaultAllowReversed: true,
      isCustom: true,
      cards: cleanCards as TarotCardData[],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserCustomDeck(deckId: string): Promise<void> {
  const path = `customDecks/${deckId}`;
  try {
    await deleteDoc(doc(db, 'customDecks', deckId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserCardCustomizations(uid: string): Promise<{
  supplements: CardSupplementMap;
  images: CardImageMap;
}> {
  const path = 'cardSupplements';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(250));
    const snapshot = await getDocs(q);
    const supplements: CardSupplementMap = {};
    const images: CardImageMap = {};
    snapshot.docs.forEach((d) => {
      const data = d.data();
      const deckId = String(data.deckId || '');
      const cardId = String(data.cardId || '');
      if (!deckId || !cardId) return;
      const key = makeSupplementKey(deckId, cardId);
      const text = String(data.supplementalMeaning || '');
      if (text) {
        supplements[key] = text;
      }
      const img = String(data.imageUrl || '');
      if (img) {
        images[key] = img;
      }
    });
    return { supplements, images };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserCardSupplements(uid: string): Promise<CardSupplementMap> {
  const { supplements } = await listUserCardCustomizations(uid);
  return supplements;
}

export async function saveUserCardSupplement(
  uid: string,
  deckId: string,
  cardId: string,
  supplementalMeaning: string
): Promise<void> {
  const docId = makeFirestoreSupplementId(uid, deckId, cardId);
  const path = `cardSupplements/${docId}`;
  const ref = doc(db, 'cardSupplements', docId);
  const cleanText = supplementalMeaning.trim().slice(0, BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: uid.slice(0, 128),
        deckId: deckId.slice(0, 120),
        cardId: cardId.slice(0, 120),
        supplementalMeaning: cleanText,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        supplementalMeaning: cleanText,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserCardImage(
  uid: string,
  deckId: string,
  cardId: string,
  imageUrl: string
): Promise<void> {
  const docId = makeFirestoreSupplementId(uid, deckId, cardId);
  const path = `cardSupplements/${docId}`;
  const ref = doc(db, 'cardSupplements', docId);
  const cleanImage = imageUrl.trim().slice(0, BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: uid.slice(0, 128),
        deckId: deckId.slice(0, 120),
        cardId: cardId.slice(0, 120),
        supplementalMeaning: '',
        imageUrl: cleanImage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        imageUrl: cleanImage,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// USER KNOWLEDGE LIBRARY DOCUMENTS (Tagged by Deck Type)
// ============================================================================

export async function listUserKnowledgeDocs(uid: string): Promise<KnowledgeDocument[]> {
  const path = 'knowledgeDocs';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(60));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => {
        const data = d.data();
        const content = String(data.content || '');
        return {
          id: d.id,
          uid: String(data.uid || uid),
          title: String(data.title || 'Tài liệu'),
          fileName: String(data.fileName || 'document.txt'),
          fileType: String(data.fileType || 'txt'),
          deckTags: normalizeKnowledgeTags(data.deckTags),
          summary: String(data.summary || ''),
          content,
          charCount: typeof data.charCount === 'number' ? data.charCount : content.length,
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserKnowledgeDoc(input: {
  uid: string;
  title: string;
  fileName: string;
  fileType: string;
  deckTags: DeckType[];
  summary: string;
  content: string;
}): Promise<KnowledgeDocument> {
  const docId = generateDocId('kdoc');
  const path = `knowledgeDocs/${docId}`;
  const cleanTitle = input.title.trim().slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN) || 'Tài liệu kiến thức';
  const cleanFileName = input.fileName.trim().slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_FILENAME_LEN) || 'document.txt';
  const cleanFileType = input.fileType.trim().slice(0, 24) || 'txt';
  const cleanTags = normalizeKnowledgeTags(input.deckTags);
  const cleanContent = input.content.trim().slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN);
  const cleanSummary = (input.summary || cleanContent.slice(0, 220))
    .trim()
    .slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_SUMMARY_LEN);
  const charCount = cleanContent.length;

  try {
    await setDoc(doc(db, 'knowledgeDocs', docId), {
      uid: input.uid.slice(0, 128),
      title: cleanTitle,
      fileName: cleanFileName,
      fileType: cleanFileType,
      deckTags: cleanTags,
      summary: cleanSummary,
      content: cleanContent,
      charCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: docId,
      uid: input.uid,
      title: cleanTitle,
      fileName: cleanFileName,
      fileType: cleanFileType,
      deckTags: cleanTags,
      summary: cleanSummary,
      content: cleanContent,
      charCount,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserKnowledgeDoc(
  docId: string,
  updates: {
    title: string;
    deckTags: DeckType[];
    summary: string;
    content: string;
  }
): Promise<void> {
  const path = `knowledgeDocs/${docId}`;
  const cleanTitle = updates.title.trim().slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN) || 'Tài liệu kiến thức';
  const cleanTags = normalizeKnowledgeTags(updates.deckTags);
  const cleanContent = updates.content.trim().slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN);
  const cleanSummary = (updates.summary || cleanContent.slice(0, 220))
    .trim()
    .slice(0, BLUEPRINT_LIMITS.MAX_KNOWLEDGE_SUMMARY_LEN);

  try {
    await updateDoc(doc(db, 'knowledgeDocs', docId), {
      title: cleanTitle,
      deckTags: cleanTags,
      summary: cleanSummary,
      content: cleanContent,
      charCount: cleanContent.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserKnowledgeDoc(docId: string): Promise<void> {
  const path = `knowledgeDocs/${docId}`;
  try {
    await deleteDoc(doc(db, 'knowledgeDocs', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
