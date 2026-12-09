import { BLUEPRINT_LIMITS, type TarotCardData } from '../types/tarot';

export interface ParsedSpreadResult {
  spreadName: string;
  additionRule: string;
  positions: { index: number; title: string; meaning: string }[];
}

export interface ParsedCustomDeckResult {
  name: string;
  description: string;
  rulesSummary: string;
  cards: TarotCardData[];
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === '|' || delimiter === '\t' || delimiter === ';') {
    return line.split(delimiter).map((s) => s.trim());
  }
  // Simple CSV aware of double quotes
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(line: string): string | null {
  if (line.includes('|')) return '|';
  if (line.includes('\t')) return '\t';
  if (line.includes(';')) return ';';
  if (line.includes(',')) return ',';
  return null;
}

function cleanPositionPrefix(text: string): string {
  return text
    .replace(/^(vị trí|vi tri|lá|la|position|card|slot)?\s*#?\d+\s*[.):-]?\s*/i, '')
    .trim();
}

export function parseSpreadText(rawText: string): ParsedSpreadResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let spreadName = '';
  let additionRule = '';
  const positions: { index: number; title: string; meaning: string }[] = [];

  for (const line of lines) {
    // Skip pure markdown / guide comment lines
    if (line.startsWith('#') && !/^#\d+/.test(line)) {
      const heading = line.replace(/^#+\s*/, '').trim();
      if (!spreadName && heading.length > 0 && heading.length <= 100 && !/mẫu|hướng dẫn/i.test(heading)) {
        spreadName = heading;
      }
      continue;
    }

    const nameMatch = line.match(/^(tên trải bài|ten trai bai|spread name|tên mẫu|ten mau)\s*[:|-]\s*(.+)$/i);
    if (nameMatch) {
      spreadName = nameMatch[2].trim();
      continue;
    }

    const addMatch = line.match(/^(cách ghép bài|cach ghep bai|ghép bài|ghep bai|addition|quy tắc ghép)\s*[:|-]\s*(.+)$/i);
    if (addMatch) {
      additionRule = addMatch[2].trim();
      continue;
    }

    // Skip CSV/table header rows
    if (/^(stt|số|index|vị trí|vi tri)\s*[|,\t;]/i.test(line) && /(tên|title|ý nghĩa|meaning)/i.test(line)) {
      continue;
    }

    const delim = detectDelimiter(line);
    if (delim) {
      const cols = splitDelimitedLine(line, delim).filter((c) => c.length > 0);
      if (cols.length >= 2) {
        const firstIsIndex = /^(vị trí\s*)?#?\d+$/i.test(cols[0]);
        const titleRaw = firstIsIndex ? cols[1] : cols[0];
        const meaningRaw = firstIsIndex
          ? cols.slice(2).join(' - ') || cols[1]
          : cols.slice(1).join(' - ');
        const title = cleanPositionPrefix(titleRaw) || titleRaw;
        if (title) {
          positions.push({
            index: positions.length + 1,
            title: title.slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN),
            meaning: (meaningRaw || title).slice(0, BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN),
          });
        }
        continue;
      }
    }

    // Pattern like "1. Tâm thế: Cảm xúc hiện tại" or "Vị trí 1 - Tâm thế: Ý nghĩa" or "Tâm thế - Ý nghĩa"
    const numberedColon = line.match(/^(?:vị trí\s*|vi tri\s*|lá\s*|#)?\d+\s*[.):-]?\s*(.+)$/i);
    const body = numberedColon ? numberedColon[1].trim() : line;
    const splitMatch = body.match(/^([^:—\-–]+?)\s*[:—\-–]\s*(.+)$/);
    if (splitMatch) {
      const title = splitMatch[1].trim();
      const meaning = splitMatch[2].trim();
      if (title && meaning) {
        positions.push({
          index: positions.length + 1,
          title: title.slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN),
          meaning: meaning.slice(0, BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN),
        });
      }
    }
  }

  return {
    spreadName: (spreadName || 'Trải bài nhập từ file').slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN),
    additionRule: additionRule.slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
    positions: positions.slice(0, BLUEPRINT_LIMITS.MAX_POSITIONS),
  };
}

export function parseSpreadRows(rows: unknown[][]): ParsedSpreadResult {
  let spreadName = '';
  let additionRule = '';
  const positions: { index: number; title: string; meaning: string }[] = [];

  for (const rawRow of rows) {
    const cells = rawRow.map((cell) => String(cell ?? '').trim());
    const nonEmpty = cells.filter(Boolean);
    if (nonEmpty.length === 0) continue;

    const first = cells[0] || '';
    const second = cells[1] || '';

    if (/^(tên trải bài|ten trai bai|spread name)/i.test(first) && second) {
      spreadName = second;
      continue;
    }
    if (/^(cách ghép bài|ghép bài|addition|quy tắc ghép)/i.test(first) && second) {
      additionRule = second;
      continue;
    }

    // Header row skip
    if (
      /^(stt|số|index|vị trí|position|tên vị trí|title)/i.test(first) &&
      nonEmpty.some((c) => /(ý nghĩa|meaning|mô tả|description|tên|title)/i.test(c))
    ) {
      continue;
    }

    const firstIsNum = /^(vị trí\s*)?#?\d+$/i.test(first);
    const title = firstIsNum ? second : first;
    const meaning = firstIsNum ? cells[2] || second : second || cells[2] || '';

    if (title) {
      positions.push({
        index: positions.length + 1,
        title: cleanPositionPrefix(title).slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN) || title.slice(0, BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN),
        meaning: (meaning || title).slice(0, BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN),
      });
    }
  }

  return {
    spreadName: (spreadName || 'Trải bài nhập từ Excel').slice(0, BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN),
    additionRule: additionRule.slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
    positions: positions.slice(0, BLUEPRINT_LIMITS.MAX_POSITIONS),
  };
}

function makeDeckCard(
  idx: number,
  nameVi: string,
  nameEn: string,
  meaningUpright: string,
  supplementalMeaning: string,
  meaningReversed: string,
  advice: string,
  element: string,
  imageUrl = ''
): TarotCardData {
  const cleanName = nameVi.trim() || `Lá bài ${idx + 1}`;
  const cleanMeaning =
    meaningUpright.trim() || 'Ý nghĩa được đọc theo trực giác và bối cảnh câu hỏi của bạn.';
  const cleanImg = imageUrl.trim().slice(0, BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN);
  return {
    id: `custom-card-${idx + 1}`,
    number: idx + 1,
    roman: String(idx + 1).padStart(2, '0'),
    nameVi: cleanName.slice(0, 100),
    nameEn: (nameEn.trim() || cleanName).slice(0, 100),
    arcana: 'major',
    suit: 'major',
    element: element.trim() || 'Tinh thần',
    groupLabel: 'Bộ bài tự nhập',
    keywordsUpright: [cleanName.slice(0, 40)],
    keywordsReversed: ['Chiều ngược', 'Cần lưu ý'],
    meaningUpright: cleanMeaning.slice(0, 1200),
    meaningReversed: (meaningReversed.trim() || `Ở chiều nghịch: ${cleanMeaning}`).slice(0, 1200),
    advice: (advice.trim() || 'Chiêm nghiệm thông điệp lá bài trong bối cảnh câu hỏi hiện tại.').slice(0, 500),
    supplementalMeaning: supplementalMeaning.trim().slice(0, BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN),
    ...(cleanImg ? { imageUrl: cleanImg } : {}),
  };
}

export function parseDeckText(rawText: string, defaultName = 'Bộ bài tự nhập'): ParsedCustomDeckResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let deckName = '';
  let description = '';
  let rulesSummary = '';
  const cards: TarotCardData[] = [];

  for (const line of lines) {
    if (line.startsWith('#') && !/^#\d+/.test(line)) {
      const heading = line.replace(/^#+\s*/, '').trim();
      if (!deckName && heading.length > 0 && !/mẫu|hướng dẫn/i.test(heading)) {
        deckName = heading;
      }
      continue;
    }

    const nameMatch = line.match(/^(tên bộ bài|ten bo bai|deck name)\s*[:|-]\s*(.+)$/i);
    if (nameMatch) {
      deckName = nameMatch[2].trim();
      continue;
    }

    const descMatch = line.match(/^(mô tả|mo ta|description)\s*[:|-]\s*(.+)$/i);
    if (descMatch) {
      description = descMatch[2].trim();
      continue;
    }

    const ruleMatch = line.match(/^(quy tắc|quy tac|luật bài|luat bai|rules?)\s*[:|-]\s*(.+)$/i);
    if (ruleMatch) {
      rulesSummary = ruleMatch[2].trim();
      continue;
    }

    if (/^(stt|số|index|tên lá|ten la|card name)/i.test(line) && /(ý nghĩa|meaning)/i.test(line)) {
      continue;
    }

    const delim = detectDelimiter(line);
    if (delim) {
      const cols = splitDelimitedLine(line, delim);
      if (cols.length >= 2) {
        const firstIsIndex = /^#?\d+$/.test(cols[0]);
        const offset = firstIsIndex ? 1 : 0;
        const nameVi = cleanPositionPrefix(cols[offset] || '');
        if (!nameVi) continue;

        // Column conventions:
        // 2 fields: Name | Meaning
        // 3 fields: Name | Meaning | Supplemental
        // 4+ fields: Name | English/Subname | Meaning | Supplemental | Reversed | Advice
        let nameEn = '';
        let meaning = '';
        let supplemental = '';
        let reversed = '';
        let advice = '';
        let imageUrl = '';

        const remaining = cols.slice(offset);
        const lastCol = remaining[remaining.length - 1] || '';
        const hasTrailingImage = /^(https?:\/\/|\/assets\/|\/src\/assets\/|data:image\/)/i.test(lastCol);
        const textCols = hasTrailingImage && remaining.length >= 3
          ? ((imageUrl = lastCol), remaining.slice(0, -1))
          : remaining;

        if (textCols.length === 2) {
          meaning = textCols[1];
        } else if (textCols.length === 3) {
          meaning = textCols[1];
          supplemental = textCols[2];
        } else {
          nameEn = textCols[1] || '';
          meaning = textCols[2] || '';
          supplemental = textCols[3] || '';
          reversed = textCols[4] || '';
          advice = textCols[5] || '';
        }

        cards.push(
          makeDeckCard(cards.length, nameVi, nameEn, meaning, supplemental, reversed, advice, '', imageUrl)
        );
        continue;
      }
    }

    // Fallback for plain text / PDF / Word paragraphs like "1. Tên lá: Ý nghĩa..." or "Tên lá - Ý nghĩa..."
    const stripped = line.replace(/^(?:lá\s*|#)?\d+\s*[.):-]?\s*/i, '').trim();
    const pairMatch = stripped.match(/^([^:—\-–]{2,70})\s*[:—\-–]\s*(.+)$/);
    if (pairMatch) {
      const nameVi = pairMatch[1].trim();
      const rest = pairMatch[2].trim();
      const [mainPart, suppPart] = rest.split(/\[bổ sung:\s*/i);
      const supplemental = suppPart ? suppPart.replace(/\]$/, '').trim() : '';
      cards.push(
        makeDeckCard(cards.length, nameVi, '', mainPart.trim(), supplemental, '', '', '')
      );
    }
  }

  return {
    name: (deckName || defaultName).slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN),
    description: (description || 'Bộ bài tâm linh được nhập từ tài liệu cá nhân.').slice(
      0,
      BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN
    ),
    rulesSummary: (
      rulesSummary ||
      'Luận giải dựa trên tên lá bài, ý nghĩa gốc và phần ý nghĩa bổ sung từ sách hướng dẫn của bộ bài.'
    ).slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
    cards: cards.slice(0, BLUEPRINT_LIMITS.MAX_CUSTOM_DECK_CARDS),
  };
}

export function parseDeckRows(
  rows: unknown[][],
  defaultName = 'Bộ bài nhập từ Excel'
): ParsedCustomDeckResult {
  let deckName = '';
  let description = '';
  let rulesSummary = '';
  const cards: TarotCardData[] = [];

  // Detect column header mapping if present
  let colName = -1;
  let colNameEn = -1;
  let colMeaning = -1;
  let colSupp = -1;
  let colReversed = -1;
  let colAdvice = -1;
  let colElement = -1;
  let colImage = -1;

  for (const rawRow of rows) {
    const cells = rawRow.map((c) => String(c ?? '').trim());
    const nonEmpty = cells.filter(Boolean);
    if (nonEmpty.length === 0) continue;

    const first = cells[0] || '';
    const second = cells[1] || '';

    if (/^(tên bộ bài|ten bo bai|deck name)/i.test(first) && second) {
      deckName = second;
      continue;
    }
    if (/^(mô tả|mo ta|description)/i.test(first) && second) {
      description = second;
      continue;
    }
    if (/^(quy tắc|quy tac|luật|rules?)/i.test(first) && second) {
      rulesSummary = second;
      continue;
    }

    if (
      cells.some((c) => /(tên lá|ten la|card name|tên thẻ|tên việt|ten viet)/i.test(c)) &&
      cells.some((c) => /(ý nghĩa|y nghia|nghĩa xuôi|nghia xuoi|nghĩa chính|nghia chinh|meaning)/i.test(c))
    ) {
      cells.forEach((header, idx) => {
        const h = header.toLowerCase();
        if (/tên lá|ten la|card name|tên thẻ|tên việt|ten viet/.test(h)) colName = idx;
        else if (/tiếng anh|english|tên phụ|tên anh|ten anh/.test(h)) colNameEn = idx;
        else if (/bổ sung|bo sung|sách hướng dẫn|supplement/.test(h)) colSupp = idx;
        else if (/ngược|nguoc|reversed/.test(h)) colReversed = idx;
        else if (/lời khuyên|loi khuyen|advice/.test(h)) colAdvice = idx;
        else if (/nguyên tố|nguyen to|element/.test(h)) colElement = idx;
        else if (/ảnh|image|hình|hinh|photo|url/.test(h)) colImage = idx;
        else if (/ý nghĩa|y nghia|nghĩa xuôi|nghia xuoi|nghĩa chính|nghia chinh|meaning/.test(h)) colMeaning = idx;
      });
      continue;
    }

    if (colName >= 0 && colMeaning >= 0) {
      const nameVi = cells[colName] || '';
      if (!nameVi) continue;
      cards.push(
        makeDeckCard(
          cards.length,
          nameVi,
          colNameEn >= 0 ? cells[colNameEn] || '' : '',
          cells[colMeaning] || '',
          colSupp >= 0 ? cells[colSupp] || '' : '',
          colReversed >= 0 ? cells[colReversed] || '' : '',
          colAdvice >= 0 ? cells[colAdvice] || '' : '',
          colElement >= 0 ? cells[colElement] || '' : '',
          colImage >= 0 ? cells[colImage] || '' : ''
        )
      );
      continue;
    }

    const firstIsNum = /^#?\d+$/.test(first);
    const offset = firstIsNum ? 1 : 0;
    const nameVi = cells[offset] || '';
    if (!nameVi) continue;
    const meaning = cells[offset + 1] || '';
    const supp = cells[offset + 2] || '';
    const rawCol4 = cells[offset + 3] || '';
    const maybeImg = /^(https?:\/\/|\/assets\/|\/src\/assets\/|data:image\/)/i.test(rawCol4)
      ? rawCol4
      : '';
    cards.push(makeDeckCard(cards.length, nameVi, '', meaning, supp, '', '', '', maybeImg));
  }

  return {
    name: (deckName || defaultName).slice(0, BLUEPRINT_LIMITS.MAX_DECK_NAME_LEN),
    description: (description || 'Bộ bài tâm linh được nhập từ file bảng tính.').slice(
      0,
      BLUEPRINT_LIMITS.MAX_SPREAD_DESC_LEN
    ),
    rulesSummary: (
      rulesSummary ||
      'Luận giải dựa trên tên lá bài, ý nghĩa gốc và phần ý nghĩa bổ sung từ sách hướng dẫn của bộ bài.'
    ).slice(0, BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN),
    cards: cards.slice(0, BLUEPRINT_LIMITS.MAX_CUSTOM_DECK_CARDS),
  };
}

// ============================================================================
// SAMPLE TEMPLATE GENERATORS (TXT, EXCEL ROWS, WORD DOCX)
// ============================================================================

export function getSampleSpreadLines(): string[] {
  return [
    'Tên trải bài: Gương Soi Ngã Rẽ 4 Lá',
    'Ghép bài: Đối chiếu lá 1 (Cốt lõi) với lá 3 (Hướng đi mới), dùng lá 2 kiểm tra rào cản tâm lý và chốt hành động ở lá 4.',
    '1 | Bản chất hiện tại | Điều cốt lõi thực sự đang diễn ra trong vấn đề này',
    '2 | Nút thắt nội tâm | Nỗi sợ hoặc thói quen cũ đang kìm giữ bước tiến của bạn',
    '3 | Cánh cửa cơ hội | Hướng phát triển mới mẻ đang mở ra nếu bạn dám thay đổi',
    '4 | Lời khuyên thực tế | Hành động cụ thể cần làm ngay trong 7 ngày tới',
  ];
}

export function getSampleSpreadTxt(): string {
  return [
    '# MẪU FILE IMPORT KIỂU TRẢI BÀI (.TXT)',
    '# Định dạng gợi ý: STT | Tên vị trí | Ý nghĩa vị trí (tối đa 12 vị trí)',
    ...getSampleSpreadLines(),
  ].join('\n');
}

export function getSampleSpreadExcelRows(): string[][] {
  return [
    ['Tên trải bài', 'Gương Soi Ngã Rẽ 4 Lá', ''],
    [
      'Ghép bài',
      'Đối chiếu lá 1 (Cốt lõi) với lá 3 (Hướng đi mới), chốt hành động ở lá 4.',
      '',
    ],
    ['STT', 'Tên vị trí', 'Ý nghĩa vị trí'],
    ['1', 'Bản chất hiện tại', 'Điều cốt lõi thực sự đang diễn ra trong vấn đề này'],
    ['2', 'Nút thắt nội tâm', 'Nỗi sợ hoặc thói quen cũ đang kìm giữ bước tiến'],
    ['3', 'Cánh cửa cơ hội', 'Hướng phát triển mới đang mở ra nếu bạn thay đổi'],
    ['4', 'Lời khuyên thực tế', 'Hành động cụ thể cần làm ngay trong 7 ngày tới'],
  ];
}

export function getSampleDeckLines(): string[] {
  return [
    'Tên bộ bài: Bộ Bài Trực Giác Ánh Trăng',
    'Mô tả: Bộ bài cá nhân gồm các biểu tượng thiên nhiên và thông điệp sách hướng dẫn riêng.',
    'Quy tắc: Luận theo năng lượng tổng thể kết hợp sát với phần ý nghĩa bổ sung từ sách hướng dẫn của bộ bài.',
    '1 | Trăng Non | Fresh Start | Khởi đầu tinh khôi, thích hợp gieo ý định mới. | Sách riêng: Nếu xuất hiện cùng lá Nước, tin vui đến trong vòng 3 ngày.',
    '2 | Đồi Gió | Windswept Hill | Cần thoáng đạt tư duy và thay đổi góc nhìn cũ. | Sách riêng: Nhắc nhở rời khỏi môi trường ngột ngạt tạm thời.',
    '3 | Đèn Lồng | Quiet Lantern | Soi sáng bước chân ngắn trước mắt thay vì lo chuyện quá xa. | Sách riêng: Có người dẫn đường thầm lặng hỗ trợ.',
    '4 | Suối Nguồn | Clear Spring | Dòng chảy cảm xúc được thanh lọc, sẵn sàng đón kết nối chân thành. | Sách riêng: Chú trọng chữa lành chuyện gia đình.',
  ];
}

export function getSampleDeckTxt(): string {
  return [
    '# MẪU FILE IMPORT BỘ BÀI TÂM LINH (.TXT)',
    '# Định dạng: STT | Tên lá (VN) | Tên phụ/EN | Ý nghĩa gốc | Ý nghĩa bổ sung (tuỳ chọn)',
    ...getSampleDeckLines(),
  ].join('\n');
}

export function getSampleDeckExcelRows(): string[][] {
  return [
    ['Tên bộ bài', 'Bộ Bài Trực Giác Ánh Trăng', '', '', ''],
    [
      'Mô tả',
      'Bộ bài cá nhân gồm các biểu tượng thiên nhiên và thông điệp sách hướng dẫn riêng.',
      '',
      '',
      '',
    ],
    [
      'Quy tắc',
      'Luận theo thông điệp tổng thể kết hợp sát với phần ý nghĩa bổ sung.',
      '',
      '',
      '',
    ],
    ['STT', 'Tên lá', 'Tên tiếng Anh', 'Ý nghĩa', 'Ý nghĩa bổ sung'],
    [
      '1',
      'Trăng Non',
      'Fresh Start',
      'Khởi đầu tinh khôi, thích hợp gieo ý định mới.',
      'Nếu xuất hiện cùng lá Nước, tin vui đến trong 3 ngày.',
    ],
    [
      '2',
      'Đồi Gió',
      'Windswept Hill',
      'Cần thoáng đạt tư duy và thay đổi góc nhìn cũ.',
      'Nhắc nhở rời khỏi môi trường ngột ngạt tạm thời.',
    ],
    [
      '3',
      'Đèn Lồng',
      'Quiet Lantern',
      'Soi sáng bước chân ngắn trước mắt thay vì lo quá xa.',
      'Có người dẫn đường thầm lặng hỗ trợ.',
    ],
    [
      '4',
      'Suối Nguồn',
      'Clear Spring',
      'Dòng chảy cảm xúc được thanh lọc và chữa lành.',
      'Chú trọng hàn gắn chuyện gia đình.',
    ],
  ];
}

// Minimal valid STORE-mode ZIP builder for .docx Word documents (zero external runtime deps)
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoreZip(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLen);
  let ptr = 0;
  for (const chunk of [...localChunks, ...centralChunks, eocd]) {
    output.set(chunk, ptr);
    ptr += chunk.length;
  }
  return output;
}

export function createSimpleDocxBytes(paragraphs: string[]): Uint8Array {
  const encoder = new TextEncoder();
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;

  const bodyXml = paragraphs
    .map(
      (line) =>
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
    )
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}<w:sectPr/></w:body>
</w:document>`;

  return createStoreZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rels) },
    { name: 'word/_rels/document.xml.rels', data: encoder.encode(docRels) },
    { name: 'word/document.xml', data: encoder.encode(documentXml) },
  ]);
}
