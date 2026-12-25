#!/usr/bin/env python3
"""
Builds public/catalog.json from scripts/compression_report.json
with all 13 Year 1 courses, 4 classes (1A-1D), real professors extracted from PDFs,
bilingual EN/AR metadata, and welcome announcements.
"""
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

REPORT_PATH = Path("/home/mahmoud/kosen lms/app/scripts/compression_report.json")
OUT_PATH = Path("/home/mahmoud/kosen lms/app/public/catalog.json")

# Placeholder Drive Vault URL — updated automatically after Drive folder creation!
DRIVE_VAULT_URL = "https://drive.google.com/drive/folders/1PS_F29z6kB1bIDSrgmH-6VYKPg66gW9x"
REMOTE_BASE_URL = "https://ma7moud-hatem.github.io/ej-kosen-lms/"
APK_DOWNLOAD_URL = "https://github.com/Ma7moud-Hatem/ej-kosen-lms/releases/latest/download/EJ-KOSEN-LMS-v1.0.0.apk"

def sha256(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()

def make_inst(id_: str, name_en: str, name_ar: str, title_en: str = "Lecturer", title_ar: str = "عضو هيئة تدريس", email: str = ""):
    d = {
        "id": id_,
        "nameEn": name_en,
        "nameAr": name_ar,
        "titleEn": title_en,
        "titleAr": title_ar,
    }
    if email:
        d["email"] = email
    return d

def same_prof(prof):
    return {"1A": prof, "1B": prof, "1C": prof, "1D": prof}

def build_courses():
    tba = make_inst("tba", "TBA — Assign in Admin", "يُحدّد من لوحة الإدارة", "Instructor", "مدرس")
    return [
        {
            "id": "stm111",
            "code": "STM111",
            "nameEn": "Basic Mathematics A1",
            "nameAr": "الرياضيات الأساسية (A1)",
            "category": "math",
            "descriptionEn": "Polynomials, factorization, rational expressions, complex numbers, and worked tutorials.",
            "descriptionAr": "كثيرات الحدود، التحليل، الكسور الجبرية، الأعداد المركبة، والتدريبات العملية.",
            "accent": "#25466E",
            "icon": "sigma",
            "semester": "S1",
            "order": 1,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("math-a", "Math A1 Faculty", "هيئة تدريس الرياضيات A1", "Department of Basic Sciences", "قسم العلوم الأساسية")),
        },
        {
            "id": "stm113",
            "code": "STM113",
            "nameEn": "Basic Mathematics B1",
            "nameAr": "الرياضيات الأساسية (B1)",
            "category": "math",
            "descriptionEn": "Trigonometric ratios, identities, engineering applications, handouts, and problem worksheets.",
            "descriptionAr": "النسب المثلثية، المتطابقات، التطبيقات الهندسية، الملازم، وشيتات التمارين.",
            "accent": "#1F5E7A",
            "icon": "compass",
            "semester": "S1",
            "order": 2,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("dr-shady", "A.Prof. Dr. Shady Ghaly", "أ.م.د. شادي غالي", "Associate Professor", "أستاذ مساعد")),
        },
        {
            "id": "phy101",
            "code": "PHY101",
            "nameEn": "Physics I",
            "nameAr": "الفيزياء (1)",
            "category": "science",
            "descriptionEn": "Foundational mechanics, vectors, kinematics, and core physics lecture slides.",
            "descriptionAr": "أساسيات الميكانيكا، المتجهات، الحركة، وعروض المحاضرات الأساسية.",
            "accent": "#1B6B5F",
            "icon": "atom",
            "semester": "S1",
            "order": 3,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("dr-mohammed", "Dr. Mohammed Abdelhameed", "د. محمد عبد الحميد", "Doctor", "دكتور")),
        },
        {
            "id": "stm131",
            "code": "STM131",
            "nameEn": "Chemistry A1",
            "nameAr": "الكيمياء (A1)",
            "category": "science",
            "descriptionEn": "Matter, atomic structure, electron configuration, periodic table, and weekly assignments.",
            "descriptionAr": "المادة، التركيب الذري، التوزيع الإلكتروني، الجدول الدوري، والواجبات الأسبوعية.",
            "accent": "#0F766E",
            "icon": "flask",
            "semester": "S1",
            "order": 4,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("dr-mona", "Dr. Mona Mohamed", "د. منى محمد", "Doctor", "دكتورة", "mona.mohamed@ejkosen.edu.eg")),
        },
        {
            "id": "sci101",
            "code": "SCI101",
            "nameEn": "Earth Science",
            "nameAr": "علوم الأرض (العلوم المتكاملة)",
            "category": "science",
            "descriptionEn": "Integrated science, plate tectonics, earth systems, plus interactive midterm practice quizzes.",
            "descriptionAr": "العلوم المتكاملة، تكتونية الصفائح، أنظمة الأرض، بالإضافة لاختبارات مراجعة تفاعلية.",
            "accent": "#2C6B4F",
            "icon": "globe",
            "semester": "S1",
            "order": 5,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("dr-nouran", "Dr. Nouran Salama", "د. نوران سلامة", "Doctor", "دكتورة", "nouran.salama@ejkosen.edu.eg")),
        },
        {
            "id": "eng142",
            "code": "ENG142",
            "nameEn": "Computer Literacy",
            "nameAr": "الثقافة الحاسوبية",
            "category": "computing",
            "descriptionEn": "Information terminals, cloud services, digital society, study guides, and lecture slides.",
            "descriptionAr": "الأجهزة المعلوماتية، الخدمات السحابية، المجتمع الرقمي، ودليل المذاكرة الشامل.",
            "accent": "#3B4F8A",
            "icon": "monitor",
            "semester": "S1",
            "order": 6,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("eng142-staff", "Computer Literacy Faculty", "هيئة تدريس الثقافة الحاسوبية", "Instructor", "مدرس")),
        },
        {
            "id": "eng144",
            "code": "ENG144",
            "nameEn": "Python Programming I",
            "nameAr": "برمجة بايثون (1)",
            "category": "computing",
            "descriptionEn": "Number systems, variables, input/output, conditionals, and hands-on coding assignments.",
            "descriptionAr": "أنظمة العد، المتغيرات، الإدخال والإخراج، الجمل الشرطية، والتكليفات البرمجية.",
            "accent": "#1E3A5F",
            "icon": "code",
            "semester": "S1",
            "order": 7,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("dr-hany", "A.Prof. Hany S. E. Mansour", "أ.م.د. هاني منصور", "Associate Professor", "أستاذ مساعد", "hany.salem@ejkosen.edu.eg")),
        },
        {
            "id": "cs101",
            "code": "SEC101",
            "nameEn": "Information Security",
            "nameAr": "أمن المعلومات",
            "category": "computing",
            "descriptionEn": "Network & information security fundamentals, threats, and chapter slides.",
            "descriptionAr": "أساسيات أمن المعلومات والشبكات، التهديدات، وشرائح الفصول الدراسية.",
            "accent": "#6E355B",
            "icon": "shield",
            "semester": "S1",
            "order": 8,
            "hasConfirmedMaterials": True,
            "instructorsBySection": same_prof(make_inst("nasser", "Nasser El-Attar", "أ. ناصر العطار", "Lecturer", "محاضر")),
        },
        {
            "id": "hum101",
            "code": "ENG101",
            "nameEn": "English A",
            "nameAr": "اللغة الإنجليزية (A)",
            "category": "language",
            "descriptionEn": "Academic English reading, grammar, technical vocabulary, and comprehension practice.",
            "descriptionAr": "القراءة الأكاديمية، القواعد، المصطلحات التقنية، ومهارات الفهم.",
            "accent": "#8B3A4A",
            "icon": "book",
            "semester": "S1",
            "order": 9,
            "hasConfirmedMaterials": False,
            "instructorsBySection": same_prof(tba),
        },
        {
            "id": "hum102",
            "code": "ENG102",
            "nameEn": "English Expression",
            "nameAr": "التعبير باللغة الإنجليزية",
            "category": "language",
            "descriptionEn": "Spoken presentation skills, technical writing, discussions, and collaborative projects.",
            "descriptionAr": "مهارات التحدث والعرض التقديمي، الكتابة التقنية، والمناقشات الطلابية.",
            "accent": "#9A4E37",
            "icon": "message",
            "semester": "S1",
            "order": 10,
            "hasConfirmedMaterials": False,
            "instructorsBySection": same_prof(tba),
        },
        {
            "id": "pe101",
            "code": "PED101",
            "nameEn": "Physical Education",
            "nameAr": "التربية الرياضية",
            "category": "foundation",
            "descriptionEn": "Teamwork, physical fitness, discipline, and extracurricular campus activities.",
            "descriptionAr": "اللياقة البدنية، العمل الجماعي، الانضباط، والأنشطة الرياضية بالمعهد.",
            "accent": "#5A6B4A",
            "icon": "activity",
            "semester": "YEAR",
            "order": 11,
            "hasConfirmedMaterials": False,
            "instructorsBySection": same_prof(tba),
        },
        {
            "id": "jpn101",
            "code": "JPN101",
            "nameEn": "Japanese Language & Culture",
            "nameAr": "اللغة اليابانية والثقافة",
            "category": "language",
            "descriptionEn": "Editable course slot — rename or upload slides anytime from Admin Studio.",
            "descriptionAr": "خانة مادة قابلة للتعديل — يمكنك تعديل اسمها أو رفع ملفاتها من لوحة الإدارة.",
            "accent": "#B50F31",
            "icon": "languages",
            "semester": "YEAR",
            "order": 12,
            "hasConfirmedMaterials": False,
            "isEditableSlot": True,
            "instructorsBySection": same_prof(tba),
        },
        {
            "id": "eng105",
            "code": "WRK101",
            "nameEn": "Workshop & Engineering Lab",
            "nameAr": "الورش والمعمل الهندسي",
            "category": "foundation",
            "descriptionEn": "Editable course slot — rename or upload slides anytime from Admin Studio.",
            "descriptionAr": "خانة مادة قابلة للتعديل — يمكنك تعديل اسمها أو رفع ملفاتها من لوحة الإدارة.",
            "accent": "#4A5568",
            "icon": "wrench",
            "semester": "YEAR",
            "order": 13,
            "hasConfirmedMaterials": False,
            "isEditableSlot": True,
            "instructorsBySection": same_prof(tba),
        },
    ]

def clean_title(raw: str) -> str:
    s = Path(raw).stem
    s = s.replace("\ufffd", "").replace("  ", " ")
    s = re.sub(r"\s*\(\d+\)\s*", " ", s)
    s = s.replace("_", " ").strip()
    s = re.sub(r"\s+", " ", s)
    if "Model Exam AI 1" in s or "نسخة" in s:
        return "Model Exam AI-1 (Practice Copy)"
    if s.lower() == "physics":
        return "Physics I — Complete Lectures Pack"
    if s.lower() == "lectures":
        return "Python I — Complete Lectures Pack"
    if s.lower() == "all lectures":
        return "All Lectures — Combined Booklet"
    if s.lower() == "all assignments":
        return "All Assignments — Combined Pack"
    if "filtered v2" in s.lower():
        return "Earth Science — All Lessons (Filtered v2)"
    if "Plate Tectonics Midterm Practice" in s:
        return "Interactive Quiz: Plate Tectonics Midterm"
    if "Lesson 5 · Midterm Practice" in s:
        return "Interactive Quiz: Lesson 5 (40 Questions)"
    return s

def arabic_title(en_title: str, kind: str) -> str:
    mapping = {
        "lecture": "محاضرة",
        "handout": "ملزمة",
        "compiled": "ملف مجمّع",
        "guide": "دليل مذاكرة",
        "quiz": "كويز تفاعلي",
        "assignment": "واجب",
        "worksheet": "شيت تمارين",
        "tutorial": "تدريب",
        "exam": "نموذج امتحان",
        "packet": "حزمة مراجعة",
    }
    prefix = mapping.get(kind, "ملف")
    if "Combined Booklet" in en_title or "Complete Lectures Pack" in en_title:
        return f"كل المحاضرات مجمّعة — {en_title.split('—')[0].strip()}"
    if "All Assignments" in en_title:
        return "كل الواجبات مجمّعة في ملف واحد"
    if "Interactive Quiz: Plate Tectonics" in en_title:
        return "اختبار تفاعلي: تكتونية الصفائح (ميدتيرم)"
    if "Interactive Quiz: Lesson 5" in en_title:
        return "اختبار تفاعلي: الدرس الخامس (40 سؤال)"
    if "Model Exam" in en_title:
        return "نموذج امتحان تدريبي (AI-1)"
    if "Study Guide" in en_title:
        return "دليل المذاكرة الشامل — ENG142"
    return f"{prefix}: {en_title}"

def extract_week(name: str):
    m = re.search(r"(?:week|lec(?:ture)?|lesson|chapter)\s*[-_]?\s*(\d{1,2})", name, re.I)
    if m:
        w = int(m.group(1))
        if 1 <= w <= 16:
            return w
    return None

def main():
    report = json.loads(REPORT_PATH.read_text())
    items = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for idx, entry in enumerate(report["items"], start=1):
        title_en = clean_title(entry["originalName"])
        title_ar = arabic_title(title_en, entry["kind"])
        week = extract_week(entry["originalName"])
        is_pinned = entry["kind"] in {"compiled", "guide", "quiz"}
        items.append({
            "id": f"{entry['courseId']}-{idx:03d}",
            "courseId": entry["courseId"],
            "tab": entry["tab"],
            "kind": entry["kind"],
            "titleEn": title_en,
            "titleAr": title_ar,
            "week": week,
            "sections": "all",
            "format": entry["format"],
            "url": entry["relativeUrl"],
            "pages": entry.get("pages") or None,
            "originalBytes": entry["originalBytes"],
            "compressedBytes": entry["compressedBytes"],
            "savedPercent": entry["savedPercent"],
            "pinned": is_pinned,
            "priority": "normal",
            "createdAt": now_iso,
            "authorName": "EJ-KOSEN Admin",
        })

    # Add 2 dignified official notices
    items.insert(0, {
        "id": "alert-welcome-001",
        "courseId": "eng144",
        "tab": "tasks",
        "kind": "alert",
        "titleEn": "Welcome to the EJ-KOSEN Academic Portal",
        "titleAr": "مرحباً بكم في البوابة الأكاديمية لمعهد EJ-KOSEN",
        "descriptionEn": "Select your class (1A–1D) to view assigned instructors, lecture materials, interactive quizzes, and upcoming tasks.",
        "descriptionAr": "اختر فصلك (1A–1D) لعرض أساتذة المواد والمحاضرات والاختبارات التفاعلية والواجبات القادمة.",
        "sections": "all",
        "format": "notice",
        "pinned": True,
        "priority": "important",
        "createdAt": now_iso,
        "authorName": "Academic Administration",
    })
    items.insert(1, {
        "id": "alert-sec-book-002",
        "courseId": "cs101",
        "tab": "tasks",
        "kind": "alert",
        "titleEn": "Information Security Reference Textbook (Drive Archive)",
        "titleAr": "الكتاب المرجعي لمادة أمن المعلومات (أرشيف الدرايف)",
        "descriptionEn": "The complete 654-page reference textbook is available directly inside the course Google Drive archive.",
        "descriptionAr": "يتوفر الكتاب المرجعي الكامل (654 صفحة) مباشرة داخل مجلد المادة على جوجل درايف.",
        "sections": "all",
        "format": "notice",
        "pinned": False,
        "priority": "normal",
        "createdAt": now_iso,
        "authorName": "Academic Administration",
    })

    catalog = {
        "meta": {
            "schemaVersion": 1,
            "appVersion": "1.0.0",
            "dataRevision": 1,
            "updatedAt": now_iso,
            "academicYear": "2026 / 2027",
            "semesterLabelEn": "Year 1 · Semester 1",
            "semesterLabelAr": "السنة الأولى · الترم الأول",
            "remoteMaterialsBaseUrl": REMOTE_BASE_URL,
            "driveVaultUrl": DRIVE_VAULT_URL,
            "apkDownloadUrl": APK_DOWNLOAD_URL,
            "apkVersion": "1.0.0",
            "apkSizeLabel": "Lightweight APK",
            "totalOriginalBytes": report["totalOriginalBytes"],
            "totalCompressedBytes": report["totalCompressedBytes"],
            "totalSavedPercent": report["totalSavedPercent"],
            "releaseNotesEn": [
                "Unified web portal and Android app for Egypt-Japan KOSEN Year 1.",
                "Clean two-tab layout for Courses and Updates, with Materials and Tasks & Alerts inside every course.",
                "Section-mapped instructors across Classes 1A–1D and structured support for Years 1–5.",
                "Built-in reader with Light, Warm, and Dark modes, page bookmarks, and interactive practice quizzes.",
                "On-demand downloads beside every lecture plus organized Google Drive archive.",
            ],
            "releaseNotesAr": [
                "بوابة ويب وتطبيق أندرويد موحّدان لطلاب السنة الأولى بمعهد الكوزن المصري الياباني.",
                "واجهة هادئة ومنظمة بتبويبين رئيسيين (المواد والمستجدات) وتبويبين داخل كل مادة (المحاضرات والواجبات والتنبيهات).",
                "توزيع أساتذة المواد حسب الفصول (1A–1D) مع قابلية التوسع للسنوات من الأولى حتى الخامسة.",
                "قارئ ملفات مدمج مع أوضاع القراءة الفاتح والدافئ والليلي، وحفظ الصفحات، والاختبارات التفاعلية.",
                "زر تنزيل بجانب كل محاضرة مع أرشيف منظم على جوجل درايف.",
            ],
        },
        "sections": [
            {"id": "1A", "nameEn": "Class 1A", "nameAr": "فصل 1A", "shortLabel": "1A", "roomEn": "Year 1", "roomAr": "سنة أولى", "accent": "#B50F31"},
            {"id": "1B", "nameEn": "Class 1B", "nameAr": "فصل 1B", "shortLabel": "1B", "roomEn": "Year 1", "roomAr": "سنة أولى", "accent": "#25466E"},
            {"id": "1C", "nameEn": "Class 1C", "nameAr": "فصل 1C", "shortLabel": "1C", "roomEn": "Year 1", "roomAr": "سنة أولى", "accent": "#1B6B5F"},
            {"id": "1D", "nameEn": "Class 1D", "nameAr": "فصل 1D", "shortLabel": "1D", "roomEn": "Year 1", "roomAr": "سنة أولى", "accent": "#6E355B"},
        ],
        "courses": build_courses(),
        "items": items,
        "admins": [
            {
                "id": "super-1",
                "name": "Mahmoud (Super Admin)",
                "role": "super_admin",
                "pinHash": sha256("2026"),
                "sections": "all",
                "courseIds": "all",
            },
            {
                "id": "sec-1d",
                "name": "Class 1D Representative",
                "role": "section_admin",
                "pinHash": sha256("1111"),
                "sections": ["1D"],
                "courseIds": "all",
            },
            {
                "id": "editor-stem",
                "name": "Math & Science Editor",
                "role": "course_editor",
                "pinHash": sha256("2222"),
                "sections": "all",
                "courseIds": ["stm111", "stm113", "phy101", "stm131", "sci101"],
            },
        ],
    }

    OUT_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False))
    print(f"Wrote {OUT_PATH} with {len(catalog['courses'])} courses and {len(catalog['items'])} items!")

if __name__ == "__main__":
    main()
