# ממני אליך

כלי לכתיבת טקסטים אישיים לתעודות סוף מחצית לכיתה א'.  
המורה מזינה פרטים על כל ילד/ה, ומקבלת טקסט מנוקד מותאם אישית בסגנון שלה.

---

## דרישות מקדימות

- [Node.js](https://nodejs.org) גרסה 18 ומעלה
- חשבון [Supabase](https://supabase.com) (חינמי)
- מפתח API של [Google Gemini](https://aistudio.google.com/app/apikey) (חינמי)

---

## הגדרה ראשונית

### שלב 1 — שיבוט הפרויקט

```bash
git clone <repo-url>
cd from_me_to_you
```

### שלב 2 — יצירת טבלאות ב-Supabase

1. היכנסי ל-[Supabase](https://supabase.com) וצרי פרויקט חדש
2. פתחי את **SQL Editor** בתפריט הצדדי
3. העתיקי את תוכן הקובץ `supabase/schema.sql` והריצי אותו
4. כך ייצרו שתי טבלאות: `examples` ו-`generations`

### שלב 3 — הגדרת משתני סביבה

```bash
cp .env.local.example .env.local
```

פתחי את `.env.local` ומלאי את הערכים:

| משתנה | איפה מוצאים |
|-------|------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon public |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| `GEMINI_MODEL` | ברירת מחדל: `gemini-3.1-flash-lite` |

> **חשוב:** `GEMINI_API_KEY` משמש בצד השרת בלבד ואינו נחשף לדפדפן.

### שלב 4 — התקנה והפעלה

```bash
npm install
npm run dev
```

פתחי את הדפדפן בכתובת: **http://localhost:3000**

---

## מבנה המסכים

### מסך 1 — ספריית דוגמאות (`/library`)
- העלאת קבצי PDF או Word (.docx) עם ממני אליך ישנים
- הטקסט מחולץ אוטומטית ונשמר בבסיס הנתונים
- משמש כבסיס לסגנון הכתיבה של הטקסטים החדשים
- ניתן למחוק דוגמאות שאינן רלוונטיות

### מסך 2 — יצירת ממני אליך (`/generate`)
- מלאי פרטים על הילד/ה (שם ומין — חובה)
- שדות אופציונליים: חוזקות, תחומים לשיפור, אישיות, הערות
- המערכת שולחת **שתי בקשות לממשק ה-AI**:
  1. יצירת הטקסט בסגנון המורה
  2. הוספת ניקוד מלא לטקסט
- הטקסט המנוקד מוצג לעריכה ידנית ולהעתקה

### מסך 3 — היסטוריה (`/history`)
- רשימת כל הטקסטים שנוצרו
- לחיצה על שורה פותחת את הטקסט המלא בחלונית עריכה

---

## שאלות נפוצות

**הטקסט אינו מנוקד כראוי**  
בדקי שהמודל `gemini-3.1-flash-lite` פעיל ושמפתח ה-API תקין.

**שגיאת "לא ניתן לחלץ טקסט"**  
הקובץ עשוי להיות סרוק (תמונה) ולא טקסט. נסי להמיר ל-Word תחילה.

**הסגנון לא דומה לדוגמאות**  
ככל שתעלי יותר דוגמאות לספריה, כך הטקסט יהיה מדויק יותר לסגנונך.

---

## מבנה הקוד

```
├── app/
│   ├── api/
│   │   ├── examples/route.ts       # GET כל הדוגמאות, POST העלאה
│   │   ├── examples/[id]/route.ts  # DELETE מחיקה
│   │   ├── generate/route.ts       # POST יצירת טקסט (2 קריאות Gemini)
│   │   └── history/route.ts        # GET היסטוריה
│   ├── library/page.tsx            # מסך 1
│   ├── generate/page.tsx           # מסך 2
│   └── history/page.tsx            # מסך 3
├── components/Nav.tsx              # סרגל ניווט עליון
├── lib/
│   ├── supabase.ts                 # Supabase client
│   └── types.ts                    # TypeScript types
└── supabase/schema.sql             # הגדרת טבלאות
```
