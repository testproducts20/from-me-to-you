'use client';

import { useState, useRef, useCallback } from 'react';
import type { GenerationInput } from '@/lib/types';

const INITIAL_FORM: GenerationInput = {
  childName: '',
  gender: '',
  strengths: '',
  improvements: '',
  personality: '',
  notes: '',
};

export default function GeneratePage() {
  const [form, setForm] = useState<GenerationInput>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  function setField(field: keyof GenerationInput, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  const isValid = form.childName.trim() !== '' && form.gender !== '';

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
      // fallback for older browsers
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
        {/* Required fields */}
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
        </div>

        {/* Optional fields */}
        <div className="card p-5 space-y-4">
          <h3 className="font-semibold text-gray-700 text-sm uppercase tracking-wide">
            פרטים נוספים
          </h3>

          <div>
            <label className="label" htmlFor="strengths">
              חוזקות
              <span className="optional-tag">(אופציונלי)</span>
            </label>
            <textarea
              id="strengths"
              className="textarea-field"
              placeholder="לדוגמה: יצירתי, אוהב לקרוא, מתמסר לעבודות אמנות..."
              value={form.strengths}
              onChange={(e) => setField('strengths', e.target.value)}
              disabled={loading}
              rows={3}
            />
          </div>

          <div>
            <label className="label" htmlFor="improvements">
              תחומים לשיפור
              <span className="optional-tag">(אופציונלי)</span>
            </label>
            <textarea
              id="improvements"
              className="textarea-field"
              placeholder="לדוגמה: ריכוז במהלך השיעור, הגשת עבודות בזמן..."
              value={form.improvements}
              onChange={(e) => setField('improvements', e.target.value)}
              disabled={loading}
              rows={3}
            />
          </div>

          <div>
            <label className="label" htmlFor="personality">
              אישיות וסגנון
              <span className="optional-tag">(אופציונלי)</span>
            </label>
            <textarea
              id="personality"
              className="textarea-field"
              placeholder="לדוגמה: מאיר פנים לכולם, אוהב להתבדח, ביישן אך חם..."
              value={form.personality}
              onChange={(e) => setField('personality', e.target.value)}
              disabled={loading}
              rows={3}
            />
          </div>

          <div>
            <label className="label" htmlFor="notes">
              הערות חופשיות
              <span className="optional-tag">(אופציונלי)</span>
            </label>
            <textarea
              id="notes"
              className="textarea-field"
              placeholder="כל מה שרוצה להוסיף..."
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              disabled={loading}
              rows={4}
            />
          </div>
        </div>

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
