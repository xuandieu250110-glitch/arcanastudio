import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiErrorMessage(error: unknown, fallbackMessage: string): {
  status: number;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return {
      status: 503,
      message:
        'Hệ thống AI đang có lượng truy cập cao tạm thời. Vui lòng thử bấm lại sau vài giây.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return {
      status: 429,
      message: 'Hệ thống đang chạm giới hạn lượt gọi tạm thời. Vui lòng đợi ít phút rồi thử lại.',
    };
  }
  if (/401|403|API_KEY|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 503,
      message: 'Khóa GEMINI_API_KEY chưa hợp lệ hoặc thiếu quyền truy cập.',
    };
  }
  return {
    status: 500,
    message: fallbackMessage,
  };
}

async function generateTextWithFallback(
  ai: GoogleGenAI,
  params: { prompt: string; systemInstruction: string }
): Promise<string> {
  const attempts: { model: string; useThinking: boolean; timeoutMs: number }[] = [
    { model: 'gemini-4-hydrogen', useThinking: true, timeoutMs: 14000 },
    { model: 'gemini-3.1-flash-lite', useThinking: false, timeoutMs: 18000 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      const requestPromise = ai.models.generateContent({
        model: attempt.model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          ...(attempt.useThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('503 UNAVAILABLE: Upstream timeout')), attempt.timeoutMs)
      );
      const response = await Promise.race([requestPromise, timeoutPromise]);
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err ?? '');
      const isTransient = /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|fetch failed|ECONNRESET|timeout|NOT_FOUND|404/i.test(
        msg
      );
      if (!isTransient) {
        throw err;
      }
    }
  }
  throw lastError ?? new Error('Không nhận được nội dung phản hồi từ mô hình.');
}

type DeckTypeInput =
  | 'tarot'
  | 'lenormand'
  | 'playing_cards'
  | 'sakura'
  | 'custom';

interface InterpretPositionInput {
  index: number;
  title: string;
  meaning: string;
  cardNameVi: string;
  cardNameEn: string;
  element: string;
  groupLabel?: string;
  isReversed: boolean;
  cardMeaning: string;
  directionCue?: string;
  supplementalMeaning?: string;
}

function getDeckSystemGuidance(
  deckType: DeckTypeInput,
  deckName?: string,
  deckRulesSummary?: string,
  directionReading?: boolean
): {
  persona: string;
  methodology: string;
} {
  switch (deckType) {
    case 'lenormand':
      return {
        persona:
          'Bạn là chuyên gia đọc bài Petit Lenormand truyền thống, am hiểu sâu sắc nghệ thuật ghép cặp Danh từ + Tính từ/Động từ, ý nghĩa kết hợp từng cặp lá và chuỗi nhân quả thực tế của 36 lá bài Lenormand.',
        methodology: directionReading
          ? 'QUY TẮC LUẬN BÀI LENORMAND (CÓ ĐỌC THEO HƯỚNG): Không đọc ẩn dụ trừu tượng kiểu Tarot. Đọc trực diện bằng nghĩa chính và nghĩa kết hợp giữa các lá đứng cạnh nhau (lá trước là chủ thể/sự việc, lá sau bổ nghĩa). ĐẶC BIỆT: Áp dụng quy tắc ĐỌC THEO HƯỚNG cho các lá có hướng nhìn/hướng tác động (ví dụ: mặt sáng/tối của Đám Mây, hướng phi Kỵ Sĩ, mũi Lưỡi Hái, hướng nhìn Quý Ông/Quý Cô, mũi Con Tàu, hướng bơi Đàn Cá, lá đứng trước hay sau Quan Tài/Thập Tự Giá) để phân tích xu hướng đang tiến tới hay lùi xa giữa các vị trí.'
          : 'QUY TẮC LUẬN BÀI LENORMAND: Không đọc ẩn dụ tâm lý trừu tượng kiểu Tarot. Đọc trực diện, thực tế theo nghĩa chính và sự kết hợp từng cặp lá đứng cạnh nhau (lá trước là chủ thể/sự việc, lá sau bổ nghĩa hoặc hành động tiếp nối), kết nối thành câu chuyện đời thực cụ thể.',
      };
    case 'playing_cards':
      return {
        persona:
          'Bạn là bậc thầy Cartomancy (bói Bài Tây 52 lá), tinh thông nghĩa chính và quy tắc kết hợp giữa 4 chất Cơ (♥ tình cảm/gia đạo), Rô (♦ tiền bạc/tin lợi), Chuồn (♣ công việc/nỗ lực), Bích (♠ thử thách/lý trí) cùng thứ bậc từ Át đến Già (A, 2–10, J, Q, K).',
        methodology:
          'QUY TẮC LUẬN BÀI TÂY: Kết hợp nghĩa chính của từng lá với mật độ và sự tương tác giữa 4 chất (Cơ/Rô/Chuồn/Bích), cặp đôi cùng bậc (ví dụ hai lá Át, hai lá 9, đôi J/Q/K) và vai trò lá Hoàng gia (J/Q/K đại diện con người/thái độ) để đưa ra dự đoán thực tế, rạch ròi.',
      };
    case 'sakura':
      return {
        persona:
          'Bạn là người am hiểu sâu sắc hệ thống phép thuật Thẻ Bài Clow (Clow Cards) và Thẻ Bài Trong Suốt (Clear Cards) trong thế giới Sakura.',
        methodology:
          'QUY TẮC LUẬN BÀI SAKURA CLOW & CLEAR CARD: Kết hợp bản chất nguyên tố ma pháp, sắc thái Xuôi (đã thuần phục/thuận dòng) với sắc thái Ngược (chưa thu phục trọn vẹn/nghẽn năng lượng) của từng lá và sự chuyển hóa giữa Thẻ Clow với Thẻ Clear.',
      };
    case 'custom':
      return {
        persona: `Bạn là người luận giải bài tâm linh linh hoạt và tôn trọng tuyệt đối hệ thống biểu tượng riêng của bộ bài "${deckName || 'Bộ bài cá nhân'}".`,
        methodology: `QUY TẮC LUẬN BÀI RIÊNG: ${deckRulesSummary || 'Bám sát chính xác tên lá, ý nghĩa gốc và đặc biệt ưu tiên phần Ý nghĩa bổ sung từ sách hướng dẫn riêng của bộ bài này khi tổng hợp câu trả lời.'}`,
      };
    case 'tarot':
    default:
      return {
        persona:
          'Bạn là một Tarot Reader am hiểu sâu sắc hệ thống Rider-Waite-Smith, tâm lý học và ngôn ngữ tiếng Việt tinh tế.',
        methodology:
          'QUY TẮC LUẬN BÀI TAROT: Phân tích tương quan Ẩn Chính (Major Arcana) với Ẩn Phụ (Minor Arcana), cân bằng 4 nguyên tố (Lửa/Gậy, Nước/Cốc, Khí/Kiếm, Đất/Tiền) và sự chuyển biến giữa chiều Xuôi (Upright) – Ngược (Reversed).',
      };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/tarot/interpret', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để luận giải bằng AI.',
        });
        return;
      }

      const {
        deckType = 'tarot',
        deckName = 'Tarot Rider-Waite-Smith (78 lá)',
        deckRulesSummary = '',
        directionReading = false,
        question,
        spreadName,
        additionRule,
        shuffleMethod,
        positions,
      } = req.body as {
        deckType?: DeckTypeInput;
        deckName?: string;
        deckRulesSummary?: string;
        directionReading?: boolean;
        question?: string;
        spreadName?: string;
        additionRule?: string;
        shuffleMethod?: string;
        positions?: InterpretPositionInput[];
      };

      if (!question || !spreadName || !Array.isArray(positions) || positions.length === 0) {
        res.status(400).json({ error: 'Thiếu dữ liệu trải bài để luận giải.' });
        return;
      }

      const methodLabel =
        shuffleMethod === 'three_piles'
          ? 'Chia ba cọc'
          : shuffleMethod === 'rectangle'
            ? 'Dàn chữ nhật'
            : 'Vòng cung';

      const useOrientationText = deckType === 'tarot' || deckType === 'sakura' || deckType === 'custom';

      const cardsSummary = positions
        .map((p) => {
          const orientationLabel = useOrientationText
            ? `, chiều ${p.isReversed ? 'Ngược (Reversed)' : 'Xuôi (Upright)'}`
            : p.isReversed
              ? ', trạng thái Ngược'
              : '';
          const base = `- Vị trí ${p.index} (${p.title} — Ý nghĩa vị trí: ${p.meaning}): ${p.cardNameVi} (${p.cardNameEn})${p.groupLabel ? ` [${p.groupLabel}]` : ''}${orientationLabel}, nguyên tố ${p.element}. Ý nghĩa gốc: ${p.cardMeaning}`;
          const dir =
            deckType === 'lenormand' && directionReading && p.directionCue?.trim()
              ? `\n  -> Chỉ dẫn đọc hướng Lenormand: ${p.directionCue.trim()}`
              : '';
          const supp = p.supplementalMeaning?.trim()
            ? `\n  -> Ý NGHĨA BỔ SUNG TỪ SÁCH HƯỚNG DẪN RIÊNG CỦA BỘ BÀI (Ưu tiên đối chiếu): ${p.supplementalMeaning.trim()}`
            : '';
          return `${base}${dir}${supp}`;
        })
        .join('\n');

      const hasAddition = Boolean(additionRule && additionRule.trim().length > 0);
      const { persona, methodology } = getDeckSystemGuidance(
        deckType,
        deckName,
        deckRulesSummary,
        Boolean(directionReading)
      );

      const prompt = [
        `Bộ bài sử dụng: ${deckName} (Dạng bài: ${deckType})`,
        methodology,
        '',
        `Câu hỏi / bối cảnh của người xem: "${question.trim()}"`,
        `Kiểu trải bài: ${spreadName.trim()} (${positions.length} lá, xào kiểu ${methodLabel})`,
        '',
        'Các lá bài đã bốc:',
        cardsSummary,
        '',
        hasAddition
          ? `Yêu cầu ghép bài nâng cao (Addition) do người dùng tự định nghĩa:\n"${additionRule!.trim()}"`
          : 'Người dùng không nhập quy tắc ghép bài riêng. Hãy tự động phân tích sự liên kết, ghép cặp và tương tác giữa các lá bài đúng theo quy tắc của dạng bài đã chọn.',
        '',
        'Hãy trình bày bài luận giải bằng tiếng Việt rõ ràng, sâu sắc, thực tế, không sáo rỗng, theo cấu trúc sau:',
        '1. **Bức tranh tổng quan**: Năng lượng chủ đạo theo đúng hệ quy tắc của bộ bài đã chọn, liên hệ trực tiếp với câu hỏi.',
        '2. **Giải mã từng vị trí**: Phân tích chi tiết từng lá bài gắn chặt với ý nghĩa vị trí tương ứng (lồng ghép phần Đọc hướng nếu bật và phần Ý nghĩa bổ sung từ sách hướng dẫn riêng nếu lá đó có ghi chú bổ sung).',
        hasAddition
          ? '3. **Ghép bài theo quy tắc riêng (Addition)**: Áp dụng chính xác cách ghép bài mà người dùng đã mô tả để rút ra tầng nghĩa sâu hơn.'
          : '3. **Mạch liên kết & ghép cặp giữa các lá bài**: Phân tích cách các lá bài bổ trợ, ghép cặp hoặc tạo xu hướng tác động lẫn nhau theo đúng hệ thống bài.',
        '4. **Lời khuyên & bước hành động**: Đưa ra 2–3 gợi ý cụ thể, thiết thực cho người hỏi.',
      ].join('\n');

      const text = await generateTextWithFallback(ai, {
        prompt,
        systemInstruction: `${persona} Hãy luận giải khách quan, thấu cảm, tôn trọng quyền tự quyết của người hỏi, không mê tín cực đoan hay phán xét.`,
      });

      res.json({ interpretation: text });
    } catch (error) {
      console.error('Error in /api/tarot/interpret:', error);
      const formatted = formatGeminiErrorMessage(
        error,
        'Lỗi kết nối khi luận giải trải bài.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tarot/followup', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để luận giải bằng AI.',
        });
        return;
      }

      const {
        deckType = 'tarot',
        deckName = 'Tarot Rider-Waite-Smith (78 lá)',
        deckRulesSummary = '',
        directionReading = false,
        question,
        spreadName,
        additionRule,
        positions,
        interpretation,
        followUpQuestion,
        focusCards,
        history,
      } = req.body as {
        deckType?: DeckTypeInput;
        deckName?: string;
        deckRulesSummary?: string;
        directionReading?: boolean;
        question?: string;
        spreadName?: string;
        additionRule?: string;
        positions?: InterpretPositionInput[];
        interpretation?: string;
        followUpQuestion?: string;
        focusCards?: string[];
        history?: { question: string; answer: string }[];
      };

      if (!followUpQuestion || !followUpQuestion.trim() || !Array.isArray(positions)) {
        res.status(400).json({ error: 'Vui lòng nhập câu hỏi tương tác tiếp theo.' });
        return;
      }

      const { persona, methodology } = getDeckSystemGuidance(
        deckType,
        deckName,
        deckRulesSummary,
        Boolean(directionReading)
      );

      const cardsContext = positions
        .map(
          (p) =>
            `[${p.index}. ${p.title}: ${p.cardNameVi} (${p.isReversed ? 'Ngược' : 'Xuôi'})${p.supplementalMeaning ? ` · Bổ sung: ${p.supplementalMeaning}` : ''}]`
        )
        .join(' | ');

      const focusSection =
        Array.isArray(focusCards) && focusCards.length > 0
          ? `Người dùng đang nhấn mạnh/ghép các lá sau để hỏi sâu hơn: ${focusCards.join(', ')}.`
          : '';

      const historySection =
        Array.isArray(history) && history.length > 0
          ? history
              .slice(-5)
              .map((h) => `Hỏi: ${h.question}\nĐáp: ${h.answer}`)
              .join('\n\n')
          : '';

      const prompt = [
        `Bộ bài sử dụng: ${deckName} (${deckType})`,
        methodology,
        `Bối cảnh ban đầu: "${question || ''}"`,
        `Trải bài: ${spreadName || ''} | Các lá: ${cardsContext}`,
        additionRule ? `Quy tắc ghép bài: ${additionRule}` : '',
        interpretation ? `Tóm tắt luận giải trước đó:\n${interpretation.slice(0, 3000)}` : '',
        historySection ? `Trao đổi trước đó:\n${historySection}` : '',
        focusSection,
        `Câu hỏi tương tác mới từ người xem: "${followUpQuestion.trim()}"`,
        '',
        'Hãy trả lời trực diện, mạch lạc, bám sát đúng các lá bài đã bốc (và quy tắc của dạng bài + ý nghĩa bổ sung nếu có) bằng tiếng Việt.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const answer = await generateTextWithFallback(ai, {
        prompt,
        systemInstruction: `${persona} Bạn đang đối thoại 1-1 sau khi trải bài. Trả lời súc tích (150-300 chữ), rõ ràng, có chiều sâu dựa trên các lá bài thực tế trong trải bài.`,
      });

      res.json({ answer });
    } catch (error) {
      console.error('Error in /api/tarot/followup:', error);
      const formatted = formatGeminiErrorMessage(
        error,
        'Lỗi xử lý câu hỏi tương tác.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tarot/interpret-library', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để luận giải bằng AI.',
        });
        return;
      }

      const {
        deckType = 'tarot',
        deckName = 'Tarot Rider-Waite-Smith (78 lá)',
        deckRulesSummary = '',
        directionReading = false,
        question,
        spreadName,
        additionRule,
        positions,
        mainInterpretation,
        libraryDocs,
      } = req.body as {
        deckType?: DeckTypeInput;
        deckName?: string;
        deckRulesSummary?: string;
        directionReading?: boolean;
        question?: string;
        spreadName?: string;
        additionRule?: string;
        positions?: InterpretPositionInput[];
        mainInterpretation?: string;
        libraryDocs?: { title: string; fileName?: string; content: string }[];
      };

      if (
        !question ||
        !spreadName ||
        !Array.isArray(positions) ||
        positions.length === 0 ||
        !Array.isArray(libraryDocs) ||
        libraryDocs.length === 0
      ) {
        res.status(400).json({
          error: 'Vui lòng chọn ít nhất một tài liệu trong Thư viện phù hợp với bộ bài để mở rộng luận giải.',
        });
        return;
      }

      const { persona, methodology } = getDeckSystemGuidance(
        deckType,
        deckName,
        deckRulesSummary,
        Boolean(directionReading)
      );

      const cardsSummary = positions
        .map(
          (p) =>
            `- Vị trí ${p.index} (${p.title} — ${p.meaning}): ${p.cardNameVi} (${p.cardNameEn})${
              p.isReversed ? ' [Ngược]' : ''
            }`
        )
        .join('\n');

      // Cap total library text cleanly for prompt budget (~36,000 chars total across selected files)
      const perDocLimit = Math.max(4000, Math.floor(36000 / Math.min(libraryDocs.length, 6)));
      const docsContext = libraryDocs
        .slice(0, 6)
        .map(
          (doc, idx) =>
            `=== TÀI LIỆU #${idx + 1}: "${doc.title}" (${doc.fileName || 'file'}) ===\n${doc.content
              .trim()
              .slice(0, perDocLimit)}`
        )
        .join('\n\n');

      const prompt = [
        `Bộ bài sử dụng: ${deckName} (Dạng bài: ${deckType})`,
        methodology,
        '',
        `Câu hỏi người xem: "${question.trim()}"`,
        `Kiểu trải bài: ${spreadName.trim()} (${positions.length} lá)`,
        additionRule ? `Quy tắc ghép bài: ${additionRule.trim()}` : '',
        '',
        'Các lá bài đã bốc:',
        cardsSummary,
        '',
        mainInterpretation?.trim()
          ? `Tóm tắt phần luận giải chính vừa thực hiện (tránh lặp lại y nguyên, hãy đào sâu và bổ sung góc nhìn mới từ tài liệu):\n${mainInterpretation
              .trim()
              .slice(0, 2500)}`
          : '',
        '',
        'KHO TÀI LIỆU KIẾN THỨC NGƯỜI DÙNG ĐÃ TẢI LÊN (Ưu tiên đối chiếu trực tiếp):',
        docsContext,
        '',
        'YÊU CẦU LUẬN GIẢI MỞ RỘNG DỰA TRÊN THƯ VIỆN:',
        '1. **Đối chiếu trực tiếp từ tài liệu đã tải lên**: Trích xuất các khái niệm, quy tắc ghép bài, tầng nghĩa đặc biệt hoặc góc nhìn chuyên sâu từ các tài liệu trên áp dụng vào đúng các lá bài đã bốc (ghi rõ tên tài liệu nguồn trong ngoặc đơn).',
        '2. **Điểm bổ sung & sắc thái ẩn chưa có trong luận giải phổ thông**: Làm rõ những chi tiết tinh tế, cảnh báo hoặc liên kết giữa các lá dựa theo trường phái trong tài liệu.',
        '3. **Tổng kết mở rộng cho câu hỏi**: Chốt lại thông điệp nâng cao thiết thực nhất cho người xem.',
      ]
        .filter(Boolean)
        .join('\n');

      const extendedInterpretation = await generateTextWithFallback(ai, {
        prompt,
        systemInstruction: `${persona} Nhiệm vụ hiện tại là viết phần LUẬN GIẢI MỞ RỘNG (chiều sâu bổ sung) dựa chặt chẽ vào các tài liệu kiến thức do chính người dùng tải lên Thư viện. Luôn ghi rõ trích dẫn từ tên tài liệu nào.`,
      });

      res.json({
        extendedInterpretation,
        usedTitles: libraryDocs.slice(0, 6).map((d) => d.title),
      });
    } catch (error) {
      console.error('Error in /api/tarot/interpret-library:', error);
      const formatted = formatGeminiErrorMessage(
        error,
        'Lỗi kết nối khi mở rộng luận giải theo thư viện.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Arcana Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
