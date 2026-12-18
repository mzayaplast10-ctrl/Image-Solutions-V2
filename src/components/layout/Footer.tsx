import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.tsx';
import { SECTIONS } from '../../registry/tools.ts';

export function Footer() {
  const { t } = useApp();

  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="text-lg font-bold text-[var(--text-primary)]">
              {t('Image Solutions – حلول الصور', 'Image Solutions')}
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'منصة أدوات عملية لمعالجة الصور والمستندات والملفات والنصوص بسرعة وخصوصية عالية، بأدوات محلية تعمل داخل متصفحك وخدمات ذكية موثوقة.',
                'Practical platform for images, PDFs, files, and text—combining instant client-side processing with reliable server-side AI workflows.'
              )}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('أقسام المنصة', 'Platform Sections')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {SECTIONS.map((sec) => (
                <li key={sec.id}>
                  <Link to={`/sections/${sec.id}`} className="hover:text-[var(--text-primary)] hover:underline">
                    {t(sec.nameAr, sec.nameEn)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t('أدوات سريعة', 'Quick Links')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/tools/image/resize-image" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('تغيير حجم الصورة', 'Resize Image')}
                </Link>
              </li>
              <li>
                <Link to="/tools/image/compress-image" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('ضغط الصور', 'Compress Image')}
                </Link>
              </li>
              <li>
                <Link to="/tools/image/batch-images" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('المعالجة الجماعية', 'Batch Processing')}
                </Link>
              </li>
              <li>
                <Link to="/tools/image/ai-image-generator" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('توليد الصور بالذكاء الاصطناعي', 'AI Image Generator')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/merge-pdf" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('دمج وتنظيم صفحات PDF', 'Merge & Organize PDF Pages')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/images-to-pdf" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('تحويل الصور وPDF', 'Images & PDF Converter')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/compress-pdf" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('ضغط وتنظيف PDF', 'Compress & Clean PDF')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/pdf-editor" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('محرر وتوقيع PDF', 'PDF Editor & Sign')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/pdf-search-extract" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('بحث واستخراج PDF', 'Search & Extract PDF')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/protect-unlock-pdf" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('حماية وطمس ومقارنة PDF', 'Protect, Redact & Compare PDF')}
                </Link>
              </li>
              <li>
                <Link to="/tools/pdf/word-pdf-converter" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('تحويل Word وExcel وPPTX وPDF', 'Office (DOCX/XLSX/PPTX) ↔ PDF')}
                </Link>
              </li>
              <li>
                <Link to="/tools/file/csv-json-converter" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('تحويل CSV ↔ JSON وMarkdown وفحص الملفات', 'CSV ↔ JSON, Markdown & Metadata (F-1)')}
                </Link>
              </li>
              <li>
                <Link to="/tools/file/office-to-pdf" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('تحويل Office وOpenDocument وCSV ↔ Excel (F-2)', 'Office, ODF & CSV ↔ XLSX (F-2)')}
                </Link>
              </li>
              <li>
                <Link to="/tools/file/archive-zip-manager" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('إدارة الأرشيف ZIP/TAR/GZ وEPUB وXML/YAML (F-3)', 'Archives (ZIP/TAR/GZ), EPUB & XML/YAML (F-3)')}
                </Link>
              </li>
              <li>
                <Link to="/tools/file/sql-sqlite-converter" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('محول SQL والترجمات وفحص البصمة والتقسيم (F-4)', 'SQL, Subtitles & Hash/Binary/Split (F-4)')}
                </Link>
              </li>
              <li>
                <Link to="/ai-governance" className="hover:text-[var(--text-primary)] hover:underline">
                  {t('مصفوفة قرارات الذكاء (I-9)', 'AI Decisions & Cost Matrix (I-9)')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <span>© {new Date().getFullYear()} {t('Image Solutions – حلول الصور', 'Image Solutions')}</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/downloads/image-solutions-stage-f4.zip"
              download="image-solutions-stage-f4.zip"
              className="font-semibold text-[var(--accent-text)] hover:underline"
            >
              {t('تنزيل حزمة المرحلة F-4 (ZIP)', 'Download Stage F-4 Archive (ZIP)')}
            </a>
            <span>
              {t(
                'المعالجة المحلية تتم داخل متصفحك دون رفع ملفاتك إلا في الأدوات السحابية الموضحة صراحة.',
                'Local tools run strictly in your browser; files are never uploaded unless explicitly using a server tool.'
              )}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
