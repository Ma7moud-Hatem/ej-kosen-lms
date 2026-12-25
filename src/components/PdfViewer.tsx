import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  Loader2,
  Moon,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
  FileWarning,
  Maximize2,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { pickText, t } from '../core/i18n';
import { formatBytes, resolveItemUrl } from '../core/compression';
import { getAdminBlob, getCachedFile, saveCachedFile } from '../core/offlineStore';
import type { Course, CourseItem, Language } from '../core/types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type ReadMode = 'paper' | 'sepia' | 'night';

interface PdfViewerProps {
  item: CourseItem | null;
  course: Course | null;
  lang: Language;
  remoteMaterialsBaseUrl: string;
  lastPage?: number;
  bookmarkedPages?: number[];
  onSaveLastPage: (itemId: string, page: number) => void;
  onTogglePageBookmark: (itemId: string, page: number) => void;
  onCached: () => void;
  onClose: () => void;
}

export function PdfViewer({
  item,
  course,
  lang,
  remoteMaterialsBaseUrl,
  lastPage = 1,
  bookmarkedPages = [],
  onSaveLastPage,
  onTogglePageBookmark,
  onCached,
  onClose,
}: PdfViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(1.15);
  const [fitWidth, setFitWidth] = useState(true);
  const [readMode, setReadMode] = useState<ReadMode>('paper');
  const [showThumbs, setShowThumbs] = useState(false);
  const [resumedBanner, setResumedBanner] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  // Load document from IndexedDB offline cache first, then network + save offline
  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    let activeBlobUrl: string | null = null;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    setLoading(true);
    setError(null);
    setPdfDoc(null);
    setHtmlContent(null);
    setImageUrl(null);
    setResumedBanner(null);

    const load = async () => {
      try {
        let blob: Blob | undefined;
        if (item.localBlobKey) {
          blob = await getAdminBlob(item.localBlobKey);
        }
        if (!blob) {
          const cached = await getCachedFile(item.id);
          blob = cached?.blob;
        }
        if (!blob && item.url) {
          const resolved = resolveItemUrl(item.url, remoteMaterialsBaseUrl);
          if (!resolved) throw new Error('Missing URL');
          const res = await fetch(resolved);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          blob = await res.blob();
          // Auto-cache compressed file so it works offline forever after
          await saveCachedFile(item.id, item.courseId, blob);
          onCached();
        }
        if (!blob) throw new Error('File unavailable');
        if (cancelled) return;

        if (item.format === 'html') {
          const text = await blob.text();
          if (!cancelled) {
            setHtmlContent(text);
            setLoading(false);
          }
          return;
        }

        if (item.format === 'image') {
          activeBlobUrl = URL.createObjectURL(blob);
          if (!cancelled) {
            setBlobUrl(activeBlobUrl);
            setImageUrl(activeBlobUrl);
            setLoading(false);
          }
          return;
        }

        activeBlobUrl = URL.createObjectURL(blob);
        setBlobUrl(activeBlobUrl);
        const buf = await blob.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        loadedDoc = doc;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        const startPage = lastPage > 1 && lastPage <= doc.numPages ? lastPage : 1;
        setPage(startPage);
        if (startPage > 1) setResumedBanner(startPage);
        setLoading(false);
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message || 'Error loading file');
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
      if (loadedDoc) {
        void loadedDoc.destroy();
      }
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // Render active PDF page onto high-DPI canvas
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !stageRef.current) return;
    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
    }
    const p = await pdfDoc.getPage(page);
    const baseVp = p.getViewport({ scale: 1 });
    const containerWidth = Math.max(280, stageRef.current.clientWidth - 28);
    const targetScale = fitWidth
      ? Math.min(2.6, containerWidth / baseVp.width)
      : zoom;
    const viewport = p.getViewport({ scale: targetScale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const canvas = canvasRef.current;
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const task = p.render({ canvasContext: ctx, viewport, canvas });
    renderTaskRef.current = task;
    try {
      await task.promise;
    } catch {
      // Cancelled on fast page turn
    }
  }, [pdfDoc, page, zoom, fitWidth]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  useEffect(() => {
    if (!pdfDoc) return;
    const onResize = () => {
      if (fitWidth) void renderPage();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [pdfDoc, fitWidth, renderPage]);

  // Persist last read page
  useEffect(() => {
    if (item && pdfDoc && page >= 1) {
      onSaveLastPage(item.id, page);
    }
  }, [item, pdfDoc, page, onSaveLastPage]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (!pdfDoc) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setPage((p) => Math.min(numPages, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setPage((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, pdfDoc, numPages, onClose]);

  const handleDownload = () => {
    if (!blobUrl || !item) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    const ext = item.format === 'html' ? 'html' : item.format === 'image' ? 'webp' : 'pdf';
    a.download = `${item.titleEn.replace(/[^a-z0-9-_]+/gi, '_')}.${ext}`;
    a.click();
  };

  const isBookmarkedPage = bookmarkedPages.includes(page);

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#14171D] text-[#F4F2EE]"
        >
          {/* Viewer Top Bar */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-5 h-14 border-b border-white/10 bg-[#0B0D11]/95 backdrop-blur-md pt-safe shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15 transition-colors shrink-0"
                aria-label={t(lang, 'pdfClose')}
              >
                <X className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  {pickText(lang, item.titleEn, item.titleAr)}
                </p>
                <p className="text-[11px] text-white/55 truncate">
                  <span className="ltr-token font-mono">{course?.code}</span>
                  {item.compressedBytes ? (
                    <>
                      {' · '}
                      <span className="ltr-token font-mono">
                        {formatBytes(item.compressedBytes, lang)}
                      </span>
                    </>
                  ) : null}
                  {item.format === 'html' ? ` · ${t(lang, 'quizSandboxNote')}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {pdfDoc && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowThumbs((v) => !v)}
                    className={`h-9 w-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                      showThumbs ? 'bg-[#B50F31] text-white' : 'bg-white/8 hover:bg-white/15'
                    }`}
                    title={t(lang, 'pdfThumbnails')}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePageBookmark(item.id, page)}
                    className={`h-9 w-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                      isBookmarkedPage
                        ? 'bg-amber-500/25 text-amber-300'
                        : 'bg-white/8 hover:bg-white/15'
                    }`}
                    title={t(lang, 'pdfBookmarkPage')}
                  >
                    <Bookmark className={`w-4 h-4 ${isBookmarkedPage ? 'fill-current' : ''}`} />
                  </button>
                  <div className="hidden sm:flex items-center p-0.5 rounded-xl bg-white/8">
                    {(['paper', 'sepia', 'night'] as ReadMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setReadMode(m)}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                          readMode === m ? 'bg-white text-[#0B0D11]' : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {m === 'night' ? (
                          <Moon className="w-3 h-3" />
                        ) : m === 'paper' ? (
                          <Sun className="w-3 h-3" />
                        ) : null}
                        <span>
                          {t(
                            lang,
                            m === 'paper'
                              ? 'pdfModePaper'
                              : m === 'sepia'
                                ? 'pdfModeSepia'
                                : 'pdfModeNight'
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {blobUrl && (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="h-9 px-3 rounded-xl inline-flex items-center gap-1.5 bg-white/8 hover:bg-white/15 text-xs font-medium"
                  title={t(lang, 'pdfDownloadOriginal')}
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden md:inline">{t(lang, 'downloadFile')}</span>
                </button>
              )}
              {(item.driveUrl || course?.driveFolderUrl) && (
                <a
                  href={item.driveUrl || course?.driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15"
                  title={t(lang, 'openDriveVault')}
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {/* Resume banner */}
          <AnimatePresence>
            {resumedBanner && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-[#B50F31]/90 text-white text-xs px-4 py-1.5 flex items-center justify-center gap-3 shrink-0"
              >
                <span>
                  {t(lang, 'pdfResume')} <strong className="font-mono">{resumedBanner}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setResumedBanner(null);
                  }}
                  className="underline font-semibold"
                >
                  {t(lang, 'pdfPage')} 1
                </button>
                <button
                  type="button"
                  onClick={() => setResumedBanner(null)}
                  className="opacity-80 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Stage */}
          <div className="flex-1 flex min-h-0 overflow-hidden relative">
            {/* Quick Page Jump / Bookmarks Drawer */}
            <AnimatePresence>
              {showThumbs && pdfDoc && (
                <motion.aside
                  initial={{ x: lang === 'ar' ? 240 : -240, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: lang === 'ar' ? 240 : -240, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="w-56 bg-[#0B0D11] border-e border-white/10 overflow-y-auto p-3 shrink-0 z-20"
                >
                  {bookmarkedPages.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90 mb-1.5">
                        {t(lang, 'pdfBookmarkedPages')}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {bookmarkedPages
                          .slice()
                          .sort((a, b) => a - b)
                          .map((bp) => (
                            <button
                              key={bp}
                              type="button"
                              onClick={() => setPage(bp)}
                              className={`px-2 py-1 rounded-lg text-xs font-mono ${
                                page === bp
                                  ? 'bg-amber-400 text-[#0B0D11] font-bold'
                                  : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                              }`}
                            >
                              {bp}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45 mb-2">
                    {t(lang, 'pdfThumbnails')} ({numPages})
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Array.from({ length: numPages }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        className={`h-9 rounded-lg font-mono text-xs font-medium border transition-colors ${
                          page === n
                            ? 'bg-[#B50F31] border-[#B50F31] text-white'
                            : bookmarkedPages.includes(n)
                              ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                              : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/12'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>

            <div
              ref={stageRef}
              className="flex-1 overflow-auto flex flex-col items-center justify-start p-3 sm:p-6 bg-[#181B22]"
            >
              {loading && (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white/75">
                  <Loader2 className="w-8 h-8 animate-spin text-[#E02447]" />
                  <p className="text-sm font-medium">{t(lang, 'pdfLoading')}</p>
                </div>
              )}

              {error && !loading && (
                <div className="flex-1 flex flex-col items-center justify-center max-w-md text-center gap-3 px-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#B50F31]/20 text-[#E02447] flex items-center justify-center">
                    <FileWarning className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold">{t(lang, 'pdfError')}</h3>
                  <p className="text-xs text-white/60 leading-relaxed">{t(lang, 'pdfErrorHint')}</p>
                  <p className="text-[11px] font-mono text-white/40">{error}</p>
                  {(item.driveUrl || course?.driveFolderUrl) && (
                    <a
                      href={item.driveUrl || course?.driveFolderUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 h-10 px-4 rounded-xl inline-flex items-center gap-2 bg-[#B50F31] text-white text-sm font-semibold hover:bg-[#940C28]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{t(lang, 'openDriveVault')}</span>
                    </a>
                  )}
                </div>
              )}

              {htmlContent && !loading && (
                <iframe
                  title={pickText(lang, item.titleEn, item.titleAr)}
                  srcDoc={htmlContent}
                  sandbox="allow-scripts"
                  className="w-full max-w-4xl flex-1 min-h-[75vh] rounded-2xl bg-white border border-white/10 shadow-2xl"
                />
              )}

              {imageUrl && !loading && (
                <img
                  src={imageUrl}
                  alt={pickText(lang, item.titleEn, item.titleAr)}
                  className="max-w-full rounded-xl shadow-2xl"
                />
              )}

              {pdfDoc && !loading && (
                <div className="rounded-lg overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.55)] bg-white">
                  <canvas
                    ref={canvasRef}
                    className={`block transition-[filter] duration-200 pdf-filter-${readMode}`}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls for PDF */}
          {pdfDoc && !loading && (
            <div className="flex items-center justify-center gap-2 sm:gap-4 px-3 h-14 border-t border-white/10 bg-[#0B0D11]/95 backdrop-blur-md pb-safe shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                </button>
                <div className="flex items-center gap-1.5 text-xs font-mono px-2">
                  <input
                    type="number"
                    min={1}
                    max={numPages}
                    value={page}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v)) setPage(Math.max(1, Math.min(numPages, v)));
                    }}
                    className="w-12 h-8 text-center rounded-lg bg-white/10 text-white border border-white/15 focus:outline-none focus:border-[#E02447]"
                  />
                  <span className="text-white/55">
                    / {numPages}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={page >= numPages}
                  onClick={() => setPage((p) => Math.min(numPages, p + 1))}
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>

              <div className="w-px h-6 bg-white/12 hidden sm:block" />

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setFitWidth(false);
                    setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)));
                  }}
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15"
                  title={t(lang, 'pdfZoomOut')}
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitWidth(true)}
                  className={`h-9 px-2.5 rounded-xl inline-flex items-center gap-1 text-[11px] font-mono ${
                    fitWidth ? 'bg-[#B50F31] text-white' : 'bg-white/8 hover:bg-white/15'
                  }`}
                  title={t(lang, 'pdfFitWidth')}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t(lang, 'pdfFitWidth')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFitWidth(false);
                    setZoom((z) => Math.min(2.8, +(z + 0.2).toFixed(2)));
                  }}
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-white/8 hover:bg-white/15"
                  title={t(lang, 'pdfZoomIn')}
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
