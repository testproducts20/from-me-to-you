import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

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

    const content = cleanExtractedText(rawContent);

    if (!content) {
      return NextResponse.json(
        { error: 'לא ניתן היה לחלץ טקסט עברי מהקובץ. ייתכן שהקובץ סרוק כתמונה.' },
        { status: 400 }
      );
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
