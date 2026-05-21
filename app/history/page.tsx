'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Generation } from '@/lib/types';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Modal({
  generation,
  onClose,
}: {
  generation: Generation;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  const handleCopy = useCallback(async () => {
    const text = outputRef.current?.innerText ?? generation.generated_text;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [generation.generated_text]);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-800 text-lg">
              {generation.child_name}
            </h3>
            <p className="text-sm text-gray-500">
              {generation.gender} · {formatDate(generation.created_at)}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className={`btn-secondary text-sm flex items-center gap-1.5 ${
                copied ? 'border-green-300 text-green-700 bg-green-50' : ''
              }`}
            >
              {copied ? '✓ הועתק!' : 'העתק'}
            </button>
            <button
              onClick={onClose}
              className="btn-secondary text-sm"
              aria-label="סגור"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div
            ref={outputRef}
            contentEditable
            suppressContentEditableWarning
            className="output-box"
            dir="rtl"
            dangerouslySetInnerHTML={{ __html: generation.generated_text }}
          />
          <p className="text-xs text-gray-400 mt-2 text-center">
            ניתן לערוך את הטקסט ישירות בתיבה
          </p>

          {/* Input summary */}
          {generation.input_data && (
            <div className="mt-5 pt-4 border-t border-gray-100">
              <p className="text-xs font-medium text-gray-400 mb-2">
                פרטים שהוזנו
              </p>
              <dl className="text-sm text-gray-600 space-y-1">
                {generation.input_data.strengths && (
                  <div>
                    <dt className="inline font-medium">חוזקות: </dt>
                    <dd className="inline">{generation.input_data.strengths}</dd>
                  </div>
                )}
                {generation.input_data.improvements && (
                  <div>
                    <dt className="inline font-medium">תחומים לשיפור: </dt>
                    <dd className="inline">{generation.input_data.improvements}</dd>
                  </div>
                )}
                {generation.input_data.personality && (
                  <div>
                    <dt className="inline font-medium">אישיות: </dt>
                    <dd className="inline">{generation.input_data.personality}</dd>
                  </div>
                )}
                {generation.input_data.notes && (
                  <div>
                    <dt className="inline font-medium">הערות: </dt>
                    <dd className="inline">{generation.input_data.notes}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Generation | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load(showSpinner = false) {
      if (showSpinner) setLoading(true);
      try {
        const res = await fetch('/api/history', { cache: 'no-store' });
        if (!res.ok) throw new Error();
        if (!cancelled) {
          setGenerations(await res.json());
          setError('');
        }
      } catch {
        if (!cancelled) setError('שגיאה בטעינת ההיסטוריה');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load(true);

    function onVisible() {
      if (document.visibilityState === 'visible') load(false);
    }

    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">היסטוריה</h2>
        <p className="text-gray-500 text-sm mt-1">
          כל הטקסטים שנוצרו — לחצי על שורה לצפייה ועריכה
        </p>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-gray-400">
          <div className="inline-block w-8 h-8 border-2 border-pink-300 border-t-transparent rounded-full animate-spin mb-3" />
          <p>טוען היסטוריה...</p>
        </div>
      ) : generations.length === 0 ? (
        <div className="card p-10 text-center text-gray-400">
          <p className="text-4xl mb-3">📝</p>
          <p className="font-medium text-gray-600">עדיין לא נוצרו טקסטים</p>
          <p className="text-sm mt-1">
            עברי ל&quot;יצירת ממני אליך&quot; כדי לייצר את הטקסט הראשון
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-right">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="px-5 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  שם
                </th>
                <th className="px-3 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide w-12">
                  מין
                </th>
                <th className="px-3 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide hidden sm:table-cell">
                  תאריך
                </th>
                <th className="px-5 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  תצוגה מקדימה
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {generations.map((gen) => (
                <tr
                  key={gen.id}
                  onClick={() => setSelected(gen)}
                  className="hover:bg-pink-50 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3.5 font-medium text-gray-800">
                    {gen.child_name}
                  </td>
                  <td className="px-3 py-3.5 text-gray-600">{gen.gender}</td>
                  <td className="px-3 py-3.5 text-gray-500 text-sm hidden sm:table-cell whitespace-nowrap">
                    {new Date(gen.created_at).toLocaleDateString('he-IL')}
                  </td>
                  <td className="px-5 py-3.5 text-gray-500 text-sm">
                    {gen.generated_text.replace(/\s+/g, ' ').slice(0, 60)}
                    {gen.generated_text.length > 60 ? '...' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-center text-xs text-gray-400 py-3 border-t border-gray-100">
            {generations.length} רשומ{generations.length === 1 ? 'ה' : 'ות'} בסך הכל
          </p>
        </div>
      )}

      {selected && (
        <Modal generation={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
