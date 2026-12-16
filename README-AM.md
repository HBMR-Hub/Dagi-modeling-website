# Dagi Modeling & Body Building — PWA (Day 1–3)

ይህ የመጀመሪያ የNext.js + Supabase ፕሮጀክት ነው። ነባሩ HTML Demo በ`public/legacy.html` ተጠብቆ በNext.js ፕሮጀክት ውስጥ ተካትቷል።

## 1. በኮምፒውተርዎ ላይ የሚያደርጉት

1. ZIP ፋይሉን Extract ያድርጉ።
2. የፕሮጀክቱን ፎልደር በVS Code ይክፈቱ።
3. Terminal ይክፈቱና ይህን ያስኪዱ፦

```bash
npm install
```

## 2. Supabase ማዘጋጀት

1. https://supabase.com ይክፈቱና አዲስ Project ይፍጠሩ።
2. SQL Editor ይክፈቱ።
3. በፕሮጀክቱ `supabase/schema.sql` ያለውን ሙሉ SQL ኮድ በመቅዳት Run ያድርጉ።
4. Project Settings → API ውስጥ Project URL እና Publishable/anon key ይውሰዱ።
5. በProject root ላይ `.env.local` የሚባል ፋይል ይፍጠሩ፤ ከ`.env.example` ቅዳ አድርገው እነዚህን ይሙሉ፦

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

**Secret/service_role key በFrontend ወይም NEXT_PUBLIC በሚጀምር ቦታ ፈጽሞ አታስገቡ።**

## 3. የመጀመሪያውን Admin መለያ መፍጠር

- Website ከከፈቱ በኋላ `/register` በመጨመር የAdmin መለያ ይፍጠሩ።
- በSupabase SQL Editor ውስጥ README መጨረሻ ያለውን `update profiles` SQL በእውነተኛው Admin Email ቀይረው አንድ ጊዜ Run ያድርጉ።
- የAdmin Dashboard በቀጣይ ቀን 4 ይገነባል። የAdmin role አሁን በDatabase ብቻ ይመዘገባል።

## 4. በአካባቢው ማስኬድ

```bash
npm run dev
```

ከዚያ `http://localhost:3000` ይክፈቱ።
- `/legacy.html` — ዋናው የድረ-ገጽ Demo
- `/register` — የተማሪ መመዝገቢያ
- `/login` — የተማሪ መግቢያ
- `/dashboard` — የተማሪ Dashboard

## 5. የMedia ለውጦች

- በCourses ውስጥ ያሉት 6 የነፃ Preview ቪዲዮዎች በZIP ውስጥ ባሉት 6 ቪዲዮዎች ተተክተዋል።
- የአሰልጣኙ “ስለ ዳጊ” ፎቶ በ`coach-dagi.jpg` ተተክቷል።
- የHome Page Hero Video አልተቀየረም።
- ነባሩ የጥቁር/ወርቅ ቀለም፣ ፎንትና ጽሑፎች ተጠብቀዋል።

## 6. የዚህ ባች ወሰን

ይህ ባች የNext.js መሠረት፣ Supabase schema፣ የተማሪ Register/Login እና የCourse enrollment request ይዟል። ክፍያ፣ ደረሰኝ መጫን፣ Admin verification፣ የተጠበቀ paid video playback እና ሙሉ Admin Dashboard በቀጣይ ይጨመራሉ። የEnrollment ማመልከቻ ብቻ የCourse ቪዲዮ አይከፍትም።
