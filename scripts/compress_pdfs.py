#!/usr/bin/env python3
"""
EJ-KOSEN LMS — Smart PDF Compression & Catalog Manifest Generator
Compresses course PDFs using Ghostscript while preserving crisp vector text & formulas.
Never modifies original files in ../kosen/.
Outputs compressed files to public/materials/<courseId>/<slug>.pdf
and writes a summary report to scripts/compression_report.json.
"""
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from pypdf import PdfReader

SOURCE_ROOT = Path("/home/mahmoud/kosen lms/kosen")
OUT_ROOT = Path("/home/mahmoud/kosen lms/app/public/materials")
REPORT_PATH = Path("/home/mahmoud/kosen lms/app/scripts/compression_report.json")

FOLDER_MAP = {
    "maths": "stm111",
    "mathsb": "stm113",
    "physics": "phy101",
    "assigments chem": "stm131",
    "earthscience": "sci101",
    "informatiosecurity": "cs101",
    "literacy": "eng142",
    "python": "eng144",
}

# Older draft merged duplicates skipped from web/app bundle (still kept safely on Drive/originals)
SKIP_FILES = {
    "All_Lessons.pdf",
    "All_Lessons_filtered.pdf",
    "information sec book.pdf",  # 654-page textbook — too heavy for web repo; keep on Drive Vault!
}

def slugify(name: str) -> str:
    stem = Path(name).stem
    stem = stem.replace("", "").replace("&", "and")
    stem = re.sub(r"\s*\(\d+\)\s*", " ", stem)
    stem = re.sub(r"[^\w\s-]", "", stem, flags=re.ASCII)
    stem = re.sub(r"[\s_-]+", "-", stem).strip("-").lower()
    return stem or "document"

def classify_file(rel_folder: str, filename: str):
    low = filename.lower()
    # Strictly maps to the 2 tabs: "materials" vs "tasks"
    if filename.endswith(".html"):
        return "materials", "quiz"
    if any(k in low for k in ["assignment", "worksheet", "tutorial", "model exam"]):
        if "all tutorials" in low or "all_assignments" in low or "assignments and revision" in low:
            return "tasks", "packet"
        if "model exam" in low:
            return "tasks", "exam"
        if "worksheet" in low:
            return "tasks", "worksheet"
        if "tutorial" in low:
            return "tasks", "tutorial"
        return "tasks", "assignment"
    if "study guide" in low:
        return "materials", "guide"
    if any(k in low for k in ["all lectures", "all_lectures", "merged", "filtered_v2", "physics.pdf", "lectures.pdf"]):
        return "materials", "compiled"
    if "handout" in low:
        return "materials", "handout"
    return "materials", "lecture"

def compress_pdf(src: Path, dst: Path, dpi: int = 115) -> bool:
    cmd = [
        "gs",
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.5",
        "-dPDFSETTINGS=/ebook",
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        "-dDetectDuplicateImages=true",
        "-dCompressFonts=true",
        "-dSubsetFonts=true",
        "-dDownsampleColorImages=true",
        f"-dColorImageResolution={dpi}",
        "-dColorImageDownsampleType=/Bicubic",
        "-dDownsampleGrayImages=true",
        f"-dGrayImageResolution={dpi}",
        "-dDownsampleMonoImages=true",
        "-dMonoImageResolution=200",
        "-dJPEGQ=62",
        f"-sOutputFile={dst}",
        str(src),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0 or not dst.exists() or dst.stat().st_size == 0:
        shutil.copy2(src, dst)
        return False
    # Never keep a compressed file that ended up larger than the original
    if dst.stat().st_size >= src.stat().st_size:
        shutil.copy2(src, dst)
        return False
    return True

def get_pdf_pages(path: Path) -> int:
    try:
        return len(PdfReader(str(path)).pages)
    except Exception:
        return 0

def main():
    if OUT_ROOT.exists():
        shutil.rmtree(OUT_ROOT)
    OUT_ROOT.mkdir(parents=True, exist_ok=True)

    items = []
    skipped = []
    total_orig = 0
    total_comp = 0
    used_slugs = set()

    for folder_name, course_id in FOLDER_MAP.items():
        src_dir = SOURCE_ROOT / folder_name
        if not src_dir.exists():
            continue
        out_dir = OUT_ROOT / course_id
        out_dir.mkdir(parents=True, exist_ok=True)

        for root, _, files in os.walk(src_dir):
            for fname in sorted(files):
                src = Path(root) / fname
                if fname in SKIP_FILES:
                    skipped.append({
                        "courseId": course_id,
                        "originalName": fname,
                        "sizeBytes": src.stat().st_size,
                        "reason": "Skipped redundant draft or oversized reference book (preserved in Drive Vault)",
                    })
                    continue
                if src.suffix.lower() not in {".pdf", ".html"}:
                    continue

                orig_size = src.stat().st_size
                base_slug = slugify(fname)
                key = (course_id, base_slug, src.suffix.lower())
                idx = 2
                final_slug = base_slug
                while key in used_slugs:
                    final_slug = f"{base_slug}-{idx}"
                    key = (course_id, final_slug, src.suffix.lower())
                    idx += 1
                used_slugs.add(key)

                dst_name = f"{final_slug}{src.suffix.lower()}"
                dst = out_dir / dst_name
                tab, kind = classify_file(folder_name, fname)

                compressed = False
                pages = 0
                if src.suffix.lower() == ".pdf":
                    compressed = compress_pdf(src, dst, dpi=115)
                    pages = get_pdf_pages(dst)
                else:
                    shutil.copy2(src, dst)

                comp_size = dst.stat().st_size
                total_orig += orig_size
                total_comp += comp_size
                ratio = round((1 - comp_size / orig_size) * 100, 1) if orig_size else 0.0

                items.append({
                    "courseId": course_id,
                    "originalName": fname,
                    "relativeUrl": f"materials/{course_id}/{dst_name}",
                    "format": src.suffix.lower().lstrip("."),
                    "tab": tab,
                    "kind": kind,
                    "pages": pages,
                    "originalBytes": orig_size,
                    "compressedBytes": comp_size,
                    "savedPercent": ratio,
                    "compressed": compressed,
                })
                print(f"[{course_id}] {fname[:44]:44s} {orig_size/1024:7.1f}KB -> {comp_size/1024:7.1f}KB (-{ratio:4.1f}%) {pages:3d}p", flush=True)

    summary = {
        "fileCount": len(items),
        "skippedCount": len(skipped),
        "totalOriginalBytes": total_orig,
        "totalCompressedBytes": total_comp,
        "totalSavedPercent": round((1 - total_comp / total_orig) * 100, 1) if total_orig else 0.0,
        "items": items,
        "skipped": skipped,
    }
    REPORT_PATH.write_text(json.dumps(summary, indent=2, ensure_ascii=False))
    print("=" * 72)
    print(f"DONE: {len(items)} files | {total_orig/1024/1024:.2f} MB -> {total_comp/1024/1024:.2f} MB (-{summary['totalSavedPercent']}%)")
    print(f"Skipped (Drive Vault only): {len(skipped)}")

if __name__ == "__main__":
    main()
