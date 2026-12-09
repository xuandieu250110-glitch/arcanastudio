import test from 'node:test';
import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import { TAROT_DECK } from '../data/tarotDeck';
import { BUILTIN_SPIRITUAL_DECKS } from '../data/spiritualDecks';
import {
  buildRectangleSlots,
  computeAgeFromBirthDate,
  computeArcCardTransform,
  createShuffledDeck,
  filterKnowledgeDocsForDeck,
  normalizeKnowledgeTags,
  reassembleThreePiles,
  riffleMixDeck,
  sanitizeReadingPayload,
  splitIntoThreePiles,
  validateSpreadSetup,
} from './tarotEngine';
import {
  createSimpleDocxBytes,
  getSampleDeckExcelRows,
  getSampleDeckLines,
  getSampleDeckTxt,
  getSampleSpreadExcelRows,
  getSampleSpreadLines,
  getSampleSpreadTxt,
  parseDeckRows,
  parseDeckText,
  parseSpreadRows,
  parseSpreadText,
} from './fileImportParser';

test('TAROT_DECK contains all 78 unique Rider-Waite-Smith cards', () => {
  assert.equal(TAROT_DECK.length, 78);
  const uniqueIds = new Set(TAROT_DECK.map((c) => c.id));
  assert.equal(uniqueIds.size, 78);
  const majors = TAROT_DECK.filter((c) => c.arcana === 'major');
  const minors = TAROT_DECK.filter((c) => c.arcana === 'minor');
  assert.equal(majors.length, 22);
  assert.equal(minors.length, 56);
});

test('BUILTIN_SPIRITUAL_DECKS excludes Oracle and includes Tarot (78), Playing Cards (52), Lenormand (36), and Sakura Clow+Clear (74) with distinct description structures', () => {
  const counts = Object.fromEntries(BUILTIN_SPIRITUAL_DECKS.map((d) => [d.deckType, d.cards.length]));
  assert.equal(BUILTIN_SPIRITUAL_DECKS.length, 4);
  assert.equal('oracle' in counts, false);
  assert.equal(counts.tarot, 78);
  assert.equal(counts.playing_cards, 52);
  assert.equal(counts.lenormand, 36);
  assert.equal(counts.sakura, 74);

  BUILTIN_SPIRITUAL_DECKS.forEach((deck) => {
    const ids = new Set(deck.cards.map((c) => c.id));
    assert.equal(ids.size, deck.cards.length, `Duplicate IDs found in ${deck.name}`);
  });

  // Lenormand & Playing Cards carry combinationMeanings; Lenormand carries directionCue
  const lenormand = BUILTIN_SPIRITUAL_DECKS.find((d) => d.deckType === 'lenormand')!;
  lenormand.cards.forEach((c) => {
    assert.ok(c.combinationMeanings && c.combinationMeanings.length >= 3, `${c.nameVi} missing combinations`);
    assert.ok(c.directionCue && c.directionCue.length > 10, `${c.nameVi} missing directionCue`);
  });

  const playing = BUILTIN_SPIRITUAL_DECKS.find((d) => d.deckType === 'playing_cards')!;
  playing.cards.forEach((c) => {
    assert.ok(c.combinationMeanings && c.combinationMeanings.length >= 3, `${c.nameVi} missing combinations`);
  });

  // Sakura cards each have distinct upright and reversed descriptions
  const sakura = BUILTIN_SPIRITUAL_DECKS.find((d) => d.deckType === 'sakura')!;
  sakura.cards.forEach((c) => {
    assert.notEqual(c.meaningReversed, c.meaningUpright);
    assert.equal(c.meaningReversed.startsWith('Khi thẻ bài ở trạng thái nghịch'), false);
  });
});

test('createShuffledDeck works for any spiritual deck size and respects allowReversed', () => {
  const lenormand = BUILTIN_SPIRITUAL_DECKS.find((d) => d.deckType === 'lenormand')!;
  const shuffledLen = createShuffledDeck(false, () => 0.1, lenormand.cards);
  assert.equal(shuffledLen.length, 36);
  assert.equal(shuffledLen.some((c) => c.isReversed), false);

  let step = 0;
  const deterministicRng = () => {
    step = (step + 0.17) % 1;
    return step;
  };
  const withReversed = createShuffledDeck(true, deterministicRng);
  assert.equal(withReversed.length, 78);
  assert.equal(withReversed.some((c) => c.isReversed), true);
  assert.equal(new Set(withReversed.map((c) => c.card.id)).size, 78);
});

test('buildRectangleSlots keeps unpicked cards anchored at exact indices without shifting up', () => {
  const deck = createShuffledDeck(false, () => 0.5);
  const pickedThird = deck[2];
  const slots = buildRectangleSlots(deck, [{ cardId: pickedThird.card.id }]);

  assert.equal(slots.length, deck.length);
  assert.equal(slots[2].pickedOrder, 1);
  // Neighboring slots must keep their exact card IDs and slot indices
  assert.equal(slots[0].deckCard.card.id, deck[0].card.id);
  assert.equal(slots[1].deckCard.card.id, deck[1].card.id);
  assert.equal(slots[3].deckCard.card.id, deck[3].card.id);
  assert.equal(slots[3].pickedOrder, null);
});

test('splitIntoThreePiles and reassembleThreePiles preserve deck integrity', () => {
  const deck = createShuffledDeck(false, () => 0.5);
  const piles = splitIntoThreePiles(deck);
  assert.equal(piles[0].length, 26);
  assert.equal(piles[1].length, 26);
  assert.equal(piles[2].length, 26);

  const reassembled = reassembleThreePiles(piles, [2, 0, 1]);
  assert.equal(reassembled.length, 78);
  assert.equal(reassembled[0].card.id, piles[2][0].card.id);
  assert.equal(new Set(reassembled.map((c) => c.card.id)).size, 78);
});

test('riffleMixDeck preserves all 78 unique cards', () => {
  const deck = createShuffledDeck(true, () => 0.25);
  const mixed = riffleMixDeck(deck, true, () => 0.4);
  assert.equal(mixed.length, 78);
  assert.equal(new Set(mixed.map((c) => c.card.id)).size, 78);
});

test('computeArcCardTransform computes symmetric arc geometry', () => {
  const left = computeArcCardTransform(0, 78);
  const center = computeArcCardTransform(38, 77);
  const right = computeArcCardTransform(77, 78);

  assert.ok(left.angleDeg < 0);
  assert.equal(Math.round(center.angleDeg), 0);
  assert.ok(right.angleDeg > 0);
  assert.equal(Math.round(left.angleDeg + right.angleDeg), 0);
  assert.equal(center.yOffsetPx, 0);
  assert.ok(left.yOffsetPx > center.yOffsetPx);
});

test('validateSpreadSetup permits empty additionRule while validating required fields', () => {
  const okWithoutAddition = validateSpreadSetup({
    question: 'Công việc sắp tới của tôi sẽ chuyển biến ra sao?',
    spreadName: 'Trải bài 3 lá',
    additionRule: '',
    positions: [
      { id: '1', index: 1, title: 'Hiện tại', meaning: 'Tình huống lúc này' },
      { id: '2', index: 2, title: 'Thử thách', meaning: 'Rào cản chính' },
    ],
  });
  assert.equal(okWithoutAddition.valid, true);

  const missingQuestion = validateSpreadSetup({
    question: '   ',
    spreadName: 'Trải bài 3 lá',
    additionRule: 'Ghép 1 + 2',
    positions: [{ id: '1', index: 1, title: 'Hiện tại', meaning: 'Ý nghĩa' }],
  });
  assert.equal(missingQuestion.valid, false);
  assert.ok(missingQuestion.errors.length > 0);
});

test('parseSpreadText and parseSpreadRows parse sample TXT and Excel spread templates accurately', () => {
  const parsedTxt = parseSpreadText(getSampleSpreadTxt());
  assert.equal(parsedTxt.spreadName, 'Gương Soi Ngã Rẽ 4 Lá');
  assert.ok(parsedTxt.additionRule.includes('Đối chiếu lá 1'));
  assert.equal(parsedTxt.positions.length, 4);
  assert.equal(parsedTxt.positions[0].title, 'Bản chất hiện tại');

  const parsedRows = parseSpreadRows(getSampleSpreadExcelRows());
  assert.equal(parsedRows.spreadName, 'Gương Soi Ngã Rẽ 4 Lá');
  assert.equal(parsedRows.positions.length, 4);
  assert.equal(parsedRows.positions[3].title, 'Lời khuyên thực tế');
});

test('parseDeckText and parseDeckRows parse sample TXT and Excel custom decks including supplemental meanings', () => {
  const parsedTxt = parseDeckText(getSampleDeckTxt());
  assert.equal(parsedTxt.name, 'Bộ Bài Trực Giác Ánh Trăng');
  assert.equal(parsedTxt.cards.length, 4);
  assert.equal(parsedTxt.cards[0].nameVi, 'Trăng Non');
  assert.ok(parsedTxt.cards[0].supplementalMeaning?.includes('lá Nước'));

  const parsedRows = parseDeckRows(getSampleDeckExcelRows());
  assert.equal(parsedRows.name, 'Bộ Bài Trực Giác Ánh Trăng');
  assert.equal(parsedRows.cards.length, 4);
  assert.equal(parsedRows.cards[2].nameEn, 'Quiet Lantern');
  assert.ok(parsedRows.cards[2].supplementalMeaning?.includes('dẫn đường'));
});

test('createSimpleDocxBytes round-trips cleanly through mammoth for both spread and deck Word samples', async () => {
  const spreadBytes = createSimpleDocxBytes(getSampleSpreadLines());
  const spreadExtracted = await mammoth.extractRawText({
    buffer: Buffer.from(spreadBytes),
  });
  const spreadParsed = parseSpreadText(spreadExtracted.value);
  assert.equal(spreadParsed.positions.length, 4);
  assert.equal(spreadParsed.spreadName, 'Gương Soi Ngã Rẽ 4 Lá');

  const deckBytes = createSimpleDocxBytes(getSampleDeckLines());
  const deckExtracted = await mammoth.extractRawText({
    buffer: Buffer.from(deckBytes),
  });
  const deckParsed = parseDeckText(deckExtracted.value);
  assert.equal(deckParsed.cards.length, 4);
  assert.equal(deckParsed.name, 'Bộ Bài Trực Giác Ánh Trăng');
});

test('sanitizeReadingPayload enforces blueprint max lengths and deck metadata including Lenormand directionReading', () => {
  const longText = 'a'.repeat(3000);
  const sanitized = sanitizeReadingPayload({
    uid: 'user-123',
    deckType: 'lenormand',
    deckName: 'Lenormand Truyền Thống (36 lá)',
    question: longText,
    spreadName: longText,
    additionRule: longText,
    shuffleMethod: 'arc',
    allowReversed: false,
    directionReading: true,
    positions: [
      {
        index: 1,
        title: 'Vị trí 1',
        meaning: 'Ý nghĩa 1',
        cardId: 'lenormand-1',
        cardNameVi: 'Người Kỵ Sĩ',
        cardNameEn: 'The Rider',
        roman: '01',
        arcana: 'major',
        suit: 'cups',
        element: 'Khí',
        supplementalMeaning: 'Sách riêng: Tin tức đến rất nhanh trong tuần.',
        isReversed: false,
        isRevealed: true,
      },
    ],
    interpretation: 'b'.repeat(25000),
    personalNotes: 'c'.repeat(6000),
    followUps: [],
  });

  assert.equal(sanitized.deckType, 'lenormand');
  assert.equal(sanitized.directionReading, true);
  assert.equal(sanitized.question.length, 1200);
  assert.equal(sanitized.spreadName.length, 120);
  assert.equal(sanitized.additionRule.length, 1200);
  assert.equal(sanitized.interpretation.length, 20000);
  assert.equal(sanitized.personalNotes.length, 5000);

  const nonLenormand = sanitizeReadingPayload({
    uid: 'user-123',
    deckType: 'tarot',
    deckName: 'Tarot Rider-Waite-Smith (78 lá)',
    question: 'Test question',
    spreadName: 'Test spread',
    additionRule: '',
    shuffleMethod: 'arc',
    allowReversed: true,
    directionReading: true,
    positions: [],
    interpretation: '',
    personalNotes: '',
    followUps: [],
  });
  assert.equal('directionReading' in nonLenormand, false);

  const withExtended = sanitizeReadingPayload({
    uid: 'user-123',
    deckType: 'tarot',
    deckName: 'Tarot Rider-Waite-Smith (78 lá)',
    question: 'Test question',
    spreadName: 'Test spread',
    additionRule: '',
    shuffleMethod: 'arc',
    allowReversed: true,
    positions: [],
    interpretation: 'Main interpretation',
    extendedInterpretation: 'x'.repeat(25000),
    extendedSourceTitles: Array.from({ length: 25 }, (_, i) => `Source ${i + 1}`),
    personalNotes: '',
    followUps: [],
  });
  assert.equal(withExtended.extendedInterpretation?.length, 20000);
  assert.equal(withExtended.extendedSourceTitles?.length, 20);
});

test('computeAgeFromBirthDate accurately computes age before and after birthday and rejects invalid dates', () => {
  const refDate = new Date(2026, 5, 15); // 2026-06-15
  assert.equal(computeAgeFromBirthDate('2000-06-15', refDate), 26);
  assert.equal(computeAgeFromBirthDate('2000-06-16', refDate), 25);
  assert.equal(computeAgeFromBirthDate('2000-01-01', refDate), 26);
  assert.equal(computeAgeFromBirthDate('not-a-date', refDate), null);
  assert.equal(computeAgeFromBirthDate('2035-01-01', refDate), null);
});

test('normalizeKnowledgeTags deduplicates valid tags and filterKnowledgeDocsForDeck matches deckType', () => {
  assert.deepEqual(
    normalizeKnowledgeTags(['lenormand', 'invalid_tag', 'tarot', 'lenormand']),
    ['lenormand', 'tarot']
  );
  assert.deepEqual(normalizeKnowledgeTags(['bogus']), ['tarot']);

  const docs = [
    { id: '1', deckTags: ['tarot', 'sakura'] as ('tarot' | 'sakura')[] },
    { id: '2', deckTags: ['lenormand'] as ('lenormand')[] },
    { id: '3', deckTags: ['playing_cards', 'lenormand'] as ('playing_cards' | 'lenormand')[] },
  ];
  assert.deepEqual(
    filterKnowledgeDocsForDeck(docs, 'lenormand').map((d) => d.id),
    ['2', '3']
  );
  assert.deepEqual(
    filterKnowledgeDocsForDeck(docs, 'sakura').map((d) => d.id),
    ['1']
  );
});

test('parseDeckText and parseDeckRows parse optional card imageUrl while preserving plain-text supplemental meanings', () => {
  const txtWithImages = [
    'Tên bộ bài: Bộ Bài Kèm Ảnh',
    'Ánh Bình Minh | Morning Light | Khởi đầu mới | Chậm trễ | Lắng nghe | Sách riêng: Đọc sáng | https://example.com/cards/dawn.jpg',
    'Biển Lặng | Calm Sea | Bình yên | Lo âu | Giữ nhịp | Sách riêng: Lá nước | /src/assets/images/tarot_arcana_emblem_blush_1796580218324.jpg',
    'Ngọn Gió | Wind | Thay đổi nhanh | Bất ổn | Quan sát | Sách riêng: Đọc chung lá Khí',
  ].join('\n');

  const parsedTxt = parseDeckText(txtWithImages);
  assert.equal(parsedTxt.cards.length, 3);
  assert.equal(parsedTxt.cards[0].imageUrl, 'https://example.com/cards/dawn.jpg');
  assert.equal(
    parsedTxt.cards[1].imageUrl,
    '/src/assets/images/tarot_arcana_emblem_blush_1796580218324.jpg'
  );
  assert.equal(parsedTxt.cards[2].imageUrl, undefined);

  const rowsWithHeader = [
    ['Tên Việt', 'Tên Anh', 'Nghĩa Xuôi', 'Nghĩa Ngược', 'Lời Khuyên', 'Bổ Sung', 'Ảnh'],
    ['Mặt Trăng', 'Moon', 'Trực giác', 'Mơ hồ', 'Tin cảm nhận', 'Sách riêng', 'https://example.com/moon.png'],
    ['Mặt Trời', 'Sun', 'Rạng rỡ', 'Kiêu hãnh', 'Chia sẻ', 'Sách riêng: Lửa', ''],
  ];
  const parsedRows = parseDeckRows(rowsWithHeader);
  assert.equal(parsedRows.cards[0].imageUrl, 'https://example.com/moon.png');
  assert.equal(parsedRows.cards[1].imageUrl, undefined);

  // Headerless 4-column table must NOT treat plain text col 4 as imageUrl
  const headerlessFourCols = [
    ['Đất Mẹ', 'Vững vàng', 'Ghi chú bổ sung', 'Không phải link ảnh'],
  ];
  const parsedFour = parseDeckRows(headerlessFourCols);
  assert.equal(parsedFour.cards[0].supplementalMeaning, 'Ghi chú bổ sung');
  assert.equal(parsedFour.cards[0].imageUrl, undefined);
});

test('sanitizeReadingPayload enforces max length on drawn card imageUrl', () => {
  const longImg = `https://example.com/${'x'.repeat(26000)}`;
  const sanitized = sanitizeReadingPayload({
    uid: 'user-123',
    deckType: 'tarot',
    deckName: 'Tarot Rider-Waite-Smith (78 lá)',
    question: 'Câu hỏi kiểm tra ảnh lá bài',
    spreadName: 'Trải 1 lá',
    additionRule: '',
    shuffleMethod: 'rectangle',
    allowReversed: true,
    positions: [
      {
        index: 1,
        title: 'Hiện tại',
        meaning: 'Ý nghĩa vị trí',
        cardId: 'major-0',
        cardNameVi: 'Kẻ Khờ',
        cardNameEn: 'The Fool',
        roman: '0',
        arcana: 'major',
        suit: 'major',
        element: 'Khí',
        imageUrl: longImg,
        isReversed: false,
        isRevealed: true,
      },
    ],
    interpretation: '',
    personalNotes: '',
    followUps: [],
  });

  assert.equal(sanitized.positions[0].imageUrl?.length, 25000);
});


