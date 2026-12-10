import React, { useState, useEffect } from 'react';
import { Printer, X, RotateCcw, Truck, MapPin, Scissors, FileText, MessageCircle, Copy, Download, Share2, Check, Image as ImageIcon } from 'lucide-react';
import { SaleItem } from '../types';
import {
    RenderedBillImage,
    generatePosBillImage,
    copyPngBlobToClipboard,
    downloadPngBlob,
    shareBillImageAndText,
    normalizeWhatsAppDigits
} from '../services/billImageService';

interface BillModalProps {
    sale: {
        id: string;
        billNumber?: string;
        customerName: string;
        customerPhone?: string;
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
        dispatchStatus?: 'DELIVERED' | 'PENDING';
        paymentStatus?: 'PAID' | 'PARTIAL' | 'PENDING';
        amountPaid?: number;
        balanceDue?: number;
        packStatus?: 'PACK_NOW' | 'PACK_LATER' | 'NOT_APPLICABLE' | 'PACKED';
    };
    onClose: () => void;
    isPreview?: boolean;
    onEdit?: () => void;
    onWhatsAppSent?: () => void;
}

export const BillModal: React.FC<BillModalProps> = ({ sale, onClose, isPreview = false, onEdit, onWhatsAppSent }) => {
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
    const displayBillNo = sale.billNumber?.trim() || (sale.id ? (sale.id.length > 6 ? sale.id.slice(-6).toUpperCase() : sale.id) : 'NEW');
    const paidAmt = sale.amountPaid || 0;
    const dueAmt = sale.balanceDue !== undefined ? sale.balanceDue : Math.max(0, sale.total - paidAmt);
    const hasPaidOrDue = dueAmt > 0 || (paidAmt > 0 && sale.paymentStatus === 'PARTIAL');

    // Default to COMPACT_STRIP (4" x 10" horizontal cash voucher) for normal counter cash/UPI bills, and FULL_A4 for Detailed Bills / Credit
    const [billFormat, setBillFormat] = useState<'COMPACT_STRIP' | 'FULL_A4'>(
        !isDetailed && (sale.paymentMode === 'CASH' || sale.paymentMode === 'UPI') ? 'COMPACT_STRIP' : 'FULL_A4'
    );

    const [waOpen, setWaOpen] = useState(false);
    const [waPhone, setWaPhone] = useState(sale.customerPhone || sale.transportPersonNumber || '');
    const [waImage, setWaImage] = useState<RenderedBillImage | null>(null);
    const [waRendering, setWaRendering] = useState(false);
    const [waStatus, setWaStatus] = useState<string | null>(null);

    const handlePrint = () => {
        try {
            window.print();
        } catch (e) {
            console.error('Print error:', e);
        }
    };

    let isIframe = false;
    try {
        isIframe = window.self !== window.top;
    } catch (e) {
        isIframe = true;
    }

    const billTitle = isQuotation
        ? 'QUOTATION / ESTIMATE'
        : sale.paymentMode === 'CREDIT'
        ? 'RETAIL SALE MEMO (CREDIT)'
        : isDetailed
        ? 'DETAILED CASH INVOICE'
        : 'CASH SALE MEMO';

    const formattedDate = (() => {
        try {
            const d = new Date(sale.date);
            return isNaN(d.getTime()) ? sale.date : d.toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }) + ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        } catch {
            return sale.date;
        }
    })();

    const totalQty = sale.items.reduce((sum, item) => sum + item.quantity, 0);

    const buildBillImage = async (targetFormat: 'COMPACT_STRIP' | 'FULL_A4', autoCopy = false) => {
        setWaRendering(true);
        setWaStatus(null);
        try {
            const rendered = await generatePosBillImage({
                sale,
                billFormat: targetFormat,
                formattedDate
            });
            setWaImage(rendered);
            if (autoCopy) {
                const copied = await copyPngBlobToClipboard(rendered.blob);
                if (copied) {
                    setWaStatus('Bill image copied to clipboard! Press Ctrl+V / Paste inside WhatsApp.');
                }
            }
        } catch (err) {
            console.error('POS bill image generation failed:', err);
            setWaStatus('Failed to render bill image. Please try again.');
        } finally {
            setWaRendering(false);
        }
    };

    const handleOpenWhatsAppPanel = async () => {
        setWaOpen(true);
        await buildBillImage(billFormat, true);
    };

    useEffect(() => {
        if (waOpen) {
            buildBillImage(billFormat, false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [billFormat]);

    return (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:static print:block overflow-y-auto">
            <div 
                id="receipt-modal" 
                className="printable-area bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-4 border border-gray-200 print:max-w-none print:shadow-none print:border-none print:my-0"
            >
                {/* Print & Action Bar */}
                <div className="bg-gray-900 text-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print border-b border-gray-800">
                    <div className="flex items-center gap-2 font-bold text-sm">
                        <span className="bg-blue-600 text-white text-xs px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider">
                            {billTitle}
                        </span>
                        <span className="text-gray-300 font-mono">
                            Bill #{displayBillNo}
                        </span>
                    </div>

                    {/* Format Switcher Pills */}
                    <div className="flex items-center bg-gray-800 p-1 rounded-xl border border-gray-700">
                        <button
                            type="button"
                            onClick={() => setBillFormat('COMPACT_STRIP')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                                billFormat === 'COMPACT_STRIP' ? 'bg-amber-400 text-gray-950 shadow-sm' : 'text-gray-300 hover:text-white'
                            }`}
                            title="Small 4 inch x 10 inch horizontal cash counter strip format (Fits 3 per 12x10 sheet)"
                        >
                            <Scissors size={14} /> Cash Voucher Strip (4"x10")
                        </button>
                        <button
                            type="button"
                            onClick={() => setBillFormat('FULL_A4')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                                billFormat === 'FULL_A4' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-300 hover:text-white'
                            }`}
                            title="Full page A4 Invoice layout"
                        >
                            <FileText size={14} /> Full A4 Invoice
                        </button>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                        {onEdit && (
                            <button
                                onClick={onEdit}
                                className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border border-gray-700 cursor-pointer"
                            >
                                Edit Bill
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleOpenWhatsAppPanel}
                            disabled={waRendering}
                            className="bg-green-600 hover:bg-green-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                            title="Send exact Bill Image on WhatsApp"
                        >
                            <MessageCircle size={15} /> {waRendering ? 'Rendering...' : 'WhatsApp Image'}
                        </button>
                        <button
                            onClick={handlePrint}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                            <Printer size={15} /> Print
                        </button>
                        <button
                            onClick={onClose}
                            className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded-lg transition cursor-pointer"
                            title="Close"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* --- RENDER 1: COMPACT CASH VOUCHER STRIP (4" HEIGHT X 10" WIDTH) --- */}
                {billFormat === 'COMPACT_STRIP' ? (
                    <div className="p-4 sm:p-6 bg-white text-black font-sans print:p-2 border-b-2 border-dashed border-gray-300" style={{ maxWidth: '100%' }}>
                        {/* Compact Header */}
                        <div className="border-b-2 border-black pb-2 mb-2 flex justify-between items-start">
                            <div>
                                <h1 className="text-xl font-black uppercase tracking-tight text-black leading-none">CASH SALE VOUCHER</h1>
                                <p className="text-[11px] font-bold text-gray-700 uppercase tracking-wide mt-0.5">
                                    Cash Counter Billing Memo &bull; Official Sale Receipt
                                </p>
                            </div>
                            <div className="text-right font-mono text-xs">
                                <div><strong className="font-black text-black">VOUCHER #:</strong> #{displayBillNo}</div>
                                <div className="text-[11px] text-gray-700">{formattedDate}</div>
                            </div>
                        </div>

                        {/* Customer & Payment Badge Bar */}
                        <div className="flex justify-between items-center text-xs font-bold bg-gray-100 p-2 rounded-lg border border-black mb-2 font-mono">
                            <div className="truncate max-w-[65%]">
                                <span className="text-gray-600 uppercase text-[10px] block font-black">Customer Name / M/s:</span>
                                <span className="text-sm font-black text-black uppercase">{sale.customerName || 'CASH CUSTOMER (WALK-IN)'}</span>
                            </div>
                            <div className="text-right">
                                <span className="bg-black text-white px-2.5 py-1 rounded text-[10px] font-black tracking-wider uppercase block">
                                    PAYMENT: {sale.paymentMode || 'CASH'} (PAID)
                                </span>
                            </div>
                        </div>

                        {/* Items Table - Dense & High Visibility */}
                        <div className="mb-2 overflow-x-auto">
                            <table className="w-full text-xs text-left border-collapse border-2 border-black">
                                <thead>
                                    <tr className="bg-gray-200 text-black font-black uppercase text-[10px] border-b-2 border-black">
                                        <th className="p-1.5 border-r-2 border-black text-center w-8">#</th>
                                        <th className="p-1.5 border-r-2 border-black">Item Description & Size</th>
                                        <th className="p-1.5 border-r-2 border-black text-right w-24">Qty (pcs)</th>
                                        <th className="p-1.5 border-r-2 border-black text-right w-20">Rate (/1k)</th>
                                        <th className="p-1.5 text-right w-24">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y border-black font-bold text-gray-900">
                                    {sale.items.map((it, idx) => (
                                        <tr key={idx} className="border-b border-black">
                                            <td className="p-1.5 border-r-2 border-black text-center font-mono text-xs">{idx + 1}</td>
                                            <td className="p-1.5 border-r-2 border-black font-black text-black">
                                                {it.productName}
                                            </td>
                                            <td className="p-1.5 border-r-2 border-black text-right font-mono font-black text-black">
                                                {it.quantity.toLocaleString()} pcs
                                            </td>
                                            <td className="p-1.5 border-r-2 border-black text-right font-mono text-gray-800">
                                                ₹{it.unitPrice.toFixed(2)}
                                            </td>
                                            <td className="p-1.5 text-right font-mono font-black text-black text-xs">
                                                ₹{((it.quantity / 1000) * it.unitPrice).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Summary & Signatures */}
                        <div className="border-t-2 border-black pt-2 flex justify-between items-end text-xs font-mono">
                            <div className="space-y-1">
                                <div className="text-[11px] text-gray-700">
                                    Total Items: <strong className="text-black">{sale.items.length}</strong> | Total Qty: <strong className="text-black">{totalQty.toLocaleString()} pcs</strong>
                                    {(sale.cartonCount || 0) > 0 && (
                                        <> | Cartons: <strong className="text-black">{sale.cartonCount}</strong></>
                                    )}
                                </div>
                                {((sale.packingCharge || 0) > 0 || (sale.tokenAmount || 0) > 0) && (
                                    <div className="text-[11px] text-gray-700">
                                        {(sale.packingCharge || 0) > 0 && `P&F: ₹${(sale.packingCharge || 0).toFixed(2)}`}
                                        {(sale.packingCharge || 0) > 0 && (sale.tokenAmount || 0) > 0 ? ' · ' : ''}
                                        {(sale.tokenAmount || 0) > 0 && `Token: ₹${(sale.tokenAmount || 0).toFixed(2)}`}
                                    </div>
                                )}
                                <div className="pt-4 border-t border-black text-[10px] font-black uppercase text-gray-800 inline-block">
                                    Customer's Signature
                                </div>
                            </div>

                            <div className="text-right space-y-1">
                                <div className="text-base font-black text-black bg-gray-200 px-3 py-1 rounded border-2 border-black inline-block">
                                    NET TOTAL: ₹{sale.total.toFixed(2)}
                                </div>
                                <div className="pt-4 border-t border-black text-[10px] font-black uppercase text-gray-800 block">
                                    Cashier / Auth. Signatory
                                </div>
                            </div>
                        </div>

                        {/* Strip Cutoff Marker */}
                        <div className="mt-4 pt-2 border-t-2 border-dashed border-gray-400 text-center text-[10px] text-gray-500 font-mono font-bold uppercase tracking-widest no-print">
                            ✂ -------------------------- 4 INCH CASH STRIP CUTOFF LINE (3 BILLS FIT PER 12x10 SHEET) -------------------------- ✂
                        </div>
                    </div>
                ) : (
                    /* --- RENDER 2: FULL A4 INVOICE / MEMO --- */
                    <div className="p-8 sm:p-12 text-gray-900 bg-white">
                        {/* Invoice Header */}
                        <div className="text-center pb-6 border-b-2 border-gray-900">
                            <div className="inline-block px-6 py-2 border-2 border-gray-900 rounded-xl font-black text-base sm:text-lg tracking-widest uppercase bg-gray-900 text-white shadow-sm">
                                {billTitle}
                            </div>
                            <p className="text-xs font-semibold text-gray-500 tracking-wide mt-2 uppercase">
                                Sales & Order Billing Record
                            </p>
                        </div>

                        {/* Metadata */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 my-6 py-2 border-b border-gray-200">
                            <div className="space-y-2">
                                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">
                                    Customer / M/s:
                                </div>
                                <div className="text-2xl font-black text-gray-900 leading-tight">
                                    {sale.customerName || 'Walk-in Customer'}
                                </div>

                                {sale.customerLocation && (
                                    <div className="text-sm font-medium text-gray-700 flex items-center gap-1.5 mt-1">
                                        <MapPin size={15} className="text-gray-500 shrink-0" />
                                        <span>{sale.customerLocation}</span>
                                    </div>
                                )}

                                {sale.transportMode && sale.transportMode !== 'NONE' && (
                                    <div className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                                        <Truck size={15} className="text-blue-600 shrink-0" />
                                        <span>
                                            <strong className="font-bold">{sale.transportMode === 'BUS' ? 'Bus:' : 'Transport:'}</strong>{' '}
                                            {sale.busName || 'Standard Delivery'}
                                            {sale.transportPersonNumber ? ` (Ph: ${sale.transportPersonNumber})` : ''}
                                        </span>
                                    </div>
                                )}

                                {(sale.cartonCount || 0) > 0 && (
                                    <div className="text-sm font-bold text-gray-900 font-mono">
                                        Total Cartons: {sale.cartonCount}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5 sm:text-right font-mono">
                                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">
                                    Invoice Details:
                                </div>
                                <div className="text-sm font-bold text-gray-900">
                                    Bill No:{' '}
                                    <span className="font-black text-blue-800 text-base">
                                        #{displayBillNo}
                                    </span>
                                </div>
                                <div className="text-xs text-gray-600">
                                    Date: <span className="font-bold text-gray-800">{formattedDate}</span>
                                </div>
                                <div className="text-xs text-gray-600">
                                    Payment:{' '}
                                    <span className="font-bold uppercase text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                                        {sale.paymentMode}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Table of Items */}
                        <div className="my-6 overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-y-2 border-gray-900 text-xs font-black uppercase text-gray-900 bg-gray-50/80">
                                        <th className="py-3 px-3 text-left w-12 font-mono">#</th>
                                        <th className="py-3 px-3 text-left">Description & Size</th>
                                        <th className="py-3 px-4 text-right font-mono">Quantity</th>
                                        <th className="py-3 px-4 text-right font-mono">Rate (/1k)</th>
                                        <th className="py-3 px-4 text-right font-mono">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {sale.items.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="py-3.5 px-3 text-gray-500 font-mono text-xs align-top">
                                                {idx + 1}
                                            </td>
                                            <td className="py-3.5 px-3 font-bold text-gray-900 align-top">
                                                <div className="text-sm">{item.productName}</div>
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-mono font-bold text-gray-800 align-top whitespace-nowrap">
                                                {item.quantity.toLocaleString()} pcs
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-mono text-gray-700 align-top whitespace-nowrap">
                                                ₹{item.unitPrice.toFixed(2)}
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-mono font-black text-gray-900 align-top whitespace-nowrap">
                                                ₹{((item.quantity / 1000) * item.unitPrice).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals */}
                        <div className="border-t-2 border-gray-900 pt-4 mb-8">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div className="text-xs text-gray-500 font-mono">
                                    Total Items: <span className="font-bold text-gray-800">{sale.items.length}</span> | Total Quantity:{' '}
                                    <span className="font-bold text-gray-800">
                                        {totalQty.toLocaleString()} pcs
                                    </span>
                                    {(sale.cartonCount || 0) > 0 && (
                                        <>
                                            {' '}| Total Cartons: <span className="font-bold text-gray-900">{sale.cartonCount}</span>
                                        </>
                                    )}
                                </div>

                                <div className="w-full sm:w-88 space-y-2 text-sm ml-auto">
                                    <div className="flex justify-between text-gray-600 font-bold px-1">
                                        <span>Subtotal:</span>
                                        <span className="font-mono">₹{sale.subtotal.toFixed(2)}</span>
                                    </div>
                                    {(sale.packingCharge || 0) > 0 && (
                                        <div className="flex justify-between text-gray-600 font-bold px-1 gap-3">
                                            <span>
                                                Packing &amp; Forwarding
                                                {(sale.cartonCount || 0) > 0 && (sale.packingRatePerCarton || 0) > 0
                                                    ? ` (${sale.cartonCount} Ctn × ₹${sale.packingRatePerCarton})`
                                                    : ''}
                                                :
                                            </span>
                                            <span className="font-mono shrink-0">₹{(sale.packingCharge || 0).toFixed(2)}</span>
                                        </div>
                                    )}
                                    {(sale.tokenAmount || 0) > 0 && (
                                        <div className="flex justify-between text-gray-600 font-bold px-1">
                                            <span>Token Charge:</span>
                                            <span className="font-mono">₹{(sale.tokenAmount || 0).toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between items-center text-xl font-black text-gray-900 border-t-2 border-gray-900 pt-2.5 bg-gray-100/80 px-3 py-2 rounded-lg">
                                        <span>GRAND TOTAL:</span>
                                        <span className="font-mono text-2xl tabular-nums">₹{sale.total.toFixed(2)}</span>
                                    </div>
                                    {hasPaidOrDue && (
                                        <div className="pt-1.5 space-y-1 px-1 border-t border-gray-200">
                                            <div className="flex justify-between text-emerald-700 font-bold text-sm">
                                                <span>Amount Paid:</span>
                                                <span className="font-mono tabular-nums">₹{paidAmt.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between text-rose-700 font-black text-base">
                                                <span>BALANCE DUE:</span>
                                                <span className="font-mono tabular-nums">₹{dueAmt.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Signatures */}
                        <div className="pt-6 border-t border-dashed border-gray-300 grid grid-cols-2 gap-4 items-end text-xs text-gray-500">
                            <div>
                                <p className="font-bold text-gray-700 mb-0.5">Terms & Conditions:</p>
                                <p>1. Goods once sold will not be taken back or exchanged.</p>
                                <p>2. Subject to local jurisdiction only.</p>
                                <p className="mt-2 font-bold text-gray-600">Thank you for your business!</p>
                            </div>
                            <div className="text-right">
                                <div className="h-10"></div>
                                <p className="border-t border-gray-400 pt-1 font-mono inline-block px-4">Authorized Signatory</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* WhatsApp Bill Image Dispatch Drawer */}
                {waOpen && waImage && (() => {
                    const waDigits = normalizeWhatsAppDigits(waPhone);
                    const billNo = displayBillNo;
                    const formatName = billFormat === 'COMPACT_STRIP' ? 'Cash Sale Voucher' : billTitle;
                    const summaryText = [
                        `*${formatName}* (#${billNo})`,
                        `Customer: ${sale.customerName || 'Walk-in Customer'}`,
                        `Date: ${formattedDate}`,
                        ...sale.items.map((it, idx) =>
                            `${idx + 1}. ${it.productName} — ${it.quantity.toLocaleString()} pcs = ₹${((it.quantity / 1000) * it.unitPrice).toFixed(2)}`
                        ),
                        ...((sale.cartonCount || 0) > 0 ? [`Total Cartons: ${sale.cartonCount}`] : []),
                        ...((sale.packingCharge || 0) > 0
                            ? [
                                (sale.cartonCount || 0) > 0 && (sale.packingRatePerCarton || 0) > 0
                                    ? `Packing & Forwarding (${sale.cartonCount} × ₹${sale.packingRatePerCarton}): ₹${(sale.packingCharge || 0).toFixed(2)}`
                                    : `Packing & Forwarding: ₹${(sale.packingCharge || 0).toFixed(2)}`
                              ]
                            : []),
                        ...((sale.tokenAmount || 0) > 0 ? [`Token Charge: ₹${(sale.tokenAmount || 0).toFixed(2)}`] : []),
                        `*NET TOTAL: ₹${sale.total.toFixed(2)}*`,
                        ...(hasPaidOrDue
                            ? [
                                `Amount Paid: ₹${paidAmt.toFixed(2)}`,
                                `*BALANCE DUE: ₹${dueAmt.toFixed(2)}*`
                              ]
                            : [])
                    ].join('\n');
                    const waHref = waDigits
                        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(summaryText)}`
                        : `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

                    return (
                        <div className="p-4 sm:p-5 bg-emerald-50/70 border-t-2 border-emerald-200 space-y-3 no-print">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-black text-sm text-emerald-950">
                                    <ImageIcon size={17} className="text-emerald-600" />
                                    <span>
                                        WhatsApp {billFormat === 'COMPACT_STRIP' ? 'Cash Voucher Strip Image' : 'Detailed Bill Image'} Ready
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setWaOpen(false)}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                <div className="bg-white border border-gray-200 rounded-xl p-2 flex flex-col items-center">
                                    <img
                                        src={waImage.dataUrl}
                                        alt="POS Bill Image Preview"
                                        className="max-h-64 w-auto object-contain rounded border border-gray-200 bg-white"
                                    />
                                    <span className="text-[11px] font-bold text-gray-500 mt-1.5">{waImage.fileName}</span>
                                </div>

                                <div className="space-y-2.5">
                                    <div>
                                        <label className="block text-[11px] font-black uppercase text-gray-600 mb-1">
                                            Customer WhatsApp Number
                                        </label>
                                        <input
                                            type="tel"
                                            value={waPhone}
                                            onChange={e => setWaPhone(e.target.value)}
                                            placeholder="Enter 10-digit WhatsApp number (optional)"
                                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-bold font-mono focus:border-emerald-500 outline-none"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const copied = await copyPngBlobToClipboard(waImage.blob);
                                                setWaStatus(copied ? 'Bill PNG copied to clipboard!' : 'Clipboard image copy blocked — use Download PNG or Share.');
                                            }}
                                            className="py-2 px-3 bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Copy size={14} /> Copy Image
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                downloadPngBlob(waImage.blob, waImage.fileName);
                                                setWaStatus(`Downloaded ${waImage.fileName}`);
                                            }}
                                            className="py-2 px-3 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Download size={14} /> Download PNG
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const res = await shareBillImageAndText({
                                                file: waImage.file,
                                                title: `${formatName} - ${sale.customerName}`,
                                                text: summaryText
                                            });
                                            onWhatsAppSent?.();
                                            if (res === 'UNSUPPORTED') {
                                                downloadPngBlob(waImage.blob, waImage.fileName);
                                                setWaStatus('Native share unsupported here — PNG downloaded so you can attach it in WhatsApp.');
                                            }
                                        }}
                                        className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                                    >
                                        <Share2 size={14} /> Share Bill Image + Text
                                    </button>

                                    <a
                                        href={waHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={async () => {
                                            await copyPngBlobToClipboard(waImage.blob);
                                            onWhatsAppSent?.();
                                            setWaStatus('Opened WhatsApp and copied Bill PNG — paste in chat to send image.');
                                        }}
                                        className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
                                    >
                                        <MessageCircle size={15} /> Open WhatsApp &amp; Copy Bill Image
                                    </a>

                                    {waStatus && (
                                        <div className="p-2 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
                                            <Check size={13} className="shrink-0 text-emerald-600" />
                                            <span>{waStatus}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* Footer Controls */}
                <div className="bg-gray-50 p-4 border-t border-gray-200 flex flex-col sm:flex-row gap-3 no-print">
                    <button
                        type="button"
                        onClick={handleOpenWhatsAppPanel}
                        disabled={waRendering}
                        className="flex-1 py-3.5 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-60"
                    >
                        <MessageCircle size={18} />
                        <span>{waRendering ? 'Rendering...' : `Send ${billFormat === 'COMPACT_STRIP' ? 'Cash Voucher' : 'Detailed Bill'} Image (WhatsApp)`}</span>
                    </button>
                    <button
                        onClick={handlePrint}
                        className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                    >
                        <Printer size={18} /> Print {billFormat === 'COMPACT_STRIP' ? 'Cash Voucher (4"x10")' : 'Full Invoice'}
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 py-3.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                        <RotateCcw size={18} /> {isPreview ? 'Back to Order' : 'Close / Next Sale'}
                    </button>
                </div>

                {isIframe && (
                    <div className="text-center text-xs text-amber-700 bg-amber-50 p-2.5 border-t border-amber-200 no-print font-medium">
                        💡 <b>Tip:</b> If the print dialog is blocked in this preview container, open the app in a new tab to print directly.
                    </div>
                )}
            </div>
        </div>
    );
};
