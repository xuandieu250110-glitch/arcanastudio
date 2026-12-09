import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { PRESET_SPREADS } from './data/tarotDeck';
import { BUILTIN_SPIRITUAL_DECKS, findDeckById } from './data/spiritualDecks';
import { auth, googleProvider } from './firebase';
import {
  deleteSavedReading,
  deleteSpreadTemplate,
  deleteUserCustomDeck,
  deleteUserKnowledgeDoc,
  ensureUserProfile,
  listUserCardCustomizations,
  listUserCustomDecks,
  listUserKnowledgeDocs,
  listUserReadings,
  listUserSpreadTemplates,
  loadLocalCardImages,
  loadLocalCardSupplements,
  loadLocalCustomDecks,
  loadLocalKnowledgeDocs,
  makeSupplementKey,
  saveLocalCardImages,
  saveLocalCardSupplements,
  saveLocalCustomDecks,
  saveLocalKnowledgeDocs,
  saveNewReading,
  saveSpreadTemplate,
  saveUserCardImage,
  saveUserCardSupplement,
  saveUserCustomDeck,
  saveUserKnowledgeDoc,
  updateSavedReading,
  updateUserKnowledgeDoc,
  updateUserProfile,
} from './services/firestoreService';
import type {
  AppView,
  CardImageMap,
  CardSupplementMap,
  DeckCard,
  DeckType,
  DrawnCardPosition,
  FollowUpEntry,
  KnowledgeDocument,
  ReadingStage,
  SavedReading,
  SavedSpreadTemplate,
  ShuffleMethod,
  SpiritualDeckDefinition,
  SpreadPositionConfig,
  TarotCardData,
  UserProfileData,
} from './types/tarot';
import { createShuffledDeck, validateSpreadSetup } from './utils/tarotEngine';
import { DeckExplorer } from './components/DeckExplorer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { KnowledgeLibraryView } from './components/KnowledgeLibraryView';
import { ProfileView } from './components/ProfileView';
import { ReadingStudio } from './components/ReadingStudio';
import { ShuffleTable } from './components/ShuffleTable';
import { SpreadBuilder } from './components/SpreadBuilder';

const DEFAULT_PRESET = PRESET_SPREADS[0];

function buildInitialPositions(): SpreadPositionConfig[] {
  return DEFAULT_PRESET.positions.map((pos, idx) => ({
    id: `init-pos-${idx}`,
    index: pos.index,
    title: pos.title,
    meaning: pos.meaning,
  }));
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('reading');
  const [stage, setStage] = useState<ReadingStage>('setup');

  // Auth & persisted data
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [readings, setReadings] = useState<SavedReading[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [savedTemplates, setSavedTemplates] = useState<SavedSpreadTemplate[]>([]);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [templateNotice, setTemplateNotice] = useState('');

  // Spiritual decks, card supplements & knowledge library
  const [customDecks, setCustomDecks] = useState<SpiritualDeckDefinition[]>(() =>
    loadLocalCustomDecks()
  );
  const [cardSupplements, setCardSupplements] = useState<CardSupplementMap>(() =>
    loadLocalCardSupplements()
  );
  const [cardImages, setCardImages] = useState<CardImageMap>(() =>
    loadLocalCardImages()
  );
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>(() =>
    loadLocalKnowledgeDocs()
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>(BUILTIN_SPIRITUAL_DECKS[0].id);
  const [explorerDeckId, setExplorerDeckId] = useState<string>(BUILTIN_SPIRITUAL_DECKS[0].id);

  const availableDecks = useMemo(
    () => [...BUILTIN_SPIRITUAL_DECKS, ...customDecks],
    [customDecks]
  );

  const activeDeck = useMemo(
    () => findDeckById(selectedDeckId, customDecks),
    [selectedDeckId, customDecks]
  );

  // Active spread setup state
  const [activeReadingId, setActiveReadingId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [spreadName, setSpreadName] = useState(DEFAULT_PRESET.name);
  const [additionRule, setAdditionRule] = useState(DEFAULT_PRESET.additionRule);
  const [positions, setPositions] = useState<SpreadPositionConfig[]>(buildInitialPositions);
  const [shuffleMethod, setShuffleMethod] = useState<ShuffleMethod>('arc');
  const [allowReversed, setAllowReversed] = useState(true);
  const [directionReading, setDirectionReading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Active deck & drawn cards state
  const [deck, setDeck] = useState<DeckCard[]>(() =>
    createShuffledDeck(true, Math.random, BUILTIN_SPIRITUAL_DECKS[0].cards)
  );
  const [drawnCards, setDrawnCards] = useState<DrawnCardPosition[]>([]);
  const [interpretation, setInterpretation] = useState('');
  const [extendedInterpretation, setExtendedInterpretation] = useState('');
  const [extendedSourceTitles, setExtendedSourceTitles] = useState<string[]>([]);
  const [personalNotes, setPersonalNotes] = useState('');
  const [followUps, setFollowUps] = useState<FollowUpEntry[]>([]);
  const [isSavingHistory, setIsSavingHistory] = useState(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState('');

  // Handle ?autostart=1 for immediate jump into shuffle table
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setQuestion('Tôi cần chú ý điều gì nhất cho chặng đường công việc sắp tới?');
      setDeck(createShuffledDeck(true, Math.random, BUILTIN_SPIRITUAL_DECKS[0].cards));
      setDrawnCards([]);
      setStage('shuffle');
    }
  }, []);

  const loadAccountData = useCallback(async (currentUser: User) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const profile = await ensureUserProfile(currentUser);
      setUserProfile(profile);
      const [
        userReadings,
        userTemplates,
        remoteCustomDecks,
        remoteCardCustomizations,
        remoteKnowledgeDocs,
      ] = await Promise.all([
        listUserReadings(currentUser.uid),
        listUserSpreadTemplates(currentUser.uid),
        listUserCustomDecks(currentUser.uid),
        listUserCardCustomizations(currentUser.uid),
        listUserKnowledgeDocs(currentUser.uid),
      ]);
      setReadings(userReadings);
      setSavedTemplates(userTemplates);

      const localDecks = loadLocalCustomDecks();
      const mergedDecks = [
        ...remoteCustomDecks,
        ...localDecks.filter((ld) => !remoteCustomDecks.some((rd) => rd.id === ld.id)),
      ];
      setCustomDecks(mergedDecks);

      setCardSupplements((prev) => ({
        ...prev,
        ...remoteCardCustomizations.supplements,
      }));
      setCardImages((prev) => ({
        ...prev,
        ...remoteCardCustomizations.images,
      }));

      const localDocs = loadLocalKnowledgeDocs().filter((ld) =>
        ld.id.startsWith('local-kdoc-')
      );
      const mergedDocs = [
        ...remoteKnowledgeDocs,
        ...localDocs.filter((ld) => !remoteKnowledgeDocs.some((rd) => rd.id === ld.id)),
      ];
      setKnowledgeDocs(mergedDocs);
    } catch (err) {
      setHistoryError(
        err instanceof Error
          ? 'Không thể tải lịch sử từ máy chủ. Vui lòng thử lại.'
          : 'Lỗi tải dữ liệu tài khoản.'
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void loadAccountData(currentUser);
      } else {
        setUserProfile(null);
        setReadings([]);
        setSavedTemplates([]);
        setCardSupplements(loadLocalCardSupplements());
        setCardImages(loadLocalCardImages());
        setKnowledgeDocs(loadLocalKnowledgeDocs());
      }
    });
    return unsub;
  }, [loadAccountData]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Đăng nhập không thành công.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSelectReadingDeck = (deckId: string) => {
    setSelectedDeckId(deckId);
    const chosen = findDeckById(deckId, customDecks);
    setAllowReversed(chosen.defaultAllowReversed);
    if (chosen.deckType !== 'lenormand') {
      setDirectionReading(false);
    }
  };

  const handleStartShuffle = () => {
    const result = validateSpreadSetup({
      question,
      spreadName,
      additionRule,
      positions,
      deckSize: activeDeck.cards.length,
    });
    if (!result.valid) {
      setValidationErrors(result.errors);
      return;
    }
    setValidationErrors([]);
    setActiveReadingId(null);
    setDeck(createShuffledDeck(allowReversed, Math.random, activeDeck.cards));
    setDrawnCards([]);
    setInterpretation('');
    setExtendedInterpretation('');
    setExtendedSourceTitles([]);
    setPersonalNotes('');
    setFollowUps([]);
    setSaveStatusMessage('');
    setStage('shuffle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDrawCard = (deckCard: DeckCard) => {
    if (drawnCards.length >= positions.length) return;
    if (drawnCards.some((d) => d.cardId === deckCard.card.id)) return;
    const pos = positions[drawnCards.length];
    const cardKey = makeSupplementKey(activeDeck.id, deckCard.card.id);
    const suppText =
      cardSupplements[cardKey] ??
      deckCard.card.supplementalMeaning ??
      '';
    const cardImageUrl =
      cardImages[cardKey] ??
      deckCard.card.imageUrl ??
      '';
    const nextDrawn: DrawnCardPosition = {
      index: pos.index,
      title: pos.title.trim(),
      meaning: pos.meaning.trim(),
      cardId: deckCard.card.id,
      cardNameVi: deckCard.card.nameVi,
      cardNameEn: deckCard.card.nameEn,
      roman: deckCard.card.roman,
      arcana: deckCard.card.arcana,
      suit: deckCard.card.suit,
      element: deckCard.card.element,
      groupLabel: deckCard.card.groupLabel,
      cardMeaningUpright: deckCard.card.meaningUpright,
      cardMeaningReversed: deckCard.card.meaningReversed,
      cardAdvice: deckCard.card.advice,
      ...(deckCard.card.combinationMeanings
        ? { combinationMeanings: deckCard.card.combinationMeanings }
        : {}),
      ...(deckCard.card.directionCue
        ? { directionCue: deckCard.card.directionCue }
        : {}),
      ...(cardImageUrl ? { imageUrl: cardImageUrl } : {}),
      supplementalMeaning: suppText,
      isReversed: deckCard.isReversed,
      isRevealed: false,
    };
    setDrawnCards((prev) => [...prev, nextDrawn]);
  };

  const handleUndoLastDraw = () => {
    setDrawnCards((prev) => prev.slice(0, -1));
  };

  const handleResetDraws = () => {
    setDrawnCards([]);
    setDeck(createShuffledDeck(allowReversed, Math.random, activeDeck.cards));
  };

  const handleSaveTemplate = async () => {
    if (!user) return;
    setTemplateNotice('');
    if (!spreadName.trim() || positions.some((p) => !p.title.trim() || !p.meaning.trim())) {
      setTemplateNotice('Vui lòng điền đủ tên trải bài và ý nghĩa các vị trí trước khi lưu mẫu.');
      return;
    }
    setTemplateSaving(true);
    try {
      const saved = await saveSpreadTemplate({
        uid: user.uid,
        name: spreadName,
        description: '',
        additionRule,
        positions: positions.map((p, idx) => ({
          index: idx + 1,
          title: p.title,
          meaning: p.meaning,
        })),
      });
      setSavedTemplates((prev) => [saved, ...prev]);
      setTemplateNotice(`Đã lưu mẫu "${saved.name}" vào tài khoản.`);
    } catch {
      setTemplateNotice('Không thể lưu mẫu trải bài lúc này.');
    } finally {
      setTemplateSaving(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await deleteSpreadTemplate(id);
      setSavedTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch {
      setTemplateNotice('Không thể xóa mẫu trải bài.');
    }
  };

  const handleImportCustomDeck = async (input: {
    name: string;
    description: string;
    rulesSummary: string;
    cards: TarotCardData[];
  }): Promise<SpiritualDeckDefinition | null> => {
    if (user) {
      const saved = await saveUserCustomDeck({
        uid: user.uid,
        ...input,
      });
      setCustomDecks((prev) => {
        const next = [saved, ...prev];
        saveLocalCustomDecks(next);
        return next;
      });
      return saved;
    }

    const localDeck: SpiritualDeckDefinition = {
      id: `local-deck-${Date.now()}`,
      deckType: 'custom',
      name: input.name,
      shortName: input.name.slice(0, 28),
      subtitle: `${input.cards.length} lá · Tự nhập`,
      description: input.description,
      rulesSummary: input.rulesSummary,
      defaultAllowReversed: true,
      isCustom: true,
      cards: input.cards,
    };
    setCustomDecks((prev) => {
      const next = [localDeck, ...prev];
      saveLocalCustomDecks(next);
      return next;
    });
    return localDeck;
  };

  const handleDeleteCustomDeck = async (deckId: string) => {
    if (user && !deckId.startsWith('local-deck-')) {
      await deleteUserCustomDeck(deckId);
    }
    setCustomDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      saveLocalCustomDecks(next);
      return next;
    });
    if (selectedDeckId === deckId) {
      setSelectedDeckId(BUILTIN_SPIRITUAL_DECKS[0].id);
    }
    if (explorerDeckId === deckId) {
      setExplorerDeckId(BUILTIN_SPIRITUAL_DECKS[0].id);
    }
  };

  const handleSaveCardSupplement = async (
    deckId: string,
    cardId: string,
    supplementalMeaning: string
  ) => {
    const key = makeSupplementKey(deckId, cardId);
    setCardSupplements((prev) => {
      const next = { ...prev, [key]: supplementalMeaning.trim() };
      saveLocalCardSupplements(next);
      return next;
    });
    if (user) {
      await saveUserCardSupplement(user.uid, deckId, cardId, supplementalMeaning);
    }
  };

  const handleSaveCardImage = async (
    deckId: string,
    cardId: string,
    imageUrl: string
  ) => {
    const key = makeSupplementKey(deckId, cardId);
    const cleanUrl = imageUrl.trim();
    setCardImages((prev) => {
      const next = { ...prev, [key]: cleanUrl };
      saveLocalCardImages(next);
      return next;
    });
    if (user) {
      await saveUserCardImage(user.uid, deckId, cardId, cleanUrl);
    }
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    photoURL: string;
    birthDate: string;
    age: number | null;
    bio: string;
  }) => {
    if (!user) return;
    const updated = await updateUserProfile(user.uid, updates);
    setUserProfile(updated);
  };

  const handleAddKnowledgeDoc = async (input: {
    title: string;
    fileName: string;
    fileType: string;
    deckTags: DeckType[];
    summary: string;
    content: string;
  }): Promise<KnowledgeDocument> => {
    if (user) {
      const saved = await saveUserKnowledgeDoc({
        uid: user.uid,
        ...input,
      });
      setKnowledgeDocs((prev) => {
        const next = [saved, ...prev];
        saveLocalKnowledgeDocs(next);
        return next;
      });
      return saved;
    }
    const now = Date.now();
    const localDoc: KnowledgeDocument = {
      id: `local-kdoc-${now}-${Math.random().toString(36).slice(2, 7)}`,
      uid: 'guest',
      title: input.title,
      fileName: input.fileName,
      fileType: input.fileType,
      deckTags: input.deckTags,
      summary: input.summary,
      content: input.content,
      charCount: input.content.length,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setKnowledgeDocs((prev) => {
      const next = [localDoc, ...prev];
      saveLocalKnowledgeDocs(next);
      return next;
    });
    return localDoc;
  };

  const handleUpdateKnowledgeDoc = async (
    docId: string,
    updates: {
      title: string;
      deckTags: DeckType[];
      summary: string;
      content: string;
    }
  ) => {
    if (user && !docId.startsWith('local-kdoc-')) {
      await updateUserKnowledgeDoc(docId, updates);
    }
    setKnowledgeDocs((prev) => {
      const next = prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              title: updates.title,
              deckTags: updates.deckTags,
              summary: updates.summary,
              content: updates.content,
              charCount: updates.content.length,
              updatedAtMs: Date.now(),
            }
          : d
      );
      saveLocalKnowledgeDocs(next);
      return next;
    });
  };

  const handleDeleteKnowledgeDoc = async (docId: string) => {
    if (user && !docId.startsWith('local-kdoc-')) {
      await deleteUserKnowledgeDoc(docId);
    }
    setKnowledgeDocs((prev) => {
      const next = prev.filter((d) => d.id !== docId);
      saveLocalKnowledgeDocs(next);
      return next;
    });
  };

  const handleSaveToHistory = async () => {
    if (!user) return;
    setIsSavingHistory(true);
    setSaveStatusMessage('');
    try {
      if (activeReadingId) {
        await updateSavedReading(activeReadingId, {
          interpretation,
          extendedInterpretation,
          extendedSourceTitles,
          personalNotes,
          followUps,
        });
        setReadings((prev) =>
          prev.map((r) =>
            r.id === activeReadingId
              ? {
                  ...r,
                  interpretation,
                  extendedInterpretation,
                  extendedSourceTitles,
                  personalNotes,
                  followUps,
                  updatedAtMs: Date.now(),
                }
              : r
          )
        );
        setSaveStatusMessage('Đã cập nhật bản lưu trong lịch sử tài khoản.');
      } else {
        const created = await saveNewReading({
          uid: user.uid,
          deckType: activeDeck.deckType,
          deckName: activeDeck.name,
          question,
          spreadName,
          additionRule,
          shuffleMethod,
          allowReversed,
          directionReading: activeDeck.deckType === 'lenormand' ? directionReading : false,
          positions: drawnCards,
          interpretation,
          extendedInterpretation,
          extendedSourceTitles,
          personalNotes,
          followUps,
        });
        setActiveReadingId(created.id);
        setReadings((prev) => [created, ...prev]);
        setSaveStatusMessage('Đã lưu trải bài mới vào lịch sử tài khoản.');
      }
    } catch {
      setSaveStatusMessage('Không thể lưu lịch sử. Vui lòng thử lại.');
    } finally {
      setIsSavingHistory(false);
    }
  };

  const handleOpenSavedReading = (saved: SavedReading) => {
    setActiveReadingId(saved.id);
    const matchingDeck =
      availableDecks.find(
        (d) => d.name === saved.deckName || d.deckType === saved.deckType
      ) || BUILTIN_SPIRITUAL_DECKS[0];
    setSelectedDeckId(matchingDeck.id);
    setQuestion(saved.question);
    setSpreadName(saved.spreadName);
    setAdditionRule(saved.additionRule);
    setShuffleMethod(saved.shuffleMethod);
    setAllowReversed(saved.allowReversed);
    setDirectionReading(Boolean(saved.directionReading));
    setPositions(
      saved.positions.map((p, idx) => ({
        id: `loaded-${idx}`,
        index: p.index,
        title: p.title,
        meaning: p.meaning,
      }))
    );
    setDrawnCards(saved.positions.map((p) => ({ ...p, isRevealed: true })));
    setInterpretation(saved.interpretation);
    setExtendedInterpretation(saved.extendedInterpretation || '');
    setExtendedSourceTitles(saved.extendedSourceTitles || []);
    setPersonalNotes(saved.personalNotes);
    setFollowUps(saved.followUps);
    setSaveStatusMessage('');
    setStage('interpret');
    setActiveView('reading');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteReading = async (readingId: string) => {
    await deleteSavedReading(readingId);
    setReadings((prev) => prev.filter((r) => r.id !== readingId));
    if (activeReadingId === readingId) {
      setActiveReadingId(null);
    }
  };

  const handleStartNewReading = () => {
    setActiveReadingId(null);
    setQuestion('');
    setDrawnCards([]);
    setInterpretation('');
    setExtendedInterpretation('');
    setExtendedSourceTitles([]);
    setPersonalNotes('');
    setFollowUps([]);
    setSaveStatusMessage('');
    setValidationErrors([]);
    setStage('setup');
    setActiveView('reading');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#1A2029] text-[#F5E8DD]">
        <Header
          activeView={activeView}
          onNavigate={(view) => {
            setActiveView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          user={user}
          userProfile={userProfile}
          authReady={authReady}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />

        {authError && (
          <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 pt-4">
            <div
              role="alert"
              className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD] flex items-center justify-between"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError('')}
                className="underline cursor-pointer font-bold uppercase"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        <main className="flex-1">
          {activeView === 'reading' && stage === 'setup' && (
            <SpreadBuilder
              availableDecks={availableDecks}
              selectedDeckId={activeDeck.id}
              onSelectDeckId={handleSelectReadingDeck}
              question={question}
              onQuestionChange={setQuestion}
              spreadName={spreadName}
              onSpreadNameChange={setSpreadName}
              additionRule={additionRule}
              onAdditionRuleChange={setAdditionRule}
              positions={positions}
              onPositionsChange={setPositions}
              shuffleMethod={shuffleMethod}
              onShuffleMethodChange={setShuffleMethod}
              allowReversed={allowReversed}
              onAllowReversedChange={setAllowReversed}
              directionReading={directionReading}
              onDirectionReadingChange={setDirectionReading}
              validationErrors={validationErrors}
              onStartShuffle={handleStartShuffle}
              savedTemplates={savedTemplates}
              isSignedIn={Boolean(user)}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              templateSaving={templateSaving}
              templateNotice={templateNotice}
            />
          )}

          {activeView === 'reading' && stage === 'shuffle' && (
            <ShuffleTable
              deckType={activeDeck.deckType}
              deckName={activeDeck.shortName}
              question={question}
              spreadName={spreadName}
              positions={positions}
              shuffleMethod={shuffleMethod}
              onShuffleMethodChange={setShuffleMethod}
              allowReversed={allowReversed}
              directionReading={activeDeck.deckType === 'lenormand' ? directionReading : false}
              deck={deck}
              onDeckChange={setDeck}
              drawnCards={drawnCards}
              onDrawCard={handleDrawCard}
              onUndoLastDraw={handleUndoLastDraw}
              onResetDraws={handleResetDraws}
              onBackToSetup={() => setStage('setup')}
              onProceedToReading={() => {
                setStage('interpret');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeView === 'reading' && stage === 'interpret' && (
            <ReadingStudio
              readingId={activeReadingId}
              deckType={activeDeck.deckType}
              deckName={activeDeck.name}
              activeDeck={activeDeck}
              cardSupplements={cardSupplements}
              cardImages={cardImages}
              knowledgeDocs={knowledgeDocs}
              directionReading={activeDeck.deckType === 'lenormand' ? directionReading : false}
              question={question}
              spreadName={spreadName}
              additionRule={additionRule}
              shuffleMethod={shuffleMethod}
              positions={drawnCards}
              onPositionsChange={setDrawnCards}
              interpretation={interpretation}
              onInterpretationChange={setInterpretation}
              extendedInterpretation={extendedInterpretation}
              extendedSourceTitles={extendedSourceTitles}
              onExtendedInterpretationChange={(val, sourceTitles) => {
                setExtendedInterpretation(val);
                setExtendedSourceTitles(sourceTitles);
              }}
              personalNotes={personalNotes}
              onPersonalNotesChange={setPersonalNotes}
              followUps={followUps}
              onFollowUpsChange={setFollowUps}
              isSignedIn={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              onOpenLibrary={() => {
                setActiveView('library');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSaveToHistory={handleSaveToHistory}
              isSavingHistory={isSavingHistory}
              saveStatusMessage={saveStatusMessage}
              onBackToTable={() => setStage('shuffle')}
              onStartNewReading={handleStartNewReading}
            />
          )}

          {activeView === 'deck' && (
            <DeckExplorer
              availableDecks={availableDecks}
              activeDeckId={explorerDeckId}
              onSelectActiveDeck={setExplorerDeckId}
              cardSupplements={cardSupplements}
              cardImages={cardImages}
              onSaveCardSupplement={handleSaveCardSupplement}
              onSaveCardImage={handleSaveCardImage}
              onImportCustomDeck={handleImportCustomDeck}
              onDeleteCustomDeck={handleDeleteCustomDeck}
              onUseDeckForReading={(deckId) => {
                handleSelectReadingDeck(deckId);
                setStage('setup');
                setActiveView('reading');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              isSignedIn={Boolean(user)}
              authReady={authReady}
              userEmail={userProfile?.displayName || user?.displayName || user?.email || ''}
              readings={readings}
              loading={historyLoading}
              error={historyError}
              onSignIn={() => void handleSignIn()}
              onOpenReading={handleOpenSavedReading}
              onDeleteReading={handleDeleteReading}
              onStartNewReading={handleStartNewReading}
            />
          )}

          {activeView === 'library' && (
            <KnowledgeLibraryView
              docs={knowledgeDocs}
              isSignedIn={Boolean(user)}
              onAddDoc={handleAddKnowledgeDoc}
              onUpdateDoc={handleUpdateKnowledgeDoc}
              onDeleteDoc={handleDeleteKnowledgeDoc}
              onStartReading={() => {
                setActiveView('reading');
                setStage('setup');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              isSignedIn={Boolean(user)}
              authReady={authReady}
              profile={userProfile}
              googlePhotoUrl={user?.photoURL || ''}
              readingsCount={readings.length}
              knowledgeDocsCount={knowledgeDocs.length}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onSaveProfile={handleSaveProfile}
              onNavigateHistory={() => {
                setActiveView('history');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateLibrary={() => {
                setActiveView('library');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </main>

        <footer className="border-t border-[#374254] py-6 mt-12">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#B5C0D0]">
            <span className="font-bold uppercase tracking-wider text-[#F5E8DD]">
              ARCANA STUDIO · HỆ THỐNG BÀI TÂM LINH ĐA DẠNG
            </span>
            <span>Tarot · Bài Tây · Lenormand · Sakura Clow & Clear</span>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
