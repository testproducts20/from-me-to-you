import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseServer } from '@/lib/supabase-server';
import type { GenerationInput } from '@/lib/types';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';

function buildGenerationPrompt(input: GenerationInput, examples: { content: string }[]): string {
  const examplesBlock = examples.length > 0
    ? examples
        .map((ex, i) => `[דוגמה ${i + 1}]:\n${ex.content}`)
        .join('\n\n')
    : 'אין דוגמאות זמינות — כתוב בסגנון חם, אישי ומעודד המתאים לכיתה א\'.';

  const lines: string[] = [
    `שם: ${input.childName}`,
    `מין: ${input.gender}`,
  ];
  if (input.strengths?.trim())    lines.push(`חוזקות: ${input.strengths.trim()}`);
  if (input.improvements?.trim()) lines.push(`תחומים לשיפור: ${input.improvements.trim()}`);
  if (input.personality?.trim())  lines.push(`אישיות וסגנון: ${input.personality.trim()}`);
  if (input.notes?.trim())        lines.push(`הערות נוספות: ${input.notes.trim()}`);

  const lengthMap = {
    short:  'קצר — כ-3 שורות בלבד',
    medium: 'בינוני — כ-5 שורות',
    long:   'ארוך — כ-8 שורות',
  };
  const lengthInstruction = input.lengthPreference
    ? `- אורך הטקסט: ${lengthMap[input.lengthPreference]}`
    : '- אורך הטקסט: התאם לפי אורך הדוגמאות שסופקו';

  return `אתה עוזר למורה לכיתה א' לכתוב טקסטים אישיים מסוג "ממני אליך" לתעודות סוף מחצית.

להלן דוגמאות מסגנון הכתיבה של המורה:
${examplesBlock}

כעת כתוב ממני אליך חדש עבור התלמיד/ה הבא/ה:
${lines.join('\n')}

הנחיות חשובות:
- שמור בדיוק על סגנון הכתיבה של המורה כפי שמופיע בדוגמאות
- כתוב רק על מידע שסופק — אל תמציא פרטים שלא צוינו
- אם לא סופקו תחומים לשיפור, אל תזכיר תחומים לשיפור בכלל
- כתוב בעברית בלבד, ללא ניקוד
- פנייה ישירה לילד/ה בהתאם למין
${lengthInstruction}
- החזר את הטקסט בלבד, ללא כותרות או הסברים`;
}

function buildNikudPrompt(text: string): string {
  return `אתה מומחה בדקדוק עברי. משימתך להוסיף ניקוד מלא לטקסט שיינתן לך.

דוגמה לפלט הצפוי:
קלט:  "ילד יקר, היית שמח ויצירתי השנה"
פלט:  "יֶלֶד יָקָר, הָיִיתָ שָׂמֵחַ וְיוֹצֵר הַשָּׁנָה"

כללים מחייבים:
1. הוסף ניקוד לכל אות שניתן לנקד — פַּתַּח, קָמַץ, חִירִיק, צֵרֵי, סֶגּוֹל, שׁוּרוּק, קִיבּוּץ, שְׁוָא, דָּגֵשׁ וכד'
2. אל תשנה שום מילה, סימן פיסוק, רווח, שורה חדשה, או מבנה משפט
3. החזר אך ורק את הטקסט עם הניקוד — ללא כותרת, ללא הסבר, ללא מרכאות, ללא שום דבר נוסף

הטקסט לניקוד:
${text}`;
}

// Hebrew vowel diacritics U+05B0–U+05C7
function hasNikud(text: string): boolean {
  return /[ְ-ׇ]/.test(text);
}

export async function POST(req: NextRequest) {
  try {
    const input: GenerationInput = await req.json();

    if (!input.childName?.trim() || !input.gender) {
      return NextResponse.json(
        { error: 'שם הילד/ה ומין הם שדות חובה' },
        { status: 400 }
      );
    }

    // Fetch style examples from Supabase
    const { data: examples, error: examplesError } = await supabaseServer
      .from('examples')
      .select('content')
      .order('created_at', { ascending: false })
      .limit(5);

    if (examplesError) {
      console.error('Supabase examples fetch error:', examplesError);
    }

    const model = genAI.getGenerativeModel({ model: MODEL });

    // Call 1: Generate the text
    const generationPrompt = buildGenerationPrompt(input, examples ?? []);
    const generationResult = await model.generateContent(generationPrompt);
    const rawText = generationResult.response.text().trim();

    if (!rawText) {
      return NextResponse.json(
        { error: 'Gemini לא החזיר טקסט. נסה שוב.' },
        { status: 502 }
      );
    }

    // Call 2: Add nikud. Retry up to 3 times using rawText each attempt.
    let finalText = rawText;
    for (let attempt = 0; attempt < 3; attempt++) {
      const nikudResult = await model.generateContent(buildNikudPrompt(rawText));
      const candidate = nikudResult.response.text().trim();
      if (candidate && hasNikud(candidate)) {
        finalText = candidate;
        break;
      }
    }

    // Save to Supabase
    const { data: savedGeneration, error: saveError } = await supabaseServer
      .from('generations')
      .insert({
        child_name: input.childName.trim(),
        gender: input.gender,
        input_data: input,
        generated_text: finalText,
      })
      .select()
      .single();

    if (saveError) {
      console.error('Supabase save error:', saveError);
      return NextResponse.json({ text: finalText, id: null });
    }

    return NextResponse.json({ text: finalText, id: savedGeneration.id });
  } catch (err) {
    console.error('Generate error:', err);
    return NextResponse.json(
      { error: 'שגיאה ביצירת הטקסט. בדוק את חיבור האינטרנט ומפתח ה-API ונסה שוב.' },
      { status: 500 }
    );
  }
}
