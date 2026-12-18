import {
  LineCapStyle,
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFOptionList,
  PDFRadioGroup,
  PDFRef,
  PDFSignature,
  PDFString,
  PDFTextField,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import {
  hexToPdfRgb,
  isWinAnsiSafe,
  loadPdfResilient,
  type PdfStampRasterPayload,
} from './pdfOptimizeEngine.ts';

export type PdfEditorToolMode =
  | 'select'
  | 'text'
  | 'image'
  | 'signature'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'note'
  | 'pen'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'form-text'
  | 'form-checkbox'
  | 'form-signature';

export interface NormalizedPdfBox {
  x: number; // 0..1 from left
  y: number; // 0..1 from top
  width: number; // 0..1
  height: number; // 0..1
}

export interface PdfOverlayBase extends NormalizedPdfBox {
  id: string;
  pageNumber: number; // 1-based
  opacity: number; // 0.05..1
}

export interface PdfTextOverlayItem extends PdfOverlayBase {
  kind: 'text';
  text: string;
  fontSizePt: number;
  colorHex: string;
  backgroundHex: string | null;
  align: 'left' | 'center' | 'right';
}

export interface PdfImageOverlayItem extends PdfOverlayBase {
  kind: 'image' | 'signature';
  imageDataUrl: string;
  label: string;
}

export interface PdfMarkupOverlayItem extends PdfOverlayBase {
  kind: 'highlight' | 'underline' | 'strikeout';
  colorHex: string;
  strokeWidthPt: number;
}

export interface PdfNoteOverlayItem extends PdfOverlayBase {
  kind: 'note';
  author: string;
  text: string;
  colorHex: string;
  createdAtIso: string;
}

export interface PdfShapeOverlayItem extends PdfOverlayBase {
  kind: 'shape';
  shapeType: 'rect' | 'ellipse' | 'arrow';
  strokeHex: string;
  fillHex: string | null;
  strokeWidthPt: number;
}

export interface PdfPenOverlayItem extends PdfOverlayBase {
  kind: 'pen';
  /** Stroke points in 0..1 relative to the overlay box [x, y, width, height] */
  points: Array<{ nx: number; ny: number }>;
  strokeHex: string;
  strokeWidthPt: number;
}

export interface PdfFormFieldOverlayItem extends PdfOverlayBase {
  kind: 'form-field';
  fieldType: 'text' | 'checkbox' | 'signature';
  fieldName: string;
  defaultValue: string;
  checked: boolean;
}

export type PdfPageOverlayItem =
  | PdfTextOverlayItem
  | PdfImageOverlayItem
  | PdfMarkupOverlayItem
  | PdfNoteOverlayItem
  | PdfShapeOverlayItem
  | PdfPenOverlayItem
  | PdfFormFieldOverlayItem;

export type PdfAcroFieldKind =
  | 'text'
  | 'checkbox'
  | 'dropdown'
  | 'radio'
  | 'optionlist'
  | 'signature';

export interface PdfAcroWidgetRect {
  pageNumber: number; // 1-based
  box: NormalizedPdfBox;
}

export interface PdfAcroFieldEntry {
  name: string;
  kind: PdfAcroFieldKind;
  value: string;
  checked: boolean;
  options: string[];
  isReadOnly: boolean;
  widgets: PdfAcroWidgetRect[];
}

export interface PdfFormFillUpdate {
  name: string;
  kind: PdfAcroFieldKind;
  value?: string;
  checked?: boolean;
}

export interface PdfEditorApplyReport {
  originalBytes: number;
  outputBytes: number;
  pageCount: number;
  addedTextCount: number;
  addedImageCount: number;
  addedSignatureCount: number;
  addedMarkupCount: number;
  addedNoteCount: number;
  addedShapeOrPenCount: number;
  createdFormFieldCount: number;
  updatedFormFieldCount: number;
  flattenedForms: boolean;
  warnings: string[];
}

/**
 * Decodes a base64 PNG/JPEG data URL safely into raw bytes (works in Browser & Node).
 */
export function decodeImageDataUrl(dataUrl: string): { bytes: Uint8Array; kind: 'png' | 'jpg' } {
  const trimmed = dataUrl.trim();
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(trimmed);
  if (!match) {
    throw new Error('صيغة الصورة غير صالحة للتضمين في PDF (يُقبل PNG أو JPG). / Invalid image data URL.');
  }
  const mime = match[1].toLowerCase();
  const b64 = match[2];
  let binaryStr: string;
  if (typeof atob === 'function') {
    binaryStr = atob(b64);
  } else {
    binaryStr = Buffer.from(b64, 'base64').toString('binary');
  }
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i += 1) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return {
    bytes,
    kind: mime.includes('png') ? 'png' : 'jpg',
  };
}

/**
 * Converts a top-left normalized box (0..1) into bottom-left PDF point coordinates.
 */
export function normalizedBoxToPdfRect(
  box: NormalizedPdfBox,
  pageWidthPt: number,
  pageHeightPt: number
): { x: number; y: number; width: number; height: number } {
  const width = Math.max(4, box.width * pageWidthPt);
  const height = Math.max(4, box.height * pageHeightPt);
  const x = Math.max(0, Math.min(pageWidthPt - width, box.x * pageWidthPt));
  const topY = Math.max(0, Math.min(pageHeightPt - height, box.y * pageHeightPt));
  const y = Math.max(0, pageHeightPt - topY - height);
  return { x, y, width, height };
}

/**
 * Extracts all existing AcroForm fields from a PDF along with their normalized widget coordinates.
 */
export async function inspectPdfFormFields(
  pdfBytes: Uint8Array,
  lenientRepair = true
): Promise<{ pageCount: number; fields: PdfAcroFieldEntry[]; warnings: string[] }> {
  const { doc, repairedModeUsed } = await loadPdfResilient(pdfBytes, lenientRepair);
  const warnings: string[] = repairedModeUsed
    ? ['تم فتح المستند عبر وضع الاسترداد المرن لتجاوز أخطاء بنية طفيفة.']
    : [];
  const pageCount = doc.getPageCount();
  const pages = doc.getPages();
  const pageRefMap = new Map<PDFRef, number>();
  pages.forEach((p, idx) => {
    pageRefMap.set(p.ref, idx + 1);
  });

  const entries: PdfAcroFieldEntry[] = [];
  let fields = [] as ReturnType<ReturnType<PDFDocument['getForm']>['getFields']>;
  try {
    fields = doc.getForm().getFields();
  } catch {
    return { pageCount, fields: [], warnings };
  }

  for (const field of fields) {
    let kind: PdfAcroFieldKind = 'text';
    let value = '';
    let checked = false;
    let options: string[] = [];

    if (field instanceof PDFTextField) {
      kind = 'text';
      try {
        value = field.getText() ?? '';
      } catch {
        value = '';
      }
    } else if (field instanceof PDFCheckBox) {
      kind = 'checkbox';
      try {
        checked = field.isChecked();
      } catch {
        checked = false;
      }
    } else if (field instanceof PDFDropdown) {
      kind = 'dropdown';
      try {
        options = field.getOptions();
        value = field.getSelected()[0] ?? '';
      } catch {
        options = [];
      }
    } else if (field instanceof PDFRadioGroup) {
      kind = 'radio';
      try {
        options = field.getOptions();
        value = field.getSelected() ?? '';
      } catch {
        options = [];
      }
    } else if (field instanceof PDFOptionList) {
      kind = 'optionlist';
      try {
        options = field.getOptions();
        value = field.getSelected()[0] ?? '';
      } catch {
        options = [];
      }
    } else if (field instanceof PDFSignature) {
      kind = 'signature';
      value = '';
    } else {
      continue;
    }

    const widgets: PdfAcroWidgetRect[] = [];
    try {
      const acroWidgets = field.acroField.getWidgets();
      for (const w of acroWidgets) {
        const rect = w.getRectangle();
        const pRef = w.P();
        let pageNumber = pRef ? pageRefMap.get(pRef) ?? 1 : 1;
        // Fallback scan if /P ref absent
        if (!pRef) {
          for (let i = 0; i < pages.length; i += 1) {
            const annots = pages[i].node.Annots();
            if (annots) {
              for (let k = 0; k < annots.size(); k += 1) {
                const looked = doc.context.lookup(annots.get(k));
                if (looked === w.dict) {
                  pageNumber = i + 1;
                  break;
                }
              }
            }
          }
        }
        const targetPage = pages[pageNumber - 1] ?? pages[0];
        if (targetPage && rect) {
          const { width: pw, height: ph } = targetPage.getSize();
          if (pw > 0 && ph > 0) {
            const normW = Math.max(0.02, Math.min(1, rect.width / pw));
            const normH = Math.max(0.015, Math.min(1, rect.height / ph));
            const normX = Math.max(0, Math.min(1 - normW, rect.x / pw));
            const normY = Math.max(0, Math.min(1 - normH, (ph - rect.y - rect.height) / ph));
            widgets.push({
              pageNumber,
              box: { x: normX, y: normY, width: normW, height: normH },
            });
          }
        }
      }
    } catch {
      // Ignore malformed widget bounds cleanly
    }

    entries.push({
      name: field.getName(),
      kind,
      value,
      checked,
      options,
      isReadOnly: field.isReadOnly(),
      widgets,
    });
  }

  return { pageCount, fields: entries, warnings };
}

/**
 * Registers an authentic `/FT /Sig` AcroForm signature field + widget annotation on a PDF page.
 */
function addSignatureAcroField(
  doc: PDFDocument,
  pageIndex: number,
  fieldName: string,
  rect: { x: number; y: number; width: number; height: number }
): void {
  const form = doc.getForm();
  const page = doc.getPage(pageIndex);

  const existingNames = new Set(form.getFields().map((f) => f.getName()));
  let finalName = fieldName.trim() || `Signature_${pageIndex + 1}`;
  let suffix = 2;
  while (existingNames.has(finalName)) {
    finalName = `${fieldName.trim() || 'Signature'}_${suffix}`;
    suffix += 1;
  }

  const sigDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Widget'),
    FT: PDFName.of('Sig'),
    T: PDFString.of(finalName),
    F: PDFNumber.of(4),
    Rect: [rect.x, rect.y, rect.x + rect.width, rect.y + rect.height],
    P: page.ref,
    MK: doc.context.obj({
      BC: [0.49, 0.23, 0.93],
      BG: [0.97, 0.95, 1.0],
    }),
    BS: doc.context.obj({
      W: PDFNumber.of(1.2),
      S: PDFName.of('D'),
    }),
  });

  const sigRef = doc.context.register(sigDict);
  form.acroForm.addField(sigRef);
  page.node.addAnnot(sigRef);

  // Subtle dashed guide frame so signature placeholder is visually legible in all PDF viewers
  page.drawRectangle({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    borderColor: rgb(0.49, 0.23, 0.93),
    borderWidth: 1,
    borderDashArray: [4, 3],
    color: rgb(0.49, 0.23, 0.93),
    opacity: 0.06,
    borderOpacity: 0.7,
  });
}

/**
 * Adds a standard PDF /Annot /Subtype /Text popup note + subtle visual callout badge on the page.
 */
function addPdfStickyNoteAnnotation(
  doc: PDFDocument,
  pageIndex: number,
  note: PdfNoteOverlayItem,
  rect: { x: number; y: number; width: number; height: number },
  noteNumber: number,
  latinFont: Awaited<ReturnType<PDFDocument['embedFont']>>
): void {
  const page = doc.getPage(pageIndex);
  const color = hexToPdfRgb(note.colorHex);
  const pinSize = Math.max(16, Math.min(28, Math.min(rect.width, rect.height)));
  const cx = rect.x + pinSize / 2;
  const cy = rect.y + rect.height - pinSize / 2;

  // Draw crisp numbered pin badge so note stays visible even in lightweight viewers
  page.drawCircle({
    x: cx,
    y: cy,
    size: pinSize / 2,
    color,
    opacity: Math.max(0.75, note.opacity),
    borderColor: rgb(1, 1, 1),
    borderWidth: 1.4,
  });
  const label = `#${noteNumber}`;
  const labelW = latinFont.widthOfTextAtSize(label, 8.5);
  page.drawText(label, {
    x: cx - labelW / 2,
    y: cy - 3,
    size: 8.5,
    font: latinFont,
    color: rgb(1, 1, 1),
  });

  // Also register real PDF /Text popup annotation with Unicode UTF-16BE string (`PDFHexString.fromText`)
  const fullContents = note.author.trim()
    ? `${note.author.trim()}: ${note.text.trim()}`
    : note.text.trim();
  const annotDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Text'),
    Rect: [cx - pinSize / 2, cy - pinSize / 2, cx + pinSize / 2, cy + pinSize / 2],
    Contents: PDFHexString.fromText(fullContents || 'Note'),
    T: PDFHexString.fromText(note.author.trim() || 'Reviewer'),
    C: [0.96, 0.62, 0.04],
    Name: PDFName.of('Comment'),
    Open: false,
    F: PDFNumber.of(4),
  });
  const annotRef = doc.context.register(annotDict);
  page.node.addAnnot(annotRef);
}

/**
 * Applies all interactive PDF Editor additions, annotations, signatures, shapes, pen strokes,
 * and AcroForm field fills/creations cleanly onto a PDF document.
 */
export async function applyPdfEditorEdits(
  pdfBytes: Uint8Array,
  options: {
    items: PdfPageOverlayItem[];
    formUpdates?: PdfFormFillUpdate[];
    flattenForms?: boolean;
    repairStructure?: boolean;
    renderUnicodeText?: (
      text: string,
      fontSizePt: number,
      colorHex: string
    ) => Promise<PdfStampRasterPayload>;
  }
): Promise<{ bytes: Uint8Array; report: PdfEditorApplyReport }> {
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    throw new Error('ملف PDF المصدر فارغ. / Source PDF bytes are empty.');
  }

  const { doc, repairedModeUsed } = await loadPdfResilient(pdfBytes, options.repairStructure ?? true);
  const warnings: string[] = repairedModeUsed
    ? ['تم تطبيق التعديلات مع استخدام الاسترداد المرن لإصلاح أخطاء طفيفة في البنية.']
    : [];
  const pageCount = doc.getPageCount();
  const latinFont = await doc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);
  const embeddedImages = new Map<string, Awaited<ReturnType<PDFDocument['embedPng']>>>();

  async function getEmbeddedImage(dataUrl: string) {
    const cached = embeddedImages.get(dataUrl);
    if (cached) return cached;
    const { bytes, kind } = decodeImageDataUrl(dataUrl);
    const img = kind === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    embeddedImages.set(dataUrl, img);
    return img;
  }

  let addedTextCount = 0;
  let addedImageCount = 0;
  let addedSignatureCount = 0;
  let addedMarkupCount = 0;
  let addedNoteCount = 0;
  let addedShapeOrPenCount = 0;
  let createdFormFieldCount = 0;
  let updatedFormFieldCount = 0;

  // 1. Update existing AcroForm fields first
  if (options.formUpdates && options.formUpdates.length > 0) {
    const form = doc.getForm();
    for (const upd of options.formUpdates) {
      try {
        const field = form.getFieldMaybe(upd.name);
        if (!field || field.isReadOnly()) continue;
        if (field instanceof PDFTextField && typeof upd.value === 'string') {
          field.setText(upd.value);
          updatedFormFieldCount += 1;
        } else if (field instanceof PDFCheckBox && typeof upd.checked === 'boolean') {
          if (upd.checked) field.check();
          else field.uncheck();
          updatedFormFieldCount += 1;
        } else if (
          (field instanceof PDFDropdown ||
            field instanceof PDFRadioGroup ||
            field instanceof PDFOptionList) &&
          typeof upd.value === 'string' &&
          upd.value
        ) {
          field.select(upd.value);
          updatedFormFieldCount += 1;
        }
      } catch {
        warnings.push(`تعذر تحديث الحقل "${upd.name}".`);
      }
    }
  }

  // 2. Render & embed all page overlay items in sequence
  let noteCounter = 0;
  const form = doc.getForm();
  const existingFormNames = new Set(form.getFields().map((f) => f.getName()));

  for (const item of options.items) {
    const pageIndex = Math.max(0, Math.min(pageCount - 1, item.pageNumber - 1));
    const page = doc.getPage(pageIndex);
    const { width: pageW, height: pageH } = page.getSize();
    const rect = normalizedBoxToPdfRect(item, pageW, pageH);

    if (item.kind === 'text') {
      const content = item.text.trim();
      if (!content) continue;
      if (item.backgroundHex) {
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          color: hexToPdfRgb(item.backgroundHex),
          opacity: Math.max(0.1, item.opacity),
        });
      }

      if (isWinAnsiSafe(content)) {
        const lines = content.split(/\r?\n/);
        const lineHeight = Math.max(10, item.fontSizePt * 1.28);
        lines.forEach((line, lineIdx) => {
          const textW = bodyFont.widthOfTextAtSize(line, item.fontSizePt);
          let tx = rect.x + 4;
          if (item.align === 'center') tx = rect.x + Math.max(0, (rect.width - textW) / 2);
          else if (item.align === 'right') tx = Math.max(rect.x, rect.x + rect.width - textW - 4);
          const ty = rect.y + rect.height - item.fontSizePt - lineIdx * lineHeight;
          if (ty >= rect.y - 4) {
            page.drawText(line, {
              x: tx,
              y: ty,
              size: item.fontSizePt,
              font: bodyFont,
              color: hexToPdfRgb(item.colorHex),
              opacity: item.opacity,
            });
          }
        });
      } else if (options.renderUnicodeText) {
        const payload = await options.renderUnicodeText(content, item.fontSizePt, item.colorHex);
        const pngImg = await doc.embedPng(payload.pngBytes);
        const drawW = Math.min(rect.width, payload.widthPt);
        const drawH = Math.min(rect.height, (drawW / Math.max(1, payload.widthPt)) * payload.heightPt);
        let tx = rect.x;
        if (item.align === 'center') tx = rect.x + Math.max(0, (rect.width - drawW) / 2);
        else if (item.align === 'right') tx = Math.max(rect.x, rect.x + rect.width - drawW);
        page.drawImage(pngImg, {
          x: tx,
          y: rect.y + Math.max(0, rect.height - drawH),
          width: drawW,
          height: drawH,
          opacity: item.opacity,
        });
      } else {
        warnings.push('تم تجاوز نص غير لاتيني لعدم توفر مصيّر النصوص النقطية.');
        continue;
      }
      addedTextCount += 1;
    } else if (item.kind === 'image' || item.kind === 'signature') {
      const img = await getEmbeddedImage(item.imageDataUrl);
      page.drawImage(img, {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        opacity: item.opacity,
      });
      if (item.kind === 'signature') addedSignatureCount += 1;
      else addedImageCount += 1;
    } else if (item.kind === 'highlight') {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        color: hexToPdfRgb(item.colorHex),
        opacity: Math.min(0.45, Math.max(0.12, item.opacity)),
      });
      addedMarkupCount += 1;
    } else if (item.kind === 'underline') {
      const yLine = rect.y + 1.5;
      page.drawLine({
        start: { x: rect.x, y: yLine },
        end: { x: rect.x + rect.width, y: yLine },
        thickness: Math.max(1, item.strokeWidthPt),
        color: hexToPdfRgb(item.colorHex),
        opacity: item.opacity,
        lineCap: LineCapStyle.Round,
      });
      addedMarkupCount += 1;
    } else if (item.kind === 'strikeout') {
      const yMid = rect.y + rect.height / 2;
      page.drawLine({
        start: { x: rect.x, y: yMid },
        end: { x: rect.x + rect.width, y: yMid },
        thickness: Math.max(1, item.strokeWidthPt),
        color: hexToPdfRgb(item.colorHex),
        opacity: item.opacity,
        lineCap: LineCapStyle.Round,
      });
      addedMarkupCount += 1;
    } else if (item.kind === 'note') {
      noteCounter += 1;
      addPdfStickyNoteAnnotation(doc, pageIndex, item, rect, noteCounter, latinFont);
      addedNoteCount += 1;
    } else if (item.kind === 'shape') {
      const strokeColor = hexToPdfRgb(item.strokeHex);
      const fillColor = item.fillHex ? hexToPdfRgb(item.fillHex) : undefined;
      if (item.shapeType === 'rect') {
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          borderColor: strokeColor,
          borderWidth: item.strokeWidthPt,
          color: fillColor,
          opacity: fillColor ? item.opacity * 0.28 : 0,
          borderOpacity: item.opacity,
        });
      } else if (item.shapeType === 'ellipse') {
        page.drawEllipse({
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          xScale: rect.width / 2,
          yScale: rect.height / 2,
          borderColor: strokeColor,
          borderWidth: item.strokeWidthPt,
          color: fillColor,
          opacity: fillColor ? item.opacity * 0.28 : 0,
          borderOpacity: item.opacity,
        });
      } else if (item.shapeType === 'arrow') {
        // Draw bottom-left -> top-right diagonally across box
        const sx = rect.x;
        const sy = rect.y + rect.height * 0.5;
        const ex = rect.x + rect.width;
        const ey = rect.y + rect.height * 0.5;
        page.drawLine({
          start: { x: sx, y: sy },
          end: { x: ex, y: ey },
          thickness: item.strokeWidthPt,
          color: strokeColor,
          opacity: item.opacity,
          lineCap: LineCapStyle.Round,
        });
        const headLen = Math.max(7, Math.min(20, rect.width * 0.24));
        const wingY = Math.max(4, Math.min(12, rect.height * 0.38));
        page.drawLine({
          start: { x: ex, y: ey },
          end: { x: ex - headLen, y: ey + wingY },
          thickness: item.strokeWidthPt,
          color: strokeColor,
          opacity: item.opacity,
          lineCap: LineCapStyle.Round,
        });
        page.drawLine({
          start: { x: ex, y: ey },
          end: { x: ex - headLen, y: ey - wingY },
          thickness: item.strokeWidthPt,
          color: strokeColor,
          opacity: item.opacity,
          lineCap: LineCapStyle.Round,
        });
      }
      addedShapeOrPenCount += 1;
    } else if (item.kind === 'pen') {
      if (item.points.length >= 2) {
        const strokeColor = hexToPdfRgb(item.strokeHex);
        for (let i = 1; i < item.points.length; i += 1) {
          const prev = item.points[i - 1];
          const curr = item.points[i];
          const x1 = rect.x + prev.nx * rect.width;
          const y1 = rect.y + (1 - prev.ny) * rect.height;
          const x2 = rect.x + curr.nx * rect.width;
          const y2 = rect.y + (1 - curr.ny) * rect.height;
          page.drawLine({
            start: { x: x1, y: y1 },
            end: { x: x2, y: y2 },
            thickness: item.strokeWidthPt,
            color: strokeColor,
            opacity: item.opacity,
            lineCap: LineCapStyle.Round,
          });
        }
        addedShapeOrPenCount += 1;
      }
    } else if (item.kind === 'form-field') {
      let baseName = item.fieldName.trim() || `field_${pageIndex + 1}`;
      let idx = 2;
      while (existingFormNames.has(baseName)) {
        baseName = `${item.fieldName.trim() || 'field'}_${idx}`;
        idx += 1;
      }
      existingFormNames.add(baseName);

      if (item.fieldType === 'text') {
        const tf = form.createTextField(baseName);
        if (item.defaultValue && isWinAnsiSafe(item.defaultValue)) {
          tf.setText(item.defaultValue);
        }
        tf.addToPage(page, {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          textColor: rgb(0.08, 0.08, 0.12),
          backgroundColor: rgb(0.97, 0.98, 1),
          borderColor: rgb(0.49, 0.23, 0.93),
          borderWidth: 1.2,
          font: bodyFont,
        });
      } else if (item.fieldType === 'checkbox') {
        const cb = form.createCheckBox(baseName);
        const side = Math.max(12, Math.min(rect.width, rect.height));
        cb.addToPage(page, {
          x: rect.x,
          y: rect.y + Math.max(0, (rect.height - side) / 2),
          width: side,
          height: side,
          textColor: rgb(0.49, 0.23, 0.93),
          backgroundColor: rgb(1, 1, 1),
          borderColor: rgb(0.35, 0.35, 0.45),
          borderWidth: 1.2,
        });
        if (item.checked) cb.check();
      } else {
        addSignatureAcroField(doc, pageIndex, baseName, rect);
      }
      createdFormFieldCount += 1;
    }
  }

  // 3. Optional Flatten
  if (options.flattenForms) {
    try {
      form.flatten();
    } catch {
      warnings.push('بعض حقول النماذج المتقدمة لم تقبل التسطيح التلقائي.');
    }
  }

  const outBytes = await doc.save({ useObjectStreams: true });

  return {
    bytes: outBytes,
    report: {
      originalBytes: pdfBytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount,
      addedTextCount,
      addedImageCount,
      addedSignatureCount,
      addedMarkupCount,
      addedNoteCount,
      addedShapeOrPenCount,
      createdFormFieldCount,
      updatedFormFieldCount,
      flattenedForms: Boolean(options.flattenForms),
      warnings,
    },
  };
}
