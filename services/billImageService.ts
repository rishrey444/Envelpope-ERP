import { Product, SaleItem } from '../types';
import { getBrownBoxDimensionString } from '../utils';

export interface RenderedBillImage {
    blob: Blob;
    dataUrl: string;
    file: File;
    fileName: string;
    width: number;
    height: number;
}

export const normalizeWhatsAppDigits = (raw?: string): string => {
    const digits = (raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    return digits;
};

export const copyPngBlobToClipboard = async (blob: Blob): Promise<boolean> => {
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
            const ClipboardItemCtor = (window as any).ClipboardItem;
            await navigator.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })]);
            return true;
        }
    } catch {
        // Clipboard image write may be denied by permissions/browser
    }
    return false;
};

export const downloadPngBlob = (blob: Blob, fileName: string): void => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
};

export const shareBillImageAndText = async (opts: {
    file: File;
    title: string;
    text: string;
}): Promise<'SHARED' | 'UNSUPPORTED' | 'ABORTED'> => {
    try {
        const nav = navigator as any;
        if (typeof nav !== 'undefined' && typeof nav.share === 'function') {
            if (typeof nav.canShare === 'function' && !nav.canShare({ files: [opts.file] })) {
                return 'UNSUPPORTED';
            }
            await nav.share({
                files: [opts.file],
                title: opts.title,
                text: opts.text
            });
            return 'SHARED';
        }
    } catch (err: any) {
        if (err?.name === 'AbortError') return 'ABORTED';
        return 'UNSUPPORTED';
    }
    return 'UNSUPPORTED';
};

// --- INTERNAL CANVAS DRAWING HELPERS ---

const wrapTextLines = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
): string[] => {
    const words = (text || '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines: string[] = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
        const candidate = `${currentLine} ${words[i]}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
            currentLine = candidate;
        } else {
            lines.push(currentLine);
            currentLine = words[i];
        }
    }
    lines.push(currentLine);
    return lines;
};

const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string,
    stroke?: string,
    lineWidth = 2
) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
};

const finalizeCanvas = async (
    canvas: HTMLCanvasElement,
    fileName: string
): Promise<RenderedBillImage> => {
    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => {
            if (b) resolve(b);
            else reject(new Error('Failed to render bill image blob'));
        }, 'image/png', 1.0);
    });
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const file = new File([blob], fileName, { type: 'image/png' });
    return {
        blob,
        dataUrl,
        file,
        fileName,
        width: canvas.width,
        height: canvas.height
    };
};

// --- 1. BOX ORDER BILL IMAGE (BROWN & PRINTED) ---

export interface BoxOrderBillImageInput {
    type: 'BROWN' | 'PRINTED';
    recipientName: string;
    recipientPhone?: string;
    dateLabel: string;
    billRef: string;
    items: Array<{ product: Product; totalBoxes: number }>;
}

export const generateBoxOrderBillImage = async (
    input: BoxOrderBillImageInput
): Promise<RenderedBillImage> => {
    const scale = 2;
    const W = 900;
    const padX = 42;
    const contentW = W - padX * 2;
    const colSrW = 68;
    const colQtyW = 195;
    const colDescW = contentW - colSrW - colQtyW;

    // Pre-measure rows cleanly
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d')!;

    interface PreparedRow {
        sr: number;
        topLabel: string;
        mainLines: string[];
        qty: number;
        rowH: number;
    }

    const preparedRows: PreparedRow[] = input.items.map((entry, idx) => {
        const cap = entry.product.boxCapacity || (input.type === 'BROWN' ? 500 : 250);
        if (input.type === 'BROWN') {
            const dim = getBrownBoxDimensionString(entry.product);
            const mainText = `Box Size: ${dim} (${cap} Pcs)`;
            mCtx.font = '900 24px "JetBrains Mono", ui-monospace, monospace';
            const mainLines = wrapTextLines(mCtx, mainText, colDescW - 40);
            const rowH = Math.max(82, 34 + mainLines.length * 30 + 22);
            return {
                sr: idx + 1,
                topLabel: entry.product.name,
                mainLines,
                qty: entry.totalBoxes,
                rowH
            };
        } else {
            const topLabel = entry.product.size ? `Size / Quality: ${entry.product.size} (${cap} Pcs/Bx)` : `Printed Box (${cap} Pcs/Bx)`;
            mCtx.font = '900 22px Inter, system-ui, sans-serif';
            const mainLines = wrapTextLines(mCtx, entry.product.name, colDescW - 40);
            const rowH = Math.max(82, 32 + mainLines.length * 28 + 22);
            return {
                sr: idx + 1,
                topLabel,
                mainLines,
                qty: entry.totalBoxes,
                rowH
            };
        }
    });

    const totalBoxes = input.items.reduce((sum, item) => sum + item.totalBoxes, 0);

    const topSectionH = 212;
    const tableHeaderH = 54;
    const rowsTotalH = preparedRows.reduce((s, r) => s + r.rowH, 0);
    const tableTotalRowH = 62;
    const footerSectionH = 225;
    const totalH = 38 + topSectionH + tableHeaderH + rowsTotalH + tableTotalRowH + footerSectionH;

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    // Pure crisp white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, totalH);

    let y = 40;

    // Header Title + Date/Ref
    ctx.fillStyle = '#000000';
    ctx.font = '900 32px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(
        input.type === 'BROWN' ? 'BROWN BOX ORDER BILL' : 'PRINTED BOX ORDER BILL',
        padX,
        y
    );

    ctx.fillStyle = '#1F2937';
    ctx.font = '700 17px Inter, system-ui, sans-serif';
    ctx.fillText(
        input.type === 'BROWN' ? 'Factory Box Procurement Record' : 'Printing Department Order Record',
        padX,
        y + 42
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#000000';
    ctx.font = '900 20px Inter, system-ui, sans-serif';
    ctx.fillText(`Date: ${input.dateLabel}`, W - padX, y + 4);
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(`Bill Ref: ${input.billRef}`, W - padX, y + 32);

    // ORDER GIVEN TO rounded box
    const infoY = y + 84;
    const infoH = 96;
    drawRoundedRect(ctx, padX, infoY, contentW, infoH, 12, '#F9FAFB', '#000000', 2.5);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B5563';
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.fillText('ORDER GIVEN TO:', padX + 20, infoY + 18);

    ctx.fillStyle = '#000000';
    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.fillText((input.recipientName || 'SUPPLIER').toUpperCase(), padX + 20, infoY + 38);

    if (input.recipientPhone) {
        ctx.fillStyle = '#374151';
        ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`Ph: ${input.recipientPhone}`, padX + 20, infoY + 72);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B5563';
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.fillText('TOTAL BOXES REQUIRED:', W - padX - 20, infoY + 18);

    ctx.fillStyle = '#000000';
    ctx.font = '900 30px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${totalBoxes} Pcs`, W - padX - 20, infoY + 42);

    // Thick divider line below header
    const divY = infoY + infoH + 20;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(padX, divY);
    ctx.lineTo(W - padX, divY);
    ctx.stroke();

    // Table Start
    const tableY = divY + 24;
    const tableH = tableHeaderH + rowsTotalH + tableTotalRowH;

    // Header Row Background
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(padX, tableY, contentW, tableHeaderH);

    ctx.fillStyle = '#000000';
    ctx.font = '900 16px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'center';
    ctx.fillText('Sr #', padX + colSrW / 2, tableY + tableHeaderH / 2);

    ctx.textAlign = 'left';
    ctx.fillText(
        input.type === 'BROWN' ? 'Box Size / Item Description' : 'Box Variant / Product Size',
        padX + colSrW + 20,
        tableY + tableHeaderH / 2
    );

    ctx.textAlign = 'right';
    ctx.fillText('Quantity (Boxes)', padX + contentW - 20, tableY + tableHeaderH / 2);

    // Table Rows
    let curY = tableY + tableHeaderH;
    preparedRows.forEach((row) => {
        // Horizontal separator below row
        ctx.strokeStyle = '#D1D5DB';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padX, curY + row.rowH);
        ctx.lineTo(W - padX, curY + row.rowH);
        ctx.stroke();

        // Sr #
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000000';
        ctx.font = '700 19px Inter, system-ui, sans-serif';
        ctx.fillText(String(row.sr), padX + colSrW / 2, curY + row.rowH / 2);

        // Description & Box Size
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#4B5563';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.fillText(row.topLabel, padX + colSrW + 20, curY + 16);

        ctx.fillStyle = '#000000';
        ctx.font = input.type === 'BROWN'
            ? '900 24px "JetBrains Mono", ui-monospace, monospace'
            : '900 21px Inter, system-ui, sans-serif';
        row.mainLines.forEach((line, lIdx) => {
            ctx.fillText(line, padX + colSrW + 20, curY + 40 + lIdx * 30);
        });

        // Qty
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000000';
        ctx.font = '900 26px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(String(row.qty), padX + contentW - 22, curY + row.rowH / 2);

        curY += row.rowH;
    });

    // Total Footer Row
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(padX, curY, contentW, tableTotalRowH);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, curY);
    ctx.lineTo(W - padX, curY);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#000000';
    ctx.font = '900 20px Inter, system-ui, sans-serif';
    ctx.fillText(
        input.type === 'BROWN' ? 'TOTAL BROWN BOXES' : 'TOTAL PRINTED BOXES',
        padX + colSrW + colDescW - 20,
        curY + tableTotalRowH / 2
    );

    ctx.font = '900 28px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(String(totalBoxes), padX + contentW - 22, curY + tableTotalRowH / 2);

    // Outer table border & column borders
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(padX, tableY, contentW, tableH);

    // Header bottom line
    ctx.beginPath();
    ctx.moveTo(padX, tableY + tableHeaderH);
    ctx.lineTo(W - padX, tableY + tableHeaderH);
    ctx.stroke();

    // Vertical column borders
    ctx.beginPath();
    ctx.moveTo(padX + colSrW, tableY);
    ctx.lineTo(padX + colSrW, tableY + tableH);
    ctx.moveTo(padX + colSrW + colDescW, tableY);
    ctx.lineTo(padX + colSrW + colDescW, tableY + tableH);
    ctx.stroke();

    // Dashed Footer Divider
    const footY = curY + tableTotalRowH + 42;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();
    ctx.restore();

    // Instructions & Signatures
    const sigTextY = footY + 28;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(input.type === 'BROWN' ? 'Special Instructions:' : 'Printing Instructions:', padX, sigTextY);

    ctx.fillStyle = '#1F2937';
    ctx.font = '400 14px Inter, system-ui, sans-serif';
    const leftInstr = input.type === 'BROWN'
        ? 'Please supply standard brown corrugated packaging boxes according to the sizes specified above.'
        : 'Please print branding and product variant specifications accurately as per design master.';
    wrapTextLines(ctx, leftInstr, contentW * 0.45).forEach((ln, idx) => {
        ctx.fillText(ln, padX, sigTextY + 20 + idx * 19);
    });

    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(
        input.type === 'BROWN' ? 'Delivery Confirmation:' : 'Printing Department Confirmation:',
        W - padX,
        sigTextY
    );
    ctx.fillStyle = '#1F2937';
    ctx.font = '400 14px Inter, system-ui, sans-serif';
    ctx.fillText(
        input.type === 'BROWN' ? 'Please sign upon accepting the order.' : 'Please verify quantities and sign upon acceptance.',
        W - padX,
        sigTextY + 20
    );

    const sigLineY = sigTextY + 106;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX, sigLineY);
    ctx.lineTo(padX + contentW * 0.44, sigLineY);
    ctx.moveTo(W - padX - contentW * 0.44, sigLineY);
    ctx.lineTo(W - padX, sigLineY);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PREPARED BY (FACTORY SUPERVISOR)', padX, sigLineY + 10);

    ctx.textAlign = 'right';
    ctx.fillText(
        `ORDER RECEIVED BY (${(input.recipientName || 'SUPPLIER').toUpperCase()})`,
        W - padX,
        sigLineY + 10
    );

    const slug = input.type === 'BROWN' ? 'brown_box_order' : 'printed_box_order';
    return finalizeCanvas(canvas, `${slug}_${input.billRef}.png`);
};

// --- 2. QUOTATION IMAGE ---

export interface QuotationImageInput {
    customerName: string;
    date: string;
    isDetailed: boolean;
    customerLocation?: string;
    transportMode?: string;
    busName?: string;
    transportPersonNumber?: string;
    items: SaleItem[];
    subtotal: number;
    packingCharge?: number;
    cartonCount?: number;
    packingRatePerCarton?: number;
    tokenAmount?: number;
    isGstApplicable: boolean;
    gstAmount: number;
    finalTotal: number;
}

export const generateQuotationImage = async (
    input: QuotationImageInput
): Promise<RenderedBillImage> => {
    const scale = 2;
    const W = 900;
    const padX = 44;
    const contentW = W - padX * 2;
    const colDescW = 400;
    const colQtyW = 115;
    const colRateW = 140;
    const colAmtW = contentW - colDescW - colQtyW - colRateW;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d')!;
    mCtx.font = '700 17px Inter, system-ui, sans-serif';

    const rows = input.items.map((item, idx) => {
        const lines = wrapTextLines(mCtx, item.productName, colDescW - 24);
        const rowH = Math.max(54, lines.length * 22 + 24);
        return {
            idx: idx + 1,
            lines,
            qty: item.quantity,
            rate: item.unitPrice,
            amount: (item.quantity / 1000) * item.unitPrice,
            rowH
        };
    });

    const hasMetaExtras = input.isDetailed && Boolean(
        input.customerLocation ||
        (input.transportMode && input.transportMode !== 'NONE') ||
        (input.cartonCount && input.cartonCount > 0)
    );
    const headerH = hasMetaExtras ? 202 : 145;
    const tableHeadH = 44;
    const rowsH = rows.reduce((s, r) => s + r.rowH, 0);
    const totalsH =
        115 +
        ((input.packingCharge || 0) > 0 ? 34 : 0) +
        ((input.tokenAmount || 0) > 0 ? 34 : 0) +
        (input.isGstApplicable ? 44 : 0);
    const footerH = 84;
    const totalH = 40 + headerH + tableHeadH + rowsH + totalsH + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, totalH);

    // Header
    let y = 42;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#111827';
    ctx.font = '900 32px Inter, system-ui, sans-serif';
    ctx.fillText((input.customerName || 'CUSTOMER').toUpperCase(), W / 2, y);

    y += 42;
    drawRoundedRect(ctx, W / 2 - 120, y, 240, 30, 6, '#111827');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('QUOTATION (ESTIMATE)', W / 2, y + 15);

    y += 44;
    ctx.textBaseline = 'top';
    if (hasMetaExtras) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#374151';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        let leftY = y;
        if (input.customerLocation) {
            ctx.fillText(`Location: ${input.customerLocation}`, padX, leftY);
            leftY += 20;
        }
        if (input.transportMode && input.transportMode !== 'NONE') {
            const ph = input.transportPersonNumber ? ` | Ph: ${input.transportPersonNumber}` : '';
            ctx.fillText(`Transport / Bus: ${input.busName || input.transportMode}${ph}`, padX, leftY);
            leftY += 20;
        }
        if ((input.cartonCount || 0) > 0) {
            ctx.fillStyle = '#111827';
            ctx.fillText(`Total Cartons: ${input.cartonCount}`, padX, leftY);
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = '#4B5563';
        ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`Date: ${input.date}`, W - padX, y + 6);
        y += 63;
    } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4B5563';
        ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`Date: ${input.date}`, W / 2, y);
        y += 28;
    }

    // Thick top border
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(W - padX, y);
    ctx.stroke();

    // Table Header
    const tY = y + 18;
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(padX, tY, contentW, tableHeadH);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, tY);
    ctx.lineTo(W - padX, tY);
    ctx.moveTo(padX, tY + tableHeadH);
    ctx.lineTo(W - padX, tY + tableHeadH);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = '900 13px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('DESCRIPTION', padX + 12, tY + tableHeadH / 2);
    ctx.textAlign = 'right';
    ctx.fillText('QTY (PCS)', padX + colDescW + colQtyW - 12, tY + tableHeadH / 2);
    ctx.fillText('RATE (/1K)', padX + colDescW + colQtyW + colRateW - 12, tY + tableHeadH / 2);
    ctx.fillText('AMOUNT', W - padX - 12, tY + tableHeadH / 2);

    // Rows
    let curY = tY + tableHeadH;
    rows.forEach((row) => {
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#111827';
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        row.lines.forEach((ln, lIdx) => {
            ctx.fillText(ln, padX + 12, curY + 13 + lIdx * 21);
        });

        ctx.textAlign = 'right';
        ctx.font = '600 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(row.qty.toLocaleString(), padX + colDescW + colQtyW - 12, curY + 14);
        ctx.fillText(`₹${row.rate.toFixed(2)}`, padX + colDescW + colQtyW + colRateW - 12, curY + 14);
        ctx.font = '900 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${row.amount.toFixed(2)}`, W - padX - 12, curY + 14);

        curY += row.rowH;
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, curY);
        ctx.lineTo(W - padX, curY);
        ctx.stroke();
    });

    // Totals block
    curY += 12;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX, curY);
    ctx.lineTo(W - padX, curY);
    ctx.stroke();

    curY += 16;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#374151';
    ctx.font = '700 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Subtotal', padX + 12, curY + 10);
    ctx.textAlign = 'right';
    ctx.font = '700 16px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${input.subtotal.toFixed(2)}`, W - padX - 12, curY + 10);
    curY += 32;

    if ((input.packingCharge || 0) > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#374151';
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        const packLabel = (input.cartonCount || 0) > 0 && (input.packingRatePerCarton || 0) > 0
            ? `Packing & Forwarding (${input.cartonCount} Ctns × ₹${input.packingRatePerCarton})`
            : 'Packing & Forwarding';
        ctx.fillText(packLabel, padX + 12, curY + 10);
        ctx.textAlign = 'right';
        ctx.font = '700 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${(input.packingCharge || 0).toFixed(2)}`, W - padX - 12, curY + 10);
        curY += 32;
    }

    if ((input.tokenAmount || 0) > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#374151';
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        ctx.fillText('Token Charge', padX + 12, curY + 10);
        ctx.textAlign = 'right';
        ctx.font = '700 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${(input.tokenAmount || 0).toFixed(2)}`, W - padX - 12, curY + 10);
        curY += 32;
    }

    if (input.isGstApplicable) {
        drawRoundedRect(ctx, padX, curY, contentW, 38, 8, '#FFFBEB', '#FCD34D', 1.5);
        ctx.fillStyle = '#78350F';
        ctx.font = '900 15px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('GST (18%)', padX + 14, curY + 19);
        ctx.textAlign = 'right';
        ctx.font = '900 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`+₹${input.gstAmount.toFixed(2)}`, W - padX - 14, curY + 19);
        curY += 48;
    }

    drawRoundedRect(ctx, padX, curY, contentW, 54, 10, '#F3F4F6', '#111827', 2.5);
    ctx.fillStyle = '#111827';
    ctx.font = '900 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GRAND TOTAL', padX + 18, curY + 27);
    ctx.textAlign = 'right';
    ctx.font = '900 26px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${input.finalTotal.toFixed(2)}`, W - padX - 18, curY + 27);

    curY += 78;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B7280';
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('THANK YOU FOR YOUR BUSINESS', W / 2, curY);
    ctx.fillText('QUOTATION VALIDITY SUBJECT TO PAPER RATE CONFIRMATION', W / 2, curY + 20);

    const safeSlug = (input.customerName || 'quotation').replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
    return finalizeCanvas(canvas, `quotation_${safeSlug}.png`);
};

// --- 3. POS BILL IMAGE (CASH VOUCHER STRIP OR FULL A4 INVOICE) ---

export interface PosBillImageInput {
    sale: {
        id: string;
        billNumber?: string;
        customerName: string;
        date: string;
        paymentMode: 'CASH' | 'CREDIT' | 'WHOLESALE' | 'UPI' | 'QUOTATION';
        total: number;
        subtotal: number;
        items: SaleItem[];
        billType?: 'NORMAL' | 'DETAILED';
        customerLocation?: string;
        transportPersonNumber?: string;
        transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
        busName?: string;
        packingCharge?: number;
        cartonCount?: number;
        packingRatePerCarton?: number;
        tokenAmount?: number;
        paymentStatus?: 'PAID' | 'PARTIAL' | 'PENDING';
        amountPaid?: number;
        balanceDue?: number;
    };
    billFormat: 'COMPACT_STRIP' | 'FULL_A4';
    formattedDate: string;
}

export const generatePosBillImage = async (
    input: PosBillImageInput
): Promise<RenderedBillImage> => {
    const { sale, billFormat, formattedDate } = input;
    const isQuotation = sale.paymentMode === 'QUOTATION';
    const isDetailed =
        sale.billType === 'DETAILED' ||
        Boolean(
            sale.customerLocation ||
            sale.busName ||
            (sale.packingCharge && sale.packingCharge > 0) ||
            (sale.cartonCount && sale.cartonCount > 0) ||
            (sale.tokenAmount && sale.tokenAmount > 0)
        );
    const billNo = sale.billNumber || (sale.id ? (sale.id.length > 6 ? sale.id.slice(-6).toUpperCase() : sale.id) : 'NEW');
    const totalQty = sale.items.reduce((sum, item) => sum + item.quantity, 0);

    const scale = 2;
    const W = 900;
    const padX = 40;
    const contentW = W - padX * 2;
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d')!;

    if (billFormat === 'COMPACT_STRIP') {
        // EXACT REPLICA OF CASH SALE VOUCHER STRIP
        const colSrW = 54;
        const colQtyW = 128;
        const colRateW = 120;
        const colAmtW = 135;
        const colDescW = contentW - colSrW - colQtyW - colRateW - colAmtW;

        mCtx.font = '900 15px Inter, system-ui, sans-serif';
        const rows = sale.items.map((it, idx) => {
            const lines = wrapTextLines(mCtx, it.productName, colDescW - 18);
            const rowH = Math.max(44, lines.length * 20 + 18);
            return {
                sr: idx + 1,
                lines,
                qty: it.quantity,
                rate: it.unitPrice,
                amt: (it.quantity / 1000) * it.unitPrice,
                rowH
            };
        });

        const headerH = 164;
        const tableHeadH = 38;
        const rowsH = rows.reduce((s, r) => s + r.rowH, 0);
        const footerH = 128;
        const totalH = 32 + headerH + tableHeadH + rowsH + footerH;

        const canvas = document.createElement('canvas');
        canvas.width = W * scale;
        canvas.height = totalH * scale;
        const ctx = canvas.getContext('2d')!;
        ctx.scale(scale, scale);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, totalH);

        let y = 32;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#000000';
        ctx.font = '900 26px Inter, system-ui, sans-serif';
        ctx.fillText('CASH SALE VOUCHER', padX, y);
        ctx.fillStyle = '#374151';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.fillText('Cash Counter Billing Memo  •  Official Sale Receipt', padX, y + 30);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#000000';
        ctx.font = '900 14px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`VOUCHER #: #${billNo}`, W - padX, y + 2);
        ctx.fillStyle = '#374151';
        ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(formattedDate, W - padX, y + 24);

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(padX, y + 54);
        ctx.lineTo(W - padX, y + 54);
        ctx.stroke();

        // Customer & payment box
        const barY = y + 66;
        drawRoundedRect(ctx, padX, barY, contentW, 64, 8, '#F3F4F6', '#000000', 2);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4B5563';
        ctx.font = '900 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText('CUSTOMER NAME / M/S:', padX + 14, barY + 12);
        ctx.fillStyle = '#000000';
        ctx.font = '900 18px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText((sale.customerName || 'CASH CUSTOMER (WALK-IN)').toUpperCase(), padX + 14, barY + 30);

        drawRoundedRect(ctx, W - padX - 215, barY + 15, 200, 34, 6, '#000000');
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`PAYMENT: ${sale.paymentMode || 'CASH'} (PAID)`, W - padX - 115, barY + 32);

        // Table
        const tY = barY + 80;
        const tableH = tableHeadH + rowsH;
        ctx.fillStyle = '#E5E7EB';
        ctx.fillRect(padX, tY, contentW, tableHeadH);

        ctx.fillStyle = '#000000';
        ctx.font = '900 12px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText('#', padX + colSrW / 2, tY + tableHeadH / 2);
        ctx.textAlign = 'left';
        ctx.fillText('ITEM DESCRIPTION & SIZE', padX + colSrW + 10, tY + tableHeadH / 2);
        ctx.textAlign = 'right';
        ctx.fillText('QTY (PCS)', padX + colSrW + colDescW + colQtyW - 10, tY + tableHeadH / 2);
        ctx.fillText('RATE (/1K)', padX + colSrW + colDescW + colQtyW + colRateW - 10, tY + tableHeadH / 2);
        ctx.fillText('AMOUNT (₹)', W - padX - 10, tY + tableHeadH / 2);

        let curY = tY + tableHeadH;
        rows.forEach((row) => {
            ctx.textBaseline = 'top';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#000000';
            ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(String(row.sr), padX + colSrW / 2, curY + 13);

            ctx.textAlign = 'left';
            ctx.font = '900 15px Inter, system-ui, sans-serif';
            row.lines.forEach((ln, lIdx) => {
                ctx.fillText(ln, padX + colSrW + 10, curY + 12 + lIdx * 20);
            });

            ctx.textAlign = 'right';
            ctx.font = '900 14px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`${row.qty.toLocaleString()} pcs`, padX + colSrW + colDescW + colQtyW - 10, curY + 13);
            ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`₹${row.rate.toFixed(2)}`, padX + colSrW + colDescW + colQtyW + colRateW - 10, curY + 13);
            ctx.font = '900 14px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`₹${row.amt.toFixed(2)}`, W - padX - 10, curY + 13);

            curY += row.rowH;
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padX, curY);
            ctx.lineTo(W - padX, curY);
            ctx.stroke();
        });

        // Table borders
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(padX, tY, contentW, tableH);
        ctx.beginPath();
        ctx.moveTo(padX, tY + tableHeadH);
        ctx.lineTo(W - padX, tY + tableHeadH);
        let xCursor = padX + colSrW;
        ctx.moveTo(xCursor, tY); ctx.lineTo(xCursor, tY + tableH);
        xCursor += colDescW;
        ctx.moveTo(xCursor, tY); ctx.lineTo(xCursor, tY + tableH);
        xCursor += colQtyW;
        ctx.moveTo(xCursor, tY); ctx.lineTo(xCursor, tY + tableH);
        xCursor += colRateW;
        ctx.moveTo(xCursor, tY); ctx.lineTo(xCursor, tY + tableH);
        ctx.stroke();

        // Bottom Summary & Net Total
        const sumY = curY + 16;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(padX, sumY);
        ctx.lineTo(W - padX, sumY);
        ctx.stroke();

        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#374151';
        ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
        const stripCartonSuffix = (sale.cartonCount || 0) > 0 ? ` | Cartons: ${sale.cartonCount}` : '';
        ctx.fillText(`Total Items: ${sale.items.length} | Total Qty: ${totalQty.toLocaleString()} pcs${stripCartonSuffix}`, padX, sumY + 14);
        if ((sale.packingCharge || 0) > 0 || (sale.tokenAmount || 0) > 0) {
            ctx.fillStyle = '#4B5563';
            ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
            const extraParts: string[] = [];
            if ((sale.packingCharge || 0) > 0) extraParts.push(`P&F: ₹${(sale.packingCharge || 0).toFixed(0)}`);
            if ((sale.tokenAmount || 0) > 0) extraParts.push(`Token: ₹${(sale.tokenAmount || 0).toFixed(0)}`);
            ctx.fillText(extraParts.join(' · '), padX, sumY + 34);
        }

        drawRoundedRect(ctx, W - padX - 280, sumY + 12, 280, 42, 6, '#E5E7EB', '#000000', 2);
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.font = '900 18px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`NET TOTAL: ₹${sale.total.toFixed(2)}`, W - padX - 140, sumY + 33);

        ctx.textBaseline = 'top';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(padX, sumY + 78);
        ctx.lineTo(padX + 185, sumY + 78);
        ctx.moveTo(W - padX - 205, sumY + 78);
        ctx.lineTo(W - padX, sumY + 78);
        ctx.stroke();

        ctx.fillStyle = '#1F2937';
        ctx.font = '900 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText("CUSTOMER'S SIGNATURE", padX, sumY + 84);
        ctx.textAlign = 'right';
        ctx.fillText('CASHIER / AUTH. SIGNATORY', W - padX, sumY + 84);

        return finalizeCanvas(canvas, `cash_voucher_${billNo}.png`);
    }

    // FULL A4 INVOICE / DETAILED BILL
    const billTitle = isQuotation
        ? 'QUOTATION / ESTIMATE'
        : sale.paymentMode === 'CREDIT'
        ? 'RETAIL SALE MEMO (CREDIT)'
        : isDetailed
        ? 'DETAILED CASH INVOICE'
        : 'CASH SALE MEMO';

    const colSrW = 54;
    const colQtyW = 132;
    const colRateW = 128;
    const colAmtW = 136;
    const colDescW = contentW - colSrW - colQtyW - colRateW - colAmtW;

    mCtx.font = '700 16px Inter, system-ui, sans-serif';
    const rows = sale.items.map((item, idx) => {
        const lines = wrapTextLines(mCtx, item.productName, colDescW - 20);
        const rowH = Math.max(50, lines.length * 22 + 22);
        return {
            sr: idx + 1,
            lines,
            qty: item.quantity,
            rate: item.unitPrice,
            amt: (item.quantity / 1000) * item.unitPrice,
            rowH
        };
    });

    const hasPaidOrDue = ((sale.balanceDue || 0) > 0) || ((sale.amountPaid || 0) > 0 && sale.paymentStatus === 'PARTIAL');
    const headerBandH = 104;
    const metaBoxH = (sale.cartonCount || 0) > 0 ? 150 : 132;
    const tableHeadH = 44;
    const rowsH = rows.reduce((s, r) => s + r.rowH, 0);
    const totalsH =
        120 +
        ((sale.packingCharge || 0) > 0 ? 32 : 0) +
        ((sale.tokenAmount || 0) > 0 ? 32 : 0) +
        (hasPaidOrDue ? 62 : 0);
    const footerH = 110;
    const totalH = 36 + headerBandH + metaBoxH + tableHeadH + rowsH + totalsH + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, totalH);

    // Top Header
    let y = 38;
    drawRoundedRect(ctx, W / 2 - 190, y, 380, 44, 10, '#111827', '#111827', 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(billTitle, W / 2, y + 22);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#6B7280';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.fillText('SALES & ORDER BILLING RECORD', W / 2, y + 54);

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX, y + 84);
    ctx.lineTo(W - padX, y + 84);
    ctx.stroke();

    // Metadata
    const metaY = y + 104;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.fillText('CUSTOMER / M/S:', padX, metaY);

    ctx.fillStyle = '#111827';
    ctx.font = '900 26px Inter, system-ui, sans-serif';
    ctx.fillText(sale.customerName || 'Walk-in Customer', padX, metaY + 20);

    let subY = metaY + 56;
    ctx.fillStyle = '#374151';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    if (sale.customerLocation) {
        ctx.fillText(`Location: ${sale.customerLocation}`, padX, subY);
        subY += 22;
    }
    if (sale.transportMode && sale.transportMode !== 'NONE') {
        const prefix = sale.transportMode === 'BUS' ? 'Bus:' : 'Transport:';
        const phoneSuffix = sale.transportPersonNumber ? ` (Ph: ${sale.transportPersonNumber})` : '';
        ctx.fillText(`${prefix} ${sale.busName || 'Standard Delivery'}${phoneSuffix}`, padX, subY);
        subY += 22;
    }
    if ((sale.cartonCount || 0) > 0) {
        ctx.fillStyle = '#111827';
        ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`Total Cartons: ${sale.cartonCount}`, padX, subY);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '900 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('INVOICE DETAILS:', W - padX, metaY);

    ctx.fillStyle = '#111827';
    ctx.font = '900 16px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`Bill No: #${billNo}`, W - padX, metaY + 22);

    ctx.fillStyle = '#4B5563';
    ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`Date: ${formattedDate}`, W - padX, metaY + 48);
    ctx.fillText(`Payment: ${sale.paymentMode}`, W - padX, metaY + 70);

    // Table
    const tY = metaY + metaBoxH - 12;
    ctx.fillStyle = '#F9FAFB';
    ctx.fillRect(padX, tY, contentW, tableHeadH);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, tY);
    ctx.lineTo(W - padX, tY);
    ctx.moveTo(padX, tY + tableHeadH);
    ctx.lineTo(W - padX, tY + tableHeadH);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = '900 13px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('#', padX + 12, tY + tableHeadH / 2);
    ctx.fillText('DESCRIPTION & SIZE', padX + colSrW + 8, tY + tableHeadH / 2);
    ctx.textAlign = 'right';
    ctx.fillText('QUANTITY', padX + colSrW + colDescW + colQtyW - 12, tY + tableHeadH / 2);
    ctx.fillText('RATE (/1K)', padX + colSrW + colDescW + colQtyW + colRateW - 12, tY + tableHeadH / 2);
    ctx.fillText('AMOUNT (₹)', W - padX - 12, tY + tableHeadH / 2);

    let curY = tY + tableHeadH;
    rows.forEach((row) => {
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6B7280';
        ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(String(row.sr), padX + 12, curY + 14);

        ctx.fillStyle = '#111827';
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        row.lines.forEach((ln, lIdx) => {
            ctx.fillText(ln, padX + colSrW + 8, curY + 13 + lIdx * 21);
        });

        ctx.textAlign = 'right';
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`${row.qty.toLocaleString()} pcs`, padX + colSrW + colDescW + colQtyW - 12, curY + 14);
        ctx.fillStyle = '#374151';
        ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${row.rate.toFixed(2)}`, padX + colSrW + colDescW + colQtyW + colRateW - 12, curY + 14);
        ctx.fillStyle = '#111827';
        ctx.font = '900 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${row.amt.toFixed(2)}`, W - padX - 12, curY + 14);

        curY += row.rowH;
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, curY);
        ctx.lineTo(W - padX, curY);
        ctx.stroke();
    });

    // Totals
    curY += 12;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX, curY);
    ctx.lineTo(W - padX, curY);
    ctx.stroke();

    curY += 16;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
    const cartonLine = (sale.cartonCount || 0) > 0 ? `  |  Cartons: ${sale.cartonCount}` : '';
    ctx.fillText(`Total Items: ${sale.items.length}  |  Total Qty: ${totalQty.toLocaleString()} pcs${cartonLine}`, padX, curY + 4);

    const totBoxX = W - padX - 380;
    let totY = curY;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Subtotal:', totBoxX, totY + 12);
    ctx.textAlign = 'right';
    ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${sale.subtotal.toFixed(2)}`, W - padX - 10, totY + 12);
    totY += 28;

    if ((sale.packingCharge || 0) > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4B5563';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        const pLabel = (sale.cartonCount || 0) > 0 && (sale.packingRatePerCarton || 0) > 0
            ? `P&F (${sale.cartonCount} Ctn × ₹${sale.packingRatePerCarton}):`
            : 'Packing & Forwarding:';
        ctx.fillText(pLabel, totBoxX, totY + 12);
        ctx.textAlign = 'right';
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${(sale.packingCharge || 0).toFixed(2)}`, W - padX - 10, totY + 12);
        totY += 28;
    }

    if ((sale.tokenAmount || 0) > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4B5563';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.fillText('Token Charge:', totBoxX, totY + 12);
        ctx.textAlign = 'right';
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${(sale.tokenAmount || 0).toFixed(2)}`, W - padX - 10, totY + 12);
        totY += 28;
    }

    drawRoundedRect(ctx, totBoxX - 8, totY + 4, 388, 48, 8, '#F3F4F6', '#111827', 2);
    ctx.fillStyle = '#111827';
    ctx.font = '900 19px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GRAND TOTAL:', totBoxX + 6, totY + 28);
    ctx.textAlign = 'right';
    ctx.font = '900 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${sale.total.toFixed(2)}`, W - padX - 12, totY + 28);

    if (hasPaidOrDue) {
        totY += 62;
        const paidAmt = sale.amountPaid || 0;
        const dueAmt = sale.balanceDue !== undefined ? sale.balanceDue : Math.max(0, sale.total - paidAmt);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#047857';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.fillText('Amount Paid:', totBoxX, totY + 8);
        ctx.textAlign = 'right';
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${paidAmt.toFixed(2)}`, W - padX - 10, totY + 8);

        totY += 26;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#B91C1C';
        ctx.font = '900 15px Inter, system-ui, sans-serif';
        ctx.fillText('BALANCE DUE:', totBoxX, totY + 8);
        ctx.textAlign = 'right';
        ctx.font = '900 17px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`₹${dueAmt.toFixed(2)}`, W - padX - 10, totY + 8);
    }

    // Terms & Signatory
    const footY = totY + (hasPaidOrDue ? 42 : 76);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();
    ctx.restore();

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#374151';
    ctx.font = '700 12px Inter, system-ui, sans-serif';
    ctx.fillText('Terms & Conditions:', padX, footY + 16);
    ctx.fillStyle = '#6B7280';
    ctx.font = '400 12px Inter, system-ui, sans-serif';
    ctx.fillText('1. Goods once sold will not be taken back or exchanged.', padX, footY + 34);
    ctx.fillText('2. Thank you for your business!', padX, footY + 52);

    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W - padX - 200, footY + 48);
    ctx.lineTo(W - padX, footY + 48);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('Authorized Signatory', W - padX - 14, footY + 56);

    const slug = isDetailed ? 'detailed_bill' : 'cash_invoice';
    return finalizeCanvas(canvas, `${slug}_${billNo}.png`);
};

// --- 4. BUYER PAYMENT STATEMENT & DUE REMINDER IMAGE ---

export interface BuyerStatementLine {
    label: string;
    dateLabel: string;
    daysDue: number;
    billAmount: number;
    paidAmount: number;
    dueAmount: number;
}

export interface BuyerStatementImageInput {
    buyerName: string;
    phone?: string;
    location?: string;
    asOfDate: string;
    creditDays?: number;
    oldestDueDays: number;
    totalDue: number;
    lines: BuyerStatementLine[];
    recentPayments?: Array<{ dateLabel: string; amount: number; mode: string }>;
}

export const generateBuyerStatementImage = async (
    input: BuyerStatementImageInput
): Promise<RenderedBillImage> => {
    const scale = 2;
    const W = 900;
    const padX = 42;
    const contentW = W - padX * 2;
    const colSrW = 48;
    const colDateW = 112;
    const colDaysW = 92;
    const colAmtW = 112;
    const colPaidW = 104;
    const colDueW = 122;
    const colDescW = contentW - colSrW - colDateW - colDaysW - colAmtW - colPaidW - colDueW;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d')!;
    mCtx.font = '700 15px Inter, system-ui, sans-serif';

    const prepared = input.lines.map((line, idx) => {
        const wrapped = wrapTextLines(mCtx, line.label, colDescW - 18);
        const rowH = Math.max(48, wrapped.length * 20 + 20);
        return { sr: idx + 1, wrapped, line, rowH };
    });

    const recentPayCount = Math.min(3, input.recentPayments?.length || 0);
    const headerH = 205;
    const tableHeadH = 44;
    const rowsH = Math.max(54, prepared.reduce((s, r) => s + r.rowH, 0));
    const totalRowH = 54;
    const recentH = recentPayCount > 0 ? 46 + recentPayCount * 24 : 0;
    const footerH = 95;
    const totalH = 36 + headerH + tableHeadH + rowsH + totalRowH + recentH + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, totalH);

    let y = 38;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.fillText('PAYMENT DUE STATEMENT', padX, y);

    ctx.fillStyle = '#4B5563';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText('Pending Bills & Outstanding Balance Summary', padX, y + 36);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`Statement Date: ${input.asOfDate}`, W - padX, y + 6);
    if (input.creditDays !== undefined) {
        ctx.fillStyle = '#4B5563';
        ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`Terms: ${input.creditDays} Days`, W - padX, y + 28);
    }

    // Party + Total Due Box
    const boxY = y + 72;
    drawRoundedRect(ctx, padX, boxY, contentW, 102, 10, '#F9FAFB', '#111827', 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6B7280';
    ctx.font = '900 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('BUYER / PARTY ACCOUNT:', padX + 18, boxY + 14);
    ctx.fillStyle = '#111827';
    ctx.font = '900 24px Inter, system-ui, sans-serif';
    ctx.fillText((input.buyerName || 'BUYER').toUpperCase(), padX + 18, boxY + 32);

    const subMeta = [input.location, input.phone ? `Ph: ${input.phone}` : ''].filter(Boolean).join('  ·  ');
    if (subMeta) {
        ctx.fillStyle = '#374151';
        ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(subMeta, padX + 18, boxY + 68);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B91C1C';
    ctx.font = '900 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('NET BALANCE DUE:', W - padX - 18, boxY + 14);
    ctx.font = '900 28px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${input.totalDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, W - padX - 18, boxY + 32);
    ctx.fillStyle = input.oldestDueDays > (input.creditDays || 15) ? '#B91C1C' : '#374151';
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
        input.totalDue > 0 ? `Oldest Due Age: ${input.oldestDueDays} Days` : 'All Settled',
        W - padX - 18,
        boxY + 70
    );

    // Table Header
    const tY = boxY + 124;
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(padX, tY, contentW, tableHeadH);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, tY); ctx.lineTo(W - padX, tY);
    ctx.moveTo(padX, tY + tableHeadH); ctx.lineTo(W - padX, tY + tableHeadH);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('#', padX + colSrW / 2, tY + tableHeadH / 2);
    ctx.textAlign = 'left';
    ctx.fillText('BILL / PARTICULARS', padX + colSrW + 8, tY + tableHeadH / 2);
    ctx.textAlign = 'right';
    ctx.fillText('DATE', padX + colSrW + colDescW + colDateW - 8, tY + tableHeadH / 2);
    ctx.fillText('AGE', padX + colSrW + colDescW + colDateW + colDaysW - 8, tY + tableHeadH / 2);
    ctx.fillText('BILL AMT', padX + colSrW + colDescW + colDateW + colDaysW + colAmtW - 8, tY + tableHeadH / 2);
    ctx.fillText('PAID', padX + colSrW + colDescW + colDateW + colDaysW + colAmtW + colPaidW - 8, tY + tableHeadH / 2);
    ctx.fillText('DUE (₹)', W - padX - 10, tY + tableHeadH / 2);

    let curY = tY + tableHeadH;
    if (prepared.length === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#6B7280';
        ctx.font = '600 14px Inter, system-ui, sans-serif';
        ctx.fillText('No pending bills or dues.', W / 2, curY + 26);
        curY += 54;
    } else {
        prepared.forEach((row) => {
            ctx.textBaseline = 'top';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#4B5563';
            ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(String(row.sr), padX + colSrW / 2, curY + 14);

            ctx.textAlign = 'left';
            ctx.fillStyle = '#111827';
            ctx.font = '700 14px Inter, system-ui, sans-serif';
            row.wrapped.forEach((ln, idx) => {
                ctx.fillText(ln, padX + colSrW + 8, curY + 13 + idx * 20);
            });

            ctx.textAlign = 'right';
            ctx.fillStyle = '#374151';
            ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(row.line.dateLabel, padX + colSrW + colDescW + colDateW - 8, curY + 14);

            ctx.fillStyle = row.line.daysDue > (input.creditDays || 15) ? '#B91C1C' : '#374151';
            ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`${row.line.daysDue}d`, padX + colSrW + colDescW + colDateW + colDaysW - 8, curY + 14);

            ctx.fillStyle = '#374151';
            ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`₹${row.line.billAmount.toLocaleString('en-IN')}`, padX + colSrW + colDescW + colDateW + colDaysW + colAmtW - 8, curY + 14);
            ctx.fillStyle = '#047857';
            ctx.fillText(`₹${row.line.paidAmount.toLocaleString('en-IN')}`, padX + colSrW + colDescW + colDateW + colDaysW + colAmtW + colPaidW - 8, curY + 14);
            ctx.fillStyle = '#B91C1C';
            ctx.font = '900 14px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`₹${row.line.dueAmount.toLocaleString('en-IN')}`, W - padX - 10, curY + 14);

            curY += row.rowH;
            ctx.strokeStyle = '#E5E7EB';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padX, curY);
            ctx.lineTo(W - padX, curY);
            ctx.stroke();
        });
    }

    // Total row
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(padX, curY, contentW, totalRowH);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, curY); ctx.lineTo(W - padX, curY);
    ctx.moveTo(padX, curY + totalRowH); ctx.lineTo(W - padX, curY + totalRowH);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '900 15px Inter, system-ui, sans-serif';
    ctx.fillText('TOTAL OUTSTANDING BALANCE', padX + 12, curY + totalRowH / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#B91C1C';
    ctx.font = '900 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`₹${input.totalDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, W - padX - 12, curY + totalRowH / 2);

    curY += totalRowH + 18;

    if (recentPayCount > 0 && input.recentPayments) {
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#374151';
        ctx.font = '900 12px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText('RECENT PAYMENTS RECEIVED:', padX, curY);
        curY += 20;
        input.recentPayments.slice(0, 3).forEach(rp => {
            ctx.fillStyle = '#047857';
            ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillText(`• ${rp.dateLabel} — ₹${rp.amount.toLocaleString('en-IN')} (${rp.mode})`, padX + 8, curY);
            curY += 22;
        });
        curY += 12;
    }

    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.fillText('Kindly arrange payment at your earliest convenience and share payment screenshot.', W / 2, curY + 8);
    ctx.fillStyle = '#6B7280';
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('THANK YOU FOR YOUR BUSINESS', W / 2, curY + 32);

    const safeSlug = (input.buyerName || 'buyer').replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
    return finalizeCanvas(canvas, `statement_${safeSlug}.png`);
};
