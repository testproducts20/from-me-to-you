import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseServer } from '@/lib/supabase-server';

export const maxDuration = 30;

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';

// Strips non-Hebrew/non-ASCII characters (custom font encoding artifacts),
// then deduplicates sentence-level repetitions caused by PDF paint-order issues.
// Styled Hebrew PDFs often paint the same text dozens of times in non-reading order;
// grouping by a 10-character Hebrew prefix and keeping the longest version per group
// recovers the clean content without needing to know the font mapping.
function cleanExtractedText(raw: string): string {
  // Keep Hebrew block (U+0590–U+05FF), Basic Latin printable, whitespace
  let text = raw.replace(/[^֐-׿ -~\n]/g, ' ');

  // Flatten to a single blob — paint-order PDFs produce non-linear newlines
  text = text.replace(/\s+/g, ' ').trim();

  // Split into sentence-like chunks on sentence-ending punctuation
  const chunks = text
    .split(/(?<=[.!?])\s+/)
    .map((c) => c.trim())
    .filter((c) => (c.match(/[א-ת]/g) ?? []).length >= 8);

  // Group by first-10-Hebrew-character prefix; keep the longest chunk per group.
  // This merges truncated variants (e.g. "בעל ש" and "בעל שפה עשירה") into one entry.
  const groups = new Map<string, string>();
  for (const chunk of chunks) {
    const hebrewKey = (chunk.match(/[א-ת]/g) ?? []).slice(0, 10).join('');
    if (!hebrewKey) continue;
    const existing = groups.get(hebrewKey);
    if (!existing || chunk.length > existing.length) {
      groups.set(hebrewKey, chunk);
    }
  }

  // Final exact dedup
  const seen = new Set<string>();
  const result: string[] = [];
  for (const chunk of groups.values()) {
    if (!seen.has(chunk)) {
      seen.add(chunk);
      result.push(chunk);
    }
  }

  return result.join('\n').trim();
}

export async function GET() {
  const { data, error } = await supabaseServer
    .from('examples')
    .select('id, filename, content, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'שגיאה בטעינת הדוגמאות' }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'לא נבחר קובץ' }, { status: 400 });
    }

    const filename = file.name;
    const ext = filename.split('.').pop()?.toLowerCase();

    if (ext !== 'pdf' && ext !== 'docx') {
      return NextResponse.json(
        { error: 'סוג קובץ לא נתמך. נא להעלות PDF או DOCX בלבד.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let rawContent = '';

    if (ext === 'pdf') {
      const pdfParse = (await import('pdf-parse')).default;
      const parsed = await pdfParse(buffer);
      rawContent = parsed.text;
    } else {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      rawContent = result.value;
    }

    let content = cleanExtractedText(rawContent);

    if (!content) {
      return NextResponse.json(
        { error: 'לא ניתן היה לחלץ טקסט עברי מהקובץ. ייתכן שהקובץ סרוק כתמונה.' },
        { status: 400 }
      );
    }

    // Use Gemini to fix extraction artifacts and recover the teacher's authentic text.
    // PDF paint-order issues leave cut-off words, reversed phrases, and noise even after
    // the regex clean; Gemini reconstructs the readable content while preserving voice.
    try {
      const model = genAI.getGenerativeModel({ model: MODEL });
      const result = await model.generateContent(
        `אתה עוזר בניקוי טקסטים שהופקו אוטומטית מ-PDF של מכתבי "ממני אליך" — מכתבים אישיים שמורה לכיתה א' כותבת לתלמידיה.

הטקסט שלהלן הופק מ-PDF ועלול להכיל שגיאות מיצוי: מילים חתוכות, חזרות, טקסט הפוך, קטעי רעש.

משימתך:
1. זהה ושמור על כל המשפטים הקריאים והשלמים
2. תקן מילים חתוכות לפי הקשר הסמוך
3. הסר חזרות ורעש שאינו חלק מהטקסט המקורי
4. אם יש טקסט הפוך (כתוב בסדר הפוך), תקן אותו
5. שמור בדיוק על סגנון הכתיבה, המילים והביטויים של המורה

החזר רק את הטקסט הנקי, ללא הסברים, ללא כותרות.

הטקסט:
${content}`
      );
      const refined = result.response.text().trim();
      if (refined && (refined.match(/[א-ת]/g) ?? []).length >= 20) {
        content = refined;
      }
    } catch {
      // Fall back to the regex-cleaned content if Gemini is unavailable
    }

    const { data, error } = await supabaseServer
      .from('examples')
      .insert({ filename, content })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: 'שגיאה בשמירת הדוגמה' }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'שגיאה בעיבוד הקובץ' }, { status: 500 });
  }
}
