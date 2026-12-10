import React, { useState, useEffect, useMemo } from 'react';
import { Product, ProductionEntry, CuttingOrder, BoxOrderContact, BoxOrderSettings } from '../types';
import { InventoryService } from '../services/inventoryService';
import { getDefaultBrownBoxHeightInches, getBrownBoxDimensionString } from '../utils';
import { Package, AlertTriangle, Printer, CheckCircle2, LayoutGrid, Calendar, Check, X, Pencil, ArrowDownToLine, FileSpreadsheet, Plus, Boxes, Search, Filter, Layers, MessageCircle, Phone, UserPlus, Copy, ExternalLink, Trash2, Download, Share2, Image as ImageIcon } from 'lucide-react';
import {
    RenderedBillImage,
    generateBoxOrderBillImage,
    normalizeWhatsAppDigits,
    copyPngBlobToClipboard,
    downloadPngBlob,
    shareBillImageAndText
} from '../services/billImageService';

interface BoxManagerProps {
    products: Product[];
    onUpdate?: () => void;
}

interface AggregatedBoxItem {
    productId: string;
    product: Product;
    totalBoxes: number;
    orderDate: string;
    orderItems: Array<{ order: CuttingOrder; boxes: number }>;
    orderIds: string[];
}

interface DateGroupedBoxItems {
    dateKey: string;
    dateLabel: string;
    totalBoxes: number;
    items: AggregatedBoxItem[];
}

const BoxManager: React.FC<BoxManagerProps> = ({ products, onUpdate }) => {
    // 3 Main Tabs: Needs (Deficits to Order) vs Actions (Stock & Receive) vs Stock (Printed Boxes Inventory)
    const [mainTab, setMainTab] = useState<'NEEDS' | 'ACTIONS' | 'STOCK'>('NEEDS');
    
    // Data State
    const [productionLogs, setProductionLogs] = useState<ProductionEntry[]>([]);
    const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);
    
    // Print & Receive State
    const [printMode, setPrintMode] = useState<'BROWN' | 'PRINTED' | null>(null);
    const [receiptEdits, setReceiptEdits] = useState<Record<string, number>>({});
    
    // Confirmation Modal for Receiving
    const [showConfirmReceive, setShowConfirmReceive] = useState(false);
    const [activeReceiveType, setActiveReceiveType] = useState<'BROWN' | 'PRINTED'>('BROWN');
    const [targetedItemsToReceive, setTargetedItemsToReceive] = useState<AggregatedBoxItem[]>([]);

    // Manual Box Stock / Inward Modal State
    const [showManualInwardModal, setShowManualInwardModal] = useState(false);
    const [manualProductId, setManualProductId] = useState('');
    const [manualBoxCount, setManualBoxCount] = useState('');
    const [manualNotes, setManualNotes] = useState('');
    const [stockSearch, setStockSearch] = useState('');
    const [filterLowBoxesOnly, setFilterLowBoxesOnly] = useState(false);

    // Quick Brown Box Size Editor Popup State
    const [editingBrownBoxProduct, setEditingBrownBoxProduct] = useState<Product | null>(null);
    const [editBrownHeight, setEditBrownHeight] = useState<string>('6');
    const [editBrownCap, setEditBrownCap] = useState<number>(500);

    // Box WhatsApp Recipient & Dispatch Modal State (supports both BROWN and PRINTED)
    const [boxOrderSettings, setBoxOrderSettings] = useState<BoxOrderSettings>(() => InventoryService.getBoxOrderSettings());
    const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
    const [waOrderType, setWaOrderType] = useState<'BROWN' | 'PRINTED'>('BROWN');
    const [waTargetItems, setWaTargetItems] = useState<AggregatedBoxItem[]>([]);
    const [waTargetLabel, setWaTargetLabel] = useState<string>('All Pending Orders');
    const [waContactNameInput, setWaContactNameInput] = useState<string>('Moli Sb');
    const [waContactPhoneInput, setWaContactPhoneInput] = useState<string>('');
    const [waMessageText, setWaMessageText] = useState<string>('');
    const [waCopiedFeedback, setWaCopiedFeedback] = useState<boolean>(false);
    const [waImageCopiedFeedback, setWaImageCopiedFeedback] = useState<boolean>(false);
    const [waContactSavedFeedback, setWaContactSavedFeedback] = useState<boolean>(false);
    const [waAddingNewContact, setWaAddingNewContact] = useState<boolean>(false);
    const [waNewContactName, setWaNewContactName] = useState<string>('');
    const [waNewContactPhone, setWaNewContactPhone] = useState<string>('');
    const [waBillImage, setWaBillImage] = useState<RenderedBillImage | null>(null);
    const [waGeneratingImage, setWaGeneratingImage] = useState<boolean>(false);
    const [waShareStatus, setWaShareStatus] = useState<string>('');

    const activeBrownBoxContact = useMemo<BoxOrderContact>(() => {
        const list = boxOrderSettings?.contacts || [];
        return (
            list.find(c => c.id === boxOrderSettings?.activeContactId) ||
            list[0] ||
            { id: 'CONTACT-MOLI', name: 'Moli Sb', phone: '' }
        );
    }, [boxOrderSettings]);

    const activePrintedBoxContact = useMemo<BoxOrderContact>(() => {
        const list = boxOrderSettings?.printedContacts || [];
        return (
            list.find(c => c.id === boxOrderSettings?.printedActiveContactId) ||
            list[0] ||
            { id: 'CONTACT-ZAID', name: 'Zaid', phone: '' }
        );
    }, [boxOrderSettings]);

    const getContactListForType = (type: 'BROWN' | 'PRINTED'): BoxOrderContact[] => {
        return type === 'BROWN'
            ? (boxOrderSettings?.contacts || [{ id: 'CONTACT-MOLI', name: 'Moli Sb', phone: '' }])
            : (boxOrderSettings?.printedContacts || [{ id: 'CONTACT-ZAID', name: 'Zaid', phone: '' }]);
    };

    const getActiveContactForType = (type: 'BROWN' | 'PRINTED'): BoxOrderContact => {
        return type === 'BROWN' ? activeBrownBoxContact : activePrintedBoxContact;
    };

    const consolidateBoxItems = (items: AggregatedBoxItem[]) => {
        const map = new Map<string, { product: Product; totalBoxes: number }>();
        items.forEach(item => {
            const existing = map.get(item.productId);
            if (existing) {
                existing.totalBoxes += item.totalBoxes;
            } else {
                map.set(item.productId, { product: item.product, totalBoxes: item.totalBoxes });
            }
        });
        return Array.from(map.values());
    };

    const buildBoxWhatsAppMessage = (
        type: 'BROWN' | 'PRINTED',
        items: AggregatedBoxItem[],
        recipientName: string,
        dateTitle: string
    ): string => {
        const consolidated = consolidateBoxItems(items);
        const grandTotal = consolidated.reduce((acc, curr) => acc + curr.totalBoxes, 0);

        const lines: string[] = [
            type === 'BROWN' ? `*BROWN BOX ORDER*` : `*PRINTED BOX ORDER*`,
            `Date: ${dateTitle}`,
            `To: ${recipientName.trim() || 'Supplier'}`,
            ``
        ];

        consolidated.forEach((entry, idx) => {
            if (type === 'BROWN') {
                const dim = getBrownBoxDimensionString(entry.product);
                const cap = entry.product.boxCapacity || 500;
                lines.push(`${idx + 1}. Box Size: ${dim} (${cap} Pcs) — *${entry.totalBoxes} Boxes*`);
            } else {
                const cap = entry.product.boxCapacity || 250;
                const cleanSize = entry.product.size || entry.product.name.split(' ')[0] || 'Standard';
                const catTag = (entry.product.category || '').replace(/envelope/gi, '').trim();
                const gsmMatch = (entry.product.name || '').match(/(\d+\s*GSM)/i);
                const specTag = [catTag, gsmMatch ? gsmMatch[1].toUpperCase() : ''].filter(Boolean).join(' ');
                lines.push(`${idx + 1}. Box Size: ${cleanSize}${specTag ? ` (${specTag})` : ''} (${cap} Pcs) — *${entry.totalBoxes} Boxes*`);
            }
        });

        lines.push(``);
        lines.push(`*Total ${type === 'BROWN' ? 'Brown' : 'Printed'} Boxes: ${grandTotal} Boxes*`);
        return lines.join('\n');
    };

    const renderBillImageForDispatch = async (
        type: 'BROWN' | 'PRINTED',
        items: AggregatedBoxItem[],
        recipientName: string,
        recipientPhone: string,
        dateTitle: string
    ) => {
        if (items.length === 0) {
            setWaBillImage(null);
            return;
        }
        setWaGeneratingImage(true);
        try {
            const consolidated = consolidateBoxItems(items);
            const prefix = type === 'BROWN' ? 'BB' : 'PB';
            const billRef = `${prefix}-${Date.now().toString().slice(-6)}`;
            const rendered = await generateBoxOrderBillImage({
                type,
                recipientName: recipientName.trim() || (type === 'BROWN' ? 'Moli Sb' : 'Zaid'),
                recipientPhone: recipientPhone.trim() || undefined,
                dateLabel: dateTitle,
                billRef,
                items: consolidated
            });
            setWaBillImage(rendered);
            const copiedImg = await copyPngBlobToClipboard(rendered.blob);
            setWaImageCopiedFeedback(copiedImg);
        } catch (err) {
            console.error('Failed to render box bill image:', err);
            setWaBillImage(null);
        } finally {
            setWaGeneratingImage(false);
        }
    };

    const openWhatsAppModal = async (
        type: 'BROWN' | 'PRINTED',
        items: AggregatedBoxItem[],
        dateLabel?: string
    ) => {
        const contact = getActiveContactForType(type);
        const targetTitle = dateLabel || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        setWaOrderType(type);
        setWaTargetItems(items);
        setWaTargetLabel(targetTitle);
        setWaContactNameInput(contact.name || (type === 'BROWN' ? 'Moli Sb' : 'Zaid'));
        setWaContactPhoneInput(contact.phone || '');
        setWaAddingNewContact(false);
        setWaNewContactName('');
        setWaNewContactPhone('');
        setWaCopiedFeedback(false);
        setWaImageCopiedFeedback(false);
        setWaContactSavedFeedback(false);
        setWaShareStatus('');
        setWaBillImage(null);
        setWaMessageText(items.length > 0 ? buildBoxWhatsAppMessage(type, items, contact.name || 'Supplier', targetTitle) : '');
        setShowWhatsAppModal(true);

        if (items.length > 0) {
            await renderBillImageForDispatch(type, items, contact.name, contact.phone, targetTitle);
        }
    };

    const handleSaveActiveContact = async (silent = false) => {
        const fallbackName = waOrderType === 'BROWN' ? 'Moli Sb' : 'Zaid';
        const trimmedName = waContactNameInput.trim() || fallbackName;
        const trimmedPhone = waContactPhoneInput.trim();
        const activeContact = getActiveContactForType(waOrderType);
        const existingContacts = getContactListForType(waOrderType);
        const hasActive = existingContacts.some(c => c.id === activeContact.id);
        const updatedContacts = hasActive
            ? existingContacts.map(c =>
                c.id === activeContact.id
                    ? { ...c, name: trimmedName, phone: trimmedPhone }
                    : c
            )
            : [...existingContacts, { id: activeContact.id || `CONTACT-${Date.now()}`, name: trimmedName, phone: trimmedPhone }];

        const nextSettings: BoxOrderSettings = waOrderType === 'BROWN'
            ? { ...boxOrderSettings, activeContactId: activeContact.id, contacts: updatedContacts }
            : { ...boxOrderSettings, printedActiveContactId: activeContact.id, printedContacts: updatedContacts };

        setBoxOrderSettings(nextSettings);
        await InventoryService.saveBoxOrderSettings(nextSettings);

        if (waTargetItems.length > 0) {
            await renderBillImageForDispatch(waOrderType, waTargetItems, trimmedName, trimmedPhone, waTargetLabel);
        }

        if (!silent) {
            setWaContactSavedFeedback(true);
            setTimeout(() => setWaContactSavedFeedback(false), 2500);
        }
    };

    const handleAddNewContact = async () => {
        const name = waNewContactName.trim();
        const phone = waNewContactPhone.trim();
        if (!name || !phone) return;
        const newId = `CONTACT-${Date.now()}`;
        const nextContact: BoxOrderContact = { id: newId, name, phone };
        const currentList = getContactListForType(waOrderType);

        const nextSettings: BoxOrderSettings = waOrderType === 'BROWN'
            ? { ...boxOrderSettings, activeContactId: newId, contacts: [...currentList, nextContact] }
            : { ...boxOrderSettings, printedActiveContactId: newId, printedContacts: [...currentList, nextContact] };

        setBoxOrderSettings(nextSettings);
        setWaContactNameInput(name);
        setWaContactPhoneInput(phone);
        setWaAddingNewContact(false);
        setWaNewContactName('');
        setWaNewContactPhone('');
        if (waTargetItems.length > 0) {
            setWaMessageText(buildBoxWhatsAppMessage(waOrderType, waTargetItems, name, waTargetLabel));
            await renderBillImageForDispatch(waOrderType, waTargetItems, name, phone, waTargetLabel);
        }
        await InventoryService.saveBoxOrderSettings(nextSettings);
        setWaContactSavedFeedback(true);
        setTimeout(() => setWaContactSavedFeedback(false), 2500);
    };

    const handleSelectContact = async (contact: BoxOrderContact) => {
        const nextSettings: BoxOrderSettings = waOrderType === 'BROWN'
            ? { ...boxOrderSettings, activeContactId: contact.id }
            : { ...boxOrderSettings, printedActiveContactId: contact.id };

        setBoxOrderSettings(nextSettings);
        setWaContactNameInput(contact.name);
        setWaContactPhoneInput(contact.phone);
        if (waTargetItems.length > 0) {
            setWaMessageText(buildBoxWhatsAppMessage(waOrderType, waTargetItems, contact.name, waTargetLabel));
            await renderBillImageForDispatch(waOrderType, waTargetItems, contact.name, contact.phone, waTargetLabel);
        }
        await InventoryService.saveBoxOrderSettings(nextSettings);
    };

    const handleDeleteContact = async (contactId: string) => {
        const list = getContactListForType(waOrderType);
        if (list.length <= 1) return;
        const remaining = list.filter(c => c.id !== contactId);
        const currActiveId = getActiveContactForType(waOrderType).id;
        const nextActive = currActiveId === contactId ? remaining[0] : (remaining.find(c => c.id === currActiveId) || remaining[0]);

        const nextSettings: BoxOrderSettings = waOrderType === 'BROWN'
            ? { ...boxOrderSettings, activeContactId: nextActive.id, contacts: remaining }
            : { ...boxOrderSettings, printedActiveContactId: nextActive.id, printedContacts: remaining };

        setBoxOrderSettings(nextSettings);
        setWaContactNameInput(nextActive.name);
        setWaContactPhoneInput(nextActive.phone);
        await InventoryService.saveBoxOrderSettings(nextSettings);
    };

    const handleWhatsAppSendTrigger = async () => {
        await handleSaveActiveContact(true);
        if (waBillImage) {
            const copied = await copyPngBlobToClipboard(waBillImage.blob);
            setWaImageCopiedFeedback(copied);
        }
    };

    const handleCopyWhatsAppMessage = async () => {
        try {
            await navigator.clipboard.writeText(waMessageText);
            setWaCopiedFeedback(true);
            setTimeout(() => setWaCopiedFeedback(false), 2500);
        } catch {
            // Fallback ignored if clipboard blocked
        }
    };

    const handleCopyBillImage = async () => {
        if (!waBillImage) return;
        const ok = await copyPngBlobToClipboard(waBillImage.blob);
        setWaImageCopiedFeedback(ok);
        if (ok) {
            setWaShareStatus('Bill image copied! Open WhatsApp chat and paste (Ctrl+V / Hold → Paste).');
        } else {
            setWaShareStatus('Clipboard copy blocked here — use Download Bill Image or Share directly.');
        }
    };

    const handleNativeShareImageAndText = async () => {
        if (!waBillImage) return;
        const res = await shareBillImageAndText({
            file: waBillImage.file,
            title: `${waOrderType === 'BROWN' ? 'Brown' : 'Printed'} Box Order Bill`,
            text: waMessageText
        });
        if (res === 'SHARED') {
            setWaShareStatus('Shared bill image & message!');
        } else if (res === 'UNSUPPORTED') {
            setWaShareStatus('Direct file share is not supported in this desktop/iframe browser. Use Copy Image + Send on WhatsApp, or Download PNG.');
        }
    };

    const openBrownBoxSizeModal = (p: Product) => {
        setEditingBrownBoxProduct(p);
        setEditBrownCap(p.boxCapacity || 500);
        setEditBrownHeight(String(getDefaultBrownBoxHeightInches(p)));
    };

    const handleSaveBrownBoxSize = async () => {
        if (!editingBrownBoxProduct) return;
        const h = parseFloat(editBrownHeight) || getDefaultBrownBoxHeightInches(editingBrownBoxProduct);
        const cleanEnvSize = (editingBrownBoxProduct.size || editingBrownBoxProduct.name.split(' ')[0] || '10x4.5')
            .replace(/top open/gi, '')
            .replace(/side open/gi, '')
            .trim();
        const dim = `${cleanEnvSize}x${h} inches`;
        await InventoryService.updateProductBrownBoxSize(editingBrownBoxProduct.id, h, editBrownCap, dim);
        setEditingBrownBoxProduct(null);
        await loadData();
    };

    useEffect(() => {
        loadData();

        const handleSync = () => {
            loadData();
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, []);

    const loadData = async () => {
        const logs = await InventoryService.getProductionLog();
        setProductionLogs(logs);
        const orders = await InventoryService.getCuttingOrders();
        setCuttingOrders(orders);
        setBoxOrderSettings(InventoryService.getBoxOrderSettings());
        if (onUpdate) onUpdate();
    };

    // Helper to format date keys
    const formatDateLabel = (rawDate: string) => {
        const dateKey = (rawDate || '').split('T')[0] || rawDate?.slice(0, 10) || new Date().toISOString().split('T')[0];
        const todayStr = new Date().toISOString().split('T')[0];
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        try {
            const parsed = new Date(dateKey + 'T00:00:00');
            const formatted = parsed.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
            if (dateKey === todayStr) return `Today — ${formatted}`;
            if (dateKey === yesterdayStr) return `Yesterday — ${formatted}`;
            return formatted;
        } catch {
            return dateKey;
        }
    };

    // --- LOGIC: Aggregated Box Requirements by Product & Grouped by Date ---
    const requirements = useMemo(() => {
        const brownToOrderList: AggregatedBoxItem[] = [];
        const brownToReceiveList: AggregatedBoxItem[] = [];
        const printedToOrderList: AggregatedBoxItem[] = [];
        const printedToReceiveList: AggregatedBoxItem[] = [];

        // 1. Process Cutting Orders -> Boxes Need Ordering/Printing
        cuttingOrders.forEach(order => {
            // SPECIAL orders don't need printed/brown boxes generated from normal flow
            if (order.orderType === 'SPECIAL') return;

            const rawDate = order.dateCreated || order.date || new Date().toISOString();
            const itemsToProcess = order.outputs || (order.productId ? [{ productId: order.productId, plannedQuantity: order.plannedQuantity || 0 }] : []);
            
            itemsToProcess.forEach(item => {
                const product = products.find(p => p.id === item.productId);
                if (!product || !product.boxCapacity || product.boxType === 'NONE') return;

                const boxesNeededRaw = Math.ceil(item.plannedQuantity / product.boxCapacity);
                const receivedAlready = (order.receivedBoxCount && order.receivedBoxCount[product.id]) ? order.receivedBoxCount[product.id] : 0;
                const boxesNeeded = boxesNeededRaw - receivedAlready;
                if (boxesNeeded <= 0 && order.boxStatus !== 'RECEIVED') {
                    return;
                }

                const pushItem = (list: AggregatedBoxItem[]) => {
                    const existing = list.find(x => x.productId === product.id && x.orderDate.split('T')[0] === rawDate.split('T')[0]);
                    if (existing) {
                        existing.totalBoxes += boxesNeeded;
                        existing.orderItems.push({ order, boxes: boxesNeeded });
                        if (!existing.orderIds.includes(order.id)) {
                            existing.orderIds.push(order.id);
                        }
                    } else {
                        list.push({
                            productId: product.id,
                            product,
                            totalBoxes: boxesNeeded,
                            orderDate: rawDate,
                            orderItems: [{ order, boxes: boxesNeeded }],
                            orderIds: [order.id]
                        });
                    }
                };

                if (product.boxType === 'BROWN') {
                    if (order.boxStatus === 'PENDING' || !order.boxStatus) {
                        pushItem(brownToOrderList);
                    } else if (order.boxStatus === 'ORDERED') {
                        pushItem(brownToReceiveList);
                    }
                } else if (product.boxType === 'PRINTED') {
                    if (order.boxStatus === 'PENDING' || !order.boxStatus) {
                        pushItem(printedToOrderList);
                    } else if (order.boxStatus === 'ORDERED') {
                        pushItem(printedToReceiveList);
                    }
                }
            });
        });

        // Group into Date buckets
        const groupIntoDateBuckets = (items: AggregatedBoxItem[]): DateGroupedBoxItems[] => {
            const map = new Map<string, AggregatedBoxItem[]>();
            items.forEach(i => {
                const dk = i.orderDate.split('T')[0] || i.orderDate.slice(0, 10);
                if (!map.has(dk)) {
                    map.set(dk, []);
                }
                map.get(dk)!.push(i);
            });

            const sortedKeys = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));
            return sortedKeys.map(dk => {
                const groupItems = map.get(dk) || [];
                const totalBoxes = groupItems.reduce((acc, curr) => acc + curr.totalBoxes, 0);
                return {
                    dateKey: dk,
                    dateLabel: formatDateLabel(dk),
                    totalBoxes,
                    items: groupItems
                };
            });
        };

        return {
            brownToOrder: brownToOrderList,
            brownToOrderGrouped: groupIntoDateBuckets(brownToOrderList),
            brownToReceive: brownToReceiveList,
            brownToReceiveGrouped: groupIntoDateBuckets(brownToReceiveList),
            printedToOrder: printedToOrderList,
            printedToOrderGrouped: groupIntoDateBuckets(printedToOrderList),
            printedToReceive: printedToReceiveList,
            printedToReceiveGrouped: groupIntoDateBuckets(printedToReceiveList)
        };
    }, [cuttingOrders, products]);

    // Helper to get unique key for each aggregated box lot
    const getItemKey = (item: AggregatedBoxItem) => `${item.productId}_${item.orderDate}_${item.orderIds.join('_')}`;

    // --- ACTIONS ---

    const handlePlaceBrownOrder = async (itemsToMark?: AggregatedBoxItem[], dateLabel?: string) => {
        const targetItems = itemsToMark && itemsToMark.length > 0 ? itemsToMark : requirements.brownToOrder;
        const targetIds = Array.from(new Set<string>(targetItems.flatMap(i => i.orderIds)));
        if (targetIds.length === 0) return;
        const snapshotItems = [...targetItems];
        await InventoryService.updateCuttingOrderBoxStatus(targetIds, 'ORDERED');
        await loadData();
        await openWhatsAppModal('BROWN', snapshotItems, dateLabel);
    };

    const handlePlacePrintedOrder = async (itemsToMark?: AggregatedBoxItem[], dateLabel?: string) => {
        const targetItems = itemsToMark && itemsToMark.length > 0 ? itemsToMark : requirements.printedToOrder;
        const targetIds = Array.from(new Set<string>(targetItems.flatMap(i => i.orderIds)));
        if (targetIds.length === 0) return;
        const snapshotItems = [...targetItems];
        await InventoryService.updateCuttingOrderBoxStatus(targetIds, 'ORDERED');
        await loadData();
        await openWhatsAppModal('PRINTED', snapshotItems, dateLabel);
    };

    // Quick direct 1-click single item receipt
    const handleQuickReceiveSingleItem = async (type: 'BROWN' | 'PRINTED', item: AggregatedBoxItem) => {
        const receipts = item.orderItems.map(oi => ({
            orderId: oi.order.id,
            productId: item.productId,
            receivedQty: oi.boxes,
            isComplete: true
        }));
        if (receipts.length > 0) {
            await (InventoryService as any).receiveBoxOrders(receipts);
            alert(`✅ Successfully received ${item.totalBoxes} boxes for ${item.product.name}!`);
            loadData();
        }
    };

    // Quick direct 1-click receive all box arrivals for a date group
    const handleQuickReceiveGroupItems = async (type: 'BROWN' | 'PRINTED', dateLabel: string, items: AggregatedBoxItem[]) => {
        const receipts: Array<{ orderId: string, productId: string, receivedQty: number, isComplete: boolean }> = [];
        let totalBx = 0;
        items.forEach(item => {
            totalBx += item.totalBoxes;
            item.orderItems.forEach(oi => {
                receipts.push({
                    orderId: oi.order.id,
                    productId: item.productId,
                    receivedQty: oi.boxes,
                    isComplete: true
                });
            });
        });
        if (receipts.length > 0) {
            await (InventoryService as any).receiveBoxOrders(receipts);
            alert(`✅ Successfully received all ${totalBx} ${type === 'PRINTED' ? 'Printed' : 'Brown'} boxes for ${dateLabel}!`);
            loadData();
        }
    };

    const initiateReceive = (type: 'BROWN' | 'PRINTED', items?: AggregatedBoxItem[]) => {
        const fullList = type === 'BROWN' ? requirements.brownToReceive : requirements.printedToReceive;
        const targetList = items && items.length > 0 ? items : fullList;
        if (targetList.length === 0) return;

        setActiveReceiveType(type);
        setTargetedItemsToReceive(targetList);

        const edits: Record<string, number> = {};
        targetList.forEach(i => {
            edits[getItemKey(i)] = i.totalBoxes;
        });
        setReceiptEdits(edits);
        setShowConfirmReceive(true);
    };

    const confirmReceiveOrder = async () => {
        const receipts: Array<{ orderId: string, productId: string, receivedQty: number, isComplete: boolean }> = [];

        targetedItemsToReceive.forEach(item => {
            const key = getItemKey(item);
            let remainingToAllocate = receiptEdits[key] !== undefined ? receiptEdits[key] : item.totalBoxes;
            const isFullBatch = remainingToAllocate >= item.totalBoxes;

            item.orderItems.forEach(oi => {
                if (remainingToAllocate <= 0) return;
                const alloc = isFullBatch ? oi.boxes : Math.min(remainingToAllocate, oi.boxes);
                remainingToAllocate -= alloc;
                const isComplete = alloc >= oi.boxes;
                receipts.push({
                    orderId: oi.order.id,
                    productId: item.productId,
                    receivedQty: alloc,
                    isComplete
                });
            });
        });
        
        if (receipts.length > 0) {
            await (InventoryService as any).receiveBoxOrders(receipts);
        }
        
        setShowConfirmReceive(false);
        setTargetedItemsToReceive([]);
        alert(`Received successfully! Box stock updated.`);
        loadData(); 
    };

    const handlePrint = (mode: 'BROWN' | 'PRINTED') => {
        setPrintMode(mode);
        setTimeout(() => {
            window.print();
        }, 300);
    };

    // Print items summary (collapsed by unique product)
    const printSummaryItems = useMemo(() => {
        if (!printMode) return [];
        const source = printMode === 'BROWN' ? requirements.brownToOrder : requirements.printedToOrder;
        const map = new Map<string, { product: Product; totalBoxes: number; details: string }>();

        source.forEach(item => {
            const existing = map.get(item.productId);
            if (existing) {
                existing.totalBoxes += item.totalBoxes;
            } else {
                map.set(item.productId, {
                    product: item.product,
                    totalBoxes: item.totalBoxes,
                    details: item.product.size ? `Size: ${item.product.size}` : item.product.name
                });
            }
        });

        return Array.from(map.values());
    }, [printMode, requirements]);

    const totalBrownNeeded = requirements.brownToOrder.reduce((a, b) => a + b.totalBoxes, 0);
    const totalPrintedNeeded = requirements.printedToOrder.reduce((a, b) => a + b.totalBoxes, 0);
    const totalBrownToReceive = requirements.brownToReceive.reduce((a, b) => a + b.totalBoxes, 0);
    const totalPrintedToReceive = requirements.printedToReceive.reduce((a, b) => a + b.totalBoxes, 0);

    // Printed Box Inventory Tracking & Calculations
    const printedBoxProducts = useMemo(() => {
        return products.filter(p => p.boxType === 'PRINTED');
    }, [products]);

    const totalPrintedBoxesInStock = useMemo(() => {
        return printedBoxProducts.reduce((acc, p) => acc + (p.current_stock_boxes || 0), 0);
    }, [printedBoxProducts]);

    const lowPrintedBoxesCount = useMemo(() => {
        return printedBoxProducts.filter(p => (p.current_stock_boxes || 0) < 100).length;
    }, [printedBoxProducts]);

    const filteredPrintedBoxes = useMemo(() => {
        return printedBoxProducts.filter(p => {
            const matchesSearch = !stockSearch.trim() || 
                (p.name || '').toLowerCase().includes(stockSearch.toLowerCase()) ||
                (p.size || '').toLowerCase().includes(stockSearch.toLowerCase());
            const matchesLow = !filterLowBoxesOnly || (p.current_stock_boxes || 0) < 100;
            return matchesSearch && matchesLow;
        }).sort((a, b) => (a.current_stock_boxes || 0) - (b.current_stock_boxes || 0));
    }, [printedBoxProducts, stockSearch, filterLowBoxesOnly]);

    const handleSaveManualBoxStock = async () => {
        if (!manualProductId) {
            alert("Please select a box product");
            return;
        }
        const qty = parseInt(manualBoxCount);
        if (isNaN(qty) || qty <= 0) {
            alert("Please enter a valid number of boxes");
            return;
        }
        const prod = products.find(p => p.id === manualProductId);
        if (!prod) return;

        const current = prod.current_stock_boxes || 0;
        const newStock = current + qty;
        await InventoryService.updateProduct(manualProductId, { current_stock_boxes: newStock });
        setShowManualInwardModal(false);
        setManualBoxCount('');
        setManualNotes('');
        alert(`Successfully added ${qty} boxes to ${prod.name}! Total stock: ${newStock} boxes.`);
        loadData();
    };

    const handleQuickAddBoxes = (p: Product) => {
        setManualProductId(p.id);
        setManualBoxCount('500');
        setShowManualInwardModal(true);
    };

    return (
        <div className="w-full flex flex-col animate-in fade-in duration-300">
            
            {/* SCREEN-ONLY UI (Hidden during window.print) */}
            <div className="print:hidden space-y-6">
                
                {/* Header Action Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
                            <Boxes size={24} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-gray-900 uppercase">Box Management & Stock</h2>
                            <p className="text-xs font-bold text-gray-500">Order, receive, monitor stock levels, and directly inward printed & brown packing boxes</p>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            if (printedBoxProducts.length > 0 && !manualProductId) {
                                setManualProductId(printedBoxProducts[0].id);
                            }
                            setShowManualInwardModal(true);
                        }}
                        className="w-full sm:w-auto px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                    >
                        <Plus size={18} /> Direct Inward / Add Box Stock
                    </button>
                </div>

                {/* 3-TAB SWITCHER */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button 
                        onClick={() => setMainTab('NEEDS')}
                        className={`py-4 px-5 rounded-2xl font-black text-base uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all border-3 ${
                            mainTab === 'NEEDS' 
                                ? 'bg-amber-500 border-amber-600 text-white shadow-lg scale-[1.01]' 
                                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                    >
                        <AlertTriangle size={20} />
                        <span>1. Ordering (Needs)</span>
                        {(totalBrownNeeded + totalPrintedNeeded) > 0 && (
                            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-black ${mainTab === 'NEEDS' ? 'bg-white text-amber-900' : 'bg-amber-100 text-amber-900'}`}>
                                {totalBrownNeeded + totalPrintedNeeded}
                            </span>
                        )}
                    </button>

                    <button 
                        onClick={() => setMainTab('ACTIONS')}
                        className={`py-4 px-5 rounded-2xl font-black text-base uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all border-3 ${
                            mainTab === 'ACTIONS' 
                                ? 'bg-emerald-600 border-emerald-700 text-white shadow-lg scale-[1.01]' 
                                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                    >
                        <LayoutGrid size={20} />
                        <span>2. Stock & Receive (Arrivals)</span>
                        {(totalBrownToReceive + totalPrintedToReceive) > 0 && (
                            <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-black ${mainTab === 'ACTIONS' ? 'bg-white text-emerald-900' : 'bg-emerald-100 text-emerald-900'}`}>
                                {totalBrownToReceive + totalPrintedToReceive}
                            </span>
                        )}
                    </button>

                    <button 
                        onClick={() => setMainTab('STOCK')}
                        className={`py-4 px-5 rounded-2xl font-black text-base uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all border-3 ${
                            mainTab === 'STOCK' 
                                ? 'bg-indigo-600 border-indigo-700 text-white shadow-lg scale-[1.01]' 
                                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                    >
                        <Package size={20} />
                        <span>3. Printed Boxes Stock</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-black ${mainTab === 'STOCK' ? 'bg-white text-indigo-900' : 'bg-indigo-100 text-indigo-900'}`}>
                            {totalPrintedBoxesInStock} bx
                        </span>
                        {lowPrintedBoxesCount > 0 && (
                            <span className="bg-red-500 text-white px-2 py-0.5 rounded-full text-xs font-mono font-black animate-pulse" title={`${lowPrintedBoxesCount} printed boxes low in stock (<100)`}>
                                {lowPrintedBoxesCount} LOW
                            </span>
                        )}
                    </button>
                </div>

                {/* TAB 1: NEEDS (ORDERING PART WITH DATE-WISE SECLUSION) */}
                {mainTab === 'NEEDS' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        
                        {/* LEFT: BROWN BOXES TO ORDER */}
                        <div className="bg-white rounded-3xl shadow-sm border-2 border-amber-200 overflow-hidden flex flex-col">
                            <div className="p-5 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <Package size={22}/>
                                        <h2 className="text-2xl font-black uppercase tracking-tight">Brown Box Orders</h2>
                                    </div>
                                    <div className="text-amber-50 text-xs font-bold mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span>Order given to: <strong className="text-white">{activeBrownBoxContact.name}</strong></span>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono">
                                            {activeBrownBoxContact.phone ? activeBrownBoxContact.phone : 'No WhatsApp # saved'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openWhatsAppModal('BROWN', [])}
                                            className="underline text-white hover:text-amber-100 font-black cursor-pointer ml-1"
                                        >
                                            {activeBrownBoxContact.phone ? 'Change / Add Number' : '+ Add WhatsApp #'}
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button 
                                        onClick={() => handlePrint('BROWN')} 
                                        disabled={requirements.brownToOrder.length === 0}
                                        className="px-3.5 py-2 bg-white text-amber-900 rounded-xl font-black text-xs shadow-sm hover:bg-amber-100 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                        title={`Print Brown Box Bill for ${activeBrownBoxContact.name}`}
                                    >
                                        <Printer size={16}/> Print Bill ({activeBrownBoxContact.name})
                                    </button>
                                </div>
                            </div>

                            <div className="p-5 space-y-6">
                                {requirements.brownToOrderGrouped.length === 0 ? (
                                    <div className="text-center py-16 text-gray-400 text-lg font-bold">
                                        <Package className="w-12 h-12 mx-auto mb-2 opacity-30" />
                                        No Pending Brown Box Orders
                                    </div>
                                ) : (
                                    requirements.brownToOrderGrouped.map(group => (
                                        <div key={group.dateKey} className="space-y-3 bg-amber-50/40 p-4 rounded-2xl border border-amber-200">
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-amber-700" />
                                                    <span className="font-black text-sm text-amber-950">{group.dateLabel}</span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-xs font-bold text-amber-800">
                                                        Total: <span className="font-mono font-black text-amber-900">{group.totalBoxes} boxes</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handlePlaceBrownOrder(group.items, group.dateLabel)}
                                                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-black transition-all shadow-xs cursor-pointer"
                                                    >
                                                        Mark Date Ordered & Send
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-2.5">
                                                {group.items.map((item, idx) => {
                                                    const boxDimStr = getBrownBoxDimensionString(item.product);
                                                    return (
                                                        <div key={item.productId || idx} className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-2xs flex items-center justify-between gap-3">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="text-xs sm:text-sm font-bold text-gray-500">{item.product.name}</div>
                                                                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                                                                    <span className="inline-flex items-center gap-1.5 bg-amber-100/95 text-amber-950 border-2 border-amber-400 px-3.5 py-1 rounded-xl text-lg sm:text-xl font-mono font-black tracking-tight shadow-2xs">
                                                                        Box Size: {boxDimStr}
                                                                    </span>
                                                                    <span className="text-xs text-gray-500 font-bold">
                                                                        ({item.product.boxCapacity || 500} Pcs/Box)
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openBrownBoxSizeModal(item.product)}
                                                                        className="text-xs font-bold text-amber-700 hover:text-amber-950 underline inline-flex items-center gap-1 cursor-pointer"
                                                                        title="Edit Brown Box Stack Height (Inches)"
                                                                    >
                                                                        <Pencil size={12} /> Edit Inches
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div className="bg-amber-100 text-amber-900 px-4 py-2 rounded-xl font-mono font-black text-xl border border-amber-300 shrink-0">
                                                                {item.totalBoxes} <span className="text-[10px] font-sans font-bold text-amber-700">bx</span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="p-5 border-t border-amber-200 bg-amber-50/80 mt-auto">
                                <button 
                                    onClick={() => handlePlaceBrownOrder()}
                                    disabled={requirements.brownToOrder.length === 0}
                                    className="w-full py-4 bg-amber-600 hover:bg-amber-700 text-white font-black text-base sm:text-lg rounded-2xl shadow-md disabled:opacity-50 disabled:grayscale transition-all flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <Check size={20} /> MARK ALL AS ORDERED & SEND ON WHATSAPP ({totalBrownNeeded} Boxes)
                                </button>
                            </div>
                        </div>

                        {/* RIGHT: PRINTED BOXES TO ORDER */}
                        <div className="bg-white rounded-3xl shadow-sm border-2 border-blue-200 overflow-hidden flex flex-col">
                            <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <FileSpreadsheet size={22}/>
                                        <h2 className="text-2xl font-black uppercase tracking-tight">Printed Box Orders</h2>
                                    </div>
                                    <div className="text-blue-100 text-xs font-bold mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span>Order given to: <strong className="text-white">{activePrintedBoxContact.name}</strong></span>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono">
                                            {activePrintedBoxContact.phone ? activePrintedBoxContact.phone : 'No WhatsApp # saved'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openWhatsAppModal('PRINTED', [])}
                                            className="underline text-white hover:text-blue-200 font-black cursor-pointer ml-1"
                                        >
                                            {activePrintedBoxContact.phone ? 'Change / Add Number' : '+ Add WhatsApp #'}
                                        </button>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button 
                                        onClick={() => handlePrint('PRINTED')} 
                                        disabled={requirements.printedToOrder.length === 0}
                                        className="px-3.5 py-2 bg-white text-blue-900 rounded-xl font-black text-xs shadow-sm hover:bg-blue-100 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                        title={`Print Printed Box Bill for ${activePrintedBoxContact.name}`}
                                    >
                                        <Printer size={16}/> Print Bill ({activePrintedBoxContact.name})
                                    </button>
                                </div>
                            </div>

                            <div className="p-5 space-y-6">
                                {requirements.printedToOrderGrouped.length === 0 ? (
                                    <div className="text-center py-16 text-gray-400 text-lg font-bold">
                                        <Package className="w-12 h-12 mx-auto mb-2 opacity-30" />
                                        No Pending Printed Box Orders
                                    </div>
                                ) : (
                                    requirements.printedToOrderGrouped.map(group => (
                                        <div key={group.dateKey} className="space-y-3 bg-blue-50/40 p-4 rounded-2xl border border-blue-200">
                                            <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-blue-700" />
                                                    <span className="font-black text-sm text-blue-950">{group.dateLabel}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-blue-800">
                                                        Total: <span className="font-mono font-black text-blue-900">{group.totalBoxes} boxes</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handlePlacePrintedOrder(group.items, group.dateLabel)}
                                                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-black transition-all shadow-xs cursor-pointer"
                                                    >
                                                        Mark Date Ordered & Send
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-2.5">
                                                {group.items.map((item, idx) => (
                                                    <div key={item.productId || idx} className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-2xs flex items-center justify-between gap-3">
                                                        <div>
                                                            <div className="text-base font-black text-gray-900">{item.product.name}</div>
                                                            <div className="text-xs text-blue-800 font-bold mt-0.5">
                                                                Variant / Size: {item.product.size || 'Standard'} • {item.orderItems.length} {item.orderItems.length === 1 ? 'batch' : 'batches'}
                                                            </div>
                                                        </div>
                                                        <div className="bg-blue-100 text-blue-900 px-4 py-2 rounded-xl font-mono font-black text-xl border border-blue-300 shrink-0">
                                                            {item.totalBoxes} <span className="text-[10px] font-sans font-bold text-blue-700">bx</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="p-5 border-t border-blue-200 bg-blue-50/80 mt-auto">
                                <button 
                                    onClick={() => handlePlacePrintedOrder()}
                                    disabled={requirements.printedToOrder.length === 0}
                                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-base sm:text-lg rounded-2xl shadow-md disabled:opacity-50 disabled:grayscale transition-all flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <Check size={20} /> MARK ALL AS ORDERED & SEND ON WHATSAPP ({totalPrintedNeeded} Boxes)
                                </button>
                            </div>
                        </div>

                    </div>
                )}

                {/* TAB 2: STOCK & RECEIVE (WITH DATE-WISE SECLUSION & EDIT/RECEIVE ALL/PARTIAL OPTIONS) */}
                {mainTab === 'ACTIONS' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        
                        {/* LEFT: RECEIVE BROWN BOXES */}
                        <div className="bg-white rounded-3xl shadow-sm border-2 border-green-200 overflow-hidden flex flex-col">
                            <div className="p-5 bg-gradient-to-r from-emerald-600 to-green-600 text-white flex justify-between items-center">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <ArrowDownToLine size={22}/>
                                        <h2 className="text-2xl font-black uppercase tracking-tight">Receive Brown Boxes</h2>
                                    </div>
                                    <p className="text-emerald-100 text-xs font-bold mt-0.5">Arrivals from Supplier (Moli Sb)</p>
                                </div>
                                <span className="px-3 py-1 bg-white/20 text-white rounded-full font-mono font-black text-xs">
                                    {totalBrownToReceive} Pending
                                </span>
                            </div>

                            <div className="p-5 space-y-6">
                                {requirements.brownToReceiveGrouped.length === 0 ? (
                                    <div className="text-center py-16 text-gray-400 text-lg font-bold">
                                        <CheckCircle2 className="w-12 h-12 mx-auto mb-2 opacity-30 text-emerald-500" />
                                        No Pending Brown Box Arrivals
                                    </div>
                                ) : (
                                    requirements.brownToReceiveGrouped.map(group => (
                                        <div key={group.dateKey} className="space-y-3 bg-emerald-50/40 p-4 rounded-2xl border border-emerald-200">
                                            <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-emerald-700" />
                                                    <span className="font-black text-sm text-emerald-950">{group.dateLabel}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-emerald-800">
                                                        Pending: <span className="font-mono font-black text-emerald-900">+{group.totalBoxes} bx</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickReceiveGroupItems('BROWN', group.dateLabel, group.items)}
                                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                                        title="Receive all brown box arrivals for this date"
                                                    >
                                                        <CheckCircle2 size={13}/> Receive All for Date
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => initiateReceive('BROWN', group.items)}
                                                        className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <Pencil size={12}/> Edit / Partial
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-2.5">
                                                {group.items.map((item, idx) => (
                                                    <div key={getItemKey(item) || idx} className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                        <div>
                                                            <div className="text-xs sm:text-sm font-bold text-gray-500">{item.product.name}</div>
                                                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                                <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-950 border-2 border-emerald-400 px-3 py-1 rounded-xl text-lg sm:text-xl font-mono font-black tracking-tight">
                                                                    Box Size: {getBrownBoxDimensionString(item.product)}
                                                                </span>
                                                                <span className="text-xs text-gray-500 font-bold">
                                                                    ({item.product.boxCapacity || 500} Pcs/Box)
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 self-end sm:self-auto">
                                                            <span className="bg-emerald-100 text-emerald-900 px-3 py-1.5 rounded-xl font-mono font-black text-lg border border-emerald-300">
                                                                +{item.totalBoxes} bx
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleQuickReceiveSingleItem('BROWN', item)}
                                                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                                                title="Instantly receive full boxes for this item"
                                                            >
                                                                <Check size={14}/> Receive
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => initiateReceive('BROWN', [item])}
                                                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-black transition-colors cursor-pointer"
                                                                title="Receive partial quantity for this item"
                                                            >
                                                                Partial
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="p-5 border-t border-emerald-200 bg-emerald-50/80 mt-auto flex flex-col sm:flex-row gap-3">
                                <button 
                                    onClick={() => initiateReceive('BROWN')}
                                    disabled={requirements.brownToReceive.length === 0}
                                    className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base rounded-2xl shadow-md disabled:opacity-50 disabled:grayscale transition-all flex items-center justify-center gap-2"
                                >
                                    <CheckCircle2 size={20} /> RECEIVE ALL BROWN ({totalBrownToReceive} Boxes)
                                </button>
                                <button 
                                    onClick={() => initiateReceive('BROWN')}
                                    disabled={requirements.brownToReceive.length === 0}
                                    className="py-4 px-5 bg-white hover:bg-emerald-100 text-emerald-800 border-2 border-emerald-400 font-black text-sm rounded-2xl shadow-xs disabled:opacity-50 transition-all flex items-center justify-center gap-1.5"
                                >
                                    <Pencil size={16} /> Edit / Partial
                                </button>
                            </div>
                        </div>

                        {/* RIGHT: RECEIVE PRINTED BOXES */}
                        <div className="bg-white rounded-3xl shadow-sm border-2 border-blue-200 overflow-hidden flex flex-col">
                            <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <ArrowDownToLine size={22}/>
                                        <h2 className="text-2xl font-black uppercase tracking-tight">Receive Printed Boxes</h2>
                                    </div>
                                    <p className="text-blue-100 text-xs font-bold mt-0.5">Arrivals from Printing (Zaid)</p>
                                </div>
                                <span className="px-3 py-1 bg-white/20 text-white rounded-full font-mono font-black text-xs">
                                    {totalPrintedToReceive} Pending
                                </span>
                            </div>

                            <div className="p-5 space-y-6">
                                {requirements.printedToReceiveGrouped.length === 0 ? (
                                    <div className="text-center py-16 text-gray-400 text-lg font-bold">
                                        <CheckCircle2 className="w-12 h-12 mx-auto mb-2 opacity-30 text-blue-500" />
                                        No Pending Printed Box Arrivals
                                    </div>
                                ) : (
                                    requirements.printedToReceiveGrouped.map(group => (
                                        <div key={group.dateKey} className="space-y-3 bg-blue-50/40 p-4 rounded-2xl border border-blue-200">
                                            <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={16} className="text-blue-700" />
                                                    <span className="font-black text-sm text-blue-950">{group.dateLabel}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-blue-800">
                                                        Pending: <span className="font-mono font-black text-blue-900">+{group.totalBoxes} bx</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickReceiveGroupItems('PRINTED', group.dateLabel, group.items)}
                                                        className="px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                                        title="Receive all printed box arrivals for this date"
                                                    >
                                                        <CheckCircle2 size={13}/> Receive All for Date
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => initiateReceive('PRINTED', group.items)}
                                                        className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded-lg text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <Pencil size={12}/> Edit / Partial
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-2.5">
                                                {group.items.map((item, idx) => (
                                                    <div key={getItemKey(item) || idx} className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                        <div>
                                                            <div className="text-base font-black text-gray-900">{item.product.name}</div>
                                                            <div className="text-xs text-blue-800 font-bold mt-0.5">
                                                                Variant: {item.product.size || 'Standard'} • {item.orderItems.length} {item.orderItems.length === 1 ? 'batch' : 'batches'}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 self-end sm:self-auto">
                                                            <span className="bg-blue-100 text-blue-900 px-3 py-1.5 rounded-xl font-mono font-black text-lg border border-blue-300">
                                                                +{item.totalBoxes} bx
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleQuickReceiveSingleItem('PRINTED', item)}
                                                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                                                title="Instantly receive full boxes for this item"
                                                            >
                                                                <Check size={14}/> Receive
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => initiateReceive('PRINTED', [item])}
                                                                className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded-lg text-xs font-black transition-colors cursor-pointer"
                                                                title="Receive partial quantity for this item"
                                                            >
                                                                Partial
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="p-5 border-t border-blue-200 bg-blue-50/80 mt-auto flex flex-col sm:flex-row gap-3">
                                <button 
                                    onClick={() => initiateReceive('PRINTED')}
                                    disabled={requirements.printedToReceive.length === 0}
                                    className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-base rounded-2xl shadow-md disabled:opacity-50 disabled:grayscale transition-all flex items-center justify-center gap-2"
                                >
                                    <CheckCircle2 size={20} /> RECEIVE ALL PRINTED ({totalPrintedToReceive} Boxes)
                                </button>
                                <button 
                                    onClick={() => initiateReceive('PRINTED')}
                                    disabled={requirements.printedToReceive.length === 0}
                                    className="py-4 px-5 bg-white hover:bg-blue-100 text-blue-800 border-2 border-blue-400 font-black text-sm rounded-2xl shadow-xs disabled:opacity-50 transition-all flex items-center justify-center gap-1.5"
                                >
                                    <Pencil size={16} /> Edit / Partial
                                </button>
                            </div>
                        </div>

                    </div>
                )}

                {/* TAB 3: PRINTED BOXES STOCK LEVEL & DIRECT INWARD */}
                {mainTab === 'STOCK' && (
                    <div className="space-y-6">
                        {/* Metric Cards Banner */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white p-5 rounded-2xl border-2 border-indigo-200 shadow-sm flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Printed Boxes Stock</span>
                                    <span className="text-3xl font-black text-indigo-700 font-mono">{totalPrintedBoxesInStock.toLocaleString()}</span>
                                    <span className="text-xs font-bold text-gray-400 ml-1.5">Boxes</span>
                                </div>
                                <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl">
                                    <Boxes size={28} />
                                </div>
                            </div>

                            <div className={`p-5 rounded-2xl border-2 shadow-sm flex items-center justify-between ${
                                lowPrintedBoxesCount > 0 ? 'bg-red-50 border-red-300' : 'bg-emerald-50 border-emerald-300'
                            }`}>
                                <div>
                                    <span className="text-xs font-bold uppercase tracking-wider block text-gray-600">Low Stock Alert (&lt; 100)</span>
                                    <span className={`text-3xl font-black font-mono ${lowPrintedBoxesCount > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                                        {lowPrintedBoxesCount}
                                    </span>
                                    <span className="text-xs font-bold text-gray-500 ml-1.5">Items</span>
                                </div>
                                <div className={`p-3 rounded-xl ${lowPrintedBoxesCount > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                    <AlertTriangle size={28} />
                                </div>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 shadow-sm flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Packable Envelopes</span>
                                    <span className="text-3xl font-black text-slate-800 font-mono">
                                        {printedBoxProducts.reduce((acc, p) => acc + ((p.current_stock_boxes || 0) * (p.boxCapacity || 250)), 0).toLocaleString()}
                                    </span>
                                    <span className="text-xs font-bold text-gray-400 ml-1.5">Pcs</span>
                                </div>
                                <div className="p-3 bg-slate-100 text-slate-700 rounded-xl">
                                    <Layers size={28} />
                                </div>
                            </div>
                        </div>

                        {/* Low Stock Warning Banner */}
                        {lowPrintedBoxesCount > 0 && (
                            <div className="p-4 bg-red-600 text-white rounded-2xl border-2 border-red-700 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl">
                                        <AlertTriangle size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-black text-base uppercase">
                                            LOW PRINTED BOX STOCK: {lowPrintedBoxesCount} Product Boxes need ordering!
                                        </h4>
                                        <p className="text-xs font-medium text-red-100">
                                            Available empty printed boxes are below the 100-box safety threshold. Order new printed boxes from supplier (Zaid) to prevent packing delays.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setFilterLowBoxesOnly(!filterLowBoxesOnly)}
                                    className="px-4 py-2 bg-white text-red-700 font-black rounded-xl text-xs uppercase tracking-wider hover:bg-red-50 transition-all shrink-0 shadow-xs cursor-pointer"
                                >
                                    {filterLowBoxesOnly ? 'Show All Printed Boxes' : `Filter ${lowPrintedBoxesCount} Low Stock`}
                                </button>
                            </div>
                        )}

                        {/* Filter & Search Bar */}
                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
                            <div className="relative w-full md:w-96">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="Search printed boxes by product or size..."
                                    value={stockSearch}
                                    onChange={e => setStockSearch(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-gray-100 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 font-medium outline-none text-sm"
                                />
                            </div>
                            
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <button
                                    onClick={() => setFilterLowBoxesOnly(!filterLowBoxesOnly)}
                                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border cursor-pointer ${
                                        filterLowBoxesOnly 
                                            ? 'bg-red-600 text-white border-red-700 shadow' 
                                            : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                    }`}
                                >
                                    <AlertTriangle size={14} className={filterLowBoxesOnly ? 'text-white' : 'text-red-600'} />
                                    <span>Low Stock Only (&lt; 100)</span>
                                    {lowPrintedBoxesCount > 0 && (
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${filterLowBoxesOnly ? 'bg-white text-red-700' : 'bg-red-600 text-white'}`}>
                                            {lowPrintedBoxesCount}
                                        </span>
                                    )}
                                </button>

                                <button
                                    onClick={() => {
                                        if (printedBoxProducts.length > 0 && !manualProductId) setManualProductId(printedBoxProducts[0].id);
                                        setShowManualInwardModal(true);
                                    }}
                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <Plus size={15} /> Add Box Stock
                                </button>
                            </div>
                        </div>

                        {/* Printed Boxes List Table */}
                        <div className="bg-white rounded-2xl border-2 border-gray-200 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-100 text-xs uppercase text-gray-600 font-black border-b border-gray-200">
                                        <tr>
                                            <th className="p-4">Product Name & Category</th>
                                            <th className="p-4">Envelope Size</th>
                                            <th className="p-4 text-center">Box Capacity</th>
                                            <th className="p-4 text-center">Available Box Stock</th>
                                            <th className="p-4 text-center">Packable Envelopes</th>
                                            <th className="p-4 text-center">Stock Status</th>
                                            <th className="p-4 text-right">Direct Inward</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {filteredPrintedBoxes.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="text-center py-12 text-gray-400 font-bold">
                                                    No printed boxes found matching your filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredPrintedBoxes.map(p => {
                                                const stockBoxes = p.current_stock_boxes || 0;
                                                const isLow = stockBoxes < 100;
                                                const packable = stockBoxes * (p.boxCapacity || 250);
                                                return (
                                                    <tr key={p.id} className={`hover:bg-indigo-50/40 transition-colors ${isLow ? 'bg-red-50/40' : ''}`}>
                                                        <td className="p-4">
                                                            <div className="font-black text-gray-900 text-base">{p.name}</div>
                                                            <div className="text-xs text-gray-500 font-bold">{p.category} • SKU: {p.sku || '-'}</div>
                                                        </td>
                                                        <td className="p-4 font-mono font-bold text-gray-800">
                                                            {p.size || 'Standard'}
                                                        </td>
                                                        <td className="p-4 text-center font-mono font-bold text-indigo-700">
                                                            {p.boxCapacity || 250} pcs/bx
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <span className={`px-3 py-1.5 rounded-xl font-mono font-black text-lg inline-block border ${
                                                                isLow 
                                                                    ? 'bg-red-100 text-red-700 border-red-400 animate-pulse' 
                                                                    : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                                            }`}>
                                                                {stockBoxes.toLocaleString()} bx
                                                            </span>
                                                        </td>
                                                        <td className="p-4 text-center font-mono font-bold text-gray-700">
                                                            {packable.toLocaleString()} pcs
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            {isLow ? (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-red-600 text-white shadow-xs">
                                                                    <AlertTriangle size={12} /> LOW STOCK
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                                                                    <Check size={12} /> SUFFICIENT
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="p-4 text-right">
                                                            <button
                                                                onClick={() => handleQuickAddBoxes(p)}
                                                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-black transition-all shadow-xs inline-flex items-center gap-1 cursor-pointer"
                                                                title="Directly add boxes into stock"
                                                            >
                                                                <Plus size={13} /> Add Stock
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

            </div>

            {/* DIRECT / MANUAL INWARD MODAL (CAN BE OPENED ANYTIME) */}
            {showManualInwardModal && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in zoom-in duration-200 print:hidden">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-6 bg-indigo-600 text-white flex justify-between items-center">
                            <div className="flex items-center gap-2.5">
                                <Boxes size={24} />
                                <div>
                                    <h3 className="text-xl font-black uppercase">Direct Inward / Add Box Stock</h3>
                                    <p className="text-xs text-indigo-100">Add empty boxes to warehouse stock without a cutting order</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowManualInwardModal(false)}
                                className="p-1 rounded-lg hover:bg-white/20 text-white transition-colors cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                                    Select Product Box
                                </label>
                                <select
                                    value={manualProductId}
                                    onChange={e => setManualProductId(e.target.value)}
                                    className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    <option value="">-- Choose Product Box --</option>
                                    <optgroup label="Printed Boxes (Supplier: Zaid)">
                                        {products.filter(p => p.boxType === 'PRINTED').map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} (Current: {p.current_stock_boxes || 0} bx)
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="Brown Boxes (Supplier: Moli Sb)">
                                        {products.filter(p => p.boxType === 'BROWN').map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} (Current: {p.current_stock_boxes || 0} bx)
                                            </option>
                                        ))}
                                    </optgroup>
                                </select>
                            </div>

                            {manualProductId && (() => {
                                const selProd = products.find(p => p.id === manualProductId);
                                if (!selProd) return null;
                                return (
                                    <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200 text-xs flex justify-between items-center">
                                        <div>
                                            <span className="font-bold text-indigo-950 block">{selProd.name}</span>
                                            <span className="text-indigo-700">Type: {selProd.boxType} • Capacity: {selProd.boxCapacity || 250} pcs/bx</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] text-gray-500 block uppercase font-bold">Current Stock</span>
                                            <span className="text-lg font-black font-mono text-indigo-900">{selProd.current_stock_boxes || 0} bx</span>
                                        </div>
                                    </div>
                                );
                            })()}

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                                    Quantity of Boxes to Add (Inward Count)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    placeholder="e.g. 500"
                                    value={manualBoxCount}
                                    onChange={e => setManualBoxCount(e.target.value)}
                                    className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-mono font-black text-xl outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-500 mb-1">
                                    Notes / Supplier Reference (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Delivered by Zaid, Batch #4"
                                    value={manualNotes}
                                    onChange={e => setManualNotes(e.target.value)}
                                    className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="p-6 bg-gray-50 border-t border-gray-200 flex gap-3">
                            <button
                                onClick={() => setShowManualInwardModal(false)}
                                className="flex-1 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-bold transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveManualBoxStock}
                                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <CheckCircle2 size={18} /> Inward & Add to Stock
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CONFIRMATION / EDIT MODAL FOR RECEIVING (ALL OR PARTIAL) */}
            {showConfirmReceive && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in zoom-in duration-200 print:hidden">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className={`p-6 border-b flex justify-between items-center ${activeReceiveType === 'BROWN' ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'}`}>
                            <div>
                                <h3 className={`text-2xl font-black uppercase ${activeReceiveType === 'BROWN' ? 'text-green-900' : 'text-blue-900'}`}>
                                    Receive {activeReceiveType === 'BROWN' ? 'Brown Boxes (Moli Sb)' : 'Printed Boxes (Zaid)'}
                                </h3>
                                <p className="text-xs font-bold text-gray-500 mt-0.5">
                                    Option to receive all arrivals in full or enter partial arrival quantities
                                </p>
                            </div>
                            <button 
                                onClick={() => setShowConfirmReceive(false)}
                                className="p-2 rounded-full hover:bg-black/5 text-gray-400 hover:text-gray-700"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4 flex-1">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-black uppercase text-gray-400">Items & Needed Count</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const autoMax: Record<string, number> = {};
                                        targetedItemsToReceive.forEach(i => {
                                            autoMax[getItemKey(i)] = i.totalBoxes;
                                        });
                                        setReceiptEdits(autoMax);
                                    }}
                                    className="text-xs font-black text-indigo-600 hover:underline cursor-pointer"
                                >
                                    Reset to Full Quantity
                                </button>
                            </div>

                            <div className="space-y-3">
                                {targetedItemsToReceive.map((item, idx) => {
                                    const key = getItemKey(item);
                                    const currentVal = receiptEdits[key] === undefined ? item.totalBoxes : receiptEdits[key];
                                    const isFull = currentVal >= item.totalBoxes;

                                    return (
                                        <div key={key || idx} className="p-4 rounded-2xl border-2 border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div>
                                                <div className="font-black text-gray-900 text-base">{item.product.name}</div>
                                                <div className="text-xs text-gray-500 font-bold mt-0.5">
                                                    Pending Needed: <span className="font-black text-gray-800">{item.totalBoxes} boxes</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 self-end sm:self-auto">
                                                <button
                                                    type="button"
                                                    onClick={() => setReceiptEdits({ ...receiptEdits, [key]: item.totalBoxes })}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                                                        isFull ? 'bg-green-600 text-white border-green-700' : 'bg-white text-gray-600 border-gray-300'
                                                    }`}
                                                >
                                                    Full ({item.totalBoxes})
                                                </button>
                                                <div className="flex items-center gap-1.5">
                                                    <input 
                                                         type="number" 
                                                         min="0"
                                                         max={item.totalBoxes}
                                                         value={currentVal} 
                                                         onChange={e => setReceiptEdits({ ...receiptEdits, [key]: Math.max(0, Number(e.target.value)) })}
                                                         className={`w-24 p-2 border-2 rounded-xl font-mono font-black text-lg text-center ${
                                                             activeReceiveType === 'BROWN' 
                                                                 ? 'border-green-300 text-green-700 focus:border-green-600' 
                                                                 : 'border-blue-300 text-blue-700 focus:border-blue-600'
                                                         } outline-none bg-white`}
                                                     />
                                                    <span className="text-xs font-bold text-gray-400">bx</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="p-6 bg-gray-50 border-t border-gray-200 flex gap-4 shrink-0">
                            <button 
                                onClick={() => setShowConfirmReceive(false)} 
                                className="flex-1 py-4 bg-gray-200 rounded-2xl font-bold text-gray-700 hover:bg-gray-300 transition"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={confirmReceiveOrder} 
                                className={`flex-1 py-4 text-white rounded-2xl font-black shadow-lg hover:brightness-110 transition flex items-center justify-center gap-2 ${
                                    activeReceiveType === 'BROWN' ? 'bg-green-600' : 'bg-blue-600'
                                }`}
                            >
                                <CheckCircle2 size={20} /> CONFIRM & ADD TO STOCK
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* BROWN BOX SIZE / STACK HEIGHT EDITOR MODAL */}
            {editingBrownBoxProduct && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in zoom-in duration-200 print:hidden">
                    <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-5 bg-amber-600 text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-black uppercase">Edit Brown Box Size (Inches)</h3>
                                <p className="text-xs text-amber-100 font-bold">{editingBrownBoxProduct.name}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingBrownBoxProduct(null)}
                                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-500 mb-2">
                                    1. Box Capacity (Pieces Stacked Together)
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    {[250, 500].map(cap => (
                                        <button
                                            key={cap}
                                            type="button"
                                            onClick={() => {
                                                const oldCap = editBrownCap || 250;
                                                if (cap !== oldCap) {
                                                    const currH = parseFloat(editBrownHeight) || 3;
                                                    setEditBrownHeight(String(Number((currH * (cap / oldCap)).toFixed(2))));
                                                }
                                                setEditBrownCap(cap);
                                            }}
                                            className={`p-3 rounded-xl font-black text-sm border-2 transition cursor-pointer ${
                                                editBrownCap === cap
                                                    ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                                                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-amber-400'
                                            }`}
                                        >
                                            {cap} Pcs / Box
                                        </button>
                                    ))}
                                </div>
                                <p className="text-[11px] font-bold text-gray-500 mt-1.5">
                                    500 Pcs stack width is double that of 250 Pcs.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-500 mb-2">
                                    2. Stack Width / Height (Inches)
                                </label>
                                <div className="flex items-center gap-3 mb-2">
                                    <input
                                        type="number"
                                        step="0.25"
                                        min="1"
                                        max="24"
                                        value={editBrownHeight}
                                        onChange={e => setEditBrownHeight(e.target.value)}
                                        className="w-32 p-3 border-2 border-amber-400 rounded-xl font-mono font-black text-2xl text-center outline-none focus:border-amber-600"
                                    />
                                    <span className="font-bold text-gray-600 text-sm">inches</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {[3, 3.5, 4, 4.5, 5, 6, 6.5, 7, 8, 9].map(preset => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setEditBrownHeight(String(preset))}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-black border transition cursor-pointer ${
                                                parseFloat(editBrownHeight) === preset
                                                    ? 'bg-amber-700 text-white border-amber-700'
                                                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-amber-50'
                                            }`}
                                        >
                                            {preset}"
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-center justify-between">
                                <div>
                                    <span className="text-[11px] font-black uppercase text-amber-800 block">Final Brown Box Size</span>
                                    <span className="text-xl font-mono font-black text-amber-950">
                                        {((editingBrownBoxProduct.size || editingBrownBoxProduct.name.split(' ')[0] || '10x4.5').replace(/top open/gi, '').replace(/side open/gi, '').trim())}x{parseFloat(editBrownHeight) || 6} inches
                                    </span>
                                </div>
                                <span className="text-xs font-black text-amber-900 bg-amber-200/70 px-2.5 py-1 rounded-lg">
                                    {editBrownCap} Pcs
                                </span>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3">
                            <button
                                type="button"
                                onClick={() => setEditingBrownBoxProduct(null)}
                                className="flex-1 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-bold text-sm cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveBrownBoxSize}
                                className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black text-sm shadow-md cursor-pointer"
                            >
                                Save Box Size
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* SEND BOX ORDER (PRINT BILL IMAGE + SIZE TEXT) VIA WHATSAPP & MANAGE RECIPIENT MODAL */}
            {showWhatsAppModal && (() => {
                const waDigits = normalizeWhatsAppDigits(waContactPhoneInput);
                const hasValidNumber = waDigits.length >= 10;
                const waUrl = hasValidNumber
                    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessageText)}`
                    : '#';
                const totalBoxesInMsg = waTargetItems.reduce((acc, curr) => acc + curr.totalBoxes, 0);
                const contactList = getContactListForType(waOrderType);
                const activeContact = getActiveContactForType(waOrderType);
                const isBrown = waOrderType === 'BROWN';

                return (
                    <div
                        className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in zoom-in-95 duration-200 print:hidden"
                        onClick={() => setShowWhatsAppModal(false)}
                    >
                        <div
                            className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className={`p-5 bg-gradient-to-r ${isBrown ? 'from-amber-600 to-emerald-600' : 'from-blue-600 to-emerald-600'} text-white flex justify-between items-center`}>
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-white/20 rounded-xl">
                                        <MessageCircle size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black uppercase tracking-tight">
                                            {waTargetItems.length > 0
                                                ? `Ordered! Send ${isBrown ? 'Brown' : 'Printed'} Box Bill on WhatsApp`
                                                : `Configure ${isBrown ? 'Brown' : 'Printed'} Box Supplier Contact`}
                                        </h3>
                                        <p className="text-xs text-white/90 font-bold">
                                            {waTargetItems.length > 0
                                                ? `${waTargetLabel} · ${totalBoxesInMsg} Boxes · Includes Print Bill Image + Size Text`
                                                : 'Add or switch saved recipient numbers'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowWhatsAppModal(false)}
                                    className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                                    aria-label="Close WhatsApp order modal"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-5 overflow-y-auto space-y-5 flex-1">
                                {/* SAVED RECIPIENTS BAR */}
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-black uppercase text-slate-600 tracking-wider">
                                            {isBrown ? 'Brown Box Supplier / Recipient' : 'Printed Box Supplier / Recipient'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setWaAddingNewContact(!waAddingNewContact)}
                                            className="px-3 py-1.5 bg-white border border-slate-300 hover:border-emerald-500 hover:text-emerald-700 rounded-lg text-xs font-black text-slate-700 flex items-center gap-1.5 cursor-pointer transition"
                                        >
                                            <UserPlus size={14} /> {waAddingNewContact ? 'Cancel New Person' : 'Add Another Person'}
                                        </button>
                                    </div>

                                    {contactList.length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {contactList.map(contact => {
                                                const isActive = contact.id === activeContact.id;
                                                return (
                                                    <div
                                                        key={contact.id}
                                                        className={`inline-flex items-center rounded-xl border text-xs font-bold overflow-hidden ${
                                                            isActive
                                                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectContact(contact)}
                                                            className="px-3 py-1.5 flex items-center gap-1.5 cursor-pointer"
                                                        >
                                                            <Phone size={12} />
                                                            <span>{contact.name}</span>
                                                            {contact.phone && (
                                                                <span className={`font-mono text-[11px] ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                                                                    ({contact.phone})
                                                                </span>
                                                            )}
                                                        </button>
                                                        {contactList.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteContact(contact.id)}
                                                                className={`px-2 py-1.5 border-l cursor-pointer ${
                                                                    isActive ? 'border-emerald-500 hover:bg-emerald-700' : 'border-slate-200 hover:bg-red-50 hover:text-red-600'
                                                                }`}
                                                                title={`Remove ${contact.name}`}
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {waAddingNewContact ? (
                                        <div className="p-3.5 bg-white rounded-xl border-2 border-emerald-300 space-y-3">
                                            <div className="text-xs font-black text-emerald-900 uppercase">Add New Supplier Contact</div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[11px] font-black text-slate-500 uppercase mb-1">Person Name</label>
                                                    <input
                                                        type="text"
                                                        value={waNewContactName}
                                                        onChange={e => setWaNewContactName(e.target.value)}
                                                        placeholder={isBrown ? 'e.g. Moli Sb' : 'e.g. Zaid'}
                                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-emerald-600"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-black text-slate-500 uppercase mb-1">WhatsApp Number</label>
                                                    <input
                                                        type="tel"
                                                        value={waNewContactPhone}
                                                        onChange={e => setWaNewContactPhone(e.target.value)}
                                                        placeholder="e.g. 9876543210 or +91 9876543210"
                                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold outline-none focus:border-emerald-600"
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={handleAddNewContact}
                                                    disabled={!waNewContactName.trim() || !waNewContactPhone.trim()}
                                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer"
                                                >
                                                    Save & Select Contact
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                                            <div className="sm:col-span-5">
                                                <label className="block text-[11px] font-black text-slate-500 uppercase mb-1">
                                                    Person Name
                                                </label>
                                                <input
                                                    type="text"
                                                    value={waContactNameInput}
                                                    onChange={e => {
                                                        const newName = e.target.value;
                                                        setWaContactNameInput(newName);
                                                        if (waTargetItems.length > 0) {
                                                            setWaMessageText(buildBoxWhatsAppMessage(waOrderType, waTargetItems, newName, waTargetLabel));
                                                        }
                                                    }}
                                                    placeholder={isBrown ? 'e.g. Moli Sb' : 'e.g. Zaid'}
                                                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                                                />
                                            </div>
                                            <div className="sm:col-span-5">
                                                <label className="block text-[11px] font-black text-slate-500 uppercase mb-1">
                                                    WhatsApp Number
                                                </label>
                                                <input
                                                    type="tel"
                                                    value={waContactPhoneInput}
                                                    onChange={e => setWaContactPhoneInput(e.target.value)}
                                                    placeholder="10-digit mobile e.g. 9876543210"
                                                    className={`w-full px-3 py-2.5 bg-white border rounded-xl text-sm font-mono font-black outline-none focus:ring-2 focus:ring-emerald-500 ${
                                                        hasValidNumber ? 'border-emerald-400 text-emerald-950' : 'border-amber-400 text-slate-900'
                                                    }`}
                                                />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSaveActiveContact(false)}
                                                    className="w-full py-2.5 px-3 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-black cursor-pointer transition whitespace-nowrap"
                                                >
                                                    Save #
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                        <span className={hasValidNumber ? 'text-emerald-700 font-bold' : 'text-amber-800 font-bold'}>
                                            {hasValidNumber
                                                ? `Ready for WhatsApp: +${waDigits}`
                                                : 'Enter a valid 10-digit WhatsApp number (or include country code like +91) to send directly.'}
                                        </span>
                                        {waContactSavedFeedback && (
                                            <span className="text-emerald-700 font-black flex items-center gap-1">
                                                <CheckCircle2 size={13} /> Contact saved
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* SIDE-BY-SIDE: BILL IMAGE PREVIEW + SIZE-ONLY TEXT */}
                                {waTargetItems.length > 0 ? (
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                                        {/* LEFT: GENERATED PRINT BILL IMAGE */}
                                        <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-black uppercase text-slate-700 flex items-center gap-1.5">
                                                    <ImageIcon size={14} className="text-emerald-600" />
                                                    Print Bill Image
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={!waBillImage}
                                                        onClick={handleCopyBillImage}
                                                        className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                                    >
                                                        <Copy size={12} /> {waImageCopiedFeedback ? 'Image Copied!' : 'Copy Image'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={!waBillImage}
                                                        onClick={() => waBillImage && downloadPngBlob(waBillImage.blob, waBillImage.fileName)}
                                                        className="px-2.5 py-1 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                                    >
                                                        <Download size={12} /> PNG
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="rounded-xl border border-slate-300 bg-white overflow-hidden max-h-72 overflow-y-auto flex items-start justify-center p-2">
                                                {waGeneratingImage ? (
                                                    <div className="py-12 text-xs font-bold text-slate-400">Rendering Print Bill Image...</div>
                                                ) : waBillImage ? (
                                                    <img
                                                        src={waBillImage.dataUrl}
                                                        alt="Printable Box Order Bill"
                                                        className="w-full h-auto object-contain rounded"
                                                    />
                                                ) : (
                                                    <div className="py-12 text-xs font-bold text-slate-400">Bill preview unavailable</div>
                                                )}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-600 leading-snug">
                                                Clicking <strong>Send on WhatsApp</strong> auto-copies this bill image to your clipboard — press <strong>Paste (Ctrl+V / Paste)</strong> inside the WhatsApp chat to send the image along with the text, or tap <strong>Share Image + Text</strong> on mobile.
                                            </p>
                                            {waShareStatus && (
                                                <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                                                    {waShareStatus}
                                                </div>
                                            )}
                                        </div>

                                        {/* RIGHT: SIZE-ONLY WHATSAPP TEXT */}
                                        <div className="space-y-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-black uppercase text-slate-600 tracking-wider">
                                                    Box Size Order Text
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={handleCopyWhatsAppMessage}
                                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Copy size={12} /> {waCopiedFeedback ? 'Copied!' : 'Copy Text'}
                                                </button>
                                            </div>

                                            <textarea
                                                rows={11}
                                                value={waMessageText}
                                                onChange={e => setWaMessageText(e.target.value)}
                                                className="w-full p-3.5 bg-emerald-50/40 border border-emerald-200 rounded-2xl font-mono text-xs sm:text-sm text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-sm font-bold text-slate-500">
                                        Your supplier WhatsApp contact has been saved. Whenever you click <strong>MARK ALL AS ORDERED</strong>, both the Print Bill image and box size summary will open automatically to send on WhatsApp.
                                    </div>
                                )}
                            </div>

                            <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowWhatsAppModal(false)}
                                    className="px-5 py-3.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-2xl font-bold text-sm cursor-pointer"
                                >
                                    Close
                                </button>
                                {waTargetItems.length > 0 ? (
                                    <>
                                        {waBillImage && (
                                            <button
                                                type="button"
                                                onClick={handleNativeShareImageAndText}
                                                className="px-4 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                                <Share2 size={17} /> Share Image + Text
                                            </button>
                                        )}
                                        {hasValidNumber ? (
                                            <a
                                                href={waUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={handleWhatsAppSendTrigger}
                                                className="flex-1 min-w-[220px] py-3.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-base shadow-lg flex items-center justify-center gap-2 transition"
                                            >
                                                <MessageCircle size={20} />
                                                <span>Open WhatsApp ({waContactNameInput.trim() || 'Supplier'}) &amp; Copy Image</span>
                                                <ExternalLink size={16} />
                                            </a>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled
                                                className="flex-1 min-w-[220px] py-3.5 px-5 bg-slate-300 text-slate-500 rounded-2xl font-black text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                                            >
                                                <MessageCircle size={18} />
                                                <span>Enter WhatsApp Number Above to Send</span>
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await handleSaveActiveContact(false);
                                            setShowWhatsAppModal(false);
                                        }}
                                        className="flex-1 py-3.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-base shadow-md flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <CheckCircle2 size={18} />
                                        <span>Save Contact &amp; Close</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* --- PRINTABLE BILL SECTION (VISIBLE ONLY WHEN PRINTING) --- */}
            {printMode === 'BROWN' && (
                <div className="printable-area hidden print:block w-full bg-white text-black p-8 font-sans">
                    {/* Bill Header */}
                    <div className="border-b-4 border-black pb-6 mb-6">
                        <div className="flex justify-between items-start">
                            <div>
                                <h1 className="text-4xl font-black uppercase tracking-tight">BROWN BOX ORDER BILL</h1>
                                <p className="text-lg font-bold text-gray-800 mt-1">Factory Box Procurement Record</p>
                            </div>
                            <div className="text-right">
                                <div className="text-xl font-black">Date: {new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                <div className="text-sm font-bold text-gray-600 mt-1">Bill Ref: BB-{Date.now().toString().slice(-6)}</div>
                            </div>
                        </div>

                        <div className="mt-6 p-4 border-2 border-black rounded-xl bg-gray-50 flex justify-between items-center">
                            <div>
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 block">ORDER GIVEN TO:</span>
                                <span className="text-3xl font-black uppercase text-black">{activeBrownBoxContact.name}</span>
                                {activeBrownBoxContact.phone && (
                                    <span className="block text-sm font-mono font-bold text-gray-700 mt-0.5">{activeBrownBoxContact.phone}</span>
                                )}
                            </div>
                            <div className="text-right">
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 block">TOTAL BOXES REQUIRED:</span>
                                <span className="text-3xl font-black font-mono text-black">
                                    {printSummaryItems.reduce((acc, curr) => acc + curr.totalBoxes, 0)} Pcs
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Spacious Items Table - STRICTLY NO COST, ONLY SIZE & QUANTITY */}
                    <div className="mb-12">
                        <table className="w-full border-collapse border-2 border-black">
                            <thead>
                                <tr className="bg-gray-200 border-b-2 border-black text-black">
                                    <th className="py-4 px-4 text-center font-black text-base border-r-2 border-black w-16">Sr #</th>
                                    <th className="py-4 px-6 text-left font-black text-base border-r-2 border-black">Box Size / Item Description</th>
                                    <th className="py-4 px-6 text-right font-black text-base w-48">Quantity (Boxes)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {printSummaryItems.map((item, idx) => (
                                    <tr key={idx} className="border-b-2 border-gray-300">
                                        <td className="py-5 px-4 text-center font-bold text-lg border-r-2 border-black">{idx + 1}</td>
                                        <td className="py-5 px-6 border-r-2 border-black">
                                            <div className="text-sm font-bold text-gray-600">{item.product.name}</div>
                                            <div className="text-2xl font-mono font-black text-black mt-1">
                                                Box Size: {getBrownBoxDimensionString(item.product)} <span className="text-base font-sans font-bold text-gray-700">({item.product.boxCapacity || 500} Pcs)</span>
                                            </div>
                                        </td>
                                        <td className="py-5 px-6 text-right font-mono text-2xl font-black">{item.totalBoxes}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="border-t-4 border-black bg-gray-100">
                                    <td colSpan={2} className="py-4 px-6 font-black text-xl text-right border-r-2 border-black uppercase">
                                        Total Brown Boxes
                                    </td>
                                    <td className="py-4 px-6 text-right font-mono text-3xl font-black">
                                        {printSummaryItems.reduce((acc, curr) => acc + curr.totalBoxes, 0)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* Bill Footer & Signatures */}
                    <div className="mt-16 pt-8 border-t-2 border-dashed border-gray-400 grid grid-cols-2 gap-16">
                        <div className="space-y-12">
                            <div className="text-sm font-bold text-gray-600">
                                Special Instructions: <br/>
                                <span className="font-normal text-gray-800">Please supply standard brown corrugated packaging boxes according to the sizes specified above.</span>
                            </div>
                            <div className="pt-6 border-t-2 border-black">
                                <span className="text-xs font-black uppercase">Prepared By (Factory Supervisor)</span>
                            </div>
                        </div>

                        <div className="space-y-12 text-right">
                            <div className="text-sm font-bold text-gray-600">
                                Delivery Confirmation: <br/>
                                <span className="font-normal text-gray-800">Please sign upon accepting the order.</span>
                            </div>
                            <div className="pt-6 border-t-2 border-black">
                                <span className="text-xs font-black uppercase">Order Received By ({activeBrownBoxContact.name})</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {printMode === 'PRINTED' && (
                <div className="printable-area hidden print:block w-full bg-white text-black p-8 font-sans">
                    {/* Bill Header */}
                    <div className="border-b-4 border-black pb-6 mb-6">
                        <div className="flex justify-between items-start">
                            <div>
                                <h1 className="text-4xl font-black uppercase tracking-tight">PRINTED BOX ORDER BILL</h1>
                                <p className="text-lg font-bold text-gray-800 mt-1">Printing Department Order Record</p>
                            </div>
                            <div className="text-right">
                                <div className="text-xl font-black">Date: {new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                <div className="text-sm font-bold text-gray-600 mt-1">Bill Ref: PB-{Date.now().toString().slice(-6)}</div>
                            </div>
                        </div>

                        <div className="mt-6 p-4 border-2 border-black rounded-xl bg-gray-50 flex justify-between items-center">
                            <div>
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 block">ORDER GIVEN TO:</span>
                                <span className="text-3xl font-black uppercase text-black">{activePrintedBoxContact.name}</span>
                                {activePrintedBoxContact.phone && (
                                    <span className="block text-sm font-mono font-bold text-gray-700 mt-0.5">{activePrintedBoxContact.phone}</span>
                                )}
                            </div>
                            <div className="text-right">
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 block">TOTAL BOXES REQUIRED:</span>
                                <span className="text-3xl font-black font-mono text-black">
                                    {printSummaryItems.reduce((acc, curr) => acc + curr.totalBoxes, 0)} Pcs
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Spacious Items Table - STRICTLY NO COST, ONLY SIZE & QUANTITY */}
                    <div className="mb-12">
                        <table className="w-full border-collapse border-2 border-black">
                            <thead>
                                <tr className="bg-gray-200 border-b-2 border-black text-black">
                                    <th className="py-4 px-4 text-center font-black text-base border-r-2 border-black w-16">Sr #</th>
                                    <th className="py-4 px-6 text-left font-black text-base border-r-2 border-black">Box Variant / Product Size</th>
                                    <th className="py-4 px-6 text-right font-black text-base w-48">Quantity (Boxes)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {printSummaryItems.map((item, idx) => (
                                    <tr key={idx} className="border-b-2 border-gray-300">
                                        <td className="py-5 px-4 text-center font-bold text-lg border-r-2 border-black">{idx + 1}</td>
                                        <td className="py-5 px-6 font-black text-xl border-r-2 border-black">
                                            <div>{item.product.name}</div>
                                            {item.product.size && (
                                                <div className="text-sm font-bold text-gray-700 mt-1">Size / Quality: {item.product.size}</div>
                                            )}
                                        </td>
                                        <td className="py-5 px-6 text-right font-mono text-2xl font-black">{item.totalBoxes}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="border-t-4 border-black bg-gray-100">
                                    <td colSpan={2} className="py-4 px-6 font-black text-xl text-right border-r-2 border-black uppercase">
                                        Total Printed Boxes
                                    </td>
                                    <td className="py-4 px-6 text-right font-mono text-3xl font-black">
                                        {printSummaryItems.reduce((acc, curr) => acc + curr.totalBoxes, 0)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* Bill Footer & Signatures */}
                    <div className="mt-16 pt-8 border-t-2 border-dashed border-gray-400 grid grid-cols-2 gap-16">
                        <div className="space-y-12">
                            <div className="text-sm font-bold text-gray-600">
                                Printing Instructions: <br/>
                                <span className="font-normal text-gray-800">Please print branding and product variant specifications accurately as per design master.</span>
                            </div>
                            <div className="pt-6 border-t-2 border-black">
                                <span className="text-xs font-black uppercase">Prepared By (Factory Supervisor)</span>
                            </div>
                        </div>

                        <div className="space-y-12 text-right">
                            <div className="text-sm font-bold text-gray-600">
                                Printing Department Confirmation: <br/>
                                <span className="font-normal text-gray-800">Please verify quantities and sign upon job acceptance.</span>
                            </div>
                            <div className="pt-6 border-t-2 border-black">
                                <span className="text-xs font-black uppercase">Order Received By ({activePrintedBoxContact.name})</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

export default BoxManager;
