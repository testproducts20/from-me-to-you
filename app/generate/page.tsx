'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import type { GenerationInput } from '@/lib/types';

// ── Voice-input hook ──────────────────────────────────────────────────────────
function useVoiceInput() {
  const [activeField, setActiveField] = useState<keyof GenerationInput | null>(null);
  const [supported, setSupported] = useState(false);
  const recogRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    setSupported(
      typeof window !== 'undefined' &&
        ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window),
    );
  }, []);

  const toggle = useCallback(
    (
      field: keyof GenerationInput,
      currentValue: string,
      onUpdate: (v: string) => void,
    ) => {
      if (activeField === field) {
        recogRef.current?.stop();
        recogRef.current = null;
        setActiveField(null);
        return;
      }

      recogRef.current?.stop();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const win = window as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const SR: any = win.SpeechRecognition ?? win.webkitSpeechRecognition;
      if (!SR) return;

      const r = new SR();
      r.lang = 'he-IL';
      r.continuous = true;
      r.interimResults = true;

      const base = currentValue;
      let finalAccum = '';

      r.onresult = (e: SpeechRecognitionEvent) => {
        finalAccum = '';
        let interim = '';
        for (let i = 0; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            finalAccum += e.results[i][0].transcript;
          } else {
            interim += e.results[i][0].transcript;
          }
        }
        finalAccum = finalAccum.trim();
        const committed = base + (base && finalAccum ? ' ' : '') + finalAccum;
        onUpdate(committed + (interim ? ' ' + interim.trim() : ''));
      };

      r.onend = () => {
        onUpdate(base + (base && finalAccum ? ' ' : '') + finalAccum);
        setActiveField(null);
        recogRef.current = null;
      };

      r.onerror = () => {
        setActiveField(null);
        recogRef.current = null;
      };

      r.start();
      recogRef.current = r;
      setActiveField(field);
    },
    [activeField],
  );

  return { activeField, supported, toggle };
}

type VoiceHook = ReturnType<typeof useVoiceInput>;
type OptionalKey = 'strengths' | 'improvements' | 'personality' | 'notes';

// ── Mic button (outside parent to avoid remounting on every render) ────────────
function MicBtn({
  field,
  value,
  voice,
  onUpdate,
}: {
  field: OptionalKey;
  value: string;
  voice: VoiceHook;
  onUpdate: (v: string) => void;
}) {
  if (!voice.supported) return null;
  const isActive = voice.activeField === field;
  return (
    <button
      type="button"
      onClick={() => voice.toggle(field, value, onUpdate)}
      title={isActive ? 'עצור הקלטה' : 'הקלטת קול'}
      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm transition-all ${
        isActive
          ? 'bg-red-100 text-red-500 animate-pulse ring-2 ring-red-300'
          : 'bg-gray-100 text-gray-400 hover:bg-pink-100 hover:text-pink-500'
      }`}
    >
      🎤
    </button>
  );
}

// ── Constants ─────────────────────────────────────────────────────────────────
const INITIAL_FORM: GenerationInput = {
  childName: '',
  gender: '',
  strengths: '',
  improvements: '',
  personality: '',
  notes: '',
};

const LENGTH_OPTIONS: { value: GenerationInput['lengthPreference']; label: string }[] = [
  { value: undefined, label: 'לפי הדוגמאות' },
  { value: 'short',   label: 'קצר (~3 שורות)' },
  { value: 'medium',  label: 'בינוני (~5 שורות)' },
  { value: 'long',    label: 'ארוך (~8 שורות)' },
];

const OPTIONAL_FIELDS: {
  key: OptionalKey;
  label: string;
  placeholder: string;
  rows: number;
}[] = [
  {
    key: 'strengths',
    label: 'חוזקות',
    placeholder: 'לדוגמה: יצירתי, אוהב לקרוא, מתמסר לעבודות אמנות...',
    rows: 3,
  },
  {
    key: 'improvements',
    label: 'תחומים לשיפור',
    placeholder: 'לדוגמה: ריכוז במהלך השיעור, הגשת עבודות בזמן...',
    rows: 3,
  },
  {
    key: 'personality',
    label: 'אישיות וסגנון',
    placeholder: 'לדוגמה: מאיר פנים לכולם, אוהב להתבדח, ביישן אך חם...',
    rows: 3,
  },
  {
    key: 'notes',
    label: 'הערות חופשיות',
    placeholder: 'כל מה שרוצה להוסיף...',
    rows: 4,
  },
];

// ── Page ──────────────────────────────────────────────────────────────────────
export default function GeneratePage() {
  const [form, setFormState] = useState<GenerationInput>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  const voice = useVoiceInput();

  function setField(field: keyof GenerationInput, value: string | undefined) {
    setFormState((prev) => ({ ...prev, [field]: value }));
  }

  const isValid = form.childName.trim() !== '' && form.gender !== '';
  const hasContext = !!(
    form.strengths?.trim() ||
    form.improvements?.trim() ||
    form.personality?.trim() ||
    form.notes?.trim()
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || loading) return;

    setLoading(true);
    setError('');
    setResult('');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? 'שגיאה ביצירת הטקסט. נסה שוב.');
        return;
      }

      setResult(data.text);
      setTimeout(() => outputRef.current?.focus(), 50);
    } catch {
      setError('שגיאה בחיבור לשרת. בדוק את החיבור לאינטרנט ונסה שוב.');
    } finally {
      setLoading(false);
    }
  }

  const handleCopy = useCallback(async () => {
    const text = outputRef.current?.innerText ?? result;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [result]);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">יצירת ממני אליך</h2>
        <p className="text-gray-500 text-sm mt-1">
          מלאי את הפרטים על הילד/ה וקבלי טקסט מנוקד מותאם אישית
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ── Required fields ── */}
        <div className="card p-5 space-y-4">
          <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">
            פרטים בסיסיים
          </h3>

          <div>
            <label className="label" htmlFor="childName">
              שם הילד/ה
            </label>
            <input
              id="childName"
              type="text"
              className="input-field"
              placeholder="לדוגמה: נועה, יונתן"
              value={form.childName}
              onChange={(e) => setField('childName', e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div>
            <label className="label">מין</label>
            <div className="flex gap-4">
              {(['בן', 'בת'] as const).map((g) => (
                <label
                  key={g}
                  className={`flex items-center gap-2 cursor-pointer px-4 py-2.5 rounded-lg border transition-colors ${
                    form.gender === g
                      ? 'border-pink-400 bg-pink-50 text-pink-700 font-medium'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={g}
                    checked={form.gender === g}
                    onChange={() => setField('gender', g)}
                    className="sr-only"
                    disabled={loading}
                  />
                  {g}
                </label>
              ))}
            </div>
          </div>

          {/* Length preference */}
          <div>
            <label className="label">
              אורך מבוקש
              <span className="optional-tag">(אופציונלי)</span>
            </label>
            <div className="flex gap-2 flex-wrap">
              {LENGTH_OPTIONS.map(({ value, label }) => (
                <label
                  key={label}
                  className={`flex items-center cursor-pointer px-3 py-2 rounded-lg border text-sm transition-colors ${
                    form.lengthPreference === value
                      ? 'border-pink-400 bg-pink-50 text-pink-700 font-medium'
                      : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                  } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type="radio"
                    name="length"
                    checked={form.lengthPreference === value}
                    onChange={() => setField('lengthPreference', value)}
                    className="sr-only"
                    disabled={loading}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* ── Optional fields with voice input ── */}
        <div className="card p-5 space-y-4">
          <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">
            פרטים נוספים
          </h3>

          {OPTIONAL_FIELDS.map(({ key, label, placeholder, rows }) => (
            <div key={key}>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={key} className="text-sm font-medium text-gray-700">
                  {label}
                  <span className="optional-tag">(אופציונלי)</span>
                </label>
                <MicBtn
                  field={key}
                  value={form[key] ?? ''}
                  voice={voice}
                  onUpdate={(v) => setField(key, v)}
                />
              </div>
              <textarea
                id={key}
                className={`textarea-field transition-shadow ${
                  voice.activeField === key
                    ? 'ring-2 ring-red-200 border-red-300'
                    : ''
                }`}
                placeholder={placeholder}
                value={form[key] ?? ''}
                onChange={(e) => setField(key, e.target.value)}
                disabled={loading}
                rows={rows}
                dir="rtl"
              />
            </div>
          ))}
        </div>

        {/* Insufficient context warning */}
        {isValid && !hasContext && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg text-sm flex gap-2 items-start">
            <span className="mt-0.5 shrink-0">⚠</span>
            <span>
              רק שם ומין סופקו — הטקסט עשוי להיות כללי. הוסיפי חוזקות, אישיות או הערות
              לקבלת תוצאה אישית יותר.
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={!isValid || loading}
          className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base"
        >
          {loading ? (
            <>
              <span className="spinner" />
              יוצר ממני אליך...
            </>
          ) : (
            'צור ממני אליך'
          )}
        </button>
      </form>

      {error && (
        <div className="mt-5 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-700">הטקסט שנוצר</h3>
            <button
              onClick={handleCopy}
              className={`btn-secondary text-sm flex items-center gap-1.5 ${
                copied ? 'border-green-300 text-green-700 bg-green-50' : ''
              }`}
            >
              {copied ? '✓ הועתק!' : 'העתק'}
            </button>
          </div>
          <div
            ref={outputRef}
            contentEditable
            suppressContentEditableWarning
            className="output-box"
            dir="rtl"
            dangerouslySetInnerHTML={{ __html: result }}
          />
          <p className="text-xs text-gray-400 mt-2 text-center">
            ניתן לערוך את הטקסט ישירות בתיבה
          </p>
        </div>
      )}
    </div>
  );
}
