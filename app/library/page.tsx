'use client';

import { useState, useEffect, useRef } from 'react';
import type { Example } from '@/lib/types';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function Preview({ content }: { content: string }) {
  const preview = content.replace(/\s+/g, ' ').slice(0, 120);
  return (
    <p className="text-sm text-gray-500 mt-1 leading-relaxed">
      {preview}
      {content.length > 120 ? '...' : ''}
    </p>
  );
}

export default function LibraryPage() {
  const [examples, setExamples] = useState<Example[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function fetchExamples() {
    try {
      const res = await fetch('/api/examples');
      if (!res.ok) throw new Error();
      setExamples(await res.json());
    } catch {
      setError('שגיאה בטעינת הדוגמאות');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchExamples();
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/examples', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setUploadError(data.error ?? 'שגיאה בהעלאת הקובץ');
        return;
      }

      setExamples((prev) => [data, ...prev]);
    } catch {
      setUploadError('שגיאה בהעלאת הקובץ. נסה שוב.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/examples/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setExamples((prev) => prev.filter((ex) => ex.id !== id));
    } catch {
      setError('שגיאה במחיקת הדוגמה');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">ספריית דוגמאות</h2>
          <p className="text-gray-500 text-sm mt-1">
            העלי קבצי PDF או Word עם ממני אליך ישנים — הם ישמשו כמקור לסגנון הכתיבה
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            id="file-upload"
            onChange={handleUpload}
            disabled={uploading}
          />
          <label
            htmlFor="file-upload"
            className={`btn-primary cursor-pointer inline-flex items-center gap-2 ${
              uploading ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            {uploading ? (
              <>
                <span className="spinner" />
                מעלה...
              </>
            ) : (
              <>
                <span className="text-lg">＋</span>
                העלאת דוגמה
              </>
            )}
          </label>
        </div>
      </div>

      {uploadError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {uploadError}
        </div>
      )}

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-gray-400">
          <div className="inline-block w-8 h-8 border-2 border-pink-300 border-t-transparent rounded-full animate-spin mb-3" />
          <p>טוען דוגמאות...</p>
        </div>
      ) : examples.length === 0 ? (
        <div className="card p-10 text-center text-gray-400">
          <p className="text-4xl mb-3">📄</p>
          <p className="font-medium text-gray-600">עדיין אין דוגמאות</p>
          <p className="text-sm mt-1">
            העלי קובץ PDF או DOCX עם טקסט ממני אליך ישן
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {examples.map((ex) => (
            <li key={ex.id} className="card px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-gray-800 truncate">
                      {ex.filename}
                    </span>
                    <span className="text-xs text-gray-400">
                      {formatDate(ex.created_at)}
                    </span>
                  </div>
                  <Preview content={ex.content} />
                </div>
                <button
                  onClick={() => handleDelete(ex.id)}
                  disabled={deletingId === ex.id}
                  className="btn-danger shrink-0 disabled:opacity-40"
                  aria-label="מחק דוגמה"
                >
                  {deletingId === ex.id ? 'מוחק...' : 'מחק'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {examples.length > 0 && (
        <p className="text-center text-xs text-gray-400 mt-6">
          {examples.length} דוגמ{examples.length === 1 ? 'ה' : 'אות'} בספרייה
        </p>
      )}
    </div>
  );
}
