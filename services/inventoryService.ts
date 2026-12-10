import { PaperStock, PaperPurchase, CollectionRunState, MakerIssueBatch, MakerHoldingData, LaminationEntry, LaminationPayment, CuttingRecipe, CuttingRecipeOutput, BoxOrderSettings, BillBuyer, BuyerPaymentRecord, BuyerPaymentAllocation, PaymentFollowUp, VendorCategory, VendorPaymentAccount, VendorPaymentStatus, PaymentVendor, VendorPaymentInstallment, VendorPaymentEntry } from "../types";
import { Product, Transfer, Sale, TransferItem, SaleItem, Customer, LedgerEntry, Expense, Staff, ProductionEntry, TransferStatus, CuttingOrder, BoxStatus, PackingOrder, GummingEntry, GummingPayment, WindowEntry, WindowPayment, CuttingOutput } from '../types';
import { 
  ElectionOrderData, 
  ElectionEnvelopeTarget, 
  ElectionPaperSheetDefinition, 
  ElectionPaperInward, 
  ElectionPrintDispatch, 
  ElectionPrintReceive, 
  ElectionPreLamCutting, 
  ElectionLaminationDispatch, 
  ElectionLaminationReceive, 
  ElectionFinalShapeCutting, 
  ElectionMakerIssue, 
  ElectionMakerReceive, 
  ElectionVendorPayment,
  ElectionReadyProcurement
} from '../types';
import { db } from './firebase';
import { doc, setDoc, getDoc, onSnapshot, getDocFromServer } from 'firebase/firestore';
import { normalizeCategory } from '../utils';
import { sanitizePayload, recordSyncSuccess, recordSyncError, getSyncDiagnostics, sanitizeProduct } from './sanitizationService';

// --- DATA GENERATION HELPERS ---
const COLORS = ['Pink', 'Green', 'Blue', 'Yellow'];

// --- LOGIC FOR BOX TYPE AND CAPACITY ---
const determineBoxConfig = (cat: string, size: string, gsm: number, color?: string): { capacity: number | null, type: 'PRINTED' | 'BROWN' | 'NONE' } => {
    
    // 1. GLOBAL EXCLUSIONS (Plastic Packing)
    const isLargeSize = size.includes('12x6') || size.includes('10x8') || size.includes('12x10') || 
                        size.includes('14x10') || size.includes('16x12') || size.includes('18x14') || size.includes('11x8') || size.includes('9x6');
    
    if (cat.includes('Lamination') || cat.includes('Clothlined') || isLargeSize) {
        return { capacity: null, type: 'NONE' };
    }

    if (cat.includes('Window')) {
        return { capacity: 250, type: 'PRINTED' };
    }

    // 2. COLOUR ENVELOPES -> ALWAYS BROWN BOX
    if (cat.includes('Colour') || color) {
        return { capacity: 500, type: 'BROWN' };
    }

    // 3. WHITE ENVELOPES (Printed Rules)
    // Rule: 80GSM (31kg) OR 90GSM (36kg) OR 100 GSM OR 120 GSM
    // Sizes: 6.5x4, 7x4, 7x5, 9x4, 10x4.5, 11x5
    if (cat.includes('White')) {
        const isHighGSM = gsm >= 80;
        // Check if size is standard small/medium
        const isStandardSize = ['6x3.5', '6.5x4', '7x4', '7x5', '9x4', '10x4.5', '11x5'].some(s => size.includes(s));
        
        if (isHighGSM && isStandardSize) {
            return { capacity: 250, type: 'PRINTED' }; 
        }
        // Default White (Low GSM) -> Brown
        return { capacity: 500, type: 'BROWN' };
    }

    // 4. KRAFT ENVELOPES (Printed Rules)
    // Rule: 70GSM (28.8kg) OR 80GSM (32.9kg)
    // Sizes: 9x4, 10x4.5, 11x5, 12x5
    if (cat.includes('Kraft')) {
        const isTargetGSM = gsm >= 70;
        const isTargetSize = ['9x4', '10x4.5', '11x5', '12x5'].some(s => size.includes(s));

        if (isTargetGSM && isTargetSize) {
            return { capacity: 250, type: 'PRINTED' }; 
        }
        return { capacity: 500, type: 'BROWN' };
    }

    return { capacity: 500, type: 'BROWN' };
};

const generateCatalog = (): Product[] => {
  let products: Product[] = [];
  let idCounter = 1;

  const add = (name: string, cat: string, size: string, price: number, color?: string) => {
    let gsm = 60;
    if (name.includes('50 GSM') || name.includes('19kg')) gsm = 50;
    else if (name.includes('60 GSM') || name.includes('23kg') || name.includes('16kg')) gsm = 60;
    else if (name.includes('70 GSM') || name.includes('28.8kg') || name.includes('27kg')) gsm = 70;
    else if (name.includes('80 GSM') || name.includes('32.9kg') || name.includes('31kg')) gsm = 80;
    else if (name.includes('90 GSM') || name.includes('36kg')) gsm = 90;
    else if (name.includes('120 GSM')) gsm = 120;
    else if (name.includes('95 GSM')) gsm = 95;

    const determineBoxConfig = () => {
        if (cat.includes('Polynet')) return { capacity: null, type: 'NONE' as const };
        if (cat.includes('Clothlined')) return { capacity: null, type: 'NONE' as const };
        if (size.includes('12x10')) return { capacity: null, type: 'NONE' as const };
        if (cat.includes('Lamination')) return { capacity: 250, type: 'PRINTED' as const };
        if (cat.includes('Window')) return { capacity: 250, type: 'PRINTED' as const };
        
        if (cat.includes('Colour')) {
            const isTargetSize = ['6.5x4.5 Top Open', '7x5 Side Open', 'DLP', '7x5 Top Open', '7.5x5.5 Top Open'].some(s => size.includes(s));
            if (isTargetSize) return { capacity: 500, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        if (cat.includes('White')) {
            const isHighGSM = gsm >= 80;
            const isStandardSize = ['6x3.5', '6.5x4', '7x4', '7x5', '9x4', '10x4.5', '11x5'].some(s => size.includes(s));
            if (isHighGSM && isStandardSize) return { capacity: 250, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        if (cat.includes('Kraft')) {
            const isTargetGSM = gsm >= 70;
            const isTargetSize = ['9x4', '10x4.5', '11x5', '12x5'].some(s => size.includes(s));
            if (isTargetGSM && isTargetSize) return { capacity: 250, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        return { capacity: 500, type: 'BROWN' as const };
    };

    const boxConfig = determineBoxConfig();
    const isWindow = cat.includes('Window') || name.toLowerCase().includes('window');

    products.push({
      id: `PROD-${idCounter++}`,
      name,
      sku: `SKU-${Math.random().toString(36).substr(2, 5).toUpperCase()}`,
      category: cat,
      size,
      variantColor: color,
      price,
      isWindow: isWindow ? true : undefined,
      current_stock_factory: 0,
      current_stock_factory_inhouse: 0,
      current_stock_factory_outside: 0,
      current_stock_office: 0,
      current_stock_cut: 0,
      current_stock_window_cut: 0,
      current_stock_window_pasting: 0,
      current_stock_wip: 0,
      current_stock_boxes: 0,
      boxCapacity: boxConfig.capacity,
      boxType: boxConfig.type,
      makingRate: 0,
      boxSize: 0 
    });
  };

  // --- KRAFT ---
  add("6x3.5 19kg (50 GSM) Kraft", "Kraft", "6x3.5", 270, "Brown");
  add("9x4 19kg (50 GSM) Kraft", "Kraft", "9x4", 360, "Brown");
  add("10x4.5 19kg (50 GSM) Kraft", "Kraft", "10x4.5", 400, "Brown");
  add("11x5 19kg (50 GSM) Kraft", "Kraft", "11x5", 440, "Brown");
  add("12x5 19kg (50 GSM) Kraft", "Kraft", "12x5", 480, "Brown");

  add("6x3.5 23kg (60 GSM) Kraft", "Kraft", "6x3.5", 350, "Brown");
  add("6.5x4.5 23kg (60 GSM) Kraft", "Kraft", "6.5x4.5", 360, "Brown");
  add("9x4 23kg (60 GSM) Kraft", "Kraft", "9x4", 480, "Brown");
  add("10x4.5 23kg (60 GSM) Kraft", "Kraft", "10x4.5", 530, "Brown");
  add("11x5 23kg (60 GSM) Kraft", "Kraft", "11x5", 580, "Brown");
  add("12x5 23kg (60 GSM) Kraft", "Kraft", "12x5", 640, "Brown");
  add("12x6 23kg (60 GSM) Kraft", "Kraft", "12x6", 900, "Brown");
  add("9x6 23kg (60 GSM) Kraft", "Kraft", "9x6", 660, "Brown");
  add("10x8 23kg (60 GSM) Kraft", "Kraft", "10x8", 920, "Brown");
  add("12x10 23kg (60 GSM) Kraft", "Kraft", "12x10", 1400, "Brown");
  add("14x10 23kg (60 GSM) Kraft", "Kraft", "14x10", 1500, "Brown");
  add("16x12 23kg (60 GSM) Kraft", "Kraft", "16x12", 2200, "Brown");

  add("6x3.5 28.8kg (70 GSM) Kraft", "Kraft", "6x3.5", 400, "Brown");
  add("9x4 28.8kg (70 GSM) Kraft", "Kraft", "9x4", 580, "Brown");
  add("10x4.5 28.8kg (70 GSM) Kraft", "Kraft", "10x4.5", 640, "Brown");
  add("11x5 28.8kg (70 GSM) Kraft", "Kraft", "11x5", 700, "Brown");
  add("12x5 28.8kg (70 GSM) Kraft", "Kraft", "12x5", 760, "Brown");
  add("9x4 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "9x4 Short Size", 460, "Brown");
  add("10x4.5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "10x4.5 Short Size", 500, "Brown");
  add("11x5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "11x5 Short Size", 540, "Brown");
  add("12x5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "12x5 Short Size", 580, "Brown");

  add("6x3.5 32.9kg (80 GSM) Kraft", "Kraft", "6x3.5", 450, "Brown");
  add("9x4 32.9kg (80 GSM) Kraft", "Kraft", "9x4", 680, "Brown");
  add("10x4.5 32.9kg (80 GSM) Kraft", "Kraft", "10x4.5", 740, "Brown");
  add("11x5 32.9kg (80 GSM) Kraft", "Kraft", "11x5", 800, "Brown");
  add("12x5 32.9kg (80 GSM) Kraft", "Kraft", "12x5", 860, "Brown");
  add("12x6 32.9kg (80 GSM) Kraft", "Kraft", "12x6", 1100, "Brown");
  add("9x6 32.9kg (80 GSM) Kraft", "Kraft", "9x6", 850, "Brown");
  add("10x8 32.9kg (80 GSM) Kraft", "Kraft", "10x8", 1200, "Brown");
  add("12x10 32.9kg (80 GSM) Kraft", "Kraft", "12x10", 1700, "Brown");
  add("14x10 32.9kg (80 GSM) Kraft", "Kraft", "14x10", 1900, "Brown");
  add("16x12 32.9kg (80 GSM) Kraft", "Kraft", "16x12", 2700, "Brown");

  // --- WHITE ---
  add("6x3.5 16kg (60 GSM) White", "White", "6x3.5", 300, "White");
  add("6x3.5 Top Open 16kg (60 GSM) White", "White", "6x3.5 Top Open", 330, "White");
  add("6.5x4 Top Open 16kg (60 GSM) White", "White", "6.5x4 Top Open", 340, "White");
  add("6.5x4 Side Open 16kg (60 GSM) White", "White", "6.5x4 Side Open", 420, "White");
  add("7x4 Top Open 16kg (60 GSM) White", "White", "7x4 Top Open", 420, "White");
  add("7x5 Side Open 16kg (60 GSM) White", "White", "7x5 Side Open", 530, "White");
  add("7x5 Top Open 16kg (60 GSM) White", "White", "7x5 Top Open", 540, "White");
  add("9x4 16kg (60 GSM) White", "White", "9x4", 500, "White");
  add("10x4.5 16kg (60 GSM) White", "White", "10x4.5", 560, "White");
  add("11x5 16kg (60 GSM) White", "White", "11x5", 640, "White");
  add("9x4 Short Size 16kg (60 GSM) White", "White", "9x4 Short Size", 420, "White");
  add("10x4.5 Short Size 16kg (60 GSM) White", "White", "10x4.5 Short Size", 460, "White");
  add("11x5 Short Size 16kg (60 GSM) White", "White", "11x5 Short Size", 500, "White");
  add("7.5x5.5 Top Open 16kg (60 GSM) White", "White", "7.5x5.5 Top Open", 550, "White");
  add("7.5x5.5 Side Open 16kg (60 GSM) White", "White", "7.5x5.5 Side Open", 550, "White");
  add("8.5x5.75 Top Open 16kg (60 GSM) White", "White", "8.5x5.75 Top Open", 660, "White");
  add("9x6 Top Open 16kg (60 GSM) White", "White", "9x6 Top Open", 740, "White");
  add("11x8 16kg (60 GSM) White", "White", "11x8", 1150, "White");
  add("DLP 16kg (60 GSM) White", "White", "DLP", 420, "White");
  add("12x10 16kg (60 GSM) White", "White", "12x10", 1400, "White");

  add("6x3.5 27kg Hindusthan (70 GSM) White", "White", "6x3.5", 350, "White");
  add("6.5x4 Top Open 27kg Hindusthan (70 GSM) White", "White", "6.5x4 Top Open", 400, "White");
  add("7x4 Top Open 27kg Hindusthan (70 GSM) White", "White", "7x4 Top Open", 480, "White");
  add("7x5 Side Open 27kg Hindusthan (70 GSM) White", "White", "7x5 Side Open", 580, "White");
  add("7x5 Top Open 27kg Hindusthan (70 GSM) White", "White", "7x5 Top Open", 600, "White");
  add("9x4 27kg Hindusthan (70 GSM) White", "White", "9x4", 560, "White");
  add("10x4.5 27kg Hindusthan (70 GSM) White", "White", "10x4.5", 620, "White");
  add("11x5 27kg Hindusthan (70 GSM) White", "White", "11x5", 700, "White");
  add("7.5x5.5 Top Open 27kg Hindusthan (70 GSM) White", "White", "7.5x5.5 Top Open", 620, "White");
  add("8.5x5.75 Top Open 27kg Hindusthan (70 GSM) White", "White", "8.5x5.75 Top Open", 720, "White");
  add("9x6 Top Open 27kg Hindusthan (70 GSM) White", "White", "9x6 Top Open", 800, "White");
  add("DLP 27kg Hindusthan (70 GSM) White", "White", "DLP", 480, "White");

  add("6x3.5 31kg (80 GSM) White", "White", "6x3.5", 400, "White");
  add("6.5x4 Top Open 31kg (80 GSM) White", "White", "6.5x4 Top Open", 460, "White");
  add("7x4 Top Open 31kg (80 GSM) White", "White", "7x4 Top Open", 540, "White");
  add("7x5 Side Open 31kg (80 GSM) White", "White", "7x5 Side Open", 640, "White");
  add("7x5 Top Open 31kg (80 GSM) White", "White", "7x5 Top Open", 660, "White");
  add("9x4 31kg (80 GSM) White", "White", "9x4", 620, "White");
  add("10x4.5 31kg (80 GSM) White", "White", "10x4.5", 680, "White");
  add("11x5 31kg (80 GSM) White", "White", "11x5", 780, "White");
  add("7.5x5.5 Top Open 31kg (80 GSM) White", "White", "7.5x5.5 Top Open", 680, "White");
  add("7.5x5.5 Side Open 31kg (80 GSM) White", "White", "7.5x5.5 Side Open", 680, "White");
  add("8.5x5.75 Top Open 31kg (80 GSM) White", "White", "8.5x5.75 Top Open", 800, "White");
  add("9x6 Top Open 31kg (80 GSM) White", "White", "9x6 Top Open", 860, "White");
  add("11x8 31kg (80 GSM) White", "White", "11x8", 1400, "White");
  add("DLP 31kg (80 GSM) White", "White", "DLP", 540, "White");
  add("12x10 31kg (80 GSM) White", "White", "12x10", 1600, "White");
  add("14x10 31kg (80 GSM) White", "White", "14x10", 1800, "White");

  add("6x3.5 36kg (90 GSM) White", "White", "6x3.5", 480, "White");
  add("6.5x4 Top Open 36kg (90 GSM) White", "White", "6.5x4 Top Open", 560, "White");
  add("7x4 Top Open 36kg (90 GSM) White", "White", "7x4 Top Open", 620, "White");
  add("7x5 Side Open 36kg (90 GSM) White", "White", "7x5 Side Open", 740, "White");
  add("7x5 Top Open 36kg (90 GSM) White", "White", "7x5 Top Open", 760, "White");
  add("9x4 36kg (90 GSM) White", "White", "9x4", 720, "White");
  add("10x4.5 36kg (90 GSM) White", "White", "10x4.5", 780, "White");
  add("11x5 36kg (90 GSM) White", "White", "11x5", 880, "White");
  add("7.5x5.5 Top Open 36kg (90 GSM) White", "White", "7.5x5.5 Top Open", 780, "White");
  add("8.5x5.75 Top Open 36kg (90 GSM) White", "White", "8.5x5.75 Top Open", 920, "White");
  add("9x6 Top Open 36kg (90 GSM) White", "White", "9x6 Top Open", 960, "White");
  add("DLP 36kg (90 GSM) White", "White", "DLP", 620, "White");
  add("12x10 36kg (90 GSM) White", "White", "12x10", 2000, "White");
  add("14x10 36kg (90 GSM) White", "White", "14x10", 2200, "White");

  add("6x3.5 (120 GSM) White", "White", "6x3.5", 620, "White");
  add("6.5x4 Top Open (120 GSM) White", "White", "6.5x4 Top Open", 740, "White");
  add("7x4 Top Open (120 GSM) White", "White", "7x4 Top Open", 860, "White");
  add("9x4 (120 GSM) White", "White", "9x4", 1020, "White");
  add("10x4.5 (120 GSM) White", "White", "10x4.5", 1140, "White");
  add("11x5 (120 GSM) White", "White", "11x5", 1280, "White");

  // --- COLOUR ---
  const colorSizes: { name: string; size: string; price: number }[] = [
    { name: "6.5x4.5 Top Open", size: "6.5x4.5 Top Open", price: 540 },
    { name: "7x5 Side Open", size: "7x5 Side Open", price: 640 },
    { name: "DLP", size: "DLP", price: 540 },
    { name: "10x4.5", size: "10x4.5", price: 680 },
    { name: "7x5 Top Open", size: "7x5 Top Open", price: 660 },
    { name: "7.5x5.5 Top Open", size: "7.5x5.5 Top Open", price: 680 },
    { name: "9x6 Top Open", size: "9x6 Top Open", price: 880 },
    { name: "9x4", size: "9x4", price: 620 },
    { name: "6.5x4 Side Open", size: "6.5x4 Side Open", price: 540 }
  ];

  colorSizes.forEach(cs => {
    COLORS.forEach(col => {
      add(`${cs.name} ${col} Colour`, "Colour", cs.size, cs.price, col);
    });
    add(`${cs.name} Colour`, "Colour", cs.size, cs.price, "Colour");
  });

  // --- YELLOW LAMINATED (95 GSM) ---
  add("9x4 (95 GSM) Yellow Laminated", "Yellow Laminated", "9x4", 1100, "Yellow");
  add("10x4.5 (95 GSM) Yellow Laminated", "Yellow Laminated", "10x4.5", 1200, "Yellow");
  add("11x5 (95 GSM) Yellow Laminated", "Yellow Laminated", "11x5", 1300, "Yellow");
  add("12x5 (95 GSM) Yellow Laminated", "Yellow Laminated", "12x5", 1500, "Yellow");
  add("12x6 (95 GSM) Yellow Laminated", "Yellow Laminated", "12x6", 1700, "Yellow");
  add("11x8 (95 GSM) Yellow Laminated", "Yellow Laminated", "11x8", 2100, "Yellow");
  add("10x8 (95 GSM) Yellow Laminated", "Yellow Laminated", "10x8", 1800, "Yellow");
  add("12x10 (95 GSM) Yellow Laminated", "Yellow Laminated", "12x10", 2400, "Yellow");
  add("14x10 (95 GSM) Yellow Laminated", "Yellow Laminated", "14x10", 2600, "Yellow");
  add("16x12 (95 GSM) Yellow Laminated", "Yellow Laminated", "16x12", 3500, "Yellow");
  add("18x14 (95 GSM) Yellow Laminated", "Yellow Laminated", "18x14", 4500, "Yellow");

  // --- GREEN CLOTHLINED (80 GSM) ---
  add("9x4 (80 GSM) Green Clothlined", "Clothlined Envelope", "9x4", 1700, "Green");
  add("10x4.5 (80 GSM) Green Clothlined", "Clothlined Envelope", "10x4.5", 1800, "Green");
  add("11x5 (80 GSM) Green Clothlined", "Clothlined Envelope", "11x5", 1900, "Green");
  add("12x5 (80 GSM) Green Clothlined", "Clothlined Envelope", "12x5", 2100, "Green");
  add("12x6 (80 GSM) Green Clothlined", "Clothlined Envelope", "12x6", 2400, "Green");
  add("10x8 (80 GSM) Green Clothlined", "Clothlined Envelope", "10x8", 2600, "Green");
  add("11x8 (80 GSM) Green Clothlined", "Clothlined Envelope", "11x8", 2500, "Green");
  add("12x10 (80 GSM) Green Clothlined", "Clothlined Envelope", "12x10", 3500, "Green");
  add("14x10 (80 GSM) Green Clothlined", "Clothlined Envelope", "14x10", 4000, "Green");
  add("15x12 (80 GSM) Green Clothlined", "Clothlined Envelope", "15x12", 4800, "Green");
  add("16x12 (80 GSM) Green Clothlined", "Clothlined Envelope", "16x12", 5500, "Green");
  add("18x14 (80 GSM) Green Clothlined", "Clothlined Envelope", "18x14", 6800, "Green");

  // --- GREEN POLYNET ---
  add("6.5x4.5 Green Polynet", "Polynet Envelope", "6.5x4.5", 2200, "Green");
  add("7x5 Green Polynet", "Polynet Envelope", "7x5", 2500, "Green");
  add("9x4 Green Polynet", "Polynet Envelope", "9x4", 2800, "Green");
  add("10x4.5 Green Polynet", "Polynet Envelope", "10x4.5", 3200, "Green");
  add("11x5 Green Polynet", "Polynet Envelope", "11x5", 3600, "Green");
  add("12x5 Green Polynet", "Polynet Envelope", "12x5", 4000, "Green");
  add("12x6 Green Polynet", "Polynet Envelope", "12x6", 4400, "Green");
  add("9x6 Green Polynet", "Polynet Envelope", "9x6", 3800, "Green");
  add("10x8 Green Polynet", "Polynet Envelope", "10x8", 4900, "Green");
  add("11x8 Green Polynet", "Polynet Envelope", "11x8", 4500, "Green");
  add("12x10 Green Polynet", "Polynet Envelope", "12x10", 6200, "Green");
  add("14x10 Green Polynet", "Polynet Envelope", "14x10", 7200, "Green");
  add("15x12 Green Polynet", "Polynet Envelope", "15x12", 8500, "Green");
  add("16x12 Green Polynet", "Polynet Envelope", "16x12", 9800, "Green");
  add("18x14 Green Polynet", "Polynet Envelope", "18x14", 14000, "Green");

  // --- WINDOW ENVELOPES ---
  add("9x4 27kg Hindusthan (70 GSM) White Window Envelope", "Window Envelope", "9x4", 620, "White");
  add("10x4.5 27kg Hindusthan (70 GSM) White Window Envelope", "Window Envelope", "10x4.5", 690, "White");
  add("11x5 27kg Hindusthan (70 GSM) White Window Envelope", "Window Envelope", "11x5", 780, "White");
  add("9x4 31kg (80 GSM) White Window Envelope", "Window Envelope", "9x4", 700, "White");
  add("10x4.5 31kg (80 GSM) White Window Envelope", "Window Envelope", "10x4.5", 770, "White");
  add("11x5 31kg (80 GSM) White Window Envelope", "Window Envelope", "11x5", 870, "White");
  add("9x4 36kg (90 GSM) White Window Envelope", "Window Envelope", "9x4", 800, "White");
  add("10x4.5 36kg (90 GSM) White Window Envelope", "Window Envelope", "10x4.5", 870, "White");
  add("11x5 36kg (90 GSM) White Window Envelope", "Window Envelope", "11x5", 980, "White");
  add("12x5 36kg (90 GSM) White Window Envelope", "Window Envelope", "12x5", 1100, "White");
  add("9x4 (120 GSM) White Window Envelope", "Window Envelope", "9x4", 1120, "White");
  add("10x4.5 (120 GSM) White Window Envelope", "Window Envelope", "10x4.5", 1250, "White");
  add("11x5 (120 GSM) White Window Envelope", "Window Envelope", "11x5", 1400, "White");
  add("9x4 32.9kg (80 GSM) Kraft Window Envelope", "Window Envelope", "9x4", 760, "Brown");
  add("10x4.5 32.9kg (80 GSM) Kraft Window Envelope", "Window Envelope", "10x4.5", 820, "Brown");
  add("11x5 32.9kg (80 GSM) Kraft Window Envelope", "Window Envelope", "11x5", 890, "Brown");
  add("12x5 32.9kg (80 GSM) Kraft Window Envelope", "Window Envelope", "12x5", 960, "Brown");

  // --- SPECIALTY / OTHER ENVELOPES ---
  add("11x5 Plastic Coated Envelope", "White Envelope", "11x5", 1100, "White");
  add("12x10 Plastic Coated Envelope", "White Envelope", "12x10", 2100, "White");
  add("11x5 Self-Seal Envelope", "White Envelope", "11x5", 950, "White");
  add("10x4.5 Self-Seal Envelope", "White Envelope", "10x4.5", 850, "White");


  // Special Sticker Products
  const standardStickerSizes = ['9x4', '10x4.5', '11x5', '12x5', '10x8', '12x10', '14x10', '16x12'];
  const stickers: { name: string, size: string, color: string }[] = [];

  standardStickerSizes.forEach(sz => {
    stickers.push({ name: `${sz} White 90GSM Sticker`, size: sz, color: "White" });
    stickers.push({ name: `${sz} Brown 90GSM Sticker`, size: sz, color: "Brown" });
  });
  stickers.push({ name: "11x5 Golden Laminated 90GSM Sticker", size: "11x5", color: "Golden" });
  stickers.push({ name: "12x10 Golden Laminated 90GSM Sticker", size: "12x10", color: "Golden" });
  stickers.push({ name: "12x10 Green Polynet 90GSM Sticker", size: "12x10", color: "Green" });

  stickers.forEach(s => {
    products.push({
      id: "PROD-" + idCounter++,
      name: s.name,
      sku: "STK-" + idCounter,
      category: "Sticker",
      size: s.size,
      price: 0,
      variantColor: s.color,
      current_stock_factory: 0,
      current_stock_factory_outside: 0,
      current_stock_office: 0,
      current_stock_cut: 0,
      current_stock_wip: 0,
      boxType: "NONE",
      current_stock_boxes: 0,
      boxCapacity: null,
      boxSize: null,
      makingRate: 0,
      isSpecialProduct: true
    });
  });

  // 10x4.5 46kg (120 GSM) White Printed Laminated
  products.push({
    id: "PROD-PRINT-10x4.5-120GSM",
    name: "10x4.5 46kg (120 GSM) White Printed Laminated",
    sku: "PRINT-10x4.5-120GSM",
    category: "Printing",
    size: "10x4.5",
    price: 1.50,
    variantColor: "White",
    current_stock_factory: 35000,
    current_stock_factory_inhouse: 20000,
    current_stock_factory_outside: 15000,
    current_stock_office: 12000,
    current_stock_cut: 25000,
    current_stock_wip: 10000,
    boxType: "PRINTED",
    current_stock_boxes: 18,
    boxCapacity: 2000,
    boxSize: 2000,
    makingRate: 160,
    isSpecialProduct: false
  });

  // 14x10 46kg (120 GSM) White Printed Laminated
  products.push({
    id: "PROD-PRINT-14x10-120GSM",
    name: "14x10 46kg (120 GSM) White Printed Laminated",
    sku: "PRINT-14x10-120GSM",
    category: "Printing",
    size: "14x10",
    price: 3.00,
    variantColor: "White",
    current_stock_factory: 20000,
    current_stock_factory_inhouse: 12000,
    current_stock_factory_outside: 8000,
    current_stock_office: 8000,
    current_stock_cut: 15000,
    current_stock_wip: 6000,
    boxType: "PRINTED",
    current_stock_boxes: 40,
    boxCapacity: 500,
    boxSize: 500,
    makingRate: 250,
    isSpecialProduct: false
  });

  // Give starter stock to common baseline envelopes so initial dashboards show healthy numbers
  products.slice(0, 35).forEach((p, idx) => {
    if (!p.current_stock_factory && !p.current_stock_office) {
      p.current_stock_factory = 12000 + (idx % 6) * 4000;
      p.current_stock_factory_inhouse = Math.floor(p.current_stock_factory * 0.6);
      p.current_stock_factory_outside = Math.floor(p.current_stock_factory * 0.4);
      p.current_stock_office = 6000 + (idx % 5) * 2500;
      p.current_stock_cut = 8000 + (idx % 4) * 3000;
      p.current_stock_wip = 4000 + (idx % 3) * 2000;
      p.current_stock_boxes = Math.ceil((p.current_stock_factory || 0) / (p.boxCapacity || 1000));
    }
  });

  return products;
};

// ... (Previous Generate Staff & Init logic remains the same) ...
const generateStaff = (): Staff[] => {
    const staff: Staff[] = [
        { id: 'ST-CUT-1', name: 'Aashiq (Cutter)', role: 'CUTTER', salaryType: 'FIXED', fixedWeeklySalary: 5000 },
        { id: 'ST-CUT-2', name: 'Shabbir (Cutter)', role: 'CUTTER', salaryType: 'FIXED', fixedWeeklySalary: 3500 },
        { id: 'ST-LAB-1', name: 'Shareq (Labour)', role: 'LABOUR', salaryType: 'FIXED', fixedWeeklySalary: 2000 },
        { id: 'ST-INHOUSE-MAIN', name: 'In-House Team (Factory)', role: 'MAKER_INHOUSE', salaryType: 'PIECE_RATE' }
    ];
    for (let i = 1; i <= 15; i++) {
        staff.push({
            id: `ST-OUT-${i}`,
            name: `Outside Maker ${i}`,
            role: 'MAKER_OUTSIDE',
            salaryType: 'PIECE_RATE'
        });
    }
    return staff;
};

export const INITIAL_PRODUCTS = generateCatalog();
export const INITIAL_STAFF = generateStaff();
export const INITIAL_CUSTOMERS: Customer[] = [
  { id: 'CUST-10', name: 'Arif', phone: '', currentBalance: 98525 },
  { id: 'CUST-14', name: 'Gulab', phone: '', currentBalance: 415 },
  { id: 'CUST-2', name: 'Vijay', phone: '', currentBalance: 1650 },
  { id: 'CUST-11', name: 'Rahim Bhai', phone: '', currentBalance: 1352 },
  { id: 'CUST-15', name: 'Munna', phone: '', currentBalance: 155 },
  { id: 'CUST-1', name: 'Sanjay', phone: '', currentBalance: 2530 },
  { id: 'CUST-7', name: 'Zahid', phone: '', currentBalance: 1380 },
  { id: 'CUST-6', name: 'Pintu', phone: '', currentBalance: 645 },
  { id: 'CUST-3', name: 'Pradip', phone: '', currentBalance: 3310 },
  { id: 'CUST-5', name: 'P N Singh', phone: '', currentBalance: 2750 },
  { id: 'CUST-4', name: 'S Gopal', phone: '', currentBalance: 6695 },
  { id: 'CUST-18', name: 'National Trading', phone: '', currentBalance: 3090 },
  { id: 'CUST-12', name: 'Sikander', phone: '', currentBalance: 14196 },
  { id: 'CUST-17', name: 'Raja', phone: '', currentBalance: 1320 },
  { id: 'CUST-9', name: 'Gupta Store', phone: '', currentBalance: 9970 },
  { id: 'CUST-8', name: 'IPP', phone: '', currentBalance: 116795 },
  { id: 'CUST-13', name: 'Bharat', phone: '', currentBalance: 0 },
  { id: 'CUST-16', name: 'Romy', phone: '', currentBalance: 0 },
];

export const STORAGE_KEYS = {
  PACKING_ORDERS: 'rr_packing_orders',
  PRODUCTS: 'envelope_flow_products_v18', // Increment version to force reload & add window/readymade items
  TRANSFERS: 'envelope_flow_transfers',
  SALES: 'envelope_flow_sales',
  CUSTOMERS: 'envelope_flow_customers',
  LEDGER: 'envelope_flow_ledger',
  EXPENSES: 'envelope_flow_expenses',
  STAFF: 'envelope_flow_staff_v3',
  PRODUCTION: 'envelope_flow_production',
  CLOUD_CONFIG: 'envelope_flow_firebase_config',
  CUTTING_ORDERS: 'envelope_flow_cutting_orders',
  PAPER_STOCK: 'envelope_flow_paper_stock',
  PAPER_PURCHASES: 'envelope_flow_paper_purchases',
  GUMMING_ENTRIES: 'envelope_flow_gumming_entries',
  GUMMING_PAYMENTS: 'envelope_flow_gumming_payments',
  WINDOW_ENTRIES: 'envelope_flow_window_entries',
  WINDOW_PAYMENTS: 'envelope_flow_window_payments',
  LAMINATION_ENTRIES: 'envelope_flow_lamination_entries',
  LAMINATION_PAYMENTS: 'envelope_flow_lamination_payments',
  COLLECTION_CONFIG: 'envelope_flow_collection_config',
  ELECTION_DATA: 'envelope_flow_election_order_v2',
  CUTTING_RECIPES: 'envelope_flow_cutting_recipes',
  BOX_ORDER_SETTINGS: 'envelope_flow_box_order_settings',
  BILL_BUYERS: 'envelope_flow_bill_buyers',
  BUYER_PAYMENTS: 'envelope_flow_buyer_payments',
  PAYMENT_FOLLOWUPS: 'envelope_flow_payment_followups',
  PAYMENT_VENDORS: 'envelope_flow_payment_vendors',
  VENDOR_PAYMENT_ENTRIES: 'envelope_flow_vendor_payment_entries'
};

export const INITIAL_ELECTION_DATA: ElectionOrderData = {
  targets: [
    {
      id: 'TARGET-10x4.5',
      size: '10x4.5',
      targetPieces: 1000000, // 10 Lakh pcs
      boxCapacity: 2000,     // 2000 pcs per box
      makingRatePer1000: 160,
      notes: 'Election Order: 10 Lakh target, White 120 GSM (500 Boxes)'
    },
    {
      id: 'TARGET-14x10',
      size: '14x10',
      targetPieces: 1000000, // 10 Lakh pcs
      boxCapacity: 500,      // 500 pcs per box
      makingRatePer1000: 250,
      notes: 'Election Order: 10 Lakh target, White 120 GSM (2,000 Boxes)'
    }
  ],
  sheetDefs: [
    {
      id: 'SHEET-LAYOUT-1',
      name: 'Paper Size A (Yield: 4 pcs 10x4.5 + 1 pc 14x10)',
      dimensions: 'Dual Yield Layout 1',
      gsm: 120,
      paperColor: 'White',
      yields: [
        { size: '10x4.5', piecesPerSheet: 4 },
        { size: '14x10', piecesPerSheet: 1 }
      ],
      defaultCostPerSheet: 4.80,
      defaultCostPerReam: 2400,
      description: 'Yields 4 cuttings of 10x4.5 and 1 cutting of 14x10 after pre-lamination cut'
    },
    {
      id: 'SHEET-LAYOUT-2',
      name: 'Paper Size 30x40 (Half-Cut to 20x30 for Printing)',
      dimensions: '30x40" cut in half across 40" edge -> 20x30"',
      parentDimensions: '30x40',
      printDimensions: '20x30',
      gsm: 120,
      paperColor: 'White',
      halfCutMultiplier: 2,
      isPreCutFrom30x40: true,
      yields: [
        { size: '10x4.5', piecesPerSheet: 2 },
        { size: '14x10', piecesPerSheet: 1 }
      ],
      defaultCostPerSheet: 3.50,
      defaultCostPerReam: 1750,
      description: 'Parent 30x40 is cut in half across 40" side into two 20x30 print sheets (10 reams 30x40 = 20 reams 20x30). Each 20x30 yields 2 pcs of 10x4.5 and 1 pc of 14x10.'
    },
    {
      id: 'SHEET-LAYOUT-3',
      name: 'Paper Size C (Yield: 8 pcs 10x4.5 all one size)',
      dimensions: 'Single Size 8-Up Layout 3',
      gsm: 120,
      paperColor: 'White',
      yields: [
        { size: '10x4.5', piecesPerSheet: 8 },
        { size: '14x10', piecesPerSheet: 0 }
      ],
      defaultCostPerSheet: 5.60,
      defaultCostPerReam: 2800,
      description: 'Yields 8 cuttings of 10x4.5 after pre-lamination cut'
    }
  ],
  paperInwards: [
    {
      id: 'INW-1',
      date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
      supplierName: 'Star Paper Mills',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      gsm: 120,
      reams: 120,
      paperSizeInput: '30x40',
      reams30x40: 60,
      sheets30x40: 30000,
      fullSheetsReceived: 60000,
      ratePerSheet: 4.80,
      totalCost: 288000,
      amountPaid: 288000,
      paymentStatus: 'PAID',
      notes: 'Initial inward: 60 reams 30x40 cut in half to 120 reams (60,000 sheets) 20x30'
    }
  ],
  printDispatches: [
    {
      id: 'PRT-DISP-1',
      date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
      pressName: 'Royal Offset Press',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      sheetsSent: 35000,
      ratePer1000Sheets: 850,
      totalEstimatedBill: 29750,
      sheetsReceivedBack: 35000,
      wastageSheets: 350,
      status: 'COMPLETED'
    },
    {
      id: 'PRT-DISP-2',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      pressName: 'City Print Solutions',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      sheetsSent: 20000,
      ratePer1000Sheets: 800,
      totalEstimatedBill: 16000,
      sheetsReceivedBack: 15000,
      wastageSheets: 150,
      status: 'PARTIAL_RECEIVED'
    }
  ],
  printReceives: [
    {
      id: 'PRT-REC-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      dispatchId: 'PRT-DISP-1',
      pressName: 'Royal Offset Press',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      printedSheetsReceived: 34650,
      wastageSheets: 350
    },
    {
      id: 'PRT-REC-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      dispatchId: 'PRT-DISP-2',
      pressName: 'City Print Solutions',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      printedSheetsReceived: 14850,
      wastageSheets: 150
    }
  ],
  preLamCuttings: [
    {
      id: 'PRELAM-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      cutterName: 'Raju Cutter',
      sheetDefId: 'SHEET-LAYOUT-2',
      sheetDefName: 'Paper Size B (30x40" -> 20x30")',
      printedSheetsCut: 30000,
      yieldedPieces: [
        { size: '10x4.5', cutPiecesProduced: 60000 },
        { size: '14x10', cutPiecesProduced: 30000 }
      ]
    }
  ],
  laminationDispatches: [
    {
      id: 'LAM-DISP-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      laminatorName: 'Apex Lamination Works',
      size: '10x4.5',
      cutPiecesSent: 60000,
      ratePer1000: 650,
      totalEstimatedBill: 39000,
      piecesReceivedBack: 58000,
      wastagePieces: 500,
      status: 'PARTIAL_RECEIVED'
    },
    {
      id: 'LAM-DISP-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      laminatorName: 'Supreme Lamination Unit',
      size: '14x10',
      cutPiecesSent: 30000,
      ratePer1000: 600,
      totalEstimatedBill: 18000,
      piecesReceivedBack: 28000,
      wastagePieces: 300,
      status: 'PARTIAL_RECEIVED'
    }
  ],
  laminationReceives: [
    {
      id: 'LAM-REC-1',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      dispatchId: 'LAM-DISP-1',
      laminatorName: 'Apex Lamination Works',
      size: '10x4.5',
      laminatedPiecesReceived: 58000,
      wastagePieces: 500
    },
    {
      id: 'LAM-REC-2',
      date: new Date().toISOString().split('T')[0],
      dispatchId: 'LAM-DISP-2',
      laminatorName: 'Supreme Lamination Unit',
      size: '14x10',
      laminatedPiecesReceived: 28000,
      wastagePieces: 300
    }
  ],
  finalShapeCuttings: [
    {
      id: 'SHAPE-1',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      cuttingManName: 'Raju Cutter',
      size: '10x4.5',
      laminatedPiecesCut: 55000,
      readyCuttingsProduced: 54500,
      wastagePieces: 500,
      cuttingRatePer1000: 80,
      shiftedToMakingStation: true,
      shiftedQty: 35000,
      shiftDate: new Date().toISOString().split('T')[0]
    },
    {
      id: 'SHAPE-2',
      date: new Date().toISOString().split('T')[0],
      cuttingManName: 'Aashiq (Cutter)',
      size: '14x10',
      laminatedPiecesCut: 25000,
      readyCuttingsProduced: 24700,
      wastagePieces: 300,
      cuttingRatePer1000: 90,
      shiftedToMakingStation: true,
      shiftedQty: 20000,
      shiftDate: new Date().toISOString().split('T')[0]
    }
  ],
  erpShifts: [
    {
      id: 'SHIFT-1',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      size: '10x4.5',
      quantity: 35000,
      cutterName: 'Raju Cutter',
      notes: 'Shifted from Election Order Cutting to Factory Making Station [Product Line: Printing]'
    },
    {
      id: 'SHIFT-2',
      date: new Date().toISOString().split('T')[0],
      size: '14x10',
      quantity: 20000,
      cutterName: 'Aashiq (Cutter)',
      notes: 'Shifted from Election Order Cutting to Factory Making Station [Product Line: Printing]'
    }
  ],
  makerIssues: [
    {
      id: 'MKR-ISS-1',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      makerName: 'Farzana Maker',
      makerType: 'INSIDE',
      size: '10x4.5',
      cuttingsIssued: 25000,
      makingRatePer1000: 160,
      piecesReturned: 22000,
      damagedPieces: 200,
      status: 'PARTIAL_RETURNED'
    },
    {
      id: 'MKR-ISS-2',
      date: new Date().toISOString().split('T')[0],
      makerName: 'Nasreen Maker',
      makerType: 'OUTSIDE',
      size: '14x10',
      cuttingsIssued: 15000,
      makingRatePer1000: 250,
      piecesReturned: 12000,
      damagedPieces: 150,
      status: 'PARTIAL_RETURNED'
    }
  ],
  makerReceives: [
    {
      id: 'MKR-REC-1',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      issueId: 'MKR-ISS-1',
      makerName: 'Farzana Maker',
      makerType: 'INSIDE',
      size: '10x4.5',
      finishedEnvelopesReceived: 22000,
      damagedPieces: 200,
      boxesPacked: 11,
      boxCapacityUsed: 2000,
      loosePieces: 0,
      laborAmountCalculated: 3520,
      isPaid: true
    },
    {
      id: 'MKR-REC-2',
      date: new Date().toISOString().split('T')[0],
      issueId: 'MKR-ISS-2',
      makerName: 'Nasreen Maker',
      makerType: 'OUTSIDE',
      size: '14x10',
      finishedEnvelopesReceived: 12000,
      damagedPieces: 150,
      boxesPacked: 24,
      boxCapacityUsed: 500,
      loosePieces: 0,
      laborAmountCalculated: 3000,
      isPaid: false
    }
  ],
  readyProcurements: [
    {
      id: 'PROC-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      buyerOrSupplierName: 'Outside Buyer Supply',
      size: '10x4.5',
      readyPiecesReceived: 180000,
      costPerPiece: 1.45,
      totalCost: 261000,
      requiresBoxes: false,
      notes: 'Directly procured pre-made 10x4.5 envelopes'
    },
    {
      id: 'PROC-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      buyerOrSupplierName: 'Outside Buyer Supply',
      size: '14x10',
      readyPiecesReceived: 120000,
      costPerPiece: 2.80,
      totalCost: 336000,
      requiresBoxes: false,
      notes: 'Directly procured pre-made 14x10 envelopes'
    }
  ],
  vendorPayments: [
    {
      id: 'PAY-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      category: 'PRINTING',
      vendorName: 'Royal Offset Press',
      amount: 25000,
      paymentMode: 'BANK_TRANSFER',
      referenceNo: 'TXN-PRT-091'
    },
    {
      id: 'PAY-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      category: 'LAMINATION',
      vendorName: 'Apex Lamination Works',
      amount: 20000,
      paymentMode: 'UPI',
      referenceNo: 'UPI-LAM-882'
    },
    {
      id: 'PAY-3',
      date: new Date().toISOString().split('T')[0],
      category: 'MAKER',
      vendorName: 'Farzana Maker',
      amount: 3520,
      paymentMode: 'CASH',
      referenceNo: 'CASH-REC-11'
    }
  ],
  vendors: [
    { id: 'V-PRT-1', name: 'Royal Offset Press', type: 'PRINTING', defaultRate: 850, phone: '9876543210' },
    { id: 'V-PRT-2', name: 'City Print Solutions', type: 'PRINTING', defaultRate: 800, phone: '9876543211' },
    { id: 'V-LAM-1', name: 'Apex Lamination Works', type: 'LAMINATION', defaultRate: 650, phone: '9876543220' },
    { id: 'V-LAM-2', name: 'Supreme Lamination Unit', type: 'LAMINATION', defaultRate: 600, phone: '9876543221' },
    { id: 'V-PAP-1', name: 'Star Paper Mills', type: 'PAPER_SUPPLIER', phone: '9876543230' },
    { id: 'V-MKR-1', name: 'Farzana Maker', type: 'MAKER', makerType: 'INSIDE', defaultRate: 160 },
    { id: 'V-MKR-2', name: 'Nasreen Maker', type: 'MAKER', makerType: 'OUTSIDE', defaultRate: 160 },
    { id: 'V-CUT-1', name: 'Raju Cutter', type: 'CUTTER', defaultRate: 80 }
  ]
};

export const INITIAL_PAPER_STOCK: PaperStock[] = [
  { id: 'PAP-1', colour: 'White', size: '30x40', gsm: '120 GSM', reams: 65, unit: '1' },
  { id: 'PAP-2', colour: 'White', size: '20x30', gsm: '120 GSM', reams: 110, unit: '1' },
  { id: 'PAP-3', colour: 'White', size: '22x28', gsm: '70 GSM', reams: 42, unit: '2' },
  { id: 'PAP-4', colour: 'Brown', size: '20x30', gsm: '60 GSM', reams: 58, unit: '1' },
  { id: 'PAP-5', colour: 'Kraft', size: '20x30', gsm: '70 GSM', reams: 35, unit: '1' },
  { id: 'PAP-6', colour: 'Yellow', size: '22x28', gsm: '95 GSM', reams: 28, unit: '2' },
  { id: 'PAP-7', colour: 'Green', size: '20x30', gsm: '80 GSM', reams: 22, unit: '3' },
  { id: 'PAP-8', colour: 'Colour', size: '20x30', gsm: '70 GSM', reams: 30, unit: '2' },
  { id: 'PAP-9', colour: 'Kraft', size: '23x36', gsm: '70 GSM', reams: 48, unit: '1' },
  { id: 'PAP-10', colour: 'Kraft', size: '23x36', gsm: '80 GSM', reams: 32, unit: '2' },
  { id: 'PAP-11', colour: 'White', size: '23x36', gsm: '70 GSM', reams: 50, unit: '1' },
  { id: 'PAP-12', colour: 'White', size: '23x36', gsm: '80 GSM', reams: 40, unit: '2' },
  { id: 'PAP-13', colour: 'Kraft', size: '18x23', gsm: '70 GSM', reams: 25, unit: '1' },
  { id: 'PAP-14', colour: 'White', size: '20x30', gsm: '80 GSM', reams: 44, unit: '1' }
];

export const INITIAL_CUTTING_RECIPES: CuttingRecipe[] = [
  {
    id: 'RECIPE-KRAFT-23x36-70',
    dateAdded: new Date(Date.now() - 86400000 * 10).toISOString(),
    paperSize: '23x36',
    paperColour: 'Kraft',
    paperGsm: '70 GSM',
    paperUnit: '1',
    outputs: [
      { size: '10x4.5', ups: 3, perReamYield: 1500, productName: '10x4.5 28.8kg (70 GSM) Kraft' },
      { size: '11x5', ups: 3, perReamYield: 1500, productName: '11x5 28.8kg (70 GSM) Kraft' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 28.8kg (70 GSM) Kraft' }
    ],
    timesUsed: 18,
    source: 'HISTORICAL_ORDER',
    notes: 'Full sheet gang-cut: 3 cuts of 10x4.5 + 3 cuts of 11x5 + 2 cuts of 9x4/9x5 (Zero offcut waste)'
  },
  {
    id: 'RECIPE-KRAFT-20x30-70-COMBO1',
    dateAdded: new Date(Date.now() - 86400000 * 8).toISOString(),
    paperSize: '20x30',
    paperColour: 'Kraft',
    paperGsm: '70 GSM',
    paperUnit: '1',
    outputs: [
      { size: '10x4.5', ups: 3, perReamYield: 1500, productName: '10x4.5 28.8kg (70 GSM) Kraft' },
      { size: '11x5', ups: 2, perReamYield: 1000, productName: '11x5 28.8kg (70 GSM) Kraft' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 28.8kg (70 GSM) Kraft' }
    ],
    timesUsed: 14,
    source: 'HISTORICAL_ORDER',
    notes: 'Standard 20x30 combination: 3 cuts of 10x4.5 + 2 cuts of 11x5 + 2 cuts of 9x4'
  },
  {
    id: 'RECIPE-KRAFT-20x30-70-COMBO2',
    dateAdded: new Date(Date.now() - 86400000 * 6).toISOString(),
    paperSize: '20x30',
    paperColour: 'Kraft',
    paperGsm: '70 GSM',
    paperUnit: '1',
    outputs: [
      { size: '10x4.5', ups: 4, perReamYield: 2000, productName: '10x4.5 28.8kg (70 GSM) Kraft' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 28.8kg (70 GSM) Kraft' }
    ],
    timesUsed: 11,
    source: 'HISTORICAL_ORDER',
    notes: 'High 10x4.5 priority: 4 cuts of 10x4.5 + 2 side-strip cuts of 9x4'
  },
  {
    id: 'RECIPE-WHITE-23x36-70',
    dateAdded: new Date(Date.now() - 86400000 * 7).toISOString(),
    paperSize: '23x36',
    paperColour: 'White',
    paperGsm: '70 GSM',
    paperUnit: '1',
    outputs: [
      { size: '10x4.5', ups: 3, perReamYield: 1500, productName: '10x4.5 27kg (70 GSM) White' },
      { size: '11x5', ups: 3, perReamYield: 1500, productName: '11x5 27kg (70 GSM) White' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 27kg (70 GSM) White' }
    ],
    timesUsed: 15,
    source: 'HISTORICAL_ORDER',
    notes: 'White 23x36 gang-cut: 3 cuts 10x4.5 + 3 cuts 11x5 + 2 cuts 9x4'
  },
  {
    id: 'RECIPE-WHITE-22x28-70',
    dateAdded: new Date(Date.now() - 86400000 * 5).toISOString(),
    paperSize: '22x28',
    paperColour: 'White',
    paperGsm: '70 GSM',
    paperUnit: '2',
    outputs: [
      { size: '10x4.5', ups: 3, perReamYield: 1500, productName: '10x4.5 27kg (70 GSM) White' },
      { size: '9x4', ups: 3, perReamYield: 1500, productName: '9x4 27kg (70 GSM) White' }
    ],
    timesUsed: 9,
    source: 'HISTORICAL_ORDER',
    notes: '22x28 balanced office envelope cut: 3 cuts 10x4.5 + 3 cuts 9x4'
  },
  {
    id: 'RECIPE-WHITE-20x30-80',
    dateAdded: new Date(Date.now() - 86400000 * 4).toISOString(),
    paperSize: '20x30',
    paperColour: 'White',
    paperGsm: '80 GSM',
    paperUnit: '1',
    outputs: [
      { size: '11x5', ups: 3, perReamYield: 1500, productName: '11x5 31kg (80 GSM) White' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 31kg (80 GSM) White' },
      { size: '6x3.5', ups: 2, perReamYield: 1000, productName: '6x3.5 31kg (80 GSM) White' }
    ],
    timesUsed: 8,
    source: 'HISTORICAL_ORDER',
    notes: '80 GSM White multi-cut with small 6x3.5 margin recovery'
  },
  {
    id: 'RECIPE-YELLOW-22x28-95',
    dateAdded: new Date(Date.now() - 86400000 * 3).toISOString(),
    paperSize: '22x28',
    paperColour: 'Yellow',
    paperGsm: '95 GSM',
    paperUnit: '2',
    outputs: [
      { size: '11x5', ups: 3, perReamYield: 1500, productName: '11x5 (95 GSM) Yellow Laminated' },
      { size: '10x4.5', ups: 2, perReamYield: 1000, productName: '10x4.5 (95 GSM) Yellow Laminated' }
    ],
    timesUsed: 12,
    source: 'HISTORICAL_ORDER',
    notes: 'Yellow Laminated 22x28 standard combination'
  },
  {
    id: 'RECIPE-KRAFT-23x36-80-LARGE',
    dateAdded: new Date(Date.now() - 86400000 * 2).toISOString(),
    paperSize: '23x36',
    paperColour: 'Kraft',
    paperGsm: '80 GSM',
    paperUnit: '2',
    outputs: [
      { size: '12x10', ups: 2, perReamYield: 1000, productName: '12x10 32.9kg (80 GSM) Kraft' },
      { size: '10x4.5', ups: 2, perReamYield: 1000, productName: '10x4.5 32.9kg (80 GSM) Kraft' },
      { size: '9x4', ups: 2, perReamYield: 1000, productName: '9x4 32.9kg (80 GSM) Kraft' }
    ],
    timesUsed: 7,
    source: 'HISTORICAL_ORDER',
    notes: 'Large 12x10 cut paired with 10x4.5 & 9x4 side cuts'
  }
];

export const INITIAL_CUTTING_ORDERS: CuttingOrder[] = [
  {
    id: 'CUT-ORD-101',
    dateCreated: new Date(Date.now() - 86400000 * 2).toISOString(),
    paperType: '23x36 Kraft 70 GSM',
    paperSize: '23x36',
    paperGsm: '70 GSM',
    paperColour: 'Kraft',
    paperUnit: '1',
    paperReams: 14,
    paperQuantity: 7000,
    assignedCutter: 'Aashiq (Cutter)',
    status: 'COMPLETED',
    outputs: [
      { productId: 'PROD-K-10x4.5-70', productName: '10x4.5 28.8kg (70 GSM) Kraft', size: '10x4.5', ups: 3, perReamYield: 1500, plannedQuantity: 21000, completedQuantity: 21000 },
      { productId: 'PROD-K-11x5-70', productName: '11x5 28.8kg (70 GSM) Kraft', size: '11x5', ups: 3, perReamYield: 1500, plannedQuantity: 21000, completedQuantity: 21000 },
      { productId: 'PROD-K-9x4-70', productName: '9x4 28.8kg (70 GSM) Kraft', size: '9x4', ups: 2, perReamYield: 1000, plannedQuantity: 14000, completedQuantity: 14000 }
    ],
    notes: 'Multi-size gang cut: 3x 10x4.5 + 3x 11x5 + 2x 9x4'
  },
  {
    id: 'CUT-ORD-102',
    dateCreated: new Date(Date.now() - 86400000).toISOString(),
    paperType: '20x30 Kraft 70 GSM',
    paperSize: '20x30',
    paperGsm: '70 GSM',
    paperColour: 'Kraft',
    paperUnit: '1',
    paperReams: 10,
    paperQuantity: 5000,
    assignedCutter: 'Shabbir (Cutter)',
    status: 'COMPLETED',
    outputs: [
      { productId: 'PROD-K-10x4.5-70', productName: '10x4.5 28.8kg (70 GSM) Kraft', size: '10x4.5', ups: 4, perReamYield: 2000, plannedQuantity: 20000, completedQuantity: 20000 },
      { productId: 'PROD-K-9x4-70', productName: '9x4 28.8kg (70 GSM) Kraft', size: '9x4', ups: 2, perReamYield: 1000, plannedQuantity: 10000, completedQuantity: 10000 }
    ],
    notes: '20x30 Kraft 4x 10x4.5 + 2x 9x4 combination'
  },
  {
    id: 'CUT-ORD-103',
    dateCreated: new Date().toISOString(),
    paperType: '22x28 Yellow 95 GSM',
    paperSize: '22x28',
    paperGsm: '95 GSM',
    paperColour: 'Yellow',
    paperUnit: '2',
    paperReams: 10,
    paperQuantity: 5000,
    assignedCutter: 'Aashiq (Cutter)',
    status: 'PENDING',
    outputs: [
      { productId: 'PROD-3', productName: '11x5 (95 GSM) Yellow Laminated', size: '11x5', ups: 3, perReamYield: 1500, plannedQuantity: 15000, completedQuantity: 5000 },
      { productId: 'PROD-YL-10x4.5', productName: '10x4.5 (95 GSM) Yellow Laminated', size: '10x4.5', ups: 2, perReamYield: 1000, plannedQuantity: 10000, completedQuantity: 5000 }
    ],
    notes: 'Yellow laminated envelopes multi-size run'
  }
];

export const INITIAL_PRODUCTION: ProductionEntry[] = [
  {
    id: 'PROD-101',
    date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    type: 'CUTTING',
    productId: 'PROD-PRINT-10x4.5-120GSM',
    productName: '10x4.5 46kg (120 GSM) White Printed Laminated',
    quantity: 20000,
    cutterStaffName: 'Aashiq (Cutter)',
    notes: 'Shifted from Election Order Cutting to Factory Making Station'
  },
  {
    id: 'PROD-102',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    type: 'MAKING',
    productId: 'PROD-PRINT-10x4.5-120GSM',
    productName: '10x4.5 46kg (120 GSM) White Printed Laminated',
    quantity: 15000,
    notes: 'Handmaking completed by Farzana Maker and packed'
  },
  {
    id: 'PROD-103',
    date: new Date().toISOString().split('T')[0],
    type: 'MAKING',
    productId: 'PROD-PRINT-14x10-120GSM',
    productName: '14x10 46kg (120 GSM) White Printed Laminated',
    quantity: 8000,
    notes: 'Finished 14x10 batch by Nasreen Maker'
  }
];

export const INITIAL_SALES: Sale[] = [
  {
    id: 'SALE-1001',
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    customerId: 'CUST-10',
    customerName: 'Arif',
    items: [
      {
        productId: 'PROD-1',
        productName: '10x4.5 36kg (90 GSM) White',
        quantity: 10000,
        unitPrice: 0.78
      },
      {
        productId: 'PROD-PRINT-10x4.5-120GSM',
        productName: '10x4.5 46kg (120 GSM) White Printed Laminated',
        quantity: 5000,
        unitPrice: 1.50
      }
    ],
    totalAmount: 15300,
    paymentMode: 'WHOLESALE',
    dispatchStatus: 'DELIVERED',
    isCredit: true
  },
  {
    id: 'SALE-1002',
    date: new Date(Date.now() - 86400000).toISOString(),
    customerId: 'CUST-8',
    customerName: 'IPP',
    items: [
      {
        productId: 'PROD-2',
        productName: '9x4 28.8kg (70 GSM) Kraft',
        quantity: 20000,
        unitPrice: 0.58
      }
    ],
    totalAmount: 11600,
    paymentMode: 'UPI',
    dispatchStatus: 'DELIVERED',
    isCredit: false
  },
  {
    id: 'SALE-1003',
    date: new Date().toISOString(),
    customerId: 'CUST-18',
    customerName: 'National Trading',
    items: [
      {
        productId: 'PROD-PRINT-14x10-120GSM',
        productName: '14x10 46kg (120 GSM) White Printed Laminated',
        quantity: 4000,
        unitPrice: 3.00
      }
    ],
    totalAmount: 12000,
    paymentMode: 'CASH',
    dispatchStatus: 'PENDING',
    isCredit: false
  }
];

export const INITIAL_PACKING_ORDERS: PackingOrder[] = [
  {
    id: 'PKG-101',
    date: new Date().toISOString(),
    customerName: 'National Trading',
    transportName: 'Local Transport',
    marking: 'Election Envelopes',
    orderType: 'WHOLESALE',
    items: [
      {
        productId: 'PROD-PRINT-14x10-120GSM',
        productName: '14x10 46kg (120 GSM) White Printed Laminated',
        requestedQty: 4000,
        requestedUnit: 'PCS',
        packedPieces: 4000
      }
    ],
    status: 'PENDING'
  }
];

const DEFAULT_COLLECTION_RUN: CollectionRunState = {
  isPersonOut: false,
  leftAt: null,
  returnedAt: null,
  frozenBalances: {}
};

const DEFAULT_BOX_ORDER_SETTINGS: BoxOrderSettings = {
  activeContactId: 'CONTACT-MOLI',
  contacts: [
    { id: 'CONTACT-MOLI', name: 'Moli Sb', phone: '' }
  ]
};

const getInitialDefaultForKey = (key: string): any => {
  if (key === STORAGE_KEYS.PRODUCTS) return INITIAL_PRODUCTS;
  if (key === STORAGE_KEYS.STAFF) return INITIAL_STAFF;
  if (key === STORAGE_KEYS.CUSTOMERS) return INITIAL_CUSTOMERS;
  if (key === STORAGE_KEYS.COLLECTION_CONFIG) return DEFAULT_COLLECTION_RUN;
  if (key === STORAGE_KEYS.BOX_ORDER_SETTINGS) return DEFAULT_BOX_ORDER_SETTINGS;
  if (key === STORAGE_KEYS.ELECTION_DATA) return INITIAL_ELECTION_DATA;
  if (key === STORAGE_KEYS.PAPER_STOCK) return INITIAL_PAPER_STOCK;
  if (key === STORAGE_KEYS.CUTTING_ORDERS) return INITIAL_CUTTING_ORDERS;
  if (key === STORAGE_KEYS.PRODUCTION) return INITIAL_PRODUCTION;
  if (key === STORAGE_KEYS.SALES) return INITIAL_SALES;
  if (key === STORAGE_KEYS.PACKING_ORDERS) return INITIAL_PACKING_ORDERS;
  if (key === STORAGE_KEYS.CUTTING_RECIPES) return INITIAL_CUTTING_RECIPES;
  return [];
};

let isInitialized = false;
let quotaExceeded = false;
const cloudData: Record<string, any> = {};

// Synchronously pre-populate cloudData from localStorage and fallback defaults immediately
if (typeof window !== 'undefined') {
  Object.values(STORAGE_KEYS).forEach(key => {
    if (key === STORAGE_KEYS.CLOUD_CONFIG) return;
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        cloudData[key] = JSON.parse(stored);
        if (key === STORAGE_KEYS.PRODUCTS && Array.isArray(cloudData[key])) {
          const seen = new Set<string>();
          cloudData[key] = cloudData[key].filter((p: any) => p?.id && !seen.has(p.id) ? (seen.add(p.id), true) : false);
        }
      }
    } catch {
      // Fallback below
    }
    if (cloudData[key] === undefined) {
      cloudData[key] = getInitialDefaultForKey(key);
    }
  });
}

const syncChannel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' 
  ? new BroadcastChannel('rr_paper_realtime_sync') 
  : null;

let storageUpdateTimer: any = null;
const notifyStorageUpdate = (key?: string) => {
  if (typeof window === 'undefined') return;
  if (storageUpdateTimer) clearTimeout(storageUpdateTimer);
  storageUpdateTimer = setTimeout(() => {
    window.dispatchEvent(new Event('storage-update'));
    if (syncChannel) syncChannel.postMessage({ type: 'STORAGE_UPDATE', key });
  }, 25);
};

if (syncChannel && typeof window !== 'undefined') {
  syncChannel.onmessage = (event) => {
    if (event.data?.type === 'STORAGE_UPDATE') {
      window.dispatchEvent(new Event('storage-update'));
    }
  };
}

// Optimized Debounced Batch Write Queue for Firestore & Local State Caching
const pendingFirestoreSaves = new Map<string, any>();
const flushingKeys = new Set<string>();
const lastLocalSaveAt: Record<string, number> = {};
const keyWriteChain: Record<string, Promise<void>> = {};
let firestoreDebounceTimer: any = null;
const FIRESTORE_FLUSH_WAIT_MS = 500;
const FIRESTORE_WRITE_TIMEOUT_MS = 8000;

const runSingleFirestoreWrite = async (k: string, cleanData: any): Promise<void> => {
  flushingKeys.add(k);
  let writeTimeoutId: any = null;
  try {
    const dRef = doc(db, 'appData', k);
    const writePromise = setDoc(dRef, { value: cleanData });
    const timeoutPromise = new Promise<never>((_, reject) => {
      writeTimeoutId = setTimeout(() => reject(new Error(`Firestore write timed out for ${k}`)), FIRESTORE_WRITE_TIMEOUT_MS);
    });
    await Promise.race([writePromise, timeoutPromise]);
    recordSyncSuccess(k, cleanData);
  } catch (e: any) {
    if (e?.code === 'resource-exhausted' || (e?.message && e.message.includes('Quota exceeded'))) {
      quotaExceeded = true;
    }
    recordSyncError(k, e, cleanData);
    console.warn(`Firestore save notice for ${k}:`, e);
  } finally {
    if (writeTimeoutId) clearTimeout(writeTimeoutId);
    lastLocalSaveAt[k] = Date.now();
    flushingKeys.delete(k);
  }
};

const flushFirestoreQueue = async (): Promise<void> => {
  if (firestoreDebounceTimer) {
    clearTimeout(firestoreDebounceTimer);
    firestoreDebounceTimer = null;
  }
  if (pendingFirestoreSaves.size === 0) return;

  const entriesToFlush = Array.from(pendingFirestoreSaves.entries());
  pendingFirestoreSaves.clear();

  const batchPromises = entriesToFlush.map(([k, cleanData]) => {
    const prev = keyWriteChain[k] || Promise.resolve();
    const next = prev.catch(() => {}).then(() => runSingleFirestoreWrite(k, cleanData));
    keyWriteChain[k] = next;
    return next;
  });

  const allSettled = Promise.allSettled(batchPromises).then(() => undefined);
  const timeoutPromise = new Promise<void>(resolve => setTimeout(resolve, FIRESTORE_FLUSH_WAIT_MS));
  await Promise.race([allSettled, timeoutPromise]);
};

const scheduleFirestoreFlush = () => {
  if (firestoreDebounceTimer) clearTimeout(firestoreDebounceTimer);
  firestoreDebounceTimer = setTimeout(() => {
    flushFirestoreQueue();
  }, 200);
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    flushFirestoreQueue();
  });
}

// ... (Keeping rest of the service methods same, adding addProduct) ...

// Helper for migration within service context
const determineBoxConfigForMigration = (cat: string, size: string, name: string, variantColor?: string): { capacity: number | null, type: 'PRINTED' | 'BROWN' | 'NONE' } => {
    let gsm = 60;
    if (name.includes('50 GSM') || name.includes('19kg')) gsm = 50;
    else if (name.includes('60 GSM') || name.includes('23kg')) gsm = 60;
    else if (name.includes('70 GSM') || name.includes('28.8kg')) gsm = 70;
    else if (name.includes('80 GSM') || name.includes('32.9kg')) gsm = 80;
    else if (name.includes('90 GSM') || name.includes('36kg')) gsm = 90;
    
    if (cat.includes('Polynet') || cat.includes('Clothlined')) return { capacity: null, type: 'NONE' };
    if (cat.includes('Lamination') || cat.includes('Window')) return { capacity: 250, type: 'PRINTED' };
    return { capacity: 500, type: 'BROWN' };
};

const findProductFlexible = (productIdOrName: string, products: Product[]): Product | undefined => {
    if (!productIdOrName) return undefined;
    
    // 1. Direct ID match
    let found = products.find(p => p.id === productIdOrName);
    if (found) return found;

    // 2. Direct name match
    found = products.find(p => p.name && p.name.toLowerCase() === productIdOrName.toLowerCase());
    if (found) return found;

    // 3. Clean 'Envelope' suffix & whitespace match
    const clean = (str: string) => (str || '').replace(/\s*envelope\s*/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const targetClean = clean(productIdOrName);

    found = products.find(p => {
        const pClean = clean(p.name);
        return pClean === targetClean || pClean.includes(targetClean) || targetClean.includes(pClean);
    });
    if (found) return found;

    // 4. Size & GSM substring match fallback
    const targetSize = (productIdOrName.match(/\d+(\.\d+)?\s*x\s*\d+(\.\d+)?/i) || [])[0];
    if (targetSize) {
        found = products.find(p => p.size && p.size.toLowerCase() === targetSize.toLowerCase() && (
            (productIdOrName.toLowerCase().includes('kraft') && p.category.toLowerCase().includes('kraft')) ||
            (productIdOrName.toLowerCase().includes('white') && p.category.toLowerCase().includes('white')) ||
            (productIdOrName.toLowerCase().includes('colour') && p.category.toLowerCase().includes('colour'))
        ));
    }

    return found;
};

export const InventoryService = {
  initialize: async () => {
    if (isInitialized) return;
    isInitialized = true;

    // Concurrently initialize each collection key with safe error handling
    const initPromises = Object.values(STORAGE_KEYS).map(async (key) => {
      if (key === STORAGE_KEYS.CLOUD_CONFIG) return;
      const initialData = getInitialDefaultForKey(key);

      // Ensure key has at least in-memory data
      if (cloudData[key] === undefined) {
        cloudData[key] = initialData;
      }

      const dRef = doc(db, 'appData', key);

      // Safe getDoc with offline handling
      try {
        const dSnap = await getDoc(dRef);
        if (dSnap.exists()) {
          const hasPendingLocalWrite =
            pendingFirestoreSaves.has(key) ||
            flushingKeys.has(key) ||
            (lastLocalSaveAt[key] && Date.now() - lastLocalSaveAt[key] < 10000);
          if (!hasPendingLocalWrite) {
            const remoteVal = dSnap.data().value !== undefined ? dSnap.data().value : initialData;
            cloudData[key] = remoteVal;
            if (typeof window !== 'undefined' && window.localStorage) {
              try { localStorage.setItem(key, JSON.stringify(remoteVal)); } catch {}
            }
          }

          // Migrations
          if (key === STORAGE_KEYS.PRODUCTS && Array.isArray(cloudData[key])) {
            // Deduplicate products by id
            const seenIds = new Set<string>();
            const uniqueProds = cloudData[key].filter((p: any) => p?.id && !seenIds.has(p.id) ? (seenIds.add(p.id), true) : false);
            if (uniqueProds.length !== cloudData[key].length) {
              cloudData[key] = uniqueProds;
            }
            if (cloudData[key].length < 50) {
              cloudData[key] = INITIAL_PRODUCTS;
              try { await setDoc(dRef, { value: INITIAL_PRODUCTS }); } catch (e) { console.warn("Quota/Offline save warning", e); }
            } else {
              let updatedProds = false;
              INITIAL_PRODUCTS.filter(p => p.category === 'Sticker').forEach(initStk => {
                const alreadyExists = cloudData[key].find((p: any) => 
                  p.id === initStk.id || 
                  (p.size === initStk.size && (p.variantColor || '').toLowerCase() === (initStk.variantColor || '').toLowerCase()) ||
                  (p.name && p.name.toLowerCase() === initStk.name.toLowerCase())
                );
                if (!alreadyExists) {
                  cloudData[key].push({ ...initStk, isSpecialProduct: true, category: 'Sticker' });
                  updatedProds = true;
                }
              });
              cloudData[key].forEach((p: any) => {
                const isStk = p.category === 'Sticker' || (p.name && p.name.toLowerCase().includes('sticker'));
                if (isStk && (!p.isSpecialProduct || p.category !== 'Sticker')) {
                  p.category = 'Sticker';
                  p.isSpecialProduct = true;
                  updatedProds = true;
                }
              });
              // Ensure all Polynet products are present
              INITIAL_PRODUCTS.filter(p => p.category === 'Polynet Envelope').forEach(initPoly => {
                const alreadyExists = cloudData[key].find((p: any) => 
                  p.id === initPoly.id || 
                  (p.size === initPoly.size && (p.category === 'Polynet Envelope' || p.category === 'Green Polynet' || (p.name && p.name.toLowerCase().includes('polynet')))) ||
                  (p.name && p.name.toLowerCase() === initPoly.name.toLowerCase())
                );
                if (!alreadyExists) {
                  cloudData[key].push({ ...initPoly });
                  updatedProds = true;
                }
              });
              // Ensure all Window and Readymade products are present
              INITIAL_PRODUCTS.filter(p => p.category === 'Window Envelope' || p.isWindow || p.category.includes('Clothlined') || p.category.includes('Yellow Laminated')).forEach(initProd => {
                const alreadyExists = cloudData[key].find((p: any) => 
                  p.id === initProd.id || 
                  (p.name && p.name.toLowerCase() === initProd.name.toLowerCase())
                );
                if (!alreadyExists) {
                  cloudData[key].push({ ...initProd });
                  updatedProds = true;
                }
              });
              // Ensure all Colour envelope variants (Pink, Green, Blue, Yellow, etc.) are present
              INITIAL_PRODUCTS.filter(p => p.category === 'Colour').forEach(initCol => {
                const alreadyExists = cloudData[key].find((p: any) => 
                  p.id === initCol.id || 
                  (p.name && p.name.toLowerCase() === initCol.name.toLowerCase()) ||
                  (p.size === initCol.size && (p.variantColor || '').toLowerCase() === (initCol.variantColor || '').toLowerCase() && p.category === 'Colour')
                );
                if (!alreadyExists) {
                  cloudData[key].push({ ...initCol });
                  updatedProds = true;
                }
              });
              if (updatedProds) {
                try { await setDoc(dRef, { value: cloudData[key] }); } catch (e) { console.warn("Quota/Offline save warning", e); }
              }
            }
          } else if (key === STORAGE_KEYS.STAFF && Array.isArray(cloudData[key]) && cloudData[key].length < 5) {
            cloudData[key] = INITIAL_STAFF;
            try { await setDoc(dRef, { value: INITIAL_STAFF }); } catch (e) { console.warn("Quota/Offline save warning", e); }
          } else if (key === STORAGE_KEYS.CUSTOMERS && Array.isArray(cloudData[key]) && cloudData[key].length < 5) {
            cloudData[key] = INITIAL_CUSTOMERS;
            try { await setDoc(dRef, { value: INITIAL_CUSTOMERS }); } catch (e) { console.warn("Quota/Offline save warning", e); }
          }
        } else {
          // Document does not exist yet on cloud, seed it
          try {
            await setDoc(dRef, { value: cloudData[key] || initialData });
          } catch (e) {
            console.warn(`Firestore setDoc during init for ${key}:`, e);
          }
        }
      } catch (err) {
        // Expected when offline or connecting slowly; keep local data
        console.warn(`Firestore getDoc offline/unreachable for ${key}:`, err);
      }

      // Attach real-time snapshot listener with mandatory error callback
      try {
        onSnapshot(dRef, (docSnap) => {
          if (quotaExceeded) return;
          if (
            pendingFirestoreSaves.has(key) ||
            flushingKeys.has(key) ||
            (lastLocalSaveAt[key] && Date.now() - lastLocalSaveAt[key] < 5000)
          ) {
            return;
          }
          if (docSnap.exists()) {
            const val = docSnap.data().value !== undefined ? docSnap.data().value : [];
            cloudData[key] = val;
            if (typeof window !== 'undefined' && window.localStorage) {
              try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
            }
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('storage-update'));
            }
          }
        }, (error) => {
          console.warn(`Firestore onSnapshot warning for ${key}:`, error?.message || error);
        });
      } catch (err) {
        console.warn(`Failed to attach snapshot for ${key}:`, err);
      }
    });

    await Promise.allSettled(initPromises);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage-update'));
    }
  },

  isCloudEnabled: () => true,
  enableCloud: async (_config: any): Promise<boolean> => { return true; },
  _get: (key: string) => {
      if (cloudData[key] !== undefined) {
        if (Array.isArray(cloudData[key]) && cloudData[key].length === 0) {
          const def = getInitialDefaultForKey(key);
          if (Array.isArray(def) && def.length > 0) {
            cloudData[key] = def;
            return def;
          }
        }
        return cloudData[key];
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          const stored = localStorage.getItem(key);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length === 0) {
              const def = getInitialDefaultForKey(key);
              if (Array.isArray(def) && def.length > 0) {
                cloudData[key] = def;
                return def;
              }
            }
            cloudData[key] = parsed;
            return parsed;
          }
        } catch {}
      }
      const fallback = getInitialDefaultForKey(key);
      cloudData[key] = fallback;
      return fallback;
  },
  _save: async (key: string, data: any, immediateFlush: boolean = false) => {
      // 0. Intercept and sanitize incoming updates according to 100/500 business logic
      const { sanitizedData } = sanitizePayload(key, data);

      lastLocalSaveAt[key] = Date.now();
      // 1. Instant synchronous in-memory update
      cloudData[key] = sanitizedData;
      // 2. Instant local storage cache for offline and instant refresh
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          localStorage.setItem(key, JSON.stringify(sanitizedData));
        } catch {}
      }
      // 3. Instant UI notification: zero latency for user interactions
      notifyStorageUpdate(key);

      // 4. Batch and debounce Firestore write queue (or flush immediately when requested)
      const cleanData = JSON.parse(JSON.stringify(sanitizedData));
      pendingFirestoreSaves.set(key, cleanData);
      if (immediateFlush) {
        await flushFirestoreQueue();
      } else {
        scheduleFirestoreFlush();
      }
  },
  flushSaves: async () => {
      await flushFirestoreQueue();
  },
  testConnection: async (): Promise<boolean> => {
    try {
      await getDocFromServer(doc(db, 'appData', 'connection_test'));
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn("Firestore is operating in offline-cached mode.");
      }
      return false;
    }
  },
  syncAllFromCloud: async (): Promise<{ success: boolean; message: string }> => {
    try {
      await flushFirestoreQueue();
      const keys = Object.values(STORAGE_KEYS).filter(k => k !== STORAGE_KEYS.CLOUD_CONFIG);
      let updatedCount = 0;
      await Promise.allSettled(keys.map(async (key) => {
        try {
          const dRef = doc(db, 'appData', key);
          let val: any;
          try {
            const dSnap = await getDocFromServer(dRef);
            if (dSnap.exists()) {
              val = dSnap.data().value;
            }
          } catch {
            const dSnap = await getDoc(dRef);
            if (dSnap.exists()) {
              val = dSnap.data().value;
            }
          }
          if (val !== undefined) {
            cloudData[key] = val;
            if (typeof window !== 'undefined' && window.localStorage) {
              try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
            }
            updatedCount++;
          }
        } catch (err) {
          console.warn(`Sync check notice for ${key}:`, err);
        }
      }));
      window.dispatchEvent(new Event('storage-update'));
      return { success: true, message: `Cloud sync completed (${updatedCount} collections synced)` };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Sync encountered an error' };
    }
  },
  getCloudSyncStatus: () => {
    return {
      connected: !quotaExceeded,
      pendingWrites: pendingFirestoreSaves.size,
      quotaExceeded
    };
  },
  getSyncDiagnostics: () => {
    return getSyncDiagnostics();
  },
  auditAndSanitizeAllData: async (): Promise<{ totalProductsChecked: number; productsSanitized: number; collectionsSanitized: number }> => {
    let productsSanitized = 0;
    let collectionsSanitized = 0;
    const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
    const cleanedProducts = products.map(p => {
      const { product, modified } = sanitizeProduct(p, true);
      if (modified) productsSanitized++;
      return product;
    });

    if (productsSanitized > 0) {
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, cleanedProducts);
      collectionsSanitized++;
    }

    // Flush and force clean across other keys
    const otherKeys = [
      STORAGE_KEYS.PRODUCTION,
      STORAGE_KEYS.CUTTING_ORDERS,
      STORAGE_KEYS.TRANSFERS
    ];
    for (const key of otherKeys) {
      const data = InventoryService._get(key);
      if (data) {
        const { sanitizedData, changesCount } = sanitizePayload(key, data);
        if (changesCount > 0) {
          await InventoryService._save(key, sanitizedData);
          collectionsSanitized++;
        }
      }
    }
    await flushFirestoreQueue();
    return {
      totalProductsChecked: products.length,
      productsSanitized,
      collectionsSanitized
    };
  },
  saveProducts: async (products: Product[]): Promise<void> => {
    await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
  },
  getProducts: async (): Promise<Product[]> => {
    let prods: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
    // Ensure uniqueness by ID
    const seenPIds = new Set<string>();
    prods = prods.filter((p: any) => p?.id && !seenPIds.has(p.id) ? (seenPIds.add(p.id), true) : false);

    let updated = false;

    // 1. Deduplicate & Merge Clothlined envelopes:
    // Only ONE category for clothlined ("Clothlined Envelope").
    // Eliminate duplicate "Readymade Clothlined" entries and merge their stock into standard Clothlined products.
    // Strip "Readymade" prefix from all goods names and categories.
    const nonDuplicateProds: Product[] = [];
    const readymadeClothDuplicates: Product[] = [];

    prods.forEach((p: any) => {
      const nameLower = (p.name || '').toLowerCase();
      const catLower = (p.category || '').toLowerCase();
      const isCloth = catLower.includes('cloth') || nameLower.includes('cloth');
      const isReadymade = nameLower.includes('readymade') || catLower.includes('readymade');

      if (isCloth && isReadymade) {
        readymadeClothDuplicates.push(p);
        updated = true;
      } else {
        let newName = p.name;
        if (newName && /readymade\s+/i.test(newName)) {
          newName = newName.replace(/readymade\s+/gi, '').trim();
          updated = true;
        }
        let newCat = p.category;
        if (isCloth) {
          newCat = 'Clothlined Envelope';
          if (p.category !== newCat) updated = true;
        } else if (newCat && newCat.toLowerCase().includes('readymade')) {
          newCat = 'White Envelope';
          updated = true;
        }
        nonDuplicateProds.push({
          ...p,
          name: newName,
          category: newCat
        });
      }
    });

    // Merge any stock from the deleted readymade duplicates into the official clothlined product of that size
    readymadeClothDuplicates.forEach((dup: any) => {
      const dupSize = (dup.size || '').toLowerCase().replace(/\s+/g, '');
      const standardProd = nonDuplicateProds.find((p: any) => {
        const pSize = (p.size || '').toLowerCase().replace(/\s+/g, '');
        const pCat = (p.category || '').toLowerCase();
        const pName = (p.name || '').toLowerCase();
        return (pCat.includes('cloth') || pName.includes('cloth')) && pSize === dupSize;
      });

      if (standardProd) {
        standardProd.current_stock_factory = (Number(standardProd.current_stock_factory) || 0) + (Number(dup.current_stock_factory) || 0);
        standardProd.current_stock_factory_inhouse = (Number(standardProd.current_stock_factory_inhouse) || 0) + (Number(dup.current_stock_factory_inhouse) || 0);
        standardProd.current_stock_factory_outside = (Number(standardProd.current_stock_factory_outside) || 0) + (Number(dup.current_stock_factory_outside) || 0);
        standardProd.current_stock_office = (Number(standardProd.current_stock_office) || 0) + (Number(dup.current_stock_office) || 0);
        standardProd.current_stock_cut = (Number(standardProd.current_stock_cut) || 0) + (Number(dup.current_stock_cut) || 0);
        standardProd.current_stock_wip = (Number(standardProd.current_stock_wip) || 0) + (Number(dup.current_stock_wip) || 0);
      } else {
        const cleanName = (dup.name || '').replace(/readymade\s+/gi, '').trim();
        nonDuplicateProds.push({
          ...dup,
          name: cleanName.toLowerCase().includes('clothlined') ? cleanName : `${cleanName} Green Clothlined`,
          category: 'Clothlined Envelope'
        });
      }
      updated = true;
    });

    prods = nonDuplicateProds;

    INITIAL_PRODUCTS.forEach(ip => {
      const exists = prods.some((p: any) => p.id === ip.id || (Boolean(p.name && ip.name) && p.name.toLowerCase() === ip.name.toLowerCase()));
      if (!exists) {
        prods.push({ ...ip });
        updated = true;
      }
    });
    // Auto-normalize categories for all products so there are no duplicate categories (e.g. White vs White Envelope)
    prods.forEach((p: any) => {
      const normCat = normalizeCategory(p.category);
      if (p.category !== normCat) {
        p.category = normCat;
        updated = true;
      }
    });
    if (updated) {
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, prods);
    }
    return prods.map((p: any) => {
        const inhouse = Number(p.current_stock_factory_inhouse) || 0;
        const outside = Number(p.current_stock_factory_outside) || 0;
        const rawFactory = Number(p.current_stock_factory) || 0;
        const effectiveFactory = rawFactory > 0 ? rawFactory : (inhouse + outside);

        return {
            ...p,
            category: normalizeCategory(p.category),
            current_stock_cut: Number(p.current_stock_cut) || 0,
            current_stock_wip: Number(p.current_stock_wip) || 0,
            current_stock_factory: effectiveFactory,
            current_stock_factory_inhouse: inhouse > 0 ? inhouse : (effectiveFactory > 0 && outside === 0 ? effectiveFactory : 0),
            current_stock_factory_outside: outside,
            current_stock_office: Number(p.current_stock_office) || 0,
            current_stock_boxes: Number(p.current_stock_boxes) || 0,
            boxCapacity: p.boxType === 'NONE' ? null : (p.boxCapacity ?? null),
            boxType: p.boxType || 'BROWN'
        };
    });
  },

  getInboundOfficeStock: (productId: string): number => {
    const transfers: Transfer[] = InventoryService._get(STORAGE_KEYS.TRANSFERS) || [];
    return transfers
      .filter(t => t.status === TransferStatus.IN_TRANSIT && (t.destination === 'Office' || t.destination === 'OFFICE'))
      .flatMap(t => t.items || [])
      .filter(item => item.productId === productId)
      .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  },
  
  // NEW METHOD: ADD PRODUCT
  addProduct: async (name: string, category: string, size: string, price: number, color?: string, isWindow?: boolean) => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const normCat = normalizeCategory(category);
      
      let gsm = 60;
      if (name.includes('50 GSM') || name.includes('19kg') || name.includes('50gsm')) gsm = 50;
      else if (name.includes('60 GSM') || name.includes('23kg') || name.includes('16kg') || name.includes('60gsm')) gsm = 60;
      else if (name.includes('70 GSM') || name.includes('28.8kg') || name.includes('27kg') || name.includes('70gsm')) gsm = 70;
      else if (name.includes('80 GSM') || name.includes('32.9kg') || name.includes('31kg') || name.includes('80gsm')) gsm = 80;
      else if (name.includes('90 GSM') || name.includes('36kg') || name.includes('90gsm')) gsm = 90;
      else if (name.includes('95 GSM') || name.includes('95gsm')) gsm = 95;
      else if (name.includes('100 GSM') || name.includes('100gsm')) gsm = 100;
      else if (name.includes('110 GSM') || name.includes('110gsm')) gsm = 110;
      else if (name.includes('120 GSM') || name.includes('120gsm')) gsm = 120;
      else if (name.includes('130 GSM') || name.includes('130gsm')) gsm = 130;
      else if (name.includes('140 GSM') || name.includes('140gsm')) gsm = 140;
      else if (name.includes('150 GSM') || name.includes('150gsm')) gsm = 150;

      // Check if product with this exact name already exists
      const existing = products.find((p: Product) => 
          p.name && p.name.toLowerCase().trim() === name.toLowerCase().trim()
      );
      if (existing) {
          existing.category = normCat;
          existing.size = size || existing.size;
          existing.price = price !== undefined && price > 0 ? price : existing.price;
          if (color) existing.variantColor = color;
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          return existing;
      }

      const { capacity, type } = determineBoxConfig(normCat, size, gsm, color);
      const sku = `CUS-${Date.now()}`;
      const win = isWindow || normCat.includes('Window') || name.toLowerCase().includes('window');

      const newProduct: Product = {
          id: `P-${Date.now()}`,
          name, sku, category: normCat, size, variantColor: color, price,
          isWindow: win ? true : undefined,
          current_stock_factory: 0, 
          current_stock_office: 0, 
          current_stock_cut: 0, 
          current_stock_window_cut: 0,
          current_stock_window_pasting: 0,
          current_stock_wip: 0,
          current_stock_boxes: 0,
          boxCapacity: capacity, boxType: type,
          makingRate: 40, boxSize: 500
      };
      
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, [...products, newProduct]);
      return newProduct;
  },

  ensureProduct: async (product: Partial<Product> & { id: string, name: string, category: string, size: string }): Promise<Product> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const isStk = product.category === 'Sticker' || (Boolean(product.name) && product.name.toLowerCase().includes('sticker'));
      const isWindow = Boolean((product as any)?.isWindow) || 
                       product.category === 'Window Envelope' || 
                       (Boolean(product.name) && product.name.toLowerCase().includes('window'));
      
      let existing = products.find(p => p.id === product.id || (Boolean(p.name && product.name) && p.name.toLowerCase() === product.name.toLowerCase()));
      if (!existing && isStk) {
          const col = product.variantColor || (product.name?.toLowerCase().includes('brown') ? 'Brown' : (product.name?.toLowerCase().includes('kraft') ? 'Brown' : (product.name?.toLowerCase().includes('golden') ? 'Golden' : (product.name?.toLowerCase().includes('green') ? 'Green' : 'White'))));
          const targetCol = col.toLowerCase();
          existing = products.find(p => {
              const pStk = p.category === 'Sticker' || (Boolean(p.name) && p.name.toLowerCase().includes('sticker'));
              if (!pStk || p.size !== product.size) return false;
              const pCol = (p.variantColor || (p.name?.toLowerCase().includes('brown') || p.name?.toLowerCase().includes('kraft') ? 'Brown' : (p.name?.toLowerCase().includes('golden') ? 'Golden' : (p.name?.toLowerCase().includes('green') ? 'Green' : 'White')))).toLowerCase();
              if (targetCol === 'brown' || targetCol === 'kraft') {
                  return pCol === 'brown' || pCol === 'kraft' || Boolean(p.name && (p.name.toLowerCase().includes('brown') || p.name.toLowerCase().includes('kraft')));
              }
              if (targetCol === 'white') {
                  return (pCol === 'white' || !p.variantColor) && !p.name?.toLowerCase().includes('brown') && !p.name?.toLowerCase().includes('golden') && !p.name?.toLowerCase().includes('green') && !p.name?.toLowerCase().includes('kraft');
              }
              return pCol === targetCol || (Boolean(p.name) && p.name.toLowerCase().includes(targetCol));
          });
      }

      if (existing) {
          let updated = false;
          if (isStk && (!existing.isSpecialProduct || existing.category !== 'Sticker')) {
              existing.category = 'Sticker';
              existing.isSpecialProduct = true;
              updated = true;
          }
          if (isWindow && (!existing.isWindow || existing.category !== 'Window')) {
              existing.category = 'Window';
              existing.isWindow = true;
              updated = true;
          }
          if (updated) {
              await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          }
          return existing;
      }
      const fullProd: Product = {
          id: product.id,
          name: product.name,
          sku: product.sku || `SKU-${Date.now()}`,
          category: isStk ? 'Sticker' : (isWindow ? 'Window' : normalizeCategory(product.category || 'White')),
          size: product.size || '11x5',
          price: product.price || 0,
          variantColor: product.variantColor || 'White',
          isWindow: isWindow ? true : undefined,
          current_stock_factory: 0,
          current_stock_factory_outside: 0,
          current_stock_office: 0,
          current_stock_cut: 0,
          current_stock_window_cut: 0,
          current_stock_window_pasting: 0,
          current_stock_wip: 0,
          boxType: product.boxType || (isWindow ? 'BROWN' : 'NONE'),
          current_stock_boxes: 0,
          boxCapacity: product.boxType === 'NONE' ? null : (product.boxCapacity ?? (isWindow ? 500 : null)),
          boxSize: product.boxSize ?? null,
          makingRate: product.makingRate || 0,
          isSpecialProduct: isStk ? true : Boolean(product.isSpecialProduct)
      };
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, [...products, fullProd]);
      return fullProd;
  },

  // ... (Include ALL other methods: logCutting, logDistribution, logFinishing, etc. identically as before) ...
  logCutting: async (staffId: string, productId: string, quantity: number, productMeta?: Partial<Product>) => {
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      let products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);

      let staff = staffList.find(s => s.id === staffId);
      if (!staff && staffId) {
          staff = staffList.find(s => s.name?.toLowerCase().includes(staffId.toLowerCase()));
      }
      if (!staff) {
          staff = staffList.find(s => s.role === 'CUTTER') || staffList[0] || { id: 'ST-CUT-1', name: 'Aashiq (Cutter)', role: 'CUTTER', salaryType: 'FIXED' };
      }

      const normStr = (s?: string) => (s || '').toLowerCase().replace(/×/g, 'x').replace(/[\(\)]/g, '').replace(/\s+/g, ' ').trim();

      let product = products.find(p => p.id === productId);

      if (!product && productMeta?.name) {
          const metaNorm = normStr(productMeta.name);
          const metaWithoutEnv = metaNorm.replace(/\s+envelope$/i, '').trim();
          product = products.find(p => {
              if (!p.name) return false;
              const pNorm = normStr(p.name);
              const pWithoutEnv = pNorm.replace(/\s+envelope$/i, '').trim();
              return pNorm === metaNorm || pWithoutEnv === metaWithoutEnv || pNorm === metaWithoutEnv || pWithoutEnv === metaNorm;
          });
      }

      // Explicit check for normal output: if meta explicitly says isSpecialProduct === false, it is NEVER a sticker!
      const isExplicitlyNormal = productMeta?.isSpecialProduct === false || (productMeta?.category && productMeta.category !== 'Sticker');
      
      const isSticker = !isExplicitlyNormal && (
                        (productMeta?.isSpecialProduct === true) || 
                        (productMeta?.category === 'Sticker') ||
                        (Boolean(productMeta?.name) && productMeta!.name!.toLowerCase().includes('sticker')) ||
                        (productId.includes('STICKER') && productMeta?.isSpecialProduct !== false)
      );

      const isWindow = Boolean((productMeta as any)?.isWindow) || 
                       Boolean(product?.isWindow) || 
                       product?.category === 'Window Envelope' || 
                       productMeta?.category === 'Window Envelope' ||
                       Boolean(productMeta?.name && productMeta.name.toLowerCase().includes('window'));

      // If not found yet, try finding by size + category + GSM
      if (!product) {
          const metaName = productMeta?.name || productId.replace(/^PROD-/, '').replace(/-/g, ' ');
          const metaSize = (productMeta?.size || metaName.split(' ')[0] || '').replace(/×/g, 'x').trim();
          const metaGsmMatch = metaName.match(/\b(\d{2,3})\s*(?:gsm|kg)?\b/i)?.[1] || '';
          const metaCat = isSticker ? 'Sticker' : (isWindow ? 'Window' : normalizeCategory(productMeta?.category || (metaName.toLowerCase().includes('kraft') ? 'Kraft' : (metaName.toLowerCase().includes('brown') ? 'Brown' : 'White'))));

          if (metaSize) {
              product = products.find(p => {
                  const pSize = (p.size || p.name?.split(' ')[0] || '').replace(/×/g, 'x').trim();
                  const pCat = normalizeCategory(p.category);
                  const isSizeMatch = pSize === metaSize || (p.size || '').toLowerCase().includes(metaSize.toLowerCase()) || (p.name || '').toLowerCase().includes(metaSize.toLowerCase());
                  const isCatMatch = pCat === metaCat;
                  if (!isSizeMatch || !isCatMatch) return false;
                  if (metaGsmMatch && p.name) {
                      return p.name.includes(metaGsmMatch);
                  }
                  return true;
              });
          }
      }

      // If still not found, auto-create the product so cutting is never blocked
      if (!product) {
          const rawName = productMeta?.name || productId.replace(/^PROD-/, '').replace(/-/g, ' ');
          const size = (productMeta?.size || rawName.split(' ')[0] || '9x6').replace(/×/g, 'x').trim();
          const gsmMatch = parseInt(rawName.match(/\b(\d{2,3})\s*(?:gsm|kg)?\b/i)?.[1] || '120', 10) || 120;
          const cat = isSticker ? 'Sticker' : (isWindow ? 'Window' : normalizeCategory(productMeta?.category || (rawName.toLowerCase().includes('kraft') ? 'Kraft' : (rawName.toLowerCase().includes('brown') ? 'Brown' : 'White'))));
          const col = productMeta?.variantColor || (rawName.toLowerCase().includes('kraft') ? 'Kraft' : (rawName.toLowerCase().includes('brown') ? 'Brown' : (rawName.toLowerCase().includes('golden') ? 'Golden' : (rawName.toLowerCase().includes('green') ? 'Green' : 'White'))));

          const { capacity, type } = determineBoxConfig(cat, size, gsmMatch, col);
          const newProd: Product = {
              id: productId.startsWith('PROD-') && !productId.includes('UNKNOWN') ? productId : `PROD-${Date.now()}`,
              name: productMeta?.name || `${size} (${gsmMatch} GSM) ${cat !== 'White' ? cat + ' ' : ''}Envelope`,
              sku: `SKU-${Date.now()}`,
              category: cat,
              size: size,
              price: 0,
              variantColor: col,
              isWindow: isWindow ? true : undefined,
              current_stock_factory: 0,
              current_stock_factory_outside: 0,
              current_stock_office: 0,
              current_stock_cut: 0,
              current_stock_window_cut: 0,
              current_stock_window_pasting: 0,
              current_stock_wip: 0,
              current_stock_boxes: 0,
              boxCapacity: capacity,
              boxType: type,
              makingRate: 40,
              boxSize: 500,
              isSpecialProduct: isSticker ? true : Boolean(productMeta?.isSpecialProduct)
          };
          products.push(newProd);
          product = newProd;
      }

      if (isSticker) {
          product.category = 'Sticker';
          product.isSpecialProduct = true;
      }

      if (isWindow) {
          product.category = 'Window';
          product.isWindow = true;
      }

      const updatedProducts = products.map(p => {
          if (p.id === product!.id) {
              return { 
                  ...p, 
                  category: isSticker ? 'Sticker' : (isWindow ? 'Window' : (isExplicitlyNormal && p.category === 'Sticker' ? 'White Envelope' : p.category)),
                  isSpecialProduct: isSticker ? true : (isExplicitlyNormal ? false : p.isSpecialProduct),
                  isWindow: isWindow ? true : p.isWindow,
                  current_stock_window_cut: isWindow ? (p.current_stock_window_cut || 0) + quantity : p.current_stock_window_cut,
                  current_stock_cut: isWindow ? (p.current_stock_cut || 0) : ((p.current_stock_cut || 0) + quantity)
              };
          }
          return p;
      });

      const newEntry: ProductionEntry = {
          id: `CUT-${Date.now()}`,
          date: new Date().toISOString(),
          staffId: staff.id, 
          staffName: staff.name, 
          productId: product.id, 
          productName: product.name, 
          quantity, 
          type: 'CUTTING',
          isSpecial: isSticker || Boolean(product.isSpecialProduct)
      };

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, [newEntry, ...production]);
  },

  logDistribution: async (
      staffId: string, 
      productId: string, 
      quantity: number, 
      actualBoxesIssued: number, 
      isSpecial?: boolean,
      cutterStaffId?: string,
      cutterStaffName?: string
  ) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);

      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");

      if (product.current_stock_cut < quantity) throw new Error(`Insufficient Cut Stock! Available: ${product.current_stock_cut}`);

      let boxesNeeded = 0;
      if (product.boxType !== 'NONE' && product.boxCapacity) {
          boxesNeeded = Math.ceil(quantity / product.boxCapacity);
          if ((product.current_stock_boxes || 0) < actualBoxesIssued) {
              throw new Error(`Insufficient Boxes in Inventory! You have ${product.current_stock_boxes || 0}, trying to issue ${actualBoxesIssued}.`);
          }
      }

      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              return { 
                  ...p, 
                  current_stock_cut: Math.max(0, (p.current_stock_cut || 0) - quantity),
                  current_stock_wip: (p.current_stock_wip || 0) + quantity,
                  current_stock_boxes: Math.max(0, (p.current_stock_boxes || 0) - actualBoxesIssued)
              };
          }
          return p;
      });

      const isSticker = product.isSpecialProduct || product.category === 'Sticker' || (product.name && product.name.toLowerCase().includes('sticker'));
      const effectiveIsSpecial = isSpecial !== undefined ? isSpecial : (isSticker || Boolean(product.isSpecialProduct));

      const newEntry: ProductionEntry = {
          id: `DIST-${Date.now()}`,
          date: new Date().toISOString(),
          staffId, 
          staffName: staff.name, 
          cutterStaffId,
          cutterStaffName,
          productId, 
          productName: product.name, 
          quantity,
          type: 'DISTRIBUTION',
          boxesIssued: actualBoxesIssued,
          boxesRequired: boxesNeeded,
          isSpecial: effectiveIsSpecial,
          notes: cutterStaffName ? `Issued from ${cutterStaffName}'s cut stock` : undefined
      };

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, [newEntry, ...production]);
  },

  updateDistribution: async (logId: string, newStaffId: string, newQty: number, newBoxesIssued: number): Promise<void> => {
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      
      const idx = production.findIndex(p => p.id === logId);
      if (idx === -1) return;
      const oldLog = production[idx];

      const staff = staffList.find(s => s.id === newStaffId) || staffList.find(s => s.id === oldLog.staffId);
      const product = products.find(p => p.id === oldLog.productId);
      if (!product) return;

      const qtyDiff = newQty - oldLog.quantity;
      const boxDiff = newBoxesIssued - (oldLog.boxesIssued || 0);

      const updatedProducts = products.map(p => {
          if (p.id === oldLog.productId) {
              return {
                  ...p,
                  current_stock_cut: Math.max(0, (p.current_stock_cut || 0) - qtyDiff),
                  current_stock_wip: Math.max(0, (p.current_stock_wip || 0) + qtyDiff),
                  current_stock_boxes: Math.max(0, (p.current_stock_boxes || 0) - boxDiff)
              };
          }
          return p;
      });

      production[idx] = {
          ...oldLog,
          staffId: newStaffId,
          staffName: staff?.name || oldLog.staffName,
          quantity: newQty,
          boxesIssued: newBoxesIssued
      };

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, production);
  },

  deleteDistribution: async (logId: string): Promise<void> => {
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const log = production.find(p => p.id === logId);
      if (!log) return;

      const updatedProducts = products.map(p => {
          if (p.id === log.productId) {
              return {
                  ...p,
                  current_stock_cut: (p.current_stock_cut || 0) + log.quantity,
                  current_stock_wip: Math.max(0, (p.current_stock_wip || 0) - log.quantity),
                  current_stock_boxes: (p.current_stock_boxes || 0) + (log.boxesIssued || 0)
              };
          }
          return p;
      });

      const filtered = production.filter(p => p.id !== logId);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, filtered);
  },

  deleteFinishing: async (logId: string): Promise<void> => {
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const log = production.find(p => p.id === logId);
      if (!log) return;

      const updatedProducts = products.map(p => {
          if (p.id === log.productId) {
              const isSticker = p.isSpecialProduct || p.category === 'Sticker' || (p.name && p.name.toLowerCase().includes('sticker'));
              if (isSticker) {
                  return {
                      ...p,
                      current_stock_sticker_received: Math.max(0, (p.current_stock_sticker_received || 0) - log.quantity),
                      current_stock_wip: (p.current_stock_wip || 0) + log.quantity
                  };
              }
              return {
                  ...p,
                  current_stock_factory: Math.max(0, (p.current_stock_factory || 0) - log.quantity),
                  current_stock_wip: (p.current_stock_wip || 0) + log.quantity
              };
          }
          return p;
      });

      const filtered = production.filter(p => p.id !== logId);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, filtered);
  },

  updateFinishing: async (logId: string, newQty: number): Promise<void> => {
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const log = production.find(p => p.id === logId);
      if (!log) return;

      const qtyDiff = newQty - log.quantity;
      const product = products.find(p => p.id === log.productId);
      if (!product) return;

      const isSticker = product.isSpecialProduct || product.category === 'Sticker' || (product.name && product.name.toLowerCase().includes('sticker'));

      const updatedProducts = products.map(p => {
          if (p.id === log.productId) {
              if (isSticker) {
                  return {
                      ...p,
                      current_stock_sticker_received: Math.max(0, (p.current_stock_sticker_received || 0) + qtyDiff),
                      current_stock_wip: Math.max(0, (p.current_stock_wip || 0) - qtyDiff)
                  };
              }
              return {
                  ...p,
                  current_stock_factory: Math.max(0, (p.current_stock_factory || 0) + qtyDiff),
                  current_stock_wip: Math.max(0, (p.current_stock_wip || 0) - qtyDiff)
              };
          }
          return p;
      });

      const totalCost = (newQty / 1000) * (log.rateApplied || product.makingRate || 0);
      const updatedProduction = production.map(p => {
          if (p.id === logId) {
              return {
                  ...p,
                  quantity: newQty,
                  totalCost
              };
          }
          return p;
      });

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, updatedProduction);
  },

  logFinishing: async (staffId: string, productId: string, quantity: number, isSpecial?: boolean) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF) || [];
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];

      let staff = staffList.find((s:any) => s.id === staffId || s.name === staffId);
      if (!staff && staffId) {
          staff = staffList.find((s:any) => s.name?.toLowerCase().includes(staffId.toLowerCase()) || (s.id && s.id.toLowerCase().includes(staffId.toLowerCase())));
      }
      if (!staff) {
          staff = { id: staffId || 'ST-INHOUSE-MAIN', name: staffId || 'In-House Team (Factory)', role: 'MAKER_INHOUSE', salaryType: 'PIECE_RATE' };
      }

      let product = findProductFlexible(productId, products);
      const canonicalStaffId = staff.id;
      const canonicalProductId = product ? product.id : productId;
      const productName = product ? product.name : productId;

      const totalCost = product ? (quantity / 1000) * (product.makingRate || 0) : 0;
      const isOutside = staff.role === 'MAKER_OUTSIDE';
      const isSticker = product ? (product.isSpecialProduct || product.category === 'Sticker' || (product.name && product.name.toLowerCase().includes('sticker'))) : Boolean(isSpecial);
      const effectiveIsSpecial = isSpecial !== undefined ? isSpecial : (isSticker || Boolean(product?.isSpecialProduct));

      const updatedProducts = products.map((p:any) => {
          if (p.id === canonicalProductId) {
              const newWip = Math.max(0, (p.current_stock_wip || 0) - quantity);
              if (isSticker) {
                  return {
                      ...p,
                      current_stock_wip: newWip,
                      current_stock_sticker_received: (p.current_stock_sticker_received || 0) + quantity,
                      current_stock_sticker_inhouse: (p.current_stock_sticker_inhouse || 0) + (isOutside ? 0 : quantity),
                      current_stock_sticker_outside: (p.current_stock_sticker_outside || 0) + (isOutside ? quantity : 0)
                  };
              }
              return { 
                  ...p, 
                  current_stock_wip: newWip, 
                  current_stock_factory: (p.current_stock_factory || 0) + quantity,
                  current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (isOutside ? 0 : quantity),
                  current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOutside ? quantity : 0)
              };
          }
          return p;
      });

      const newEntry: ProductionEntry = {
          id: `FIN-${Date.now()}`,
          date: new Date().toISOString(),
          staffId: canonicalStaffId, 
          staffName: staff.name, 
          productId: canonicalProductId, 
          productName: productName, 
          quantity, 
          type: 'FINISHING', 
          rateApplied: product?.makingRate || 0,
          totalCost,
          isSpecial: effectiveIsSpecial
      };

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, [newEntry, ...production]);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },

  getMakerHoldings: async (): Promise<Record<string, { name: string, items: Record<string, { qty: number, isSpecial: boolean }> }>> => {
      const logs: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF) || [];
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];

      const holdings: Record<string, { name: string, items: Record<string, { qty: number, isSpecial: boolean }> }> = {};
      staffList.filter(s => s.role === 'MAKER_OUTSIDE' || s.role === 'MAKER_INHOUSE').forEach(s => {
          holdings[s.id] = { name: s.name, items: {} };
      });

      const sortedLogs = [...logs].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      sortedLogs.forEach(log => {
          let staffId = log.staffId;
          if (!holdings[staffId]) {
              const matchedStaff = staffList.find(s => s.id === staffId || s.name === staffId || (log.staffName && s.name.toLowerCase() === log.staffName.toLowerCase()) || s.name.toLowerCase() === (staffId || '').toLowerCase());
              if (matchedStaff && holdings[matchedStaff.id]) {
                  staffId = matchedStaff.id;
              }
          }
          if (!holdings[staffId]) {
              if (staffId) {
                  holdings[staffId] = { name: log.staffName || staffId, items: {} };
              } else return;
          }

          const matchedProd = findProductFlexible(log.productId || log.productName, products);
          const productId = matchedProd ? matchedProd.id : log.productId;

          const key = productId + (log.isSpecial ? '_SPECIAL' : '');
          if (log.type === 'MAKING' || log.type === 'DISTRIBUTION') {
             if (log.quantity < 0) {
                 let remRefund = Math.abs(log.quantity);
                 if (holdings[staffId].items[key]) {
                     const deduct = Math.min(holdings[staffId].items[key].qty, remRefund);
                     holdings[staffId].items[key].qty -= deduct;
                     remRefund -= deduct;
                     if (holdings[staffId].items[key].qty <= 0) delete holdings[staffId].items[key];
                 }
                 if (remRefund > 0) {
                     const altKey = log.isSpecial ? productId : `${productId}_SPECIAL`;
                     if (holdings[staffId].items[altKey]) {
                         const deduct = Math.min(holdings[staffId].items[altKey].qty, remRefund);
                         holdings[staffId].items[altKey].qty -= deduct;
                         remRefund -= deduct;
                         if (holdings[staffId].items[altKey].qty <= 0) delete holdings[staffId].items[altKey];
                     }
                 }
             } else {
                 if (!holdings[staffId].items[key]) holdings[staffId].items[key] = { qty: 0, isSpecial: !!log.isSpecial };
                 holdings[staffId].items[key].qty += log.quantity;
                 if (holdings[staffId].items[key].qty <= 0) {
                     delete holdings[staffId].items[key];
                 }
             }
          } else if (log.type === 'FINISHING' || log.type === 'RECEIVING') {
             let remReturn = log.quantity;
             if (holdings[staffId].items[key]) {
                 const deduct = Math.min(holdings[staffId].items[key].qty, remReturn);
                 holdings[staffId].items[key].qty -= deduct;
                 remReturn -= deduct;
                 if (holdings[staffId].items[key].qty <= 0) delete holdings[staffId].items[key];
             }
             if (remReturn > 0) {
                 const altKey = log.isSpecial ? productId : `${productId}_SPECIAL`;
                 if (holdings[staffId].items[altKey]) {
                     const deduct = Math.min(holdings[staffId].items[altKey].qty, remReturn);
                     holdings[staffId].items[altKey].qty -= deduct;
                     remReturn -= deduct;
                     if (holdings[staffId].items[altKey].qty <= 0) delete holdings[staffId].items[altKey];
                 }
             }
             if (remReturn > 0) {
                 for (const existingKey of Object.keys(holdings[staffId].items)) {
                     if (remReturn <= 0) break;
                     const item = holdings[staffId].items[existingKey];
                     if (existingKey.startsWith(productId) || (log.productName && existingKey.toLowerCase().includes(log.productName.toLowerCase()))) {
                         const deduct = Math.min(item.qty, remReturn);
                         item.qty -= deduct;
                         remReturn -= deduct;
                         if (item.qty <= 0) delete holdings[staffId].items[existingKey];
                     }
                 }
             }
             if (remReturn > 0) {
                 for (const existingKey of Object.keys(holdings[staffId].items)) {
                     if (remReturn <= 0) break;
                     const item = holdings[staffId].items[existingKey];
                     const deduct = Math.min(item.qty, remReturn);
                     item.qty -= deduct;
                     remReturn -= deduct;
                     if (item.qty <= 0) delete holdings[staffId].items[existingKey];
                 }
             }
          }
      });
      
      // Purge any lingering 0 or negative quantities
      Object.keys(holdings).forEach(staffId => {
          if (holdings[staffId]?.items) {
              Object.keys(holdings[staffId].items).forEach(key => {
                  if (holdings[staffId].items[key].qty <= 0) {
                      delete holdings[staffId].items[key];
                  }
              });
          }
      });
      return holdings;
  },

  getMakerDateWiseHoldings: async (): Promise<Record<string, MakerHoldingData>> => {
      const logs: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF) || [];
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];

      const holdings: Record<string, MakerHoldingData> = {};
      staffList.filter(s => s.role === 'MAKER_OUTSIDE' || s.role === 'MAKER_INHOUSE').forEach(s => {
          holdings[s.id] = {
              name: s.name,
              items: {},
              batches: [],
              dateCategories: []
          };
      });

      const sortedLogs = [...logs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const staffProductBatches: Record<string, Record<string, MakerIssueBatch[]>> = {};

      sortedLogs.forEach(log => {
          let staffId = log.staffId;
          if (!holdings[staffId]) {
              const matchedStaff = staffList.find(s => s.id === staffId || s.name === staffId || (log.staffName && s.name.toLowerCase() === log.staffName.toLowerCase()) || s.name.toLowerCase() === (staffId || '').toLowerCase());
              if (matchedStaff && holdings[matchedStaff.id]) {
                  staffId = matchedStaff.id;
              }
          }
          if (!holdings[staffId]) {
              if (staffId) {
                  holdings[staffId] = {
                      name: log.staffName || staffId,
                      items: {},
                      batches: [],
                      dateCategories: []
                  };
              } else return;
          }

          if (!staffProductBatches[staffId]) staffProductBatches[staffId] = {};

          const matchedProd = findProductFlexible(log.productId || log.productName, products);
          const productId = matchedProd ? matchedProd.id : log.productId;

          const key = productId + (log.isSpecial ? '_SPECIAL' : '');
          if (!staffProductBatches[staffId][key]) staffProductBatches[staffId][key] = [];

          const prod = matchedProd || (log.productName ? products.find(p => p.name.toLowerCase() === log.productName.toLowerCase()) : undefined);
          const effectiveName = prod?.name || log.productName || 'Envelope';
          const effectiveCategory = prod?.category || '';
          const effectiveSize = prod?.size || '';

          if (log.type === 'MAKING' || log.type === 'DISTRIBUTION') {
              const q = log.quantity;
              if (q > 0) {
                  const dt = new Date(log.date);
                  const dateKey = dt.toISOString().split('T')[0];
                  
                  const today = new Date();
                  const isToday = dt.toDateString() === today.toDateString();
                  const yesterday = new Date();
                  yesterday.setDate(yesterday.getDate() - 1);
                  const isYesterday = dt.toDateString() === yesterday.toDateString();
                  
                  const diffTime = today.setHours(0,0,0,0) - new Date(dt).setHours(0,0,0,0);
                  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                  const relativeDate = isToday ? 'Today' : isYesterday ? 'Yesterday' : diffDays > 1 ? `${diffDays} days ago` : dt.toLocaleDateString();

                  const formattedDate = dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
                  const formattedTime = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                  staffProductBatches[staffId][key].push({
                      id: log.id,
                      date: log.date,
                      formattedDate,
                      formattedTime,
                      dateKey,
                      relativeDate,
                      staffId,
                      staffName: log.staffName || holdings[staffId].name,
                      productId,
                      productName: effectiveName,
                      isSpecial: !!log.isSpecial,
                      issuedQty: q,
                      pendingQty: q,
                      boxesIssued: log.boxesIssued || 0,
                      category: effectiveCategory,
                      size: effectiveSize
                  });
              } else if (q < 0) {
                  let remRefund = Math.abs(q);
                  const bList = staffProductBatches[staffId][key];
                  if (bList && bList.length > 0) {
                      for (let i = bList.length - 1; i >= 0 && remRefund > 0; i--) {
                          const deduct = Math.min(bList[i].pendingQty, remRefund);
                          bList[i].pendingQty -= deduct;
                          remRefund -= deduct;
                      }
                  }
                  if (remRefund > 0) {
                      const altKey = log.isSpecial ? productId : `${productId}_SPECIAL`;
                      const altBList = staffProductBatches[staffId][altKey];
                      if (altBList && altBList.length > 0) {
                          for (let i = altBList.length - 1; i >= 0 && remRefund > 0; i--) {
                              const deduct = Math.min(altBList[i].pendingQty, remRefund);
                              altBList[i].pendingQty -= deduct;
                              remRefund -= deduct;
                          }
                      }
                  }
              }
          } else if (log.type === 'FINISHING' || log.type === 'RECEIVING') {
              let remReturn = log.quantity;
              const bList = staffProductBatches[staffId][key];
              if (bList && bList.length > 0) {
                  for (let i = 0; i < bList.length && remReturn > 0; i++) {
                      const deduct = Math.min(bList[i].pendingQty, remReturn);
                      bList[i].pendingQty -= deduct;
                      remReturn -= deduct;
                  }
              }
              if (remReturn > 0) {
                  const altKey = log.isSpecial ? productId : `${productId}_SPECIAL`;
                  const altBList = staffProductBatches[staffId][altKey];
                  if (altBList && altBList.length > 0) {
                      for (let i = 0; i < altBList.length && remReturn > 0; i++) {
                          const deduct = Math.min(altBList[i].pendingQty, remReturn);
                          altBList[i].pendingQty -= deduct;
                          remReturn -= deduct;
                      }
                  }
              }
              if (remReturn > 0) {
                  for (const otherKey of Object.keys(staffProductBatches[staffId])) {
                      if (remReturn <= 0) break;
                      const otherBList = staffProductBatches[staffId][otherKey];
                      if (otherBList && otherBList.length > 0) {
                          for (let i = 0; i < otherBList.length && remReturn > 0; i++) {
                              if (otherBList[i].pendingQty > 0 && (otherBList[i].productId === productId || otherBList[i].productId === log.productId || (log.productName && otherBList[i].productName.toLowerCase() === log.productName.toLowerCase()))) {
                                  const deduct = Math.min(otherBList[i].pendingQty, remReturn);
                                  otherBList[i].pendingQty -= deduct;
                                  remReturn -= deduct;
                              }
                          }
                      }
                  }
              }
              if (remReturn > 0) {
                  for (const otherKey of Object.keys(staffProductBatches[staffId])) {
                      if (remReturn <= 0) break;
                      const otherBList = staffProductBatches[staffId][otherKey];
                      if (otherBList && otherBList.length > 0) {
                          for (let i = 0; i < otherBList.length && remReturn > 0; i++) {
                              if (otherBList[i].pendingQty > 0) {
                                  const deduct = Math.min(otherBList[i].pendingQty, remReturn);
                                  otherBList[i].pendingQty -= deduct;
                                  remReturn -= deduct;
                              }
                          }
                      }
                  }
              }
          }
      });

      Object.keys(holdings).forEach(staffId => {
          const pBatches = staffProductBatches[staffId] || {};
          const activeBatches: MakerIssueBatch[] = [];
          const itemsMap: Record<string, { qty: number; isSpecial: boolean; productName?: string; category?: string; size?: string }> = {};
          const dateCategoryMap: Record<string, { dateKey: string; formattedDate: string; relativeDate: string; totalPendingQty: number; itemCount: number }> = {};

          Object.entries(pBatches).forEach(([key, bList]) => {
              const remainingBatches = bList.filter(b => b.pendingQty > 0);
              const totalPending = remainingBatches.reduce((sum, b) => sum + b.pendingQty, 0);
              
              if (totalPending > 0) {
                  const first = remainingBatches[0];
                  itemsMap[key] = {
                      qty: totalPending,
                      isSpecial: first.isSpecial,
                      productName: first.productName,
                      category: first.category,
                      size: first.size
                  };
                  remainingBatches.forEach(b => {
                      activeBatches.push(b);
                      if (!dateCategoryMap[b.dateKey]) {
                          dateCategoryMap[b.dateKey] = {
                              dateKey: b.dateKey,
                              formattedDate: b.formattedDate,
                              relativeDate: b.relativeDate,
                              totalPendingQty: 0,
                              itemCount: 0
                          };
                      }
                      dateCategoryMap[b.dateKey].totalPendingQty += b.pendingQty;
                      dateCategoryMap[b.dateKey].itemCount += 1;
                  });
              }
          });

          activeBatches.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          const dateCategories = Object.values(dateCategoryMap).sort((a, b) => b.dateKey.localeCompare(a.dateKey));

          holdings[staffId].items = itemsMap;
          holdings[staffId].batches = activeBatches;
          holdings[staffId].dateCategories = dateCategories;
      });

      return holdings;
  },

  updateMakerWip: async (
      makerId: string, 
      oldProductId: string, 
      isSpecial: boolean, 
      newQty: number, 
      newProductId?: string, 
      newMakerId?: string
  ): Promise<void> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);

      const targetProductId = newProductId || oldProductId;
      const targetMakerId = newMakerId || makerId;

      const oldProduct = products.find(p => p.id === oldProductId);
      const targetProduct = products.find(p => p.id === targetProductId);
      const targetStaff = staffList.find(s => s.id === targetMakerId);

      if (!oldProduct || !targetProduct) {
          throw new Error("Invalid Product");
      }

      const key = oldProductId + (isSpecial ? '_SPECIAL' : '');
      const holdings = await InventoryService.getMakerHoldings();
      const currentHoldingQty = holdings[makerId]?.items[key]?.qty || 0;

      if (targetProductId === oldProductId) {
          // Same product, adjust quantity or maker
          const delta = newQty - currentHoldingQty; // positive = assign more cut blanks, negative = refund to cut stock
          if (delta > 0) {
              if ((targetProduct.current_stock_cut || 0) < delta) {
                  throw new Error(`Insufficient Cut Stock! Available: ${targetProduct.current_stock_cut || 0}, Trying to issue: ${delta}`);
              }
              targetProduct.current_stock_cut = Math.max(0, (targetProduct.current_stock_cut || 0) - delta);
              targetProduct.current_stock_wip = (targetProduct.current_stock_wip || 0) + delta;
          } else if (delta < 0) {
              const refund = Math.abs(delta);
              targetProduct.current_stock_cut = (targetProduct.current_stock_cut || 0) + refund;
              targetProduct.current_stock_wip = Math.max(0, (targetProduct.current_stock_wip || 0) - refund);
          }

          if (delta !== 0 || targetMakerId !== makerId) {
              const newEntry: ProductionEntry = {
                  id: `DIST-ADJ-${Date.now()}`,
                  date: new Date().toISOString(),
                  staffId: targetMakerId,
                  staffName: targetStaff?.name || 'Maker',
                  productId: targetProductId,
                  productName: targetProduct.name,
                  quantity: delta,
                  type: 'DISTRIBUTION',
                  isSpecial
              };
              production.unshift(newEntry);
          }
      } else {
          // Changed product
          // 1. Refund old product back to Cut Stock
          oldProduct.current_stock_cut = (oldProduct.current_stock_cut || 0) + currentHoldingQty;
          oldProduct.current_stock_wip = Math.max(0, (oldProduct.current_stock_wip || 0) - currentHoldingQty);

          // 2. Deduct new product from Cut Stock
          if ((targetProduct.current_stock_cut || 0) < newQty) {
              throw new Error(`Insufficient Cut Stock for "${targetProduct.name}"! Available: ${targetProduct.current_stock_cut || 0}, Trying to issue: ${newQty}`);
          }
          targetProduct.current_stock_cut = Math.max(0, (targetProduct.current_stock_cut || 0) - newQty);
          targetProduct.current_stock_wip = (targetProduct.current_stock_wip || 0) + newQty;

          // 3. Clear old holding via cancellation entry
          const cancelOldEntry: ProductionEntry = {
              id: `DIST-CANCEL-${Date.now()}`,
              date: new Date().toISOString(),
              staffId: makerId,
              staffName: staffList.find(s => s.id === makerId)?.name || 'Maker',
              productId: oldProductId,
              productName: oldProduct.name,
              quantity: -currentHoldingQty,
              type: 'DISTRIBUTION',
              isSpecial
          };
          // 4. Issue new product entry
          const issueNewEntry: ProductionEntry = {
              id: `DIST-NEW-${Date.now() + 1}`,
              date: new Date().toISOString(),
              staffId: targetMakerId,
              staffName: targetStaff?.name || 'Maker',
              productId: targetProductId,
              productName: targetProduct.name,
              quantity: newQty,
              type: 'DISTRIBUTION',
              isSpecial
          };
          production.unshift(cancelOldEntry, issueNewEntry);
      }

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, production);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },

  deleteMakerWip: async (makerId: string, productId: string, isSpecial: boolean): Promise<void> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF) || [];
      let production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];

      const product = products.find(p => p.id === productId || p.name === productId);
      const staff = staffList.find(s => s.id === makerId || s.name === makerId);
      if (!product) return;

      const key = productId + (isSpecial ? '_SPECIAL' : '');
      const holdings = await InventoryService.getMakerHoldings();
      
      // Calculate net holding quantity flexibly
      let currentHoldingQty = holdings[makerId]?.items[key]?.qty || 0;
      if (!currentHoldingQty && staff) {
          currentHoldingQty = holdings[staff.id]?.items[key]?.qty || 0;
      }
      if (!currentHoldingQty) {
          // Fallback: sum distribution logs for this maker and product
          const distLogs = production.filter(l => 
              l.type === 'DISTRIBUTION' && 
              (l.staffId === makerId || l.staffId === staff?.id || l.staffName === makerId || l.staffName === staff?.name) && 
              (l.productId === productId || l.productId === product.id)
          );
          currentHoldingQty = distLogs.reduce((sum, l) => sum + (l.quantity || 0), 0);
      }

      if (currentHoldingQty > 0) {
          // 1. Refund Cut Stock and decrease WIP stock
          product.current_stock_cut = (product.current_stock_cut || 0) + currentHoldingQty;
          product.current_stock_wip = Math.max(0, (product.current_stock_wip || 0) - currentHoldingQty);

          // 2. Insert cancellation entry using staff ID and staff Name
          const cancelEntry: ProductionEntry = {
              id: `DIST-CANCEL-${Date.now()}`,
              date: new Date().toISOString(),
              staffId: staff?.id || makerId,
              staffName: staff?.name || makerId,
              productId: product.id,
              productName: product.name,
              quantity: -currentHoldingQty,
              type: 'DISTRIBUTION',
              isSpecial,
              notes: `Cancelled Maker WIP. Refunded ${currentHoldingQty} pcs back to Cut Stock.`
          };
          production.unshift(cancelEntry);

          await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, production);
          if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('storage-update'));
          }
      }
  },

  clearPreTodayMakerWip: async (): Promise<{ clearedCount: number; clearedQty: number }> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);

      const dwh = await InventoryService.getMakerDateWiseHoldings();
      const now = new Date();
      const todayISO = now.toISOString().split('T')[0];
      const todayLocal = now.toLocaleDateString('en-CA');

      let clearedCount = 0;
      let clearedQty = 0;
      const cancelEntries: ProductionEntry[] = [];

      Object.entries(dwh).forEach(([mId, mData]) => {
          const staff = staffList.find(s => s.id === mId);
          mData.batches.forEach(b => {
              const dt = new Date(b.date);
              const isToday = b.dateKey === todayISO || 
                              b.dateKey === todayLocal || 
                              b.relativeDate === 'Today' || 
                              dt.toDateString() === now.toDateString() ||
                              b.date.startsWith(todayISO) ||
                              b.date.startsWith(todayLocal);
              if (!isToday && b.pendingQty > 0) {
                  clearedCount++;
                  clearedQty += b.pendingQty;

                  const prod = products.find(p => p.id === b.productId);
                  if (prod) {
                      prod.current_stock_wip = Math.max(0, (prod.current_stock_wip || 0) - b.pendingQty);
                  }

                  cancelEntries.push({
                      id: `DIST-ARCHIVE-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                      date: new Date().toISOString(),
                      staffId: mId,
                      staffName: staff?.name || mData.name || 'Maker',
                      productId: b.productId,
                      productName: b.productName,
                      quantity: -b.pendingQty,
                      type: 'DISTRIBUTION',
                      isSpecial: b.isSpecial,
                      notes: `Purged old unreturned WIP issued on ${b.formattedDate} (${b.pendingQty} pcs)`
                  });
              }
          });
      });

      if (cancelEntries.length > 0) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, [...cancelEntries, ...production]);
          if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('storage-update'));
          }
      }

      return { clearedCount, clearedQty };
  },

  updateProductFullSetup: async (productId: string, updates: {
      factory?: number;
      office?: number;
      cut?: number;
      windowCut?: number;
      wip?: number;
      boxes?: number;
      price?: number;
      makingRate?: number;
      boxType?: 'NONE' | 'BROWN' | 'PRINTED';
      boxCapacity?: number | null;
      brownBoxHeightInches?: number;
      brownBoxDimension?: string;
  }): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p: any) => {
          if (p.id !== productId) return p;
          const newFactory = updates.factory !== undefined ? updates.factory : (p.current_stock_factory || 0);
          const nextProduct: any = {
              ...p,
              ...(updates.factory !== undefined ? { 
                  current_stock_factory: newFactory,
                  current_stock_factory_inhouse: newFactory,
                  current_stock_factory_outside: 0
              } : {}),
              ...(updates.office !== undefined ? { current_stock_office: updates.office } : {}),
              ...(updates.cut !== undefined ? { current_stock_cut: updates.cut } : {}),
              ...(updates.windowCut !== undefined ? { current_stock_window_cut: updates.windowCut } : {}),
              ...(updates.wip !== undefined ? { current_stock_wip: updates.wip } : {}),
              ...(updates.boxes !== undefined ? { current_stock_boxes: updates.boxes } : {}),
              ...(updates.price !== undefined ? { price: updates.price } : {}),
              ...(updates.makingRate !== undefined ? { makingRate: updates.makingRate } : {}),
              ...(updates.boxType !== undefined ? { boxType: updates.boxType } : {}),
              ...(updates.boxCapacity !== undefined ? { boxCapacity: updates.boxCapacity } : {}),
              ...(updates.brownBoxHeightInches !== undefined ? { brownBoxHeightInches: updates.brownBoxHeightInches } : {}),
              ...(updates.brownBoxDimension !== undefined ? { brownBoxDimension: updates.brownBoxDimension } : {})
          };

          if (nextProduct.boxType === 'NONE') {
              nextProduct.boxCapacity = null;
              nextProduct.boxSize = null;
              delete nextProduct.brownBoxHeightInches;
              delete nextProduct.brownBoxDimension;
          } else if (nextProduct.boxType === 'PRINTED') {
              delete nextProduct.brownBoxHeightInches;
              delete nextProduct.brownBoxDimension;
          }

          return nextProduct;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },

  updateProductBrownBoxSize: async (
      productId: string,
      brownBoxHeightInches: number,
      boxCapacity?: number | null,
      brownBoxDimension?: string
  ): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p: any) => {
          if (p.id !== productId) return p;
          const rawSize = (p.size || (p.name ? p.name.split(' ')[0] : '10x4.5'))
              .replace(/top open/gi, '')
              .replace(/side open/gi, '')
              .trim();
          const finalDim = brownBoxDimension || `${rawSize}x${brownBoxHeightInches} inches`;
          return {
              ...p,
              brownBoxHeightInches,
              brownBoxDimension: finalDim,
              ...(boxCapacity !== undefined ? { boxCapacity } : {})
          };
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },

  updateProductPrice: async (productId: string, newPrice: number): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p:any) => p.id === productId ? { ...p, price: newPrice } : p);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },
  updateProductMakingRate: async (productId: string, makingRate: number): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p:any) => p.id === productId ? { ...p, makingRate } : p);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },
  updateProductBoxType: async (productId: string, boxType: 'NONE' | 'BROWN' | 'PRINTED', boxCapacity?: number | null): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p:any) => {
          if (p.id !== productId) return p;
          const next: any = {
              ...p,
              boxType,
              boxCapacity: boxType === 'NONE' ? null : (boxCapacity !== undefined ? boxCapacity : p.boxCapacity)
          };
          if (boxType === 'NONE') {
              next.boxSize = null;
              delete next.brownBoxHeightInches;
              delete next.brownBoxDimension;
          }
          return next;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },
  bulkUpdateProductBoxType: async (productIds: string[], boxType: 'NONE' | 'BROWN' | 'PRINTED', boxCapacity?: number | null): Promise<number> => {
      const idSet = new Set(productIds);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      let count = 0;
      const updatedProducts = products.map((p:any) => {
          if (!idSet.has(p.id)) return p;
          count++;
          const next: any = {
              ...p,
              boxType,
              boxCapacity: boxType === 'NONE' ? null : (boxCapacity !== undefined ? boxCapacity : (p.boxCapacity || 250))
          };
          if (boxType === 'NONE') {
              next.boxSize = null;
              delete next.brownBoxHeightInches;
              delete next.brownBoxDimension;
          } else if (boxType === 'PRINTED') {
              delete next.brownBoxHeightInches;
              delete next.brownBoxDimension;
          }
          return next;
      });
      if (count > 0) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
      }
      return count;
  },
  bulkUpdateProductRates: async (updates: Array<{ id: string; price: number; makingRate: number }>): Promise<number> => {
      if (updates.length === 0) return 0;
      const updateMap = new Map(updates.map(u => [u.id, u]));
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      let count = 0;
      const updatedProducts = products.map((p: any) => {
          const patch = updateMap.get(p.id);
          if (!patch) return p;
          count++;
          return {
              ...p,
              price: patch.price,
              makingRate: patch.makingRate
          };
      });
      if (count > 0) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
      }
      return count;
  },

  updateProductStock: async (productId: string, factory: number, office: number, cut: number, wip: number, boxes: number): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updatedProducts = products.map((p:any) => p.id === productId ? { 
          ...p, 
          current_stock_factory: factory,
          current_stock_factory_inhouse: factory,
          current_stock_factory_outside: 0,
          current_stock_office: office,
          current_stock_cut: cut,
          current_stock_wip: wip,
          current_stock_boxes: boxes
      } : p);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
  },

  
  updateCustomer: async (id: string, name: string, phone: string): Promise<void> => {
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      const updated = customers.map((c:any) => c.id === id ? { ...c, name, phone } : c);
      await InventoryService._save(STORAGE_KEYS.CUSTOMERS, updated);
  },
  
  deleteCustomer: async (id: string): Promise<void> => {
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      const updated = customers.filter((c:any) => c.id !== id);
      await InventoryService._save(STORAGE_KEYS.CUSTOMERS, updated);
  },

  updateCustomerBalance: async (customerId: string, balance: number): Promise<void> => {
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      const updated = customers.map((c:any) => c.id === customerId ? { ...c, currentBalance: balance } : c);
      await InventoryService._save(STORAGE_KEYS.CUSTOMERS, updated, true);
  },

  updatePaperStock: async (stockId: string, reams: number): Promise<void> => {
      const stock = InventoryService._get(STORAGE_KEYS.PAPER_STOCK);
      const updated = stock.map((s:any) => s.id === stockId ? { ...s, reams: reams } : s);
      await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, updated, true);
  },

  
  getTransfers: async (): Promise<Transfer[]> => InventoryService._get(STORAGE_KEYS.TRANSFERS),
  getSales: async (): Promise<Sale[]> => InventoryService._get(STORAGE_KEYS.SALES),

  getPackingOrders: async (): Promise<PackingOrder[]> => InventoryService._get(STORAGE_KEYS.PACKING_ORDERS) || [],
  
  createPackingOrder: async (order: Omit<PackingOrder, 'id' | 'date' | 'status'>): Promise<void> => {
      const orders = await InventoryService.getPackingOrders();
      const newOrder: PackingOrder = {
          ...order,
          id: Date.now().toString(),
          date: new Date().toISOString(),
          status: 'PENDING'
      };
      await InventoryService._save(STORAGE_KEYS.PACKING_ORDERS, [newOrder, ...orders]);
  },
  
  
  sendSpecialToGumming: async (productId: string, qty: number, person: 'KAMRAN' | 'GOPU', ratePerThousand?: number, sourceType?: 'INHOUSE' | 'OUTSIDE' | 'LEGACY'): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const targetProduct = products.find((p: any) => p.id === productId);
      if (!targetProduct) return;

      const rate = ratePerThousand !== undefined ? ratePerThousand : (targetProduct.makingRate || 100);
      const totalCost = (qty / 1000) * rate;

      const updated = products.map((p: any) => {
          if (p.id === productId) {
              let rem = qty;

              if (sourceType === 'OUTSIDE') {
                  const deductStickerOut = Math.min(rem, p.current_stock_sticker_outside || 0);
                  p.current_stock_sticker_outside = Math.max(0, (p.current_stock_sticker_outside || 0) - deductStickerOut);
                  rem -= deductStickerOut;

                  const deductFactOut = Math.min(rem, p.current_stock_factory_outside || 0);
                  p.current_stock_factory_outside = Math.max(0, (p.current_stock_factory_outside || 0) - deductFactOut);
                  rem -= deductFactOut;

                  if (rem > 0) {
                      const deductStickerIn = Math.min(rem, p.current_stock_sticker_inhouse || 0);
                      p.current_stock_sticker_inhouse = Math.max(0, (p.current_stock_sticker_inhouse || 0) - deductStickerIn);
                      rem -= deductStickerIn;

                      const deductFactIn = Math.min(rem, p.current_stock_factory_inhouse || 0);
                      p.current_stock_factory_inhouse = Math.max(0, (p.current_stock_factory_inhouse || 0) - deductFactIn);
                      rem -= deductFactIn;
                  }
              } else {
                  // INHOUSE or default
                  const deductStickerIn = Math.min(rem, p.current_stock_sticker_inhouse || 0);
                  p.current_stock_sticker_inhouse = Math.max(0, (p.current_stock_sticker_inhouse || 0) - deductStickerIn);
                  rem -= deductStickerIn;

                  const deductFactIn = Math.min(rem, p.current_stock_factory_inhouse || 0);
                  p.current_stock_factory_inhouse = Math.max(0, (p.current_stock_factory_inhouse || 0) - deductFactIn);
                  rem -= deductFactIn;

                  if (rem > 0) {
                      const deductStickerOut = Math.min(rem, p.current_stock_sticker_outside || 0);
                      p.current_stock_sticker_outside = Math.max(0, (p.current_stock_sticker_outside || 0) - deductStickerOut);
                      rem -= deductStickerOut;

                      const deductFactOut = Math.min(rem, p.current_stock_factory_outside || 0);
                      p.current_stock_factory_outside = Math.max(0, (p.current_stock_factory_outside || 0) - deductFactOut);
                      rem -= deductFactOut;
                  }
              }

              // Always sync overall totals
              p.current_stock_sticker_received = Math.max(0, (p.current_stock_sticker_inhouse || 0) + (p.current_stock_sticker_outside || 0));
              p.current_stock_factory = Math.max(0, (p.current_stock_factory_inhouse || 0) + (p.current_stock_factory_outside || 0));

              // If legacy item didn't have inhouse/outside breakdown, deduct remaining directly
              if (rem > 0) {
                  const deductRec = Math.min(rem, p.current_stock_sticker_received || 0);
                  p.current_stock_sticker_received = Math.max(0, (p.current_stock_sticker_received || 0) - deductRec);
                  rem -= deductRec;
                  if (rem > 0) {
                      p.current_stock_factory = Math.max(0, (p.current_stock_factory || 0) - rem);
                  }
              }

              if (person === 'KAMRAN') {
                  p.current_stock_gumming_kamran = (p.current_stock_gumming_kamran || 0) + qty;
              } else {
                  p.current_stock_gumming_gopu = (p.current_stock_gumming_gopu || 0) + qty;
              }
              return { ...p };
          }
          return p;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updated);

      // Save Gumming Entry Record
      const entries: GummingEntry[] = InventoryService._get(STORAGE_KEYS.GUMMING_ENTRIES) || [];
      const newEntry: GummingEntry = {
          id: `GUM-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          date: new Date().toISOString(),
          person,
          productId,
          productName: targetProduct.name,
          size: targetProduct.size,
          quantity: qty,
          ratePerThousand: rate,
          totalCost: totalCost,
          makerType: sourceType === 'OUTSIDE' ? 'OUTSIDE' : 'INHOUSE'
      };
      await InventoryService._save(STORAGE_KEYS.GUMMING_ENTRIES, [newEntry, ...entries]);
  },

  getGummingEntries: async (): Promise<GummingEntry[]> => {
      return InventoryService._get(STORAGE_KEYS.GUMMING_ENTRIES) || [];
  },

  getGummingPayments: async (): Promise<GummingPayment[]> => {
      return InventoryService._get(STORAGE_KEYS.GUMMING_PAYMENTS) || [];
  },

  addGummingPayment: async (payment: Omit<GummingPayment, 'id'>): Promise<void> => {
      const payments: GummingPayment[] = InventoryService._get(STORAGE_KEYS.GUMMING_PAYMENTS) || [];
      const newPayment: GummingPayment = {
          id: `GPAY-${Date.now()}`,
          ...payment
      };
      await InventoryService._save(STORAGE_KEYS.GUMMING_PAYMENTS, [newPayment, ...payments]);
  },

  deleteGummingEntry: async (id: string): Promise<void> => {
      const entries: GummingEntry[] = InventoryService._get(STORAGE_KEYS.GUMMING_ENTRIES) || [];
      const entryToDelete = entries.find(e => e.id === id);
      if (entryToDelete) {
          const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          const updatedProducts = products.map((p: any) => {
              if (p.id === entryToDelete.productId) {
                  const qty = entryToDelete.quantity || 0;
                  if (entryToDelete.person === 'KAMRAN') {
                      p.current_stock_gumming_kamran = Math.max(0, (p.current_stock_gumming_kamran || 0) - qty);
                  } else {
                      p.current_stock_gumming_gopu = Math.max(0, (p.current_stock_gumming_gopu || 0) - qty);
                  }
                  if (entryToDelete.makerType === 'OUTSIDE') {
                      p.current_stock_sticker_outside = (p.current_stock_sticker_outside || 0) + qty;
                  } else {
                      p.current_stock_sticker_inhouse = (p.current_stock_sticker_inhouse || 0) + qty;
                  }
                  p.current_stock_sticker_received = (p.current_stock_sticker_inhouse || 0) + (p.current_stock_sticker_outside || 0);
                  return { ...p };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }
      await InventoryService._save(STORAGE_KEYS.GUMMING_ENTRIES, entries.filter(e => e.id !== id));
  },

  deleteGummingPayment: async (id: string): Promise<void> => {
      const payments: GummingPayment[] = InventoryService._get(STORAGE_KEYS.GUMMING_PAYMENTS) || [];
      await InventoryService._save(STORAGE_KEYS.GUMMING_PAYMENTS, payments.filter(p => p.id !== id));
  },

  // --- WINDOW ENVELOPES & PLASTIC FILM WORKFLOW ---
  getWindowEntries: async (): Promise<WindowEntry[]> => {
      return InventoryService._get(STORAGE_KEYS.WINDOW_ENTRIES) || [];
  },

  getWindowPayments: async (): Promise<WindowPayment[]> => {
      return InventoryService._get(STORAGE_KEYS.WINDOW_PAYMENTS) || [];
  },

  sendToWindowPlasticMan: async (productId: string, vendorName: string, quantity: number, ratePerThousand: number, notes?: string): Promise<void> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      const targetProduct = products.find(p => p.id === productId);
      if (!targetProduct) throw new Error("Product not found");

      const qty = Number(quantity);
      if (isNaN(qty) || qty <= 0) throw new Error("Invalid quantity. Must enter a positive number.");

      const availableCut = targetProduct.current_stock_window_cut || 0;
      if (availableCut <= 0) {
          throw new Error(`Cannot send to plastic man: No punched window cuts available for "${targetProduct.name}" (Current Available: 0 pcs).`);
      }

      if (qty > availableCut) {
          throw new Error(`Cannot send ${qty.toLocaleString()} pcs. Only ${availableCut.toLocaleString()} window punched cuts are available.`);
      }

      const updatedProducts = products.map(p => {
          if (p.id === productId) {
              const currentWinCut = p.current_stock_window_cut || 0;
              p.current_stock_window_cut = Math.max(0, currentWinCut - qty);
              p.current_stock_window_pasting = (p.current_stock_window_pasting || 0) + qty;
              return { ...p };
          }
          return p;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);

      const entries: WindowEntry[] = InventoryService._get(STORAGE_KEYS.WINDOW_ENTRIES) || [];
      const totalCost = (qty / 1000) * (ratePerThousand || 0);
      const newEntry: WindowEntry = {
          id: `WIN-SENT-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          date: new Date().toISOString(),
          vendorName: vendorName || 'Window Plastic Man',
          productId,
          productName: targetProduct.name,
          size: targetProduct.size,
          quantity: qty,
          ratePerThousand,
          totalCost,
          type: 'SENT_TO_PLASTIC_MAN',
          notes
      };
      await InventoryService._save(STORAGE_KEYS.WINDOW_ENTRIES, [newEntry, ...entries]);
  },

  receiveFromWindowPlasticMan: async (productId: string, vendorName: string, quantity: number, notes?: string): Promise<void> => {
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      const targetProduct = products.find(p => p.id === productId);
      if (!targetProduct) throw new Error("Product not found");

      const qty = Number(quantity);
      if (isNaN(qty) || qty <= 0) throw new Error("Invalid quantity. Must enter a positive number.");

      const availableWithPlastic = targetProduct.current_stock_window_pasting || 0;
      if (availableWithPlastic <= 0) {
          throw new Error(`Cannot receive: No window envelopes are currently with plastic man for "${targetProduct.name}" (Current Stock: 0 pcs). Cannot add to ready for making.`);
      }

      if (qty > availableWithPlastic) {
          throw new Error(`Cannot receive ${qty.toLocaleString()} pcs. Only ${availableWithPlastic.toLocaleString()} pcs are currently with plastic man.`);
      }

      const updatedProducts = products.map(p => {
          if (p.id === productId) {
              p.current_stock_window_pasting = Math.max(0, (p.current_stock_window_pasting || 0) - qty);
              // Transformed with plastic film applied -> Now ready for Making Station!
              p.current_stock_cut = (p.current_stock_cut || 0) + qty;
              return { ...p };
          }
          return p;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);

      const entries: WindowEntry[] = InventoryService._get(STORAGE_KEYS.WINDOW_ENTRIES) || [];
      const newEntry: WindowEntry = {
          id: `WIN-REC-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          date: new Date().toISOString(),
          vendorName: vendorName || 'Window Plastic Man',
          productId,
          productName: targetProduct.name,
          size: targetProduct.size,
          quantity: qty,
          type: 'RECEIVED_FROM_PLASTIC_MAN',
          notes
      };
      await InventoryService._save(STORAGE_KEYS.WINDOW_ENTRIES, [newEntry, ...entries]);
  },

  addWindowPayment: async (payment: Omit<WindowPayment, 'id'>): Promise<void> => {
      const payments: WindowPayment[] = InventoryService._get(STORAGE_KEYS.WINDOW_PAYMENTS) || [];
      const newPayment: WindowPayment = {
          id: `WPAY-${Date.now()}`,
          ...payment
      };
      await InventoryService._save(STORAGE_KEYS.WINDOW_PAYMENTS, [newPayment, ...payments]);
  },

  deleteWindowEntry: async (id: string): Promise<void> => {
      const entries: WindowEntry[] = InventoryService._get(STORAGE_KEYS.WINDOW_ENTRIES) || [];
      const entryToDelete = entries.find(e => e.id === id);
      if (entryToDelete) {
          const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
          const updated = products.map(p => {
              if (p.id === entryToDelete.productId) {
                  const q = entryToDelete.quantity;
                  if (entryToDelete.type === 'SENT_TO_PLASTIC_MAN') {
                      p.current_stock_window_cut = (p.current_stock_window_cut || 0) + q;
                      p.current_stock_window_pasting = Math.max(0, (p.current_stock_window_pasting || 0) - q);
                  } else {
                      p.current_stock_window_pasting = (p.current_stock_window_pasting || 0) + q;
                      p.current_stock_cut = Math.max(0, (p.current_stock_cut || 0) - q);
                  }
                  return { ...p };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updated);
      }
      await InventoryService._save(STORAGE_KEYS.WINDOW_ENTRIES, entries.filter(e => e.id !== id));
  },

  deleteWindowPayment: async (id: string): Promise<void> => {
      const payments: WindowPayment[] = InventoryService._get(STORAGE_KEYS.WINDOW_PAYMENTS) || [];
      await InventoryService._save(STORAGE_KEYS.WINDOW_PAYMENTS, payments.filter(p => p.id !== id));
  },

  updateWindowEntry: async (id: string, updates: { vendorName?: string; quantity?: number; ratePerThousand?: number; notes?: string; date?: string }): Promise<void> => {
      const entries: WindowEntry[] = InventoryService._get(STORAGE_KEYS.WINDOW_ENTRIES) || [];
      const idx = entries.findIndex(e => e.id === id);
      if (idx === -1) return;

      const oldEntry = entries[idx];
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      const targetProduct = products.find(p => p.id === oldEntry.productId);

      if (updates.quantity !== undefined && targetProduct) {
          const oldQty = oldEntry.quantity;
          const newQty = Number(updates.quantity);
          const delta = newQty - oldQty;

          if (delta !== 0) {
              if (oldEntry.type === 'SENT_TO_PLASTIC_MAN') {
                  const winCut = targetProduct.current_stock_window_cut || 0;
                  if (delta > 0 && delta > winCut) {
                      throw new Error(`Insufficient window cut stock! Available: ${winCut}`);
                  }
                  targetProduct.current_stock_window_cut = Math.max(0, (targetProduct.current_stock_window_cut || 0) - delta);
                  targetProduct.current_stock_window_pasting = Math.max(0, (targetProduct.current_stock_window_pasting || 0) + delta);
              } else {
                  targetProduct.current_stock_window_pasting = Math.max(0, (targetProduct.current_stock_window_pasting || 0) - delta);
                  targetProduct.current_stock_cut = Math.max(0, (targetProduct.current_stock_cut || 0) + delta);
              }
              await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          }
      }

      const effectiveQty = updates.quantity !== undefined ? Number(updates.quantity) : oldEntry.quantity;
      const effectiveRate = updates.ratePerThousand !== undefined ? Number(updates.ratePerThousand) : (oldEntry.ratePerThousand || 0);
      const newTotalCost = oldEntry.type === 'SENT_TO_PLASTIC_MAN' ? (effectiveQty / 1000) * effectiveRate : undefined;

      entries[idx] = {
          ...oldEntry,
          ...(updates.vendorName !== undefined ? { vendorName: updates.vendorName } : {}),
          ...(updates.quantity !== undefined ? { quantity: Number(updates.quantity) } : {}),
          ...(updates.ratePerThousand !== undefined ? { ratePerThousand: effectiveRate } : {}),
          ...(newTotalCost !== undefined ? { totalCost: newTotalCost } : {}),
          ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
          ...(updates.date !== undefined ? { date: updates.date } : {})
      };

      await InventoryService._save(STORAGE_KEYS.WINDOW_ENTRIES, entries);
  },

  updateWindowPayment: async (id: string, updates: Partial<WindowPayment>): Promise<void> => {
      const payments: WindowPayment[] = InventoryService._get(STORAGE_KEYS.WINDOW_PAYMENTS) || [];
      const idx = payments.findIndex(p => p.id === id);
      if (idx === -1) return;

      payments[idx] = {
          ...payments[idx],
          ...updates
      };
      await InventoryService._save(STORAGE_KEYS.WINDOW_PAYMENTS, payments);
  },
  updatePackingOrderPackedStatus: async (orderId: string, itemUpdates: {productId: string, packedPieces: number}[]): Promise<void> => {
      const orders = await InventoryService.getPackingOrders();
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      
      const updatedOrders = orders.map(o => {
          if (o.id === orderId) {
              const updatedItems = o.items.map(item => {
                  const update = itemUpdates.find(u => u.productId === item.productId);
                  if (update) {
                      return { ...item, packedPieces: update.packedPieces };
                  }
                  return item;
              });
              return { ...o, items: updatedItems, status: 'PACKED' as const };
          }
          return o;
      });
      
      const updatedProducts = products.map((p:any) => {
          const update = itemUpdates.find(u => u.productId === p.id);
          if (update && update.packedPieces) {
              return { ...p, current_stock_office: Math.max(0, (p.current_stock_office || 0) - update.packedPieces) };
          }
          return p;
      });

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.PACKING_ORDERS, updatedOrders);
      
      const targetOrder = orders.find(o => o.id === orderId);
      if (targetOrder && targetOrder.linkedSaleId) {
          // Just update the sale status to DELIVERED, do not re-deduct stock!
          const sales = InventoryService._get(STORAGE_KEYS.SALES);
          const saleIndex = sales.findIndex((s:any) => s.id === targetOrder.linkedSaleId);
          if (saleIndex !== -1) {
              sales[saleIndex].dispatchStatus = 'DELIVERED';
              await InventoryService._save(STORAGE_KEYS.SALES, sales);
          }
      }
  },
  deletePackingOrder: async (orderId: string): Promise<void> => {
      const orders: PackingOrder[] = await InventoryService.getPackingOrders();
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      // If order was PACKED, restore the packedPieces back to office stock!
      if (order.status === 'PACKED') {
          const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          const updatedProducts = products.map((p: any) => {
              const item = order.items.find(i => i.productId === p.id);
              if (item && item.packedPieces) {
                  return { ...p, current_stock_office: (p.current_stock_office || 0) + item.packedPieces };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }

      const filtered = orders.filter(o => o.id !== orderId);
      await InventoryService._save(STORAGE_KEYS.PACKING_ORDERS, filtered);
  },
  updatePackingOrder: async (orderId: string, updates: Partial<PackingOrder>): Promise<void> => {
      const orders: PackingOrder[] = await InventoryService.getPackingOrders();
      const idx = orders.findIndex(o => o.id === orderId);
      if (idx === -1) return;

      const oldOrder = orders[idx];
      // If packed, reconcile office stock delta if items changed
      if (oldOrder.status === 'PACKED' && updates.items) {
          const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          const updatedProducts = products.map((p: any) => {
              const oldItem = oldOrder.items.find(i => i.productId === p.id);
              const newItem = updates.items!.find(i => i.productId === p.id);
              const oldQty = oldItem ? (oldItem.packedPieces !== undefined ? oldItem.packedPieces : oldItem.requestedQty) : 0;
              const newQty = newItem ? (newItem.packedPieces !== undefined ? newItem.packedPieces : newItem.requestedQty) : 0;
              const delta = newQty - oldQty;
              if (delta !== 0) {
                  return { ...p, current_stock_office: Math.max(0, (p.current_stock_office || 0) - delta) };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }

      orders[idx] = { ...orders[idx], ...updates };
      await InventoryService._save(STORAGE_KEYS.PACKING_ORDERS, orders);
  },

  getCustomers: async (): Promise<Customer[]> => InventoryService._get(STORAGE_KEYS.CUSTOMERS),
  getLedger: async (customerId: string): Promise<LedgerEntry[]> => InventoryService._get(STORAGE_KEYS.LEDGER).filter((e:any) => e.customerId === customerId),
  getTodayPayment: async (customerId: string): Promise<LedgerEntry | null> => { 
      const allEntries = InventoryService._get(STORAGE_KEYS.LEDGER);
      const today = new Date().toLocaleDateString();
      return allEntries.find((e:any) => e.customerId === customerId && e.type === 'PAYMENT' && new Date(e.date).toLocaleDateString() === today) || null;
  },
  directReceiveFactory: async (productId: string, quantity: number): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p:any) => p.id === productId ? { ...p, current_stock_factory: p.current_stock_factory + quantity, current_stock_factory_outside: (p.current_stock_factory_outside || 0) + quantity } : p);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updated);
  },
  createTransfer: async (items: TransferItem[], vanDetails?: { vanNumber?: string; driverName?: string; driverPhone?: string; vanFare?: number; farePaid?: boolean; notes?: string }): Promise<void> => { 
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const transfers = InventoryService._get(STORAGE_KEYS.TRANSFERS);
      
      const updatedProducts = products.map((p:any) => {
        const matchingItems = items.filter(i => i.productId === p.id);
        if (matchingItems.length > 0) {
            let totalQty = 0;
            let deductionInhouse = 0;
            let deductionOutside = 0;
            matchingItems.forEach(item => {
                totalQty += item.quantity;
                if (item.sourceType === 'INHOUSE') deductionInhouse += item.quantity;
                if (item.sourceType === 'OUTSIDE') deductionOutside += item.quantity;
            });
            
            const effectiveCurrentFactory = Math.max(
                p.current_stock_factory || 0,
                (p.current_stock_factory_inhouse || 0) + (p.current_stock_factory_outside || 0)
            );

            if (effectiveCurrentFactory < totalQty) {
                throw new Error(`Insufficient Factory Stock for "${p.name}". Available: ${effectiveCurrentFactory}, Trying to send: ${totalQty}`);
            }
            
            const newFactory = Math.max(0, effectiveCurrentFactory - totalQty);

            // Reconcile inhouse and outside breakdowns
            let remOutside = p.current_stock_factory_outside || 0;
            let remInhouse = p.current_stock_factory_inhouse || 0;

            if (deductionOutside > 0) {
                const deductOut = Math.min(remOutside, deductionOutside);
                remOutside -= deductOut;
            }
            if (deductionInhouse > 0) {
                const deductIn = Math.min(remInhouse, deductionInhouse);
                remInhouse -= deductIn;
            }

            // Cap the breakdown to new total factory stock
            if (remOutside + remInhouse > newFactory) {
                if (remOutside >= newFactory) {
                    remOutside = newFactory;
                    remInhouse = 0;
                } else {
                    remInhouse = Math.max(0, newFactory - remOutside);
                }
            } else if (remOutside + remInhouse < newFactory) {
                remInhouse = newFactory - remOutside;
            }

            // If sticker stock exists, also adjust sticker received stock
            let newStickerReceived = p.current_stock_sticker_received;
            if (newStickerReceived !== undefined) {
                newStickerReceived = Math.max(0, (p.current_stock_sticker_received || 0) - totalQty);
            }
            
            return { 
                ...p, 
                current_stock_factory: newFactory,
                current_stock_factory_inhouse: remInhouse,
                current_stock_factory_outside: remOutside,
                ...(newStickerReceived !== undefined ? { current_stock_sticker_received: newStickerReceived } : {})
            };
        }
        return p;
      });
      
      const now = new Date().toISOString();
      const newTransfer: Transfer = { 
          id: Date.now().toString(), 
          source: 'Factory', 
          destination: 'Office', 
          status: TransferStatus.IN_TRANSIT, 
          date: now, 
          dispatchedAt: now,
          vanNumber: vanDetails?.vanNumber || 'Van 1',
          driverName: vanDetails?.driverName || '',
          driverPhone: vanDetails?.driverPhone || '',
          vanFare: vanDetails?.vanFare || 0,
          farePaid: vanDetails?.farePaid !== undefined ? vanDetails.farePaid : true,
          notes: vanDetails?.notes || '',
          items 
      };
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.TRANSFERS, [newTransfer, ...transfers]);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },
  updateTransferVanDetails: async (transferId: string, details: Partial<Transfer>): Promise<void> => {
      const transfers: Transfer[] = InventoryService._get(STORAGE_KEYS.TRANSFERS);
      const idx = transfers.findIndex(t => t.id === transferId);
      if (idx === -1) return;
      transfers[idx] = { ...transfers[idx], ...details };
      await InventoryService._save(STORAGE_KEYS.TRANSFERS, transfers);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },
  deleteTransfer: async (transferId: string): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const transfers: Transfer[] = InventoryService._get(STORAGE_KEYS.TRANSFERS);
      const transfer = transfers.find(t => t.id === transferId);
      if (!transfer) return;

      if (transfer.status === TransferStatus.IN_TRANSIT) {
          const updatedProducts = products.map((p: any) => {
              const item = transfer.items.find(i => i.productId === p.id);
              if (item) {
                  const newFactory = (p.current_stock_factory || 0) + item.quantity;
                  const isOut = item.sourceType === 'OUTSIDE';
                  return {
                      ...p,
                      current_stock_factory: newFactory,
                      current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (isOut ? 0 : item.quantity),
                      current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOut ? item.quantity : 0)
                  };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }
      const filtered = transfers.filter(t => t.id !== transferId);
      await InventoryService._save(STORAGE_KEYS.TRANSFERS, filtered);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },
  updateTransfer: async (transferId: string, updatedItems: TransferItem[]): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const transfers: Transfer[] = InventoryService._get(STORAGE_KEYS.TRANSFERS);
      const idx = transfers.findIndex(t => t.id === transferId);
      if (idx === -1) return;

      const oldTransfer = transfers[idx];
      if (oldTransfer.status === TransferStatus.IN_TRANSIT) {
          const updatedProducts = products.map((p: any) => {
              const oldItem = oldTransfer.items.find(i => i.productId === p.id);
              const newItem = updatedItems.find(i => i.productId === p.id);
              const oldQty = oldItem ? oldItem.quantity : 0;
              const newQty = newItem ? newItem.quantity : 0;
              const delta = newQty - oldQty;
              if (delta !== 0) {
                  const newFactory = Math.max(0, (p.current_stock_factory || 0) - delta);
                  let remOutside = p.current_stock_factory_outside || 0;
                  let remInhouse = p.current_stock_factory_inhouse || 0;
                  if (remOutside + remInhouse > newFactory) {
                      if (remOutside >= newFactory) {
                          remOutside = newFactory;
                          remInhouse = 0;
                      } else {
                          remInhouse = Math.max(0, newFactory - remOutside);
                      }
                  } else if (remOutside + remInhouse < newFactory) {
                      remInhouse = newFactory - remOutside;
                  }
                  return {
                      ...p,
                      current_stock_factory: newFactory,
                      current_stock_factory_inhouse: remInhouse,
                      current_stock_factory_outside: remOutside
                  };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }
      transfers[idx].items = updatedItems;
      await InventoryService._save(STORAGE_KEYS.TRANSFERS, transfers);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },
  receiveTransfer: async (transferId: string, receivedItems?: TransferItem[]): Promise<void> => { 
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const transfers = InventoryService._get(STORAGE_KEYS.TRANSFERS);
      const idx = transfers.findIndex((t:any) => t.id === transferId);
      if (idx === -1) return;
      
      const manifestItems = transfers[idx].items;
      const finalReceivedItems = receivedItems || manifestItems;
      
      const updatedProducts = products.map((p:any) => {
        const receivedItem = finalReceivedItems.find((i:any) => i.productId === p.id);
        if (receivedItem) {
            p.current_stock_office = (p.current_stock_office || 0) + receivedItem.quantity;
            const originalItem = manifestItems.find((i:any) => i.productId === p.id);
            const originalQty = originalItem ? originalItem.quantity : 0;
            const diff = receivedItem.quantity - originalQty; 
            if (diff !== 0) {
                 p.current_stock_factory = Math.max(0, (p.current_stock_factory || 0) - diff); 
            }
        }
        return p;
      });

      if (receivedItems) {
          receivedItems.forEach((recItem:any) => {
              if (!manifestItems.find((m:any) => m.productId === recItem.productId)) {
                  const prod = updatedProducts.find((p:any) => p.id === recItem.productId);
                  if (prod) {
                      prod.current_stock_factory = Math.max(0, (prod.current_stock_factory || 0) - recItem.quantity);
                  }
              }
          });
      }

      transfers[idx].status = TransferStatus.RECEIVED;
      const receivedTime = new Date().toISOString();
      transfers[idx].receivedAt = receivedTime;
      const dispatchTime = transfers[idx].dispatchedAt ? new Date(transfers[idx].dispatchedAt).getTime() : new Date(transfers[idx].date).getTime();
      const diffMinutes = Math.max(1, Math.round((new Date(receivedTime).getTime() - dispatchTime) / (1000 * 60)));
      transfers[idx].transitDurationMinutes = diffMinutes;
      if (receivedItems) transfers[idx].items = receivedItems;
      
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.TRANSFERS, transfers);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },
  createSale: async (customerName: string, items: SaleItem[], customerId?: string, isCredit: boolean = false, externalReference?: string, totalOverride?: number, transportReceipt?: string, dispatchStatus: 'DELIVERED' | 'PENDING' = 'DELIVERED', paymentModeOverride?: string, sourceLocation: 'OFFICE' | 'FACTORY' = 'OFFICE', extraDetails?: Partial<Sale>): Promise<Sale> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const sales = InventoryService._get(STORAGE_KEYS.SALES);
      
      let updatedProducts = products;
      if (dispatchStatus === 'DELIVERED') {
          updatedProducts = products.map((p:any) => {
            const item = items.find(i => i.productId === p.id);
            if (item) {
                if (sourceLocation === 'FACTORY') {
                    return { ...p, current_stock_factory: (p.current_stock_factory || 0) - item.quantity };
                }
                return { ...p, current_stock_office: (p.current_stock_office || 0) - item.quantity };
            }
            return p;
          });
      }
      const calculatedTotal = items.reduce((sum, i) => sum + (i.quantity/1000)*i.unitPrice, 0);
      const finalTotal = totalOverride !== undefined ? totalOverride : calculatedTotal;
      const initialPaid = extraDetails?.amountPaid !== undefined 
          ? extraDetails.amountPaid 
          : (extraDetails?.paymentStatus === 'PENDING' ? 0 : (isCredit ? 0 : finalTotal));
      const initialMode = (paymentModeOverride as any) || (isCredit ? 'CREDIT' : externalReference ? 'WHOLESALE' : 'CASH');

      const initialPayments: any[] = [];
      if (initialPaid > 0 && initialMode === 'CASH') {
          initialPayments.push({
              id: `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              date: new Date().toISOString(),
              amount: initialPaid,
              mode: 'CASH',
              notes: 'Initial Sale Payment'
          });
      }

      const isCreditSale = Boolean(customerId) && (isCredit || initialMode === 'CREDIT');
      const collectionRun = InventoryService._get(STORAGE_KEYS.COLLECTION_CONFIG);
      const isPersonOutNow = Boolean(collectionRun?.isPersonOut);
      const takenWhileOut = extraDetails?.takenWhileOut !== undefined 
          ? Boolean(extraDetails.takenWhileOut) 
          : (isCreditSale ? isPersonOutNow : false);
      const collectionCycle = extraDetails?.collectionCycle || (takenWhileOut ? 'NEXT_DAY' : 'TODAY');

      const newSale: Sale = {
          dispatchStatus,
          id: Date.now().toString(), 
          customerName, 
          customerId, 
          totalAmount: finalTotal, 
          paymentMode: initialMode, 
          externalReference, 
          transportReceiptImage: transportReceipt,
          sourceLocation,
          date: new Date().toISOString(), 
          items,
          subtotal: calculatedTotal,
          paymentStatus: extraDetails?.paymentStatus || (initialPaid >= finalTotal ? 'PAID' : (initialPaid > 0 ? 'PARTIAL' : 'PENDING')),
          amountPaid: initialPaid,
          balanceDue: extraDetails?.balanceDue !== undefined ? extraDetails.balanceDue : Math.max(0, finalTotal - initialPaid),
          paymentHistory: initialPayments,
          takenWhileOut,
          collectionCycle,
          ...(extraDetails || {})
      };
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.SALES, [newSale, ...sales]);
      if (isCredit && customerId) {
          const ledgerDesc = takenWhileOut 
              ? `Sale #${newSale.id.slice(-4)} (Taken While Person Out)`
              : `Sale #${newSale.id.slice(-4)}`;
          await InventoryService.recordLedgerEntry(customerId, 'SALE', newSale.totalAmount, ledgerDesc, newSale.id, collectionCycle, takenWhileOut);
      }
      
      // Packing Order creation logic:
      // Normal memos NEVER create a packing order (handed at counter)
      // Detailed bills ONLY create packing order if packStatus === 'PACK_NOW' (Pay now, or Pay Later with Pack Now selected)
      // Pack Later detailed bills wait until payment is received or user clicks Move to Packing Order
      const shouldCreatePackingOrder = (() => {
          if (extraDetails?.billType === 'NORMAL') return false;
          if (extraDetails?.billType === 'DETAILED') {
              return extraDetails?.packStatus === 'PACK_NOW';
          }
          if (paymentModeOverride === 'WHOLESALE' || externalReference) {
              return dispatchStatus === 'PENDING';
          }
          return dispatchStatus === 'PENDING';
      })();

      if (shouldCreatePackingOrder) {
          const packingItems = items.map(i => ({
              productId: i.productId,
              productName: i.productName,
              requestedQty: i.quantity,
              requestedUnit: 'PCS' as const,
          }));
          const pOrderType = paymentModeOverride === 'WHOLESALE' || externalReference ? 'WHOLESALE' : 'CASH';
          await InventoryService.createPackingOrder({
              customerName: customerName,
              transportName: extraDetails?.busName || (pOrderType === 'WHOLESALE' ? 'TBD' : (extraDetails?.transportMode === 'BUS' ? 'Bus Transport' : extraDetails?.transportMode === 'TRANSPORT' ? 'Transport' : 'Hand Delivery')),
              marking: externalReference || (extraDetails?.customerLocation ? extraDetails.customerLocation : '-'),
              orderType: pOrderType,
              items: packingItems,
              linkedSaleId: newSale.id
          });
          newSale.movedToPackingOrder = true;
      }
      return newSale;
  },

  moveSaleToPackingOrder: async (saleId: string, paymentAmount?: number, paymentMode?: 'CASH' | 'UPI'): Promise<void> => {
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES);
      const saleIdx = sales.findIndex(s => s.id === saleId);
      if (saleIdx === -1) throw new Error("Sale not found");

      const sale = sales[saleIdx];
      const nowPaid = (paymentAmount !== undefined && paymentAmount > 0) ? paymentAmount : 0;
      const updatedAmountPaid = (sale.amountPaid || 0) + nowPaid;
      const balanceDue = Math.max(0, sale.totalAmount - updatedAmountPaid);
      const paymentStatus = balanceDue === 0 ? 'PAID' : (updatedAmountPaid > 0 ? 'PARTIAL' : (sale.paymentStatus || 'PENDING'));

      sale.amountPaid = updatedAmountPaid;
      sale.balanceDue = balanceDue;
      sale.paymentStatus = paymentStatus;
      if (paymentMode) {
          sale.paymentMode = paymentMode;
      }
      sale.packStatus = 'PACK_NOW';
      sale.dispatchStatus = 'PENDING';
      sale.movedToPackingOrder = true;

      if (nowPaid > 0 && paymentMode) {
          const payRec = {
              id: `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              date: new Date().toISOString(),
              amount: nowPaid,
              mode: paymentMode,
              notes: balanceDue === 0 ? 'Payment in Full' : 'Partial Payment'
          };
          sale.paymentHistory = [...(sale.paymentHistory || []), payRec];
      }

      // Create packing order
      const packingItems = sale.items.map(i => ({
          productId: i.productId,
          productName: i.productName,
          requestedQty: i.quantity,
          requestedUnit: 'PCS' as const,
      }));
      await InventoryService.createPackingOrder({
          customerName: sale.customerName,
          transportName: sale.busName || (sale.transportMode === 'BUS' ? 'Bus Transport' : sale.transportMode === 'TRANSPORT' ? 'Transport' : 'Hand Delivery'),
          marking: sale.customerLocation || '-',
          orderType: 'CASH',
          items: packingItems,
          linkedSaleId: sale.id
      });

      sales[saleIdx] = sale;
      await InventoryService._save(STORAGE_KEYS.SALES, sales);
  },

  updateSalePayment: async (saleId: string, paymentAmount: number, paymentMode: 'CASH' | 'UPI'): Promise<void> => {
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES);
      const saleIdx = sales.findIndex(s => s.id === saleId);
      if (saleIdx === -1) throw new Error("Sale not found");

      const sale = sales[saleIdx];
      const nowPaid = (paymentAmount !== undefined && paymentAmount > 0) ? paymentAmount : 0;
      const updatedAmountPaid = (sale.amountPaid || 0) + nowPaid;
      const balanceDue = Math.max(0, sale.totalAmount - updatedAmountPaid);
      const paymentStatus = balanceDue === 0 ? 'PAID' : (updatedAmountPaid > 0 ? 'PARTIAL' : 'PENDING');

      sale.amountPaid = updatedAmountPaid;
      sale.balanceDue = balanceDue;
      sale.paymentStatus = paymentStatus;
      if (paymentMode) {
          sale.paymentMode = paymentMode;
      }

      if (nowPaid > 0 && paymentMode) {
          const payRec = {
              id: `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              date: new Date().toISOString(),
              amount: nowPaid,
              mode: paymentMode,
              notes: balanceDue === 0 ? 'Payment in Full' : 'Partial Payment'
          };
          sale.paymentHistory = [...(sale.paymentHistory || []), payRec];
      }

      sales[saleIdx] = sale;
      await InventoryService._save(STORAGE_KEYS.SALES, sales);
  },
  deleteSale: async (saleId: string): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES);
      const sale = sales.find(s => s.id === saleId);
      if (!sale) return;

      // 1. Restore product stock if DELIVERED
      if (sale.dispatchStatus === 'DELIVERED') {
          const updatedProducts = products.map((p: any) => {
              const item = sale.items.find(i => i.productId === p.id);
              if (item) {
                  if (sale.sourceLocation === 'FACTORY') {
                      return { ...p, current_stock_factory: (p.current_stock_factory || 0) + item.quantity };
                  }
                  return { ...p, current_stock_office: (p.current_stock_office || 0) + item.quantity };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }

      // 2. Remove any linked packing order
      const packingOrders = InventoryService._get(STORAGE_KEYS.PACKING_ORDERS) || [];
      const remainingPacking = packingOrders.filter((po: any) => po.linkedSaleId !== saleId);
      if (remainingPacking.length !== packingOrders.length) {
          await InventoryService._save(STORAGE_KEYS.PACKING_ORDERS, remainingPacking);
      }

      // 3. If credit sale, reverse ledger entry and customer balance
      if (sale.customerId) {
          const ledger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER);
          const filteredLedger = ledger.filter(e => !(e.customerId === sale.customerId && (e.referenceId === saleId || e.description?.includes(saleId.slice(-4)))));
          await InventoryService._save(STORAGE_KEYS.LEDGER, filteredLedger);
          await InventoryService.recalculateCustomerLedger(sale.customerId);
      }

      // 4. Remove sale
      const filteredSales = sales.filter(s => s.id !== saleId);
      await InventoryService._save(STORAGE_KEYS.SALES, filteredSales);
  },
  updateSale: async (updatedSale: Sale): Promise<void> => {
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES);
      const idx = sales.findIndex((s: any) => s.id === updatedSale.id);
      if (idx === -1) return;

      const oldSale = sales[idx];

      // Reconcile stock if DELIVERED
      if (oldSale.dispatchStatus === 'DELIVERED') {
          const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          const updatedProducts = products.map((p: any) => {
              const oldItem = oldSale.items.find(i => i.productId === p.id);
              const newItem = updatedSale.items.find(i => i.productId === p.id);
              const oldQty = oldItem ? oldItem.quantity : 0;
              const newQty = newItem ? newItem.quantity : 0;
              const delta = newQty - oldQty;
              if (delta !== 0) {
                  return {
                      ...p,
                      current_stock_office: Math.max(0, (p.current_stock_office || 0) - delta)
                  };
              }
              return p;
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      }

      // If credit sale, update ledger entry
      if (updatedSale.customerId) {
          const ledger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER);
          const entryIdx = ledger.findIndex(e => e.customerId === updatedSale.customerId && (e.referenceId === updatedSale.id || e.description?.includes(updatedSale.id.slice(-4))));
          if (entryIdx !== -1) {
              ledger[entryIdx].amount = updatedSale.totalAmount;
              ledger[entryIdx].description = `Sale (Updated) - Invoice #${updatedSale.id.slice(-6).toUpperCase()}`;
              await InventoryService._save(STORAGE_KEYS.LEDGER, ledger);
              await InventoryService.recalculateCustomerLedger(updatedSale.customerId);
          }
      }

      sales[idx] = updatedSale;
      await InventoryService._save(STORAGE_KEYS.SALES, sales);
  },
  dispatchPendingSale: async (saleId: string): Promise<void> => {
      const sales = InventoryService._get(STORAGE_KEYS.SALES);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      
      const saleIndex = sales.findIndex((s:any) => s.id === saleId);
      if (saleIndex === -1) return;
      
      const sale = sales[saleIndex];
      if (sale.dispatchStatus !== 'PENDING') return;

      const updatedProducts = products.map((p:any) => {
          const item = sale.items.find((i:any) => i.productId === p.id);
          if (item) {
              if (sale.sourceLocation === 'FACTORY') {
                  return { ...p, current_stock_factory: p.current_stock_factory - item.quantity };
              }
              return { ...p, current_stock_office: p.current_stock_office - item.quantity };
          }
          return p;
      });

      sales[saleIndex] = { ...sale, dispatchStatus: 'DELIVERED' };

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      await InventoryService._save(STORAGE_KEYS.SALES, sales);
  },
  recordLedgerEntry: async (
      customerId: string, 
      type: 'SALE' | 'PAYMENT', 
      amount: number, 
      description: string, 
      referenceId?: string,
      collectionCycle?: 'TODAY' | 'NEXT_DAY',
      takenWhileOut?: boolean
  ) => { 
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      const ledger = InventoryService._get(STORAGE_KEYS.LEDGER);
      const idx = customers.findIndex((c:any) => c.id === customerId);
      if (idx !== -1) {
          customers[idx].currentBalance += type === 'SALE' ? amount : -amount;
          const entry: LedgerEntry = { 
              id: `LED-${Date.now()}`, 
              customerId, 
              date: new Date().toISOString(), 
              type, 
              amount, 
              balanceAfter: customers[idx].currentBalance, 
              description, 
              referenceId,
              collectionCycle,
              takenWhileOut
          };
          await InventoryService._save(STORAGE_KEYS.CUSTOMERS, customers);
          await InventoryService._save(STORAGE_KEYS.LEDGER, [entry, ...ledger]);
      }
  },
  recalculateCustomerLedger: async (customerId: string) => {
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      const allLedger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER);

      const customerEntries = allLedger
          .filter(e => e.customerId === customerId)
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      let runningBalance = 0;
      customerEntries.forEach(entry => {
          if (entry.type === 'SALE') {
              runningBalance += entry.amount;
          } else {
              runningBalance -= entry.amount;
          }
          entry.balanceAfter = runningBalance;
      });

      const custIdx = customers.findIndex(c => c.id === customerId);
      if (custIdx !== -1) {
          customers[custIdx].currentBalance = runningBalance;
          await InventoryService._save(STORAGE_KEYS.CUSTOMERS, customers);
      }

      const otherEntries = allLedger.filter(e => e.customerId !== customerId);
      await InventoryService._save(STORAGE_KEYS.LEDGER, [...customerEntries.reverse(), ...otherEntries]);
  },
  updatePayment: async (entryId: string, newAmount: number, customerId: string) => { 
      const ledger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER);
      const entryIndex = ledger.findIndex(e => e.id === entryId);
      if (entryIndex === -1) return;

      ledger[entryIndex].amount = newAmount;
      await InventoryService._save(STORAGE_KEYS.LEDGER, ledger);
      await InventoryService.recalculateCustomerLedger(customerId);
  },
  deleteLedgerEntry: async (entryId: string): Promise<void> => {
      const ledger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER);
      const entry = ledger.find(e => e.id === entryId);
      if (!entry) return;

      const customerId = entry.customerId;
      const filteredLedger = ledger.filter(e => e.id !== entryId);
      await InventoryService._save(STORAGE_KEYS.LEDGER, filteredLedger);
      await InventoryService.recalculateCustomerLedger(customerId);
  },
  addCustomer: async (name: string, phone: string) => { 
      const customers = InventoryService._get(STORAGE_KEYS.CUSTOMERS);
      customers.push({ id: `CUST-${Date.now()}`, name, phone, currentBalance: 0 });
      await InventoryService._save(STORAGE_KEYS.CUSTOMERS, customers);
  },
  addExpense: async (description: string, amount: number) => { 
      const expenses = InventoryService._get(STORAGE_KEYS.EXPENSES);
      expenses.push({ id: `EXP-${Date.now()}`, description, amount, date: new Date().toISOString() });
      await InventoryService._save(STORAGE_KEYS.EXPENSES, expenses);
  },
  getExpenses: async (): Promise<Expense[]> => InventoryService._get(STORAGE_KEYS.EXPENSES),
  deleteExpense: async (expenseId: string): Promise<void> => {
      const expenses = InventoryService._get(STORAGE_KEYS.EXPENSES);
      const filtered = expenses.filter((e: any) => e.id !== expenseId);
      await InventoryService._save(STORAGE_KEYS.EXPENSES, filtered);
  },
  updateExpense: async (expenseId: string, description: string, amount: number): Promise<void> => {
      const expenses = InventoryService._get(STORAGE_KEYS.EXPENSES);
      const updated = expenses.map((e: any) => e.id === expenseId ? { ...e, description, amount } : e);
      await InventoryService._save(STORAGE_KEYS.EXPENSES, updated);
  },
  deleteProduct: async (productId: string): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const filtered = products.filter((p: any) => p.id !== productId);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, filtered);
  },
  updateProduct: async (productId: string, updates: Partial<Product>): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p: any) => {
          if (p.id !== productId) return p;
          const next: any = { ...p, ...updates };
          if (next.boxType === 'NONE') {
              next.boxCapacity = null;
              next.boxSize = null;
              delete next.brownBoxHeightInches;
              delete next.brownBoxDimension;
          }
          return next;
      });
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updated, true);
  },
  addPaperStockDirect: async (colour: string, size: string, gsm: number | string, reams: number, unit?: string): Promise<void> => {
      const stock: PaperStock[] = await InventoryService.getPaperStock();
      const existingIdx = stock.findIndex(s => 
          (s.colour || '').toLowerCase() === (colour || '').toLowerCase() && 
          (s.size || '').toLowerCase() === (size || '').toLowerCase() && 
          String(s.gsm) === String(gsm)
      );
      if (existingIdx >= 0) {
          stock[existingIdx].reams += reams;
      } else {
          stock.push({
              id: `PS-${Date.now()}`,
              colour,
              size,
              gsm: String(gsm),
              reams,
              unit: unit || "1"
          });
      }
      await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
  },
  getCollectionRun: async (): Promise<CollectionRunState> => {
      const data = InventoryService._get(STORAGE_KEYS.COLLECTION_CONFIG);
      if (data && typeof data === 'object' && ('isPersonOut' in data || 'leftAt' in data)) {
          return {
              isPersonOut: Boolean(data.isPersonOut),
              leftAt: data.leftAt || null,
              returnedAt: data.returnedAt || null,
              frozenBalances: data.frozenBalances || {}
          };
      }
      return { ...DEFAULT_COLLECTION_RUN };
  },
  startCollectionRun: async (): Promise<CollectionRunState> => {
      const customers = await InventoryService.getCustomers();
      const frozenBalances: Record<string, number> = {};
      customers.forEach(c => {
          frozenBalances[c.id] = Number(c.currentBalance || 0);
      });
      const newState: CollectionRunState = {
          isPersonOut: true,
          leftAt: new Date().toISOString(),
          returnedAt: null,
          frozenBalances
      };
      await InventoryService._save(STORAGE_KEYS.COLLECTION_CONFIG, newState);
      if (syncChannel) {
          syncChannel.postMessage({ type: 'STORAGE_UPDATE' });
      }
      window.dispatchEvent(new Event('storage-update'));
      return newState;
  },
  markPersonReturned: async (): Promise<CollectionRunState> => {
      const current = await InventoryService.getCollectionRun();
      const newState: CollectionRunState = {
          ...current,
          isPersonOut: false,
          returnedAt: new Date().toISOString()
      };
      await InventoryService._save(STORAGE_KEYS.COLLECTION_CONFIG, newState);
      if (syncChannel) {
          syncChannel.postMessage({ type: 'STORAGE_UPDATE' });
      }
      window.dispatchEvent(new Event('storage-update'));
      return newState;
  },
  resetCollectionRun: async (): Promise<CollectionRunState> => {
      const newState: CollectionRunState = { ...DEFAULT_COLLECTION_RUN };
      await InventoryService._save(STORAGE_KEYS.COLLECTION_CONFIG, newState);
      if (syncChannel) {
          syncChannel.postMessage({ type: 'STORAGE_UPDATE' });
      }
      window.dispatchEvent(new Event('storage-update'));
      return newState;
  },
  getCustomerCollectionInfo: async (customerId: string) => {
      const customers = await InventoryService.getCustomers();
      const cust = customers.find(c => c.id === customerId);
      if (!cust) {
          return { 
              customer: null,
              amountToCollect: 0, 
              takenMeanwhile: 0, 
              totalBalance: 0, 
              hasTakenMeanwhile: false, 
              frozenBalance: 0,
              isPersonOut: false,
              leftAt: null,
              isPaidForThisRun: false
          };
      }

      const run = await InventoryService.getCollectionRun();
      const allLedger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER) || [];

      // If person has left (collection run active or recorded)
      if (run.leftAt) {
          const leftTimestamp = new Date(run.leftAt).getTime();
          const frozenBalance = run.frozenBalances[customerId] !== undefined 
              ? run.frozenBalances[customerId] 
              : cust.currentBalance;

          // Payments made since person left
          const paymentsSinceLeft = allLedger
              .filter(e => e.customerId === customerId && e.type === 'PAYMENT' && new Date(e.date).getTime() >= leftTimestamp)
              .reduce((sum, e) => sum + e.amount, 0);

          // Sales made since person left
          const salesSinceLeft = allLedger
              .filter(e => e.customerId === customerId && e.type === 'SALE' && new Date(e.date).getTime() >= leftTimestamp)
              .reduce((sum, e) => sum + e.amount, 0);

          const amountToCollect = Math.max(0, frozenBalance - paymentsSinceLeft);
          const takenMeanwhile = salesSinceLeft;

          return {
              customer: cust,
              amountToCollect,
              takenMeanwhile,
              totalBalance: cust.currentBalance,
              hasTakenMeanwhile: takenMeanwhile > 0,
              frozenBalance,
              isPersonOut: run.isPersonOut,
              leftAt: run.leftAt,
              isPaidForThisRun: paymentsSinceLeft >= frozenBalance && frozenBalance > 0
          };
      } else {
          // Person hasn't left yet: collection bill is current balance
          return {
              customer: cust,
              amountToCollect: Math.max(0, cust.currentBalance),
              takenMeanwhile: 0,
              totalBalance: cust.currentBalance,
              hasTakenMeanwhile: false,
              frozenBalance: cust.currentBalance,
              isPersonOut: false,
              leftAt: null,
              isPaidForThisRun: false
          };
      }
  },
  getDailyCustomerSales: async (customerId: string) => { 
      const today = new Date().toLocaleDateString();
      const sales = InventoryService._get(STORAGE_KEYS.SALES) || [];
      const ledger: LedgerEntry[] = InventoryService._get(STORAGE_KEYS.LEDGER) || [];
      const customers: Customer[] = InventoryService._get(STORAGE_KEYS.CUSTOMERS) || [];
      const customer = customers.find(c => c.id === customerId);
      if (!customer) return null;

      const collectionRun = await InventoryService.getCollectionRun();

      // Sort customer ledger chronologically ascending
      const customerLedger = ledger
          .filter((l: any) => l.customerId === customerId)
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Payments made today
      const todayPayments = customerLedger.filter(
          (l: any) => l.type === 'PAYMENT' && new Date(l.date).toLocaleDateString() === today
      );
      const paidToday = todayPayments.reduce((sum, p) => sum + p.amount, 0);

      // Payments prior to today (yesterday or earlier)
      const pastPayments = customerLedger.filter(
          (l: any) => l.type === 'PAYMENT' && new Date(l.date).toLocaleDateString() !== today
      );
      const lastPastPayment = pastPayments.length > 0 ? pastPayments[pastPayments.length - 1] : null;
      const lastTodayPayment = todayPayments.length > 0 ? todayPayments[todayPayments.length - 1] : null;

      // Cycle Start:
      // A billing cycle encompasses purchases taken today, PLUS purchases taken yesterday AFTER yesterday's payment.
      // Older purchases (e.g. from 11 September, 16 September, or yesterday before payment) belong strictly to Previous Due.
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);

      let cycleStartTime = startOfToday.getTime();
      if (lastPastPayment) {
          const pastPayTime = new Date(lastPastPayment.date).getTime();
          if (pastPayTime >= startOfYesterday.getTime()) {
              // Paid yesterday: items taken after yesterday's payment roll into today's collection bill
              cycleStartTime = pastPayTime;
          } else {
              // Paid earlier (or no payment yesterday): bill lists strictly today's purchases, older is Previous Due
              cycleStartTime = startOfToday.getTime();
          }
      } else {
          // No past payments: only today's purchases listed in today's bill
          cycleStartTime = startOfToday.getTime();
      }

      // Cycle End: if payment was made today, cutoff is today's payment time; otherwise current moment / future
      const cycleEndTime = lastTodayPayment ? new Date(lastTodayPayment.date).getTime() : Date.now() + 86400000;

      // Sales in this collection cycle (period after previous payment up to current run)
      const cycleSales = sales.filter((s: any) => {
          if (s.customerId !== customerId) return false;
          const sTime = new Date(s.date).getTime();
          return sTime > cycleStartTime && sTime <= cycleEndTime;
      }).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Only include the current cycle's sales in the itemized bill table
      const effectiveSales = cycleSales;

      let todayPurchasesTotal = 0;
      const items: any[] = [];
      effectiveSales.forEach((sale: any) => {
          todayPurchasesTotal += sale.totalAmount;
          const saleDate = new Date(sale.date);
          const isToday = saleDate.toLocaleDateString() === today;
          const timeStr = saleDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const displayTime = isToday 
              ? timeStr 
              : `${saleDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${timeStr}`;

          sale.items.forEach((item: any) => { 
              items.push({ 
                  ...item, 
                  saleTime: displayTime, 
                  saleId: sale.id,
                  rawDate: sale.date
              }); 
          });
      });

      // Previous Due:
      // All prior outstanding amounts (including carryover from yesterday or earlier bills like 11 Sept/16 Sept)
      // Formula: (Current balance + amount paid today) - this cycle's purchases.
      // This strictly balances: previousDue + todayPurchasesTotal = amount due before today's payment!
      const previousDue = Math.max(0, customer.currentBalance + paidToday - todayPurchasesTotal);

      // Check for any sales made AFTER today's payment (e.g., late evening sales queuing for tomorrow's run)
      let postPaymentSalesTotal = 0;
      if (lastTodayPayment) {
          const postSales = sales.filter((s: any) => {
              if (s.customerId !== customerId) return false;
              return new Date(s.date).getTime() > new Date(lastTodayPayment.date).getTime();
          });
          postPaymentSalesTotal = postSales.reduce((sum: number, s: any) => sum + s.totalAmount, 0);
      }

      // Total bill for this collection cycle
      const cycleTotalBill = previousDue + todayPurchasesTotal;

      if (effectiveSales.length === 0 && customer.currentBalance === 0 && paidToday === 0) {
          return null;
      }

      return { 
          items, 
          total: todayPurchasesTotal, 
          todayPurchasesTotal,
          previousDue,
          paidToday,
          cycleTotalBill,
          totalBalance: customer.currentBalance,
          postPaymentSalesTotal,
          amountToCollect: Math.max(0, customer.currentBalance),
          date: today,
          cycleStartTimeStr: lastPastPayment ? new Date(lastPastPayment.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Account Start',
          hasPaidToday: paidToday > 0,
          isFullySettledToday: paidToday > 0 && customer.currentBalance <= 0,
          // Backwards compatibility fields
          preDepartureItems: items,
          meanwhileItems: [],
          preDepartureTotal: todayPurchasesTotal,
          meanwhileTotal: 0,
          takenMeanwhile: 0,
          hasTakenMeanwhile: false
      };
  },
  getAllDailyRetailBills: async () => {
      const customers = await InventoryService.getCustomers();
      const bills = [];
      for (const c of customers) {
          if (c.currentBalance > 0) {
              const bill = await InventoryService.getDailyCustomerSales(c.id);
              if (bill) bills.push({ customer: c, bill });
          }
      }
      return bills;
  },
  getDailyCashTransactions: async (dateStr?: string) => { 
      const today = dateStr ? new Date(dateStr).toLocaleDateString() : new Date().toLocaleDateString();
      const sales = InventoryService._get(STORAGE_KEYS.SALES) || [];
      const ledger = InventoryService._get(STORAGE_KEYS.LEDGER) || [];
      const expenses = InventoryService._get(STORAGE_KEYS.EXPENSES) || [];
      const customers: Customer[] = InventoryService._get(STORAGE_KEYS.CUSTOMERS) || [];
      const customerMap = new Map<string, string>();
      customers.forEach(c => customerMap.set(c.id, c.name));

      const transactions: any[] = [];

      sales.forEach((s: any) => {
          const custName = s.customerName || (s.customerId ? customerMap.get(s.customerId) : '') || 'Counter Customer';
          if (s.paymentHistory && s.paymentHistory.length > 0) {
              s.paymentHistory.forEach((p: any) => {
                  if (p.mode === 'CASH' && new Date(p.date).toLocaleDateString() === today) {
                      transactions.push({
                          time: p.date,
                          customerName: custName,
                          description: `Cash Sale #${s.id.slice(-4)} (${custName})`,
                          reference: `Sale #${s.id.slice(-4)}`,
                          type: 'CASH SALE',
                          amount: p.amount
                      });
                  }
              });
          } else {
              // Backward compatibility for existing/legacy sales without paymentHistory
              if (s.paymentMode === 'CASH' && new Date(s.date).toLocaleDateString() === today) {
                  // Only add what was actually paid in cash, never the unpaid balance!
                  const cashReceived = s.amountPaid !== undefined 
                      ? s.amountPaid 
                      : (s.paymentStatus === 'PENDING' ? 0 : s.totalAmount);
                  if (cashReceived > 0) {
                      transactions.push({
                          time: s.date,
                          customerName: custName,
                          description: `Cash Sale #${s.id.slice(-4)} (${custName})`,
                          reference: `Sale #${s.id.slice(-4)}`,
                          type: 'CASH SALE',
                          amount: cashReceived
                      });
                  }
              }
          }
      });

      ledger.filter((l:any) => l.type === 'PAYMENT' && new Date(l.date).toLocaleDateString() === today).forEach((l:any) => {
          const custName = customerMap.get(l.customerId) || l.customerName || 'Retail Customer';
          const cleanDesc = l.description && !l.description.includes(custName)
              ? `${custName} - ${l.description}`
              : (l.description || `Payment from ${custName}`);
          transactions.push({ 
              time: l.date, 
              customerName: custName,
              description: cleanDesc, 
              reference: l.referenceId || 'Collection',
              type: 'PAYMENT RECEIVED', 
              amount: l.amount 
          });
      });

      const buyerPayments: BuyerPaymentRecord[] = InventoryService._get(STORAGE_KEYS.BUYER_PAYMENTS) || [];
      buyerPayments.filter((bp: BuyerPaymentRecord) =>
          bp.mode === 'CASH' &&
          bp.addToCashbook !== false &&
          new Date(bp.date).toLocaleDateString() === today
      ).forEach((bp: BuyerPaymentRecord) => {
          const nonBillAmount = (bp.allocations || [])
              .filter(a => a.targetType !== 'BILL')
              .reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
          if (nonBillAmount > 0) {
              transactions.push({
                  time: bp.date,
                  customerName: bp.buyerName,
                  description: `${bp.buyerName} - Opening / Account Payment${bp.notes ? ` (${bp.notes})` : ''}`,
                  reference: bp.referenceNo || 'Buyer Due Receipt',
                  type: 'PAYMENT RECEIVED',
                  amount: nonBillAmount
              });
          }
      });

      expenses.filter((e:any) => new Date(e.date).toLocaleDateString() === today).forEach((e:any) => {
          transactions.push({ 
              time: e.date, 
              customerName: 'Expense',
              description: e.description, 
              reference: 'Expense',
              type: 'EXPENSE', 
              amount: -e.amount 
          });
      });

      return transactions.sort((a,b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  },
  getStaff: async (): Promise<Staff[]> => InventoryService._get(STORAGE_KEYS.STAFF),
  addStaff: async (staff: Staff) => { const list = InventoryService._get(STORAGE_KEYS.STAFF); await InventoryService._save(STORAGE_KEYS.STAFF, [...list, staff]); },
  
  
  updateStaffFull: async (staff: Staff): Promise<void> => {
      const list = InventoryService._get(STORAGE_KEYS.STAFF);
      const updated = list.map((s:any) => s.id === staff.id ? staff : s);
      await InventoryService._save(STORAGE_KEYS.STAFF, updated);
  },
  updateStaff: async (staffId: string, name: string, type: string, rate: number): Promise<void> => {
      const list = InventoryService._get(STORAGE_KEYS.STAFF);
      const updated = list.map((s:any) => s.id === staffId ? { ...s, name, type, pieceRate: rate, fixedSalary: rate } : s);
      await InventoryService._save(STORAGE_KEYS.STAFF, updated);
  },
  
  deleteStaff: async (staffId: string): Promise<void> => {
      const list = InventoryService._get(STORAGE_KEYS.STAFF);
      const updated = list.filter((s:any) => s.id !== staffId);
      await InventoryService._save(STORAGE_KEYS.STAFF, updated);
  },

  getProductionLog: async (): Promise<ProductionEntry[]> => InventoryService._get(STORAGE_KEYS.PRODUCTION),

  getBackupData: (): string => {
      const data: Record<string, any> = {};
      Object.values(STORAGE_KEYS).forEach(key => {
          if (key === STORAGE_KEYS.CLOUD_CONFIG) return;
          const val = localStorage.getItem(key);
          if (val) {
              try {
                  data[key] = JSON.parse(val);
              } catch (e) { console.error(e); }
          }
      });
      return JSON.stringify(data, null, 2);
  },

  restoreBackupData: async (jsonString: string): Promise<boolean> => {
      try {
          const data = JSON.parse(jsonString);
          let success = false;
          for (const key of Object.values(STORAGE_KEYS)) {
              if (data[key]) {
                  await InventoryService._save(key, data[key]);
                  success = true;
              }
          }
          return success;
      } catch (e) {
          console.error(e);
          return false;
      }
  },

  reset: async (): Promise<void> => {
       Object.values(STORAGE_KEYS).forEach(key => {
           if (key !== STORAGE_KEYS.CLOUD_CONFIG) localStorage.removeItem(key);
       });
  },

  getCuttingRecipes: async (): Promise<CuttingRecipe[]> => {
    const raw = InventoryService._get(STORAGE_KEYS.CUTTING_RECIPES);
    if (!raw || !Array.isArray(raw) || raw.length === 0) {
      return INITIAL_CUTTING_RECIPES;
    }
    return raw;
  },
  saveCuttingRecipe: async (recipe: CuttingRecipe): Promise<void> => {
    const existing = await InventoryService.getCuttingRecipes();
    const idx = existing.findIndex(r => r.id === recipe.id);
    let updated: CuttingRecipe[];
    if (idx !== -1) {
      updated = [...existing];
      updated[idx] = recipe;
    } else {
      updated = [recipe, ...existing];
    }
    await InventoryService._save(STORAGE_KEYS.CUTTING_RECIPES, updated);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage-update'));
    }
  },
  deleteCuttingRecipe: async (recipeId: string): Promise<void> => {
    const existing = await InventoryService.getCuttingRecipes();
    const filtered = existing.filter(r => r.id !== recipeId);
    await InventoryService._save(STORAGE_KEYS.CUTTING_RECIPES, filtered);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage-update'));
    }
  },
  importCuttingRecipes: async (recipesToImport: CuttingRecipe[]): Promise<number> => {
    const existing = await InventoryService.getCuttingRecipes();
    const map = new Map<string, CuttingRecipe>();
    existing.forEach(r => map.set(r.id, r));
    let count = 0;
    recipesToImport.forEach(r => {
      if (r && r.paperSize && Array.isArray(r.outputs) && r.outputs.length > 0) {
        const id = r.id || `RCP-IMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        map.set(id, { ...r, id });
        count++;
      }
    });
    await InventoryService._save(STORAGE_KEYS.CUTTING_RECIPES, Array.from(map.values()));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage-update'));
    }
    return count;
  },
  getCuttingOrders: async (): Promise<CuttingOrder[]> => {
    return InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
  },
  addCuttingOrder: async (items: CuttingOrder[]) => {
      const orders = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS) || [];
      const recipes = await InventoryService.getCuttingRecipes();
      let recipesModified = false;

      const processedItems: CuttingOrder[] = items.map(i => {
          const reams = i.paperReams || ((i.paperQuantity || 0) / 500) || 1;
          const sheets = i.paperQuantity || (reams * 500);
          const parts = (i.paperType || '').trim().split(/\s+/);
          const paperSize = i.paperSize || parts[0] || '';
          const paperColour = i.paperColour || parts[1] || '';
          const paperGsm = i.paperGsm || parts.slice(2).join(' ') || '';

          const enrichedOutputs = (i.outputs || []).map(out => {
              const ups = out.ups || (sheets > 0 ? Number(((out.plannedQuantity || 0) / sheets).toFixed(2)) : 1);
              const perReamYield = out.perReamYield || Math.round(ups * 500);
              const size = out.size || (out.productName ? out.productName.split(' ')[0] : '');
              return { ...out, size, ups, perReamYield };
          });

          if (paperSize && enrichedOutputs.length > 0) {
              const signature = enrichedOutputs
                  .map(o => `${o.size}:${o.ups}`)
                  .sort()
                  .join('|');
              const existingMatch = recipes.find(r => {
                  if ((r.paperSize || '').toLowerCase() !== paperSize.toLowerCase()) return false;
                  const rSig = (r.outputs || []).map(o => `${o.size}:${o.ups}`).sort().join('|');
                  return rSig === signature;
              });
              if (existingMatch) {
                  existingMatch.timesUsed = (existingMatch.timesUsed || 1) + 1;
                  if (i.paperUnit) existingMatch.paperUnit = i.paperUnit;
                  recipesModified = true;
              } else {
                  const newLearned: CuttingRecipe = {
                      id: `RCP-AUTO-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      paperSize,
                      paperColour: paperColour || 'Any',
                      paperGsm: paperGsm || 'Any',
                      paperUnit: i.paperUnit || '1',
                      outputs: enrichedOutputs.map(o => ({
                          size: o.size || '10x4.5',
                          ups: o.ups || 1,
                          perReamYield: o.perReamYield || Math.round((o.ups || 1) * 500),
                          productId: o.productId,
                          productName: o.productName,
                          isWindow: o.isWindow,
                          outputType: o.outputType
                      })),
                      source: 'HISTORICAL_ORDER',
                      timesUsed: 1,
                      dateAdded: new Date().toISOString(),
                      notes: `Auto-learned from Cutting Order #${i.id}`
                  };
                  recipes.unshift(newLearned);
                  recipesModified = true;
              }
          }

          return {
              ...i,
              paperSize,
              paperColour,
              paperGsm,
              outputs: enrichedOutputs,
              boxStatus: (i.boxStatus || 'PENDING') as BoxStatus
          };
      });

      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, [...processedItems, ...orders]);
      if (recipesModified) {
          await InventoryService._save(STORAGE_KEYS.CUTTING_RECIPES, recipes);
      }
  },

  deleteCuttingOrder: async (orderId: string): Promise<void> => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find((o: any) => o.id === orderId);
      if (!order) return;

      // 1. REFUND PAPER STOCK:
      const paperStock: PaperStock[] = await InventoryService.getPaperStock();
      const reamsToRefund = order.paperReams !== undefined && order.paperReams > 0 
          ? order.paperReams 
          : (order.paperQuantity || 0) / 500;
      
      if (reamsToRefund > 0) {
          let stockIdx = -1;
          if (order.paperId) {
              stockIdx = paperStock.findIndex(s => s.id === order.paperId);
          }
          if (stockIdx === -1 && order.paperType) {
              const cleanType = order.paperType.toLowerCase().replace(/\s+/g, ' ').trim();
              stockIdx = paperStock.findIndex(s => {
                  const sType = `${s.size} ${s.colour} ${s.gsm}`.toLowerCase().replace(/\s+/g, ' ').trim();
                  return sType === cleanType || 
                         (cleanType.includes((s.size || '').toLowerCase()) && cleanType.includes((s.colour || '').toLowerCase()));
              });
          }
          if (stockIdx !== -1) {
              paperStock[stockIdx].reams = Number(((paperStock[stockIdx].reams || 0) + reamsToRefund).toFixed(2));
          } else if (order.paperType) {
              const parts = order.paperType.trim().split(/\s+/);
              paperStock.push({
                  id: order.paperId || `PS-${Date.now()}`,
                  size: parts[0] || '18x23',
                  colour: parts[1] || 'Kraft',
                  gsm: parts.slice(2).join(' ') || '70',
                  reams: Number(reamsToRefund.toFixed(2)),
                  unit: order.paperUnit || '1'
              });
          }
          await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, paperStock);

          // Also log to Paper Purchases as a refund entry so intake history reflects the return:
          const purchases = InventoryService._get(STORAGE_KEYS.PAPER_PURCHASES) || [];
          const paperIdToUse = order.paperId || (stockIdx !== -1 ? paperStock[stockIdx].id : `PS-${Date.now()}`);
          const pParts = (order.paperType || '18x23 Kraft 70').trim().split(/\s+/);
          const refundPurchaseRecord: PaperPurchase = {
              id: `PUR-REFUND-${Date.now()}`,
              date: new Date().toISOString(),
              paperId: paperIdToUse,
              supplier: `Cutting Order Cancellation (Order #${order.id.slice(-6)})`,
              size: pParts[0] || '18x23',
              colour: pParts[1] || 'Kraft',
              gsm: pParts.slice(2).join(' ') || '70',
              reams: Number(reamsToRefund.toFixed(2)),
              unit: order.paperUnit || '1',
              costPerReam: 0,
              totalCost: 0,
              notes: `Refunded ${reamsToRefund} Reams from cancelled Cutting Order #${order.id}`
          };
          await InventoryService._save(STORAGE_KEYS.PAPER_PURCHASES, [refundPurchaseRecord, ...purchases]);
      }

      // 2. If any output or order had completed cuts, revert cut stock (including Window, Sticker, and Standard):
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      let productsModified = false;
      const outputsToRevert = order.outputs && order.outputs.length > 0
          ? order.outputs.map(o => ({
              productId: o.productId,
              productName: o.productName,
              completedQty: o.completedQuantity || 0,
              isWindow: o.isWindow || Boolean(o.productName && o.productName.toLowerCase().includes('window')),
              isSpecial: o.outputType === 'SPECIAL' || Boolean(o.productName && o.productName.toLowerCase().includes('sticker'))
          }))
          : (order.productId && (order.completedQuantity || 0) > 0 ? [{
              productId: order.productId,
              productName: order.productName,
              completedQty: order.completedQuantity || 0,
              isWindow: Boolean(order.productName && order.productName.toLowerCase().includes('window')),
              isSpecial: order.orderType === 'SPECIAL' || Boolean(order.productName && order.productName.toLowerCase().includes('sticker'))
          }] : []);

      outputsToRevert.forEach(out => {
          if (out.completedQty > 0) {
              let prod = products.find((p: any) => p.id === out.productId);
              if (!prod && out.productName) {
                  prod = products.find((p: any) => p.name?.toLowerCase().trim() === out.productName?.toLowerCase().trim());
              }
              if (prod) {
                  const isWin = out.isWindow || prod.isWindow || prod.category === 'Window Envelope' || (prod.name && prod.name.toLowerCase().includes('window'));
                  if (isWin) {
                      const completed = out.completedQty;
                      const winCut = prod.current_stock_window_cut || 0;
                      if (winCut >= completed) {
                          prod.current_stock_window_cut = winCut - completed;
                      } else {
                          prod.current_stock_window_cut = 0;
                          const rem = completed - winCut;
                          const pasting = prod.current_stock_window_pasting || 0;
                          if (pasting >= rem) {
                              prod.current_stock_window_pasting = pasting - rem;
                          } else {
                              prod.current_stock_window_pasting = 0;
                              const remCut = rem - pasting;
                              prod.current_stock_cut = Math.max(0, (prod.current_stock_cut || 0) - remCut);
                          }
                      }
                  } else {
                      prod.current_stock_cut = Math.max(0, (prod.current_stock_cut || 0) - out.completedQty);
                  }
                  productsModified = true;
              }
          }
      });

      if (productsModified) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
      }

      // 3. Clean up any ProductionEntry logs associated with this cutting order / batch
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];
      const filteredProdLogs = production.filter(p => {
          if (p.type === 'CUTTING') {
              if (p.notes && p.notes.includes(order.id)) return false;
              // If logged around order timestamp matching products
              const matchedOut = outputsToRevert.find(o => o.productId === p.productId || (o.productName && o.productName === p.productName));
              const orderDateStr = order.dateCreated || order.date || '';
              if (matchedOut && orderDateStr && Math.abs(new Date(p.date).getTime() - new Date(orderDateStr).getTime()) < 60000) {
                  return false;
              }
          }
          return true;
      });
      if (filteredProdLogs.length !== production.length) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, filteredProdLogs);
      }

      const filtered = orders.filter((o: any) => o.id !== orderId);
      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, filtered);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },

  updateCuttingOrder: async (updatedOrder: CuttingOrder): Promise<void> => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const idx = orders.findIndex((o: any) => o.id === updatedOrder.id);
      if (idx === -1) return;

      const oldOrder = orders[idx];
      const oldReams = oldOrder.paperReams !== undefined ? oldOrder.paperReams : (oldOrder.paperQuantity || 0) / 500;
      const newReams = updatedOrder.paperReams !== undefined ? updatedOrder.paperReams : (updatedOrder.paperQuantity || 0) / 500;
      const reamsDiff = newReams - oldReams;

      // Adjust paper stock by reamsDiff
      if (reamsDiff !== 0) {
          const paperStock: PaperStock[] = await InventoryService.getPaperStock();
          let stockIdx = -1;
          const targetPaperId = updatedOrder.paperId || oldOrder.paperId;
          if (targetPaperId) {
              stockIdx = paperStock.findIndex(s => s.id === targetPaperId);
          }
          if (stockIdx === -1 && (updatedOrder.paperType || oldOrder.paperType)) {
              const pType = (updatedOrder.paperType || oldOrder.paperType || '').toLowerCase().replace(/\s+/g, ' ').trim();
              stockIdx = paperStock.findIndex(s => {
                  const sType = `${s.size} ${s.colour} ${s.gsm}`.toLowerCase().replace(/\s+/g, ' ').trim();
                  return sType === pType || (pType.includes((s.size || '').toLowerCase()) && pType.includes((s.colour || '').toLowerCase()));
              });
          }
          if (stockIdx !== -1) {
              paperStock[stockIdx].reams = Number(Math.max(0, (paperStock[stockIdx].reams || 0) - reamsDiff).toFixed(2));
              await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, paperStock);
          } else if (reamsDiff < 0) {
              // Paper refunded but not found, restore it to paper inventory
              const refundReams = Math.abs(reamsDiff);
              const parts = (updatedOrder.paperType || oldOrder.paperType || '18x23 Kraft 70').trim().split(/\s+/);
              paperStock.push({
                  id: targetPaperId || `PS-${Date.now()}`,
                  size: parts[0] || '18x23',
                  colour: parts[1] || 'Kraft',
                  gsm: parts.slice(2).join(' ') || '70',
                  reams: Number(refundReams.toFixed(2)),
                  unit: updatedOrder.paperUnit || oldOrder.paperUnit || '1'
              });
              await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, paperStock);
          }

          if (reamsDiff < 0) {
              const refundReams = Math.abs(reamsDiff);
              const purchases = InventoryService._get(STORAGE_KEYS.PAPER_PURCHASES) || [];
              const parts = (updatedOrder.paperType || oldOrder.paperType || '18x23 Kraft 70').trim().split(/\s+/);
              const refundEntry: PaperPurchase = {
                  id: `PUR-REFUND-${Date.now()}`,
                  date: new Date().toISOString(),
                  paperId: targetPaperId || (stockIdx !== -1 ? paperStock[stockIdx].id : `PS-${Date.now()}`),
                  supplier: `Cutting Order Edit Refund (Order #${updatedOrder.id.slice(-6)})`,
                  size: parts[0] || '18x23',
                  colour: parts[1] || 'Kraft',
                  gsm: parts.slice(2).join(' ') || '70',
                  reams: Number(refundReams.toFixed(2)),
                  unit: updatedOrder.paperUnit || oldOrder.paperUnit || '1',
                  costPerReam: 0,
                  totalCost: 0,
                  notes: `Refunded ${refundReams} Reams from edited Cutting Order #${updatedOrder.id}`
              };
              await InventoryService._save(STORAGE_KEYS.PAPER_PURCHASES, [refundEntry, ...purchases]);
          }
      }

      // Sync any differences in completedQuantity directly to product's current_stock_cut
      if (oldOrder.outputs && updatedOrder.outputs) {
          const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
          const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
          const cutter = staffList.find(s => s.id === (updatedOrder.assignedTo || oldOrder.assignedTo)) || { name: 'Cutter' };
          let productsModified = false;
          const newProdEntries: ProductionEntry[] = [];

          const resolveProduct = (output?: { productId?: string; productName?: string; size?: string; isWindow?: boolean; outputType?: string }): Product | undefined => {
              if (!output) return undefined;
              if (output.productId) {
                  const byId = products.find(p => p.id === output.productId);
                  if (byId) return byId;
              }
              if (output.productName) {
                  const nameClean = output.productName.toLowerCase().trim();
                  const byExactName = products.find(p => p.name && p.name.toLowerCase().trim() === nameClean);
                  if (byExactName) return byExactName;

                  const byFuzzy = products.find(p => {
                      if (!p.name) return false;
                      const pClean = p.name.toLowerCase().replace(/[\(\)-]/g, ' ').replace(/\s+/g, ' ');
                      const outClean = nameClean.replace(/[\(\)-]/g, ' ').replace(/\s+/g, ' ');
                      return pClean.includes(outClean) || outClean.includes(pClean);
                  });
                  if (byFuzzy) return byFuzzy;
              }
              if (output.size) {
                  const sizeMatches = products.filter(p => p.size === output.size || p.name?.toLowerCase().startsWith(output.size.toLowerCase()));
                  if (sizeMatches.length === 1) return sizeMatches[0];
                  if (output.outputType === 'SPECIAL') {
                      const stickerMatch = sizeMatches.find(p => p.category === 'Sticker' || p.isSpecialProduct);
                      if (stickerMatch) return stickerMatch;
                  }
                  if (output.isWindow) {
                      const winMatch = sizeMatches.find(p => p.isWindow || p.name?.toLowerCase().includes('window'));
                      if (winMatch) return winMatch;
                  }
                  if (sizeMatches.length > 0) return sizeMatches[0];
              }
              return undefined;
          };

          // Check for any removed outputs (outputs in oldOrder but not in updatedOrder)
          if (oldOrder.outputs.length > updatedOrder.outputs.length) {
              const removedOldOutputs = oldOrder.outputs.slice(updatedOrder.outputs.length);
              for (const removedOut of removedOldOutputs) {
                  const oldCompleted = removedOut.completedQuantity !== undefined 
                      ? removedOut.completedQuantity 
                      : (oldOrder.status === 'COMPLETED' ? (removedOut.plannedQuantity || 0) : 0);
                  if (oldCompleted > 0) {
                      const oldP = resolveProduct(removedOut);
                      if (oldP) {
                          if (removedOut.isWindow) {
                              oldP.current_stock_window_cut = Math.max(0, (oldP.current_stock_window_cut || 0) - oldCompleted);
                          } else {
                              oldP.current_stock_cut = Math.max(0, (oldP.current_stock_cut || 0) - oldCompleted);
                          }
                          productsModified = true;
                          newProdEntries.push({
                              id: `CUT-ADJ-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                              date: new Date().toISOString(),
                              staffId: oldOrder.assignedTo || 'ST-CUT-1',
                              staffName: cutter.name || 'Cutter',
                              productId: oldP.id,
                              productName: oldP.name,
                              quantity: -oldCompleted,
                              type: 'CUTTING',
                              isSpecial: removedOut.outputType === 'SPECIAL' || oldP.isSpecialProduct,
                              notes: `Removed size from Cutting Order #${oldOrder.id}: deducted ${oldCompleted} from Cut Stock`
                          });
                      }
                  }
              }
          }

          // Reconcile by comparing old outputs with new outputs
          updatedOrder.outputs.forEach((newOut, idx) => {
              const oldOut = oldOrder.outputs ? oldOrder.outputs[idx] : undefined;
              const oldCompleted = oldOut 
                  ? (oldOut.completedQuantity !== undefined ? oldOut.completedQuantity : (oldOrder.status === 'COMPLETED' ? (oldOut.plannedQuantity || 0) : 0))
                  : 0;
              
              let newCompleted = newOut.completedQuantity !== undefined 
                  ? newOut.completedQuantity 
                  : (updatedOrder.status === 'COMPLETED' ? newOut.plannedQuantity : 0);

              // Auto-cap completed quantity if planned quantity is reduced below completed
              if (newOut.plannedQuantity !== undefined && newCompleted > newOut.plannedQuantity) {
                  newCompleted = newOut.plannedQuantity;
                  newOut.completedQuantity = newCompleted;
              }

              if (!oldOut) {
                  // Newly added size/output to the cutting order
                  if (newCompleted > 0) {
                      const p = resolveProduct(newOut);
                      if (p) {
                          if (newOut.isWindow) {
                              p.current_stock_window_cut = (p.current_stock_window_cut || 0) + newCompleted;
                          } else {
                              p.current_stock_cut = (p.current_stock_cut || 0) + newCompleted;
                          }
                          productsModified = true;
                          newProdEntries.push({
                              id: `CUT-ADJ-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                              date: new Date().toISOString(),
                              staffId: updatedOrder.assignedTo || 'ST-CUT-1',
                              staffName: cutter.name || 'Cutter',
                              productId: p.id,
                              productName: p.name,
                              quantity: newCompleted,
                              type: 'CUTTING',
                              isSpecial: newOut.outputType === 'SPECIAL' || p.isSpecialProduct,
                              notes: `Added size to Cutting Order #${updatedOrder.id}: added ${newCompleted} to Cut Stock`
                          });
                      }
                  }
              } else if (oldOut.productId !== newOut.productId) {
                  // Mapping changed on this output: refund old product cut stock, apply completed to new product
                  if (oldCompleted > 0) {
                      const oldP = resolveProduct(oldOut);
                      if (oldP) {
                          if (oldOut.isWindow) {
                              oldP.current_stock_window_cut = Math.max(0, (oldP.current_stock_window_cut || 0) - oldCompleted);
                          } else {
                              oldP.current_stock_cut = Math.max(0, (oldP.current_stock_cut || 0) - oldCompleted);
                          }
                          productsModified = true;
                      }
                  }
                  if (newCompleted > 0) {
                      const newP = resolveProduct(newOut);
                      if (newP) {
                          if (newOut.isWindow) {
                              newP.current_stock_window_cut = (newP.current_stock_window_cut || 0) + newCompleted;
                          } else {
                              newP.current_stock_cut = (newP.current_stock_cut || 0) + newCompleted;
                          }
                          productsModified = true;
                      }
                  }
              } else {
                  // Same product mapping, adjust for diff in completed quantity
                  const diff = newCompleted - oldCompleted;
                  if (diff !== 0) {
                      const p = resolveProduct(newOut);
                      if (p) {
                          if (newOut.isWindow) {
                              p.current_stock_window_cut = Math.max(0, (p.current_stock_window_cut || 0) + diff);
                          } else {
                              p.current_stock_cut = Math.max(0, (p.current_stock_cut || 0) + diff);
                          }
                          productsModified = true;
                          newProdEntries.push({
                              id: `CUT-ADJ-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                              date: new Date().toISOString(),
                              staffId: updatedOrder.assignedTo || oldOrder.assignedTo || 'ST-CUT-1',
                              staffName: cutter.name || 'Cutter',
                              productId: p.id,
                              productName: p.name,
                              quantity: diff,
                              type: 'CUTTING',
                              isSpecial: newOut.outputType === 'SPECIAL' || p.isSpecialProduct,
                              notes: `Cutting Order #${updatedOrder.id} edited: adjusted cuttings by ${diff > 0 ? '+' : ''}${diff} (from ${oldCompleted} to ${newCompleted})`
                          });
                      }
                  }
              }
          });

          if (productsModified) {
              await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          }
          if (newProdEntries.length > 0) {
              await InventoryService._save(STORAGE_KEYS.PRODUCTION, [...newProdEntries, ...production]);
          }

          // Recalculate status
          const allCompleted = updatedOrder.outputs.every(o => (o.completedQuantity || 0) >= o.plannedQuantity);
          const anyCompleted = updatedOrder.outputs.some(o => (o.completedQuantity || 0) > 0);
          if (allCompleted) {
              updatedOrder.status = 'COMPLETED';
          } else if (anyCompleted) {
              updatedOrder.status = 'PARTIAL';
          } else {
              updatedOrder.status = 'PENDING';
          }
      }

      orders[idx] = updatedOrder;
      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, orders);
      if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('storage-update'));
      }
  },

  adjustCuttingOutputCompleted: async (orderId: string, outputProductId: string, newCompletedQty: number, staffId?: string): Promise<void> => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;

      const output = order.outputs?.find(o => o.productId === targetProductId);
      const oldCompletedQty = output 
          ? (output.completedQuantity !== undefined ? output.completedQuantity : (order.status === 'COMPLETED' ? output.plannedQuantity : 0)) 
          : (order.completedQuantity !== undefined ? order.completedQuantity : (order.status === 'COMPLETED' ? (order.plannedQuantity || 0) : 0));
      const safeNewCompleted = Math.max(0, newCompletedQty);
      const delta = safeNewCompleted - oldCompletedQty;

      if (delta !== 0) {
          // Adjust product's current_stock_cut in products table
          const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
          let targetProduct = products.find(p => p.id === targetProductId);
          if (!targetProduct && output?.productName) {
              const metaNameLower = output.productName.toLowerCase().trim();
              targetProduct = products.find(p => p.name && p.name.toLowerCase().trim() === metaNameLower);
          }
          if (!targetProduct && output?.productName) {
              const nameClean = output.productName.toLowerCase().replace(/[\(\)-]/g, ' ').replace(/\s+/g, ' ');
              targetProduct = products.find(p => {
                  if (!p.name) return false;
                  const pClean = p.name.toLowerCase().replace(/[\(\)-]/g, ' ').replace(/\s+/g, ' ');
                  return pClean.includes(nameClean) || nameClean.includes(pClean);
              });
          }

          if (targetProduct) {
              if (output?.isWindow || targetProduct.isWindow) {
                  targetProduct.current_stock_window_cut = Math.max(0, (targetProduct.current_stock_window_cut || 0) + delta);
              } else {
                  targetProduct.current_stock_cut = Math.max(0, (targetProduct.current_stock_cut || 0) + delta);
              }
              await InventoryService._save(STORAGE_KEYS.PRODUCTS, products);
          }

          // Record a correction production log entry for transparency
          const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
          const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
          const effectiveStaffId = staffId || order.assignedTo || 'ST-CUT-1';
          const cutter = staffList.find(s => s.id === effectiveStaffId) || { name: 'Cutter' };
          
          const correctionEntry: ProductionEntry = {
              id: `CUT-ADJ-${Date.now()}`,
              date: new Date().toISOString(),
              staffId: effectiveStaffId,
              staffName: cutter.name || 'Cutter',
              productId: targetProductId,
              productName: output?.productName || targetProduct?.name || 'Envelope Cuttings',
              quantity: delta,
              type: 'CUTTING',
              isSpecial: output?.outputType === 'SPECIAL' || targetProduct?.isSpecialProduct,
              notes: `Correction: Adjusted cuttings by ${delta > 0 ? '+' : ''}${delta} (from ${oldCompletedQty} to ${safeNewCompleted})`
          };
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, [correctionEntry, ...production]);
      }

      // Update the output or order completed quantity and status
      if (order.outputs && output) {
          output.completedQuantity = safeNewCompleted;
          const allCompleted = order.outputs.every(o => (o.completedQuantity || 0) >= o.plannedQuantity);
          const anyCompleted = order.outputs.some(o => (o.completedQuantity || 0) > 0);
          if (allCompleted) {
              order.status = 'COMPLETED';
          } else if (anyCompleted) {
              order.status = 'PARTIAL';
          } else {
              order.status = 'PENDING';
          }
      } else {
          order.completedQuantity = safeNewCompleted;
          if (safeNewCompleted >= (order.plannedQuantity || 0)) {
              order.status = 'COMPLETED';
          } else if (safeNewCompleted > 0) {
              order.status = 'PARTIAL';
          } else {
              order.status = 'PENDING';
          }
      }

      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, orders);
  },
  processCuttingOrder: async (orderId: string, addedQty: number, staffId: string, outputProductId?: string, isSpecial?: boolean) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;

      const output = order.outputs?.find(o => o.productId === targetProductId);
      // Strictly respect individual output specification so normal outputs NEVER become stickers
      let isOutputSticker = false;
      if (output) {
          if (output.outputType === 'SPECIAL') {
              isOutputSticker = true;
          } else if (output.outputType === 'NORMAL') {
              isOutputSticker = false;
          } else {
              isOutputSticker = Boolean(output.productName && output.productName.toLowerCase().includes('sticker')) || targetProductId.includes('STICKER');
          }
      } else {
          isOutputSticker = Boolean(isSpecial) || targetProductId.includes('STICKER') || (order.orderType === 'SPECIAL' && !targetProductId.includes('NORMAL'));
      }

      const isWindow = output?.isWindow || 
                       Boolean(output?.productName && output.productName.toLowerCase().includes('window')) ||
                       targetProductId.includes('WINDOW');

      const effectiveCutter = staffId || order.assignedTo || 'ST-CUT-1';
      // Log the cutting immediately so it adds to cutting stock (using delta)
      await InventoryService.logCutting(effectiveCutter, targetProductId, addedQty, {
          name: output?.productName,
          category: isOutputSticker ? 'Sticker' : (isWindow ? 'Window Envelope' : undefined),
          isSpecialProduct: isOutputSticker,
          isWindow: isWindow
      });

      if (order.outputs && outputProductId) {
          if (output) {
              output.completedQuantity = (output.completedQuantity || 0) + addedQty;
          }
          // Check if all outputs are completed
          const allCompleted = order.outputs.every(o => (o.completedQuantity || 0) >= o.plannedQuantity);
          if (allCompleted) {
              order.status = 'COMPLETED';
          } else {
              order.status = 'PARTIAL';
          }
      } else {
          const newTotalCompleted = (order.completedQuantity || 0) + addedQty;
          order.completedQuantity = newTotalCompleted;
          if (newTotalCompleted >= (order.plannedQuantity || 0)) {
              order.status = 'COMPLETED';
          } else {
              order.status = 'PARTIAL';
          }
      }

      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, orders);
  },

  addBoxStock: async (productId: string, quantity: number) => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      let updatedProduct: any = null;

      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              updatedProduct = p;
              return { ...p, current_stock_boxes: (p.current_stock_boxes || 0) + quantity };
          }
          return p;
      });

      if (updatedProduct) {
          const newEntry: ProductionEntry = {
              id: `BOX-IN-${Date.now()}`,
              date: new Date().toISOString(),
              staffId: 'BOX-MAKER', 
              staffName: 'Box Supplier',
              productId: productId,
              productName: updatedProduct.name,
              quantity: quantity,
              type: 'BOX_RECEIVE'
          };
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, [newEntry, ...production]);
      }

      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
  },

  
  receiveBoxOrders: async (receipts: { orderId: string, productId: string, receivedQty: number, isComplete: boolean }[]) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const stockUpdates: Record<string, number> = {};
      
      const updatedOrders = orders.map(o => {
          let updatedOrder = { ...o };
          let orderChanged = false;
          
          receipts.forEach(r => {
              if (r.orderId === o.id) {
                  orderChanged = true;
                  stockUpdates[r.productId] = (stockUpdates[r.productId] || 0) + r.receivedQty;
                  
                  if (!updatedOrder.receivedBoxCount) updatedOrder.receivedBoxCount = {};
                  updatedOrder.receivedBoxCount[r.productId] = (updatedOrder.receivedBoxCount[r.productId] || 0) + r.receivedQty;
              }
          });
          
          if (orderChanged) {
              // Check whether ALL outputs for this order have received their required box count
              const orderOutputs = updatedOrder.outputs && updatedOrder.outputs.length > 0 
                  ? updatedOrder.outputs 
                  : (updatedOrder.productId ? [{ productId: updatedOrder.productId, plannedQuantity: updatedOrder.plannedQuantity || 0 }] : []);

              let allOutputsFulfilled = orderOutputs.length > 0;
              orderOutputs.forEach((out: any) => {
                  const p = products.find(prod => prod.id === out.productId);
                  const cap = p?.boxCapacity || 500;
                  const reqBoxes = Math.ceil((out.plannedQuantity || 0) / cap);
                  const rcvBoxes = updatedOrder.receivedBoxCount ? (updatedOrder.receivedBoxCount[out.productId] || 0) : 0;
                  if (rcvBoxes < reqBoxes) {
                      allOutputsFulfilled = false;
                  }
              });

              if (allOutputsFulfilled) {
                  updatedOrder.boxStatus = 'RECEIVED';
              }
          }
          
          return orderChanged ? updatedOrder : o;
      });
      
      const updatedProducts = products.map((p: any) => {
          if (stockUpdates[p.id]) {
              return { ...p, current_stock_boxes: (p.current_stock_boxes || 0) + stockUpdates[p.id] };
          }
          return p;
      });
      
      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, updatedOrders);
      await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);
      
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const newLogs: ProductionEntry[] = [];
      Object.entries(stockUpdates).forEach(([pid, qty]) => {
          const prod = products.find(p => p.id === pid);
          if (prod) {
              newLogs.push({
                  id: `PR-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  date: new Date().toISOString(),
                  type: 'BOX_RECEIPT',
                  productId: pid,
                  productName: prod.name,
                  quantity: qty,
                  notes: 'Received from supplier'
              });
          }
      });
      if (newLogs.length > 0) {
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, [...production, ...newLogs]);
      }
  },
  updateCuttingOrderBoxStatus: async (orderIds: string[], status: BoxStatus) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      
      const updatedOrders = orders.map(o => {
          if (orderIds.includes(o.id)) {
              return { ...o, boxStatus: status };
          }
          return o;
      });

      if (status === 'RECEIVED') {
          const stockUpdates: Record<string, number> = {};
          
          orderIds.forEach(id => {
              const ord = orders.find(o => o.id === id);
              if (ord) {
                  const itemsToProcess = ord.outputs || (ord.productId ? [{ productId: ord.productId, plannedQuantity: ord.plannedQuantity || 0 }] : []);
                  itemsToProcess.forEach(item => {
                      const prod = products.find(p => p.id === item.productId);
                      if (prod && prod.boxType !== 'NONE' && prod.boxCapacity) {
                          const boxes = Math.ceil(item.plannedQuantity / prod.boxCapacity);
                          stockUpdates[item.productId] = (stockUpdates[item.productId] || 0) + boxes;
                      }
                  });
              }
          });

          const updatedProducts = products.map((p: any) => {
              if (stockUpdates[p.id]) {
                  // Add to inventory
                  return { ...p, current_stock_boxes: (p.current_stock_boxes || 0) + stockUpdates[p.id] };
              }
              return p;
          });
          
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts);

          const newLogs: ProductionEntry[] = [];
          Object.entries(stockUpdates).forEach(([pid, qty]) => {
              const prod = products.find(p => p.id === pid);
              if (prod) {
                  newLogs.push({
                      id: `BOX-IN-${Date.now()}-${Math.random()}`,
                      date: new Date().toISOString(),
                      staffId: 'BOX-MAKER-BROWN', 
                      staffName: 'Brown Box Order',
                      productId: pid,
                      productName: prod.name,
                      quantity: qty,
                      type: 'BOX_RECEIVE'
                  });
              }
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTION, [...newLogs, ...production]);
      }

      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, updatedOrders);
  },
  
  getPaperStock: async (): Promise<PaperStock[]> => {
      return await InventoryService._get(STORAGE_KEYS.PAPER_STOCK) || [];
  },
  
  getPaperPurchases: async (): Promise<PaperPurchase[]> => {
      return await InventoryService._get(STORAGE_KEYS.PAPER_PURCHASES) || [];
  },
  
  addPaperPurchase: async (purchase: PaperPurchase) => {
      const stock = await InventoryService.getPaperStock();
      const purchases = await InventoryService.getPaperPurchases();
      
      const existingStockIdx = stock.findIndex(s => s.colour === purchase.colour && s.size === purchase.size && s.gsm === purchase.gsm && (s.unit || "1") === (purchase.unit || "1"));
      
      if (existingStockIdx >= 0) {
          stock[existingStockIdx].reams += purchase.reams;
      } else {
          stock.push({
              id: `PS-${Date.now()}`,
              colour: purchase.colour,
              size: purchase.size,
              gsm: purchase.gsm,
              reams: purchase.reams,
              unit: purchase.unit || "1"
          });
      }
      
      await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
      await InventoryService._save(STORAGE_KEYS.PAPER_PURCHASES, [purchase, ...purchases]);
  },
  
  deductPaperStock: async (paperStockId: string, reams: number) => {
      const stock = await InventoryService.getPaperStock();
      const idx = stock.findIndex(s => s.id === paperStockId);
      if (idx >= 0) {
          stock[idx].reams = Math.max(0, stock[idx].reams - reams);
          await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
      }
  },

  updatePaperStockItem: async (id: string, updates: Partial<PaperStock>): Promise<void> => {
      const stock: PaperStock[] = await InventoryService.getPaperStock();
      const idx = stock.findIndex(s => s.id === id);
      if (idx === -1) return;
      stock[idx] = { ...stock[idx], ...updates };
      await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
  },

  deletePaperStockItem: async (id: string): Promise<void> => {
      const stock: PaperStock[] = await InventoryService.getPaperStock();
      const filtered = stock.filter(s => s.id !== id);
      await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, filtered);
  },

  updatePaperPurchase: async (purchaseId: string, updates: Partial<PaperPurchase>): Promise<void> => {
      const purchases: PaperPurchase[] = await InventoryService.getPaperPurchases();
      const stock: PaperStock[] = await InventoryService.getPaperStock();
      const pIdx = purchases.findIndex(p => p.id === purchaseId);
      if (pIdx === -1) return;

      const oldPurchase = purchases[pIdx];
      const newReams = updates.reams !== undefined ? updates.reams : oldPurchase.reams;
      const reamsDiff = newReams - oldPurchase.reams;

      const sIdx = stock.findIndex(s => 
          s.colour === oldPurchase.colour && 
          s.size === oldPurchase.size && 
          s.gsm === oldPurchase.gsm && 
          (s.unit || "1") === (oldPurchase.unit || "1")
      );
      if (sIdx !== -1 && reamsDiff !== 0) {
          stock[sIdx].reams = Math.max(0, stock[sIdx].reams + reamsDiff);
          await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
      }

      purchases[pIdx] = { ...oldPurchase, ...updates };
      await InventoryService._save(STORAGE_KEYS.PAPER_PURCHASES, purchases);
  },

  deletePaperPurchase: async (purchaseId: string): Promise<void> => {
      const purchases: PaperPurchase[] = await InventoryService.getPaperPurchases();
      const stock: PaperStock[] = await InventoryService.getPaperStock();
      const p = purchases.find(pur => pur.id === purchaseId);
      if (!p) return;

      const sIdx = stock.findIndex(s => 
          s.colour === p.colour && 
          s.size === p.size && 
          s.gsm === p.gsm && 
          (s.unit || "1") === (p.unit || "1")
      );
      if (sIdx !== -1) {
          stock[sIdx].reams = Math.max(0, stock[sIdx].reams - p.reams);
          await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
      }

      const filtered = purchases.filter(pur => pur.id !== purchaseId);
      await InventoryService._save(STORAGE_KEYS.PAPER_PURCHASES, filtered);
  },

  // --- CUTTER-WISE CUT STOCK BREAKDOWN ---
  getCutterWiseCutHoldings: async (): Promise<Record<string, { cutterId: string; cutterName: string; items: Record<string, { productId: string; productName: string; qty: number; isSpecial: boolean; isWindow?: boolean; date: string }> }>> => {
      const logs: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION) || [];
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF) || [];
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];
      
      const cutters = staffList.filter(s => s.role === 'CUTTER');
      const cutterMap: Record<string, { cutterId: string; cutterName: string; items: Record<string, { productId: string; productName: string; qty: number; isSpecial: boolean; isWindow?: boolean; date: string }> }> = {};
      
      cutters.forEach(c => {
          cutterMap[c.id] = { cutterId: c.id, cutterName: c.name, items: {} };
      });

      // Track all cuttings by cutter
      const sortedLogs = [...logs].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      sortedLogs.forEach(log => {
          if (log.type === 'CUTTING' && log.staffId) {
              if (!cutterMap[log.staffId]) {
                  const st = staffList.find(s => s.id === log.staffId);
                  cutterMap[log.staffId] = { cutterId: log.staffId, cutterName: log.staffName || st?.name || 'Cutter', items: {} };
              }
              const pKey = log.productId + (log.isSpecial ? '_SPECIAL' : '');
              if (!cutterMap[log.staffId].items[pKey]) {
                  const prod = products.find(p => p.id === log.productId);
                  cutterMap[log.staffId].items[pKey] = {
                      productId: log.productId,
                      productName: log.productName || prod?.name || 'Cut Envelopes',
                      qty: 0,
                      isSpecial: !!log.isSpecial,
                      isWindow: prod?.isWindow,
                      date: log.date
                  };
              }
              cutterMap[log.staffId].items[pKey].qty += (log.quantity || 0);
              cutterMap[log.staffId].items[pKey].date = log.date;
              if (cutterMap[log.staffId].items[pKey].qty <= 0) {
                  delete cutterMap[log.staffId].items[pKey];
              }
          }
      });

      return cutterMap;
  },

  // --- LAMINATION MODULE ---
  getLaminationEntries: async (): Promise<LaminationEntry[]> => {
      return (await InventoryService._get(STORAGE_KEYS.LAMINATION_ENTRIES)) || [];
  },

  addLaminationEntry: async (entry: Omit<LaminationEntry, 'id'>): Promise<LaminationEntry> => {
      const entries = await InventoryService.getLaminationEntries();
      const newEntry: LaminationEntry = {
          ...entry,
          id: `LAM-${Date.now()}`
      };

      // If linked to paper stock, deduct the reams from Paper Stock
      if (entry.paperId || entry.paperType) {
          const stock: PaperStock[] = await InventoryService.getPaperStock();
          let sIdx = -1;
          if (entry.paperId) {
              sIdx = stock.findIndex(s => s.id === entry.paperId);
          }
          if (sIdx === -1 && entry.paperType) {
              sIdx = stock.findIndex(s => entry.paperType && entry.paperType.toLowerCase().includes(s.colour.toLowerCase()) && entry.paperType.toLowerCase().includes(s.gsm.toLowerCase()));
          }
          if (sIdx !== -1 && entry.reamsSent > 0) {
              stock[sIdx].reams = Math.max(0, stock[sIdx].reams - entry.reamsSent);
              await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
          }
      }

      await InventoryService._save(STORAGE_KEYS.LAMINATION_ENTRIES, [newEntry, ...entries]);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
      return newEntry;
  },

  updateLaminationEntry: async (id: string, updates: Partial<LaminationEntry>): Promise<void> => {
      const entries = await InventoryService.getLaminationEntries();
      const idx = entries.findIndex(e => e.id === id);
      if (idx === -1) return;

      entries[idx] = { ...entries[idx], ...updates };
      await InventoryService._save(STORAGE_KEYS.LAMINATION_ENTRIES, entries);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  deleteLaminationEntry: async (id: string): Promise<void> => {
      const entries = await InventoryService.getLaminationEntries();
      const entry = entries.find(e => e.id === id);
      if (!entry) return;

      // Refund paper stock if it was deducted
      if (entry.reamsSent > 0 && (entry.paperId || entry.paperType)) {
          const stock: PaperStock[] = await InventoryService.getPaperStock();
          let sIdx = -1;
          if (entry.paperId) sIdx = stock.findIndex(s => s.id === entry.paperId);
          if (sIdx === -1 && entry.paperType) {
              sIdx = stock.findIndex(s => entry.paperType && entry.paperType.toLowerCase().includes(s.colour.toLowerCase()) && entry.paperType.toLowerCase().includes(s.gsm.toLowerCase()));
          }
          if (sIdx !== -1) {
              stock[sIdx].reams = (stock[sIdx].reams || 0) + entry.reamsSent;
              await InventoryService._save(STORAGE_KEYS.PAPER_STOCK, stock);
          }
      }

      const filtered = entries.filter(e => e.id !== id);
      await InventoryService._save(STORAGE_KEYS.LAMINATION_ENTRIES, filtered);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  receiveLaminationEntry: async (id: string, receivedSheets: number, receivedReams?: number): Promise<void> => {
      const entries = await InventoryService.getLaminationEntries();
      const idx = entries.findIndex(e => e.id === id);
      if (idx === -1) return;

      const entry = entries[idx];
      const rSheets = receivedSheets;
      const rReams = receivedReams !== undefined ? receivedReams : (receivedSheets / 500);
      const isComplete = rSheets >= entry.sheetsSent;

      entries[idx] = {
          ...entry,
          sheetsReceived: (entry.sheetsReceived || 0) + rSheets,
          reamsReceived: (entry.reamsReceived || 0) + rReams,
          status: isComplete ? 'RECEIVED_IN_FACTORY' : 'PARTIAL_RECEIVED'
      };

      await InventoryService._save(STORAGE_KEYS.LAMINATION_ENTRIES, entries);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  createCuttingOrderFromLamination: async (laminationId: string, plannedOutputs: CuttingOutput[], assignedCutterId: string): Promise<CuttingOrder> => {
      const entries = await InventoryService.getLaminationEntries();
      const entry = entries.find(e => e.id === laminationId);
      if (!entry) throw new Error("Lamination entry not found");

      const availableSheets = (entry.sheetsReceived || entry.sheetsSent) - (entry.sheetsCut || 0);
      if (availableSheets <= 0) throw new Error("No laminated sheets available to cut from this batch");

      const orders = await InventoryService.getCuttingOrders();
      const totalPlannedQty = plannedOutputs.reduce((sum, o) => sum + (o.plannedQuantity || 0), 0);

      const newOrder: CuttingOrder = {
          id: `CUT-LAM-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          dateCreated: new Date().toISOString(),
          paperType: `Laminated ${entry.paperType || 'Paper'} (${entry.envelopeSize})`,
          paperQuantity: availableSheets,
          paperReams: parseFloat((availableSheets / 500).toFixed(2)),
          paperId: entry.id,
          assignedTo: assignedCutterId,
          orderType: 'NORMAL',
          outputs: plannedOutputs,
          plannedQuantity: totalPlannedQty,
          completedQuantity: 0,
          status: 'PENDING'
      };

      // Mark lamination entry as IN_CUTTING or COMPLETED
      entry.sheetsCut = (entry.sheetsCut || 0) + availableSheets;
      entry.status = 'IN_CUTTING';
      entry.createdCuttingOrderId = newOrder.id;

      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, [newOrder, ...orders]);
      await InventoryService._save(STORAGE_KEYS.LAMINATION_ENTRIES, entries);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
      return newOrder;
  },

  getLaminationPayments: async (): Promise<LaminationPayment[]> => {
      return (await InventoryService._get(STORAGE_KEYS.LAMINATION_PAYMENTS)) || [];
  },

  addLaminationPayment: async (payment: Omit<LaminationPayment, 'id'>): Promise<void> => {
      const payments = await InventoryService.getLaminationPayments();
      const newPay: LaminationPayment = {
          ...payment,
          id: `LAMPAY-${Date.now()}`
      };
      await InventoryService._save(STORAGE_KEYS.LAMINATION_PAYMENTS, [newPay, ...payments]);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  deleteLaminationPayment: async (id: string): Promise<void> => {
      const payments = await InventoryService.getLaminationPayments();
      const filtered = payments.filter(p => p.id !== id);
      await InventoryService._save(STORAGE_KEYS.LAMINATION_PAYMENTS, filtered);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  // --- ELECTION ORDER MODULE (10 Lakh Order Pipeline) ---
  getElectionData: async (): Promise<ElectionOrderData> => {
      const raw = await InventoryService._get(STORAGE_KEYS.ELECTION_DATA);
      if (!raw || !raw.targets || raw.targets.length === 0) {
          return INITIAL_ELECTION_DATA;
      }

      const rawTargets = raw.targets || INITIAL_ELECTION_DATA.targets;
      const sanitizedTargets = rawTargets.map((t: any) => {
          if (t.targetPieces === 2000000) {
              return {
                  ...t,
                  targetPieces: 1000000,
                  notes: t.notes?.replace('20 Lakh', '10 Lakh') || 'Election Order: 10 Lakh target'
              };
          }
          return t;
      });

      return {
          targets: sanitizedTargets,
          sheetDefs: raw.sheetDefs || INITIAL_ELECTION_DATA.sheetDefs,
          paperInwards: raw.paperInwards || [],
          printDispatches: raw.printDispatches || [],
          printReceives: raw.printReceives || [],
          preLamCuttings: raw.preLamCuttings || [],
          laminationDispatches: raw.laminationDispatches || [],
          laminationReceives: raw.laminationReceives || [],
          finalShapeCuttings: raw.finalShapeCuttings || [],
          makerIssues: raw.makerIssues || [],
          makerReceives: raw.makerReceives || [],
          vendorPayments: raw.vendorPayments || [],
          vendors: raw.vendors && raw.vendors.length > 0 ? raw.vendors : (INITIAL_ELECTION_DATA.vendors || []),
          readyProcurements: raw.readyProcurements || [],
          erpShifts: raw.erpShifts || []
      };
  },

  saveElectionData: async (data: ElectionOrderData): Promise<void> => {
      await InventoryService._save(STORAGE_KEYS.ELECTION_DATA, data);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('storage-update'));
  },

  addElectionPaperInward: async (item: Omit<ElectionPaperInward, 'id'>): Promise<ElectionPaperInward> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionPaperInward = {
          ...item,
          id: `EL-INW-${Date.now()}`
      };
      data.paperInwards = [newItem, ...(data.paperInwards || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionPrintDispatch: async (item: Omit<ElectionPrintDispatch, 'id' | 'sheetsReceivedBack' | 'wastageSheets' | 'status'>): Promise<ElectionPrintDispatch> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionPrintDispatch = {
          ...item,
          id: `EL-PRT-DISP-${Date.now()}`,
          sheetsReceivedBack: 0,
          wastageSheets: 0,
          status: 'AT_PRESS'
      };
      data.printDispatches = [newItem, ...(data.printDispatches || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionPrintReceive: async (item: Omit<ElectionPrintReceive, 'id'>): Promise<ElectionPrintReceive> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionPrintReceive = {
          ...item,
          id: `EL-PRT-REC-${Date.now()}`
      };
      // Update linked dispatch status and received count if applicable
      if (item.dispatchId) {
          const dIdx = data.printDispatches.findIndex(d => d.id === item.dispatchId);
          if (dIdx !== -1) {
              const d = data.printDispatches[dIdx];
              d.sheetsReceivedBack = (d.sheetsReceivedBack || 0) + item.printedSheetsReceived;
              d.wastageSheets = (d.wastageSheets || 0) + (item.wastageSheets || 0);
              if (d.sheetsReceivedBack >= d.sheetsSent) {
                  d.status = 'COMPLETED';
              } else {
                  d.status = 'PARTIAL_RECEIVED';
              }
          }
      }
      data.printReceives = [newItem, ...(data.printReceives || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionPreLamCutting: async (item: Omit<ElectionPreLamCutting, 'id'>): Promise<ElectionPreLamCutting> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionPreLamCutting = {
          ...item,
          id: `EL-PRELAM-${Date.now()}`
      };
      data.preLamCuttings = [newItem, ...(data.preLamCuttings || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionLaminationDispatch: async (item: Omit<ElectionLaminationDispatch, 'id' | 'piecesReceivedBack' | 'wastagePieces' | 'status'>): Promise<ElectionLaminationDispatch> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionLaminationDispatch = {
          ...item,
          id: `EL-LAM-DISP-${Date.now()}`,
          piecesReceivedBack: 0,
          wastagePieces: 0,
          status: 'AT_LAMINATION'
      };
      data.laminationDispatches = [newItem, ...(data.laminationDispatches || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionLaminationReceive: async (item: Omit<ElectionLaminationReceive, 'id'>): Promise<ElectionLaminationReceive> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionLaminationReceive = {
          ...item,
          id: `EL-LAM-REC-${Date.now()}`
      };
      if (item.dispatchId) {
          const dIdx = data.laminationDispatches.findIndex(d => d.id === item.dispatchId);
          if (dIdx !== -1) {
              const d = data.laminationDispatches[dIdx];
              d.piecesReceivedBack = (d.piecesReceivedBack || 0) + item.laminatedPiecesReceived;
              d.wastagePieces = (d.wastagePieces || 0) + (item.wastagePieces || 0);
              if (d.piecesReceivedBack >= d.cutPiecesSent) {
                  d.status = 'COMPLETED';
              } else {
                  d.status = 'PARTIAL_RECEIVED';
              }
          }
      }
      data.laminationReceives = [newItem, ...(data.laminationReceives || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionFinalShapeCutting: async (item: Omit<ElectionFinalShapeCutting, 'id'>): Promise<ElectionFinalShapeCutting> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionFinalShapeCutting = {
          ...item,
          id: `EL-SHAPE-${Date.now()}`
      };
      data.finalShapeCuttings = [newItem, ...(data.finalShapeCuttings || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionMakerIssue: async (item: Omit<ElectionMakerIssue, 'id' | 'piecesReturned' | 'damagedPieces' | 'status'>): Promise<ElectionMakerIssue> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionMakerIssue = {
          ...item,
          id: `EL-MKR-ISS-${Date.now()}`,
          piecesReturned: 0,
          damagedPieces: 0,
          status: 'WITH_MAKER'
      };
      data.makerIssues = [newItem, ...(data.makerIssues || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionMakerReceive: async (item: Omit<ElectionMakerReceive, 'id'>): Promise<ElectionMakerReceive> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionMakerReceive = {
          ...item,
          id: `EL-MKR-REC-${Date.now()}`
      };
      if (item.issueId) {
          const iIdx = data.makerIssues.findIndex(i => i.id === item.issueId);
          if (iIdx !== -1) {
              const issue = data.makerIssues[iIdx];
              issue.piecesReturned = (issue.piecesReturned || 0) + item.finishedEnvelopesReceived;
              issue.damagedPieces = (issue.damagedPieces || 0) + (item.damagedPieces || 0);
              if (issue.piecesReturned >= issue.cuttingsIssued) {
                  issue.status = 'COMPLETED';
              } else {
                  issue.status = 'PARTIAL_RETURNED';
              }
          }
      }
      data.makerReceives = [newItem, ...(data.makerReceives || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  addElectionVendorPayment: async (item: Omit<ElectionVendorPayment, 'id'>): Promise<ElectionVendorPayment> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionVendorPayment = {
          ...item,
          id: `EL-PAY-${Date.now()}`
      };
      data.vendorPayments = [newItem, ...(data.vendorPayments || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  deleteElectionLogItem: async (collectionKey: keyof ElectionOrderData, id: string): Promise<void> => {
      const data = await InventoryService.getElectionData();
      const list = data[collectionKey] as any[];
      if (Array.isArray(list)) {
          data[collectionKey] = list.filter(item => item.id !== id) as any;
          await InventoryService.saveElectionData(data);
      }
  },

  updateElectionLogItem: async (collectionKey: keyof ElectionOrderData, id: string, updates: any): Promise<void> => {
      const data = await InventoryService.getElectionData();
      const list = data[collectionKey] as any[];
      if (Array.isArray(list)) {
          const idx = list.findIndex(item => item.id === id);
          if (idx !== -1) {
              list[idx] = { ...list[idx], ...updates };
              await InventoryService.saveElectionData(data);
          }
      }
  },

  addElectionReadyProcurement: async (item: Omit<ElectionReadyProcurement, 'id'>): Promise<ElectionReadyProcurement> => {
      const data = await InventoryService.getElectionData();
      const newItem: ElectionReadyProcurement = {
          ...item,
          id: `EL-PROC-${Date.now()}`
      };
      data.readyProcurements = [newItem, ...(data.readyProcurements || [])];
      await InventoryService.saveElectionData(data);
      return newItem;
  },

  shiftElectionCuttingsToMakingStation: async (params: {
      cuttingId?: string;
      size: string;
      quantity: number;
      cutterName?: string;
      notes?: string;
  }): Promise<{ success: boolean; productId: string; newStock: number }> => {
      const { cuttingId, size, quantity, cutterName, notes } = params;
      if (quantity <= 0) throw new Error('Quantity must be greater than 0');

      // Determine the exact requested product line name and category
      const targetProductName = size === '10x4.5'
          ? '10x4.5 46kg (120 GSM) White Printed Laminated'
          : size === '14x10'
              ? '14x10 46kg (120 GSM) White Printed Laminated'
              : `${size} 46kg (120 GSM) White Printed Laminated`;
      const targetCategory = 'Printing';

      // 1. Get or create product in ERP
      const products = await InventoryService.getProducts();
      let product = products.find(p => p.name === targetProductName || (p.size === size && p.category === targetCategory));
      if (!product) {
          product = products.find(p => p.size === size && (p.name.toLowerCase().includes('election') || p.category?.toLowerCase().includes('election')));
      }

      if (!product) {
          const newProd: Product = {
              id: `PROD-PRINT-${size.replace(/[^a-zA-Z0-9]/g, '-')}-120GSM`,
              name: targetProductName,
              sku: `PRINT-${size.replace(/[^a-zA-Z0-9]/g, '-')}-120GSM`,
              size: size,
              category: targetCategory,
              price: size === '10x4.5' ? 1.50 : 3.00,
              current_stock_factory: 0,
              current_stock_office: 0,
              current_stock_cut: quantity,
              current_stock_wip: 0,
              current_stock_boxes: 0,
              boxCapacity: size === '10x4.5' ? 2000 : 500,
              boxType: 'PRINTED',
              makingRate: size === '10x4.5' ? 160 : 250,
              boxSize: size === '10x4.5' ? 2000 : 500,
              isSpecialProduct: false
          };
          products.push(newProd);
          await InventoryService.saveProducts(products);
          product = newProd;
      } else {
          product.name = targetProductName;
          product.category = targetCategory;
          product.current_stock_cut = (product.current_stock_cut || 0) + quantity;
          await InventoryService.saveProducts(products);
      }

      // 2. Add ProductionEntry so it reflects in Making Station and worker logs
      const productionLog = await InventoryService.getProductionLog();
      const newLogEntry: ProductionEntry = {
          id: `PROD-ELEC-CUT-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: 'CUTTING',
          productId: product.id,
          productName: targetProductName,
          quantity: quantity,
          cutterStaffName: cutterName || 'Election Cutting Operator',
          notes: notes || `Shifted from Election Order Cutting (${size}) to Factory Making Station [Product Line: Printing]`
      };
      productionLog.unshift(newLogEntry);
      await InventoryService._save(STORAGE_KEYS.PRODUCTION, productionLog);

      // 3. Update Election cutting record if linked
      const elecData = await InventoryService.getElectionData();
      if (cuttingId) {
          const cIdx = elecData.finalShapeCuttings.findIndex(c => c.id === cuttingId);
          if (cIdx !== -1) {
              elecData.finalShapeCuttings[cIdx].shiftedToMakingStation = true;
              elecData.finalShapeCuttings[cIdx].shiftedQty = (elecData.finalShapeCuttings[cIdx].shiftedQty || 0) + quantity;
              elecData.finalShapeCuttings[cIdx].shiftDate = new Date().toISOString().split('T')[0];
          }
      }

      if (!elecData.erpShifts) elecData.erpShifts = [];
      elecData.erpShifts.unshift({
          id: `SHIFT-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          size,
          quantity,
          cuttingId,
          cutterName,
          notes
      });

      await InventoryService.saveElectionData(elecData);

      return {
          success: true,
          productId: product.id,
          newStock: product.current_stock_cut
      };
  },

  getBoxOrderSettings: (): BoxOrderSettings => {
      const data = InventoryService._get(STORAGE_KEYS.BOX_ORDER_SETTINGS);
      if (data && Array.isArray(data.contacts) && data.contacts.length > 0) {
          const printedContacts = Array.isArray(data.printedContacts) && data.printedContacts.length > 0
              ? data.printedContacts
              : DEFAULT_BOX_ORDER_SETTINGS.printedContacts;
          const printedActiveContactId = data.printedActiveContactId || printedContacts?.[0]?.id || 'CONTACT-ZAID';
          return {
              ...DEFAULT_BOX_ORDER_SETTINGS,
              ...data,
              printedActiveContactId,
              printedContacts
          } as BoxOrderSettings;
      }
      return DEFAULT_BOX_ORDER_SETTINGS;
  },

  saveBoxOrderSettings: async (settings: BoxOrderSettings): Promise<void> => {
      await InventoryService._save(STORAGE_KEYS.BOX_ORDER_SETTINGS, settings);
  },

  // ==========================================
  // BILLS HISTORY BUYERS, PAYMENTS & FOLLOW-UPS
  // ==========================================

  getBillBuyers: async (): Promise<BillBuyer[]> => {
      return InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
  },

  addBillBuyer: async (buyer: Omit<BillBuyer, 'id' | 'createdAt' | 'openingPaid'> & { openingPaid?: number }): Promise<BillBuyer> => {
      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      const newBuyer: BillBuyer = {
          id: `BUYER-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: buyer.name.trim(),
          phone: (buyer.phone || '').trim(),
          location: buyer.location?.trim() || undefined,
          transportMode: buyer.transportMode || 'NONE',
          busName: buyer.busName?.trim() || undefined,
          transportPhone: buyer.transportPhone?.trim() || undefined,
          creditDays: buyer.creditDays !== undefined ? Number(buyer.creditDays) : 15,
          openingDue: Math.max(0, Number(buyer.openingDue) || 0),
          openingDueDate: buyer.openingDueDate || new Date().toISOString().slice(0, 10),
          openingPaid: Math.max(0, Number(buyer.openingPaid) || 0),
          openingNotes: buyer.openingNotes?.trim() || undefined,
          nextFollowUpDate: buyer.nextFollowUpDate || undefined,
          lastContactedAt: buyer.lastContactedAt || undefined,
          notes: buyer.notes?.trim() || undefined,
          createdAt: new Date().toISOString(),
          linkedRetailCustomerId: buyer.linkedRetailCustomerId
      };
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, [newBuyer, ...buyers], true);
      return newBuyer;
  },

  updateBillBuyer: async (buyerId: string, updates: Partial<BillBuyer>): Promise<BillBuyer | null> => {
      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      let updatedBuyer: BillBuyer | null = null;
      const next = buyers.map(b => {
          if (b.id !== buyerId) return b;
          updatedBuyer = {
              ...b,
              ...updates,
              name: updates.name !== undefined ? updates.name.trim() : b.name,
              phone: updates.phone !== undefined ? updates.phone.trim() : b.phone,
              openingDue: updates.openingDue !== undefined ? Math.max(0, Number(updates.openingDue) || 0) : b.openingDue,
              openingPaid: updates.openingPaid !== undefined ? Math.max(0, Number(updates.openingPaid) || 0) : b.openingPaid
          };
          return updatedBuyer;
      });
      if (updatedBuyer) {
          await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, next, true);
      }
      return updatedBuyer;
  },

  deleteBillBuyer: async (buyerId: string): Promise<void> => {
      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, buyers.filter(b => b.id !== buyerId), false);
      const followUps: PaymentFollowUp[] = InventoryService._get(STORAGE_KEYS.PAYMENT_FOLLOWUPS) || [];
      await InventoryService._save(STORAGE_KEYS.PAYMENT_FOLLOWUPS, followUps.filter(f => f.buyerId !== buyerId), false);
      const payments: BuyerPaymentRecord[] = InventoryService._get(STORAGE_KEYS.BUYER_PAYMENTS) || [];
      await InventoryService._save(STORAGE_KEYS.BUYER_PAYMENTS, payments.filter(p => p.buyerId !== buyerId), true);
  },

  ensureBillBuyerFromPos: async (input: {
      buyerId?: string;
      name: string;
      phone?: string;
      location?: string;
      transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
      busName?: string;
      transportPhone?: string;
      linkedRetailCustomerId?: string;
  }): Promise<{ buyer: BillBuyer; isNew: boolean } | null> => {
      const cleanName = (input.name || '').trim().replace(/\s+/g, ' ');
      if (!cleanName) return null;
      const lower = cleanName.toLowerCase();
      const genericCounterNames = new Set([
          'counter cash',
          'walk-in customer',
          'walk in customer',
          'walk-in',
          'walk in',
          'cash',
          'cash sale',
          'customer'
      ]);
      if (genericCounterNames.has(lower)) return null;

      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      let matchedIdx = -1;

      if (input.buyerId) {
          const byIdIdx = buyers.findIndex(b => b.id === input.buyerId);
          if (byIdIdx !== -1 && (buyers[byIdIdx].name || '').trim().replace(/\s+/g, ' ').toLowerCase() === lower) {
              matchedIdx = byIdIdx;
          }
      }
      if (matchedIdx === -1 && input.linkedRetailCustomerId) {
          matchedIdx = buyers.findIndex(b => b.linkedRetailCustomerId === input.linkedRetailCustomerId);
      }
      if (matchedIdx === -1) {
          matchedIdx = buyers.findIndex(
              b => (b.name || '').trim().replace(/\s+/g, ' ').toLowerCase() === lower
          );
      }

      if (matchedIdx !== -1) {
          const existing = buyers[matchedIdx];
          let changed = false;
          const patched: BillBuyer = { ...existing };

          if (!patched.phone?.trim() && input.phone?.trim()) {
              patched.phone = input.phone.trim();
              changed = true;
          }
          if (!patched.location?.trim() && input.location?.trim()) {
              patched.location = input.location.trim();
              changed = true;
          }
          if ((!patched.transportMode || patched.transportMode === 'NONE') && input.transportMode && input.transportMode !== 'NONE') {
              patched.transportMode = input.transportMode;
              changed = true;
          }
          if (!patched.busName?.trim() && input.busName?.trim()) {
              patched.busName = input.busName.trim();
              changed = true;
          }
          if (!patched.transportPhone?.trim() && input.transportPhone?.trim()) {
              patched.transportPhone = input.transportPhone.trim();
              changed = true;
          }
          if (!patched.linkedRetailCustomerId && input.linkedRetailCustomerId) {
              patched.linkedRetailCustomerId = input.linkedRetailCustomerId;
              changed = true;
          }

          if (changed) {
              const nextBuyers = buyers.map((b, i) => (i === matchedIdx ? patched : b));
              await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, nextBuyers, true);
          }
          return { buyer: patched, isNew: false };
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const newBuyer: BillBuyer = {
          id: `BUYER-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          phone: (input.phone || '').trim(),
          location: input.location?.trim() || undefined,
          transportMode: input.transportMode || 'NONE',
          busName: input.busName?.trim() || undefined,
          transportPhone: input.transportPhone?.trim() || undefined,
          creditDays: 15,
          openingDue: 0,
          openingDueDate: todayStr,
          openingPaid: 0,
          createdAt: new Date().toISOString(),
          linkedRetailCustomerId: input.linkedRetailCustomerId
      };
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, [newBuyer, ...buyers], true);
      return { buyer: newBuyer, isNew: true };
  },

  getBuyerPayments: async (): Promise<BuyerPaymentRecord[]> => {
      return InventoryService._get(STORAGE_KEYS.BUYER_PAYMENTS) || [];
  },

  getPaymentFollowUps: async (): Promise<PaymentFollowUp[]> => {
      return InventoryService._get(STORAGE_KEYS.PAYMENT_FOLLOWUPS) || [];
  },

  addPaymentFollowUp: async (entry: Omit<PaymentFollowUp, 'id'>): Promise<PaymentFollowUp> => {
      const followUps: PaymentFollowUp[] = InventoryService._get(STORAGE_KEYS.PAYMENT_FOLLOWUPS) || [];
      const newFollowUp: PaymentFollowUp = {
          ...entry,
          id: `FU-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      };
      await InventoryService._save(STORAGE_KEYS.PAYMENT_FOLLOWUPS, [newFollowUp, ...followUps], false);

      // Update buyer's nextFollowUpDate & lastContactedAt
      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      const nextBuyers = buyers.map(b => {
          if (b.id !== entry.buyerId) return b;
          return {
              ...b,
              lastContactedAt: entry.date || new Date().toISOString(),
              nextFollowUpDate: entry.outcome === 'SETTLED'
                  ? undefined
                  : (entry.nextFollowUpDate !== undefined ? (entry.nextFollowUpDate || undefined) : b.nextFollowUpDate)
          };
      });
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, nextBuyers, true);
      return newFollowUp;
  },

  deletePaymentFollowUp: async (followUpId: string): Promise<void> => {
      const followUps: PaymentFollowUp[] = InventoryService._get(STORAGE_KEYS.PAYMENT_FOLLOWUPS) || [];
      await InventoryService._save(STORAGE_KEYS.PAYMENT_FOLLOWUPS, followUps.filter(f => f.id !== followUpId), true);
  },

  markSaleWhatsAppSent: async (saleId: string): Promise<void> => {
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES) || [];
      const idx = sales.findIndex(s => s.id === saleId);
      if (idx === -1) return;
      sales[idx] = { ...sales[idx], whatsappSentAt: new Date().toISOString() };
      await InventoryService._save(STORAGE_KEYS.SALES, sales, true);
  },

  createBuyerBill: async (input: {
      buyerId?: string;
      customerName: string;
      customerPhone?: string;
      customerLocation?: string;
      transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
      busName?: string;
      transportPersonNumber?: string;
      billNumber?: string;
      date: string;
      dueDate?: string;
      items: SaleItem[];
      packingCharge?: number;
      cartonCount?: number;
      packingRatePerCarton?: number;
      tokenAmount?: number;
      amountPaid?: number;
      paymentMode?: 'CASH' | 'UPI' | 'CREDIT' | 'BANK' | 'CHEQUE';
      dispatchStatus?: 'DELIVERED' | 'PENDING';
      deductStock?: boolean;
      createPackingOrder?: boolean;
      notes?: string;
  }): Promise<Sale> => {
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES) || [];
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS) || [];

      const subtotal = input.items.reduce((s, item) => s + ((item.quantity / 1000) * item.unitPrice), 0);
      const cartonCount = input.cartonCount !== undefined ? Math.max(0, Number(input.cartonCount) || 0) : undefined;
      const packingRatePerCarton = input.packingRatePerCarton !== undefined ? Math.max(0, Number(input.packingRatePerCarton) || 0) : undefined;
      const packingCharge = Math.max(0, Number(input.packingCharge) || 0);
      const tokenAmount = Math.max(0, Number(input.tokenAmount) || 0);
      const totalAmount = subtotal + packingCharge + tokenAmount;
      const paidNow = Math.min(totalAmount, Math.max(0, Number(input.amountPaid) || 0));
      const balanceDue = Math.max(0, totalAmount - paidNow);
      const paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING' =
          balanceDue <= 0 ? 'PAID' : (paidNow > 0 ? 'PARTIAL' : 'PENDING');

      if (input.deductStock) {
          const updatedProducts = products.map(p => {
              const matched = input.items.filter(i => i.productId === p.id);
              if (matched.length === 0) return p;
              const qtyToDeduct = matched.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
              return { ...p, current_stock_office: Math.max(0, (p.current_stock_office || 0) - qtyToDeduct) };
          });
          await InventoryService._save(STORAGE_KEYS.PRODUCTS, updatedProducts, true);
      }

      const saleDateIso = input.date.includes('T')
          ? new Date(input.date).toISOString()
          : new Date(`${input.date}T12:00:00`).toISOString();

      const saleId = `BILL-${Date.now()}`;
      const newSale: Sale = {
          id: saleId,
          buyerId: input.buyerId,
          billNumber: input.billNumber?.trim() || undefined,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone?.trim() || undefined,
          date: isNaN(new Date(saleDateIso).getTime()) ? new Date().toISOString() : saleDateIso,
          dueDate: input.dueDate || undefined,
          items: input.items,
          subtotal,
          packingCharge,
          cartonCount: cartonCount && cartonCount > 0 ? cartonCount : undefined,
          packingRatePerCarton: packingRatePerCarton && packingRatePerCarton > 0 ? packingRatePerCarton : undefined,
          tokenAmount: tokenAmount > 0 ? tokenAmount : undefined,
          totalAmount,
          paymentMode: (paidNow >= totalAmount && input.paymentMode && input.paymentMode !== 'CREDIT')
              ? (input.paymentMode === 'UPI' ? 'UPI' : 'CASH')
              : 'CREDIT',
          dispatchStatus: input.dispatchStatus || 'DELIVERED',
          billType: 'DETAILED',
          customerLocation: input.customerLocation?.trim() || undefined,
          transportMode: input.transportMode || 'NONE',
          busName: input.busName?.trim() || undefined,
          transportPersonNumber: input.transportPersonNumber?.trim() || undefined,
          paymentStatus,
          amountPaid: 0,
          balanceDue: totalAmount,
          packStatus: input.createPackingOrder ? 'PACK_NOW' : 'NOT_APPLICABLE',
          paymentHistory: [],
          notes: input.notes?.trim() || undefined,
          isCredit: balanceDue > 0
      };

      await InventoryService._save(STORAGE_KEYS.SALES, [newSale, ...sales], true);

      if (input.createPackingOrder) {
          await InventoryService.createPackingOrder({
              customerName: newSale.customerName,
              transportName: newSale.busName || (newSale.transportMode === 'BUS' ? 'Bus' : newSale.transportMode === 'TRANSPORT' ? 'Transport' : 'Hand Delivery'),
              marking: newSale.customerLocation || newSale.billNumber || '-',
              orderType: 'CASH',
              items: input.items.map(i => ({
                  productId: i.productId,
                  productName: i.productName,
                  requestedQty: i.quantity,
                  requestedUnit: 'PCS' as const
              })),
              linkedSaleId: newSale.id
          });
      }

      // If advance / full payment was received on creation, record it cleanly via recordBuyerPayment if buyerId exists
      if (paidNow > 0 && input.buyerId) {
          const payMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' =
              (input.paymentMode === 'UPI' || input.paymentMode === 'BANK' || input.paymentMode === 'CHEQUE')
                  ? input.paymentMode
                  : 'CASH';
          await InventoryService.recordBuyerPayment({
              buyerId: input.buyerId,
              amount: paidNow,
              mode: payMode,
              date: newSale.date,
              appliedTo: 'BILL',
              saleId: newSale.id,
              notes: paidNow >= totalAmount ? 'Paid with bill' : 'Advance / Partial payment with bill',
              addToCashbook: payMode === 'CASH'
          });
      } else if (paidNow > 0) {
          const payMode: 'CASH' | 'UPI' = input.paymentMode === 'UPI' ? 'UPI' : 'CASH';
          await InventoryService.updateSalePayment(newSale.id, paidNow, payMode);
      }

      const refreshedSales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES) || [];
      return refreshedSales.find(s => s.id === newSale.id) || newSale;
  },

  recordBuyerPayment: async (input: {
      buyerId: string;
      amount: number;
      mode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
      date?: string;
      appliedTo?: 'AUTO_FIFO' | 'OPENING_DUE' | 'BILL';
      saleId?: string;
      referenceNo?: string;
      notes?: string;
      addToCashbook?: boolean;
      nextFollowUpDate?: string;
  }): Promise<BuyerPaymentRecord> => {
      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES) || [];
      const payments: BuyerPaymentRecord[] = InventoryService._get(STORAGE_KEYS.BUYER_PAYMENTS) || [];

      const buyerIdx = buyers.findIndex(b => b.id === input.buyerId);
      if (buyerIdx === -1) throw new Error('Buyer not found');

      const buyer = { ...buyers[buyerIdx] };
      let remainingToAllocate = Math.max(0, Number(input.amount) || 0);
      if (remainingToAllocate <= 0) throw new Error('Payment amount must be greater than zero');

      const paymentId = `BPAY-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const paymentDate = input.date
          ? (input.date.includes('T') ? new Date(input.date).toISOString() : new Date(`${input.date}T12:00:00`).toISOString())
          : new Date().toISOString();

      const allocations: BuyerPaymentAllocation[] = [];
      const appliedTo = input.appliedTo || (input.saleId ? 'BILL' : 'AUTO_FIFO');
      const buyerNameLower = (buyer.name || '').trim().toLowerCase();

      const getBillBalance = (s: Sale) => {
          if (s.balanceDue !== undefined) return Math.max(0, s.balanceDue);
          if (s.paymentStatus === 'PAID') return 0;
          if ((s.paymentMode === 'CASH' || s.paymentMode === 'UPI') && !s.paymentStatus) return 0;
          return Math.max(0, (s.totalAmount || 0) - (s.amountPaid || 0));
      };

      const applyToSale = (saleIdx: number, amountForBill: number) => {
          if (saleIdx === -1 || amountForBill <= 0) return;
          const s = { ...sales[saleIdx] };
          const curPaid = s.amountPaid !== undefined ? s.amountPaid : Math.max(0, (s.totalAmount || 0) - getBillBalance(s));
          const nextPaid = curPaid + amountForBill;
          const nextBal = Math.max(0, (s.totalAmount || 0) - nextPaid);
          s.amountPaid = nextPaid;
          s.balanceDue = nextBal;
          s.paymentStatus = nextBal <= 0 ? 'PAID' : 'PARTIAL';
          s.buyerId = s.buyerId || buyer.id;
          const payRec = {
              id: paymentId,
              date: paymentDate,
              amount: amountForBill,
              mode: input.mode,
              notes: input.notes || (nextBal <= 0 ? 'Settled via Buyer Payment' : 'Partial Payment')
          };
          s.paymentHistory = [...(s.paymentHistory || []), payRec];
          sales[saleIdx] = s;
          allocations.push({
              targetType: 'BILL',
              saleId: s.id,
              billNumber: s.billNumber || s.id.slice(-6).toUpperCase(),
              amount: amountForBill
          });
      };

      // 1. Specific Bill
      if (appliedTo === 'BILL' && input.saleId) {
          const targetIdx = sales.findIndex(s => s.id === input.saleId);
          if (targetIdx !== -1) {
              const due = getBillBalance(sales[targetIdx]);
              const applyAmt = due > 0 ? Math.min(remainingToAllocate, due) : remainingToAllocate;
              if (applyAmt > 0) {
                  applyToSale(targetIdx, applyAmt);
                  remainingToAllocate -= applyAmt;
              }
          }
      }

      // 2. Opening Due (either explicit OPENING_DUE or first step of AUTO_FIFO, or spillover)
      if (remainingToAllocate > 0 && (appliedTo === 'OPENING_DUE' || appliedTo === 'AUTO_FIFO')) {
          const openingRemaining = Math.max(0, (buyer.openingDue || 0) - (buyer.openingPaid || 0));
          if (openingRemaining > 0) {
              const applyOpening = Math.min(remainingToAllocate, openingRemaining);
              buyer.openingPaid = (buyer.openingPaid || 0) + applyOpening;
              remainingToAllocate -= applyOpening;
              allocations.push({
                  targetType: 'OPENING_DUE',
                  amount: applyOpening
              });
          }
      }

      // 3. Oldest unpaid bills first (AUTO_FIFO or leftover after specific bill/opening due)
      if (remainingToAllocate > 0) {
          const unpaidBillIndices = sales
              .map((s, idx) => ({ s, idx }))
              .filter(({ s }) => {
                  const belongs = s.buyerId === buyer.id || (!s.buyerId && (s.customerName || '').trim().toLowerCase() === buyerNameLower);
                  return belongs && getBillBalance(s) > 0;
              })
              .sort((a, b) => new Date(a.s.date).getTime() - new Date(b.s.date).getTime());

          for (const { s, idx } of unpaidBillIndices) {
              if (remainingToAllocate <= 0) break;
              const due = getBillBalance(s);
              if (due <= 0) continue;
              const applyAmt = Math.min(remainingToAllocate, due);
              applyToSale(idx, applyAmt);
              remainingToAllocate -= applyAmt;
          }
      }

      // 4. Any remaining overpayment goes to ON_ACCOUNT credit
      if (remainingToAllocate > 0) {
          allocations.push({
              targetType: 'ON_ACCOUNT',
              amount: remainingToAllocate
          });
      }

      if (input.nextFollowUpDate !== undefined) {
          buyer.nextFollowUpDate = input.nextFollowUpDate || undefined;
      }
      buyer.lastContactedAt = paymentDate;
      buyers[buyerIdx] = buyer;

      const record: BuyerPaymentRecord = {
          id: paymentId,
          buyerId: buyer.id,
          buyerName: buyer.name,
          date: paymentDate,
          amount: Number(input.amount),
          mode: input.mode,
          appliedTo,
          saleId: input.saleId,
          referenceNo: input.referenceNo?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          addToCashbook: input.mode === 'CASH' ? (input.addToCashbook !== false) : false,
          allocations
      };

      await InventoryService._save(STORAGE_KEYS.SALES, sales, false);
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, buyers, false);
      await InventoryService._save(STORAGE_KEYS.BUYER_PAYMENTS, [record, ...payments], true);
      return record;
  },

  deleteBuyerPayment: async (paymentId: string): Promise<void> => {
      const payments: BuyerPaymentRecord[] = InventoryService._get(STORAGE_KEYS.BUYER_PAYMENTS) || [];
      const target = payments.find(p => p.id === paymentId);
      if (!target) return;

      const buyers: BillBuyer[] = InventoryService._get(STORAGE_KEYS.BILL_BUYERS) || [];
      const sales: Sale[] = InventoryService._get(STORAGE_KEYS.SALES) || [];

      const buyerIdx = buyers.findIndex(b => b.id === target.buyerId);
      for (const alloc of target.allocations || []) {
          if (alloc.targetType === 'OPENING_DUE' && buyerIdx !== -1) {
              buyers[buyerIdx].openingPaid = Math.max(0, (buyers[buyerIdx].openingPaid || 0) - alloc.amount);
          } else if (alloc.targetType === 'BILL' && alloc.saleId) {
              const sIdx = sales.findIndex(s => s.id === alloc.saleId);
              if (sIdx !== -1) {
                  const s = { ...sales[sIdx] };
                  const nextPaid = Math.max(0, (s.amountPaid || 0) - alloc.amount);
                  const nextBal = Math.max(0, (s.totalAmount || 0) - nextPaid);
                  s.amountPaid = nextPaid;
                  s.balanceDue = nextBal;
                  s.paymentStatus = nextBal <= 0 ? 'PAID' : (nextPaid > 0 ? 'PARTIAL' : 'PENDING');
                  s.paymentHistory = (s.paymentHistory || []).filter(ph => ph.id !== paymentId);
                  sales[sIdx] = s;
              }
          }
      }

      await InventoryService._save(STORAGE_KEYS.SALES, sales, false);
      await InventoryService._save(STORAGE_KEYS.BILL_BUYERS, buyers, false);
      await InventoryService._save(STORAGE_KEYS.BUYER_PAYMENTS, payments.filter(p => p.id !== paymentId), true);
  },

  // ==========================================
  // VENDOR PAYMENTS & ACCOUNTS TRACKING
  // ==========================================

  getPaymentVendors: async (): Promise<PaymentVendor[]> => {
      return InventoryService._get(STORAGE_KEYS.PAYMENT_VENDORS) || [];
  },

  addPaymentVendor: async (input: {
      name: string;
      category: VendorCategory;
      phone?: string;
      defaultAccount?: VendorPaymentAccount;
      gstNumber?: string;
      upiOrBankDetails?: string;
      notes?: string;
  }): Promise<PaymentVendor> => {
      const vendors: PaymentVendor[] = InventoryService._get(STORAGE_KEYS.PAYMENT_VENDORS) || [];
      const cleanName = (input.name || '').trim().replace(/\s+/g, ' ');
      if (!cleanName) throw new Error('Vendor / person name is required');

      const duplicate = vendors.find(
          v => (v.name || '').trim().toLowerCase() === cleanName.toLowerCase() && v.category === input.category
      );
      if (duplicate) return duplicate;

      const newVendor: PaymentVendor = {
          id: `PVEN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          category: input.category,
          phone: input.phone?.trim() || undefined,
          defaultAccount: input.defaultAccount || 'CASH',
          gstNumber: input.gstNumber?.trim() || undefined,
          upiOrBankDetails: input.upiOrBankDetails?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          createdAt: new Date().toISOString()
      };
      await InventoryService._save(STORAGE_KEYS.PAYMENT_VENDORS, [newVendor, ...vendors], true);
      return newVendor;
  },

  updatePaymentVendor: async (vendorId: string, updates: Partial<PaymentVendor>): Promise<PaymentVendor | null> => {
      const vendors: PaymentVendor[] = InventoryService._get(STORAGE_KEYS.PAYMENT_VENDORS) || [];
      let updated: PaymentVendor | null = null;
      const next = vendors.map(v => {
          if (v.id !== vendorId) return v;
          updated = {
              ...v,
              ...updates,
              name: updates.name !== undefined ? updates.name.trim() : v.name,
              phone: updates.phone !== undefined ? (updates.phone.trim() || undefined) : v.phone,
              gstNumber: updates.gstNumber !== undefined ? (updates.gstNumber.trim() || undefined) : v.gstNumber,
              upiOrBankDetails: updates.upiOrBankDetails !== undefined ? (updates.upiOrBankDetails.trim() || undefined) : v.upiOrBankDetails,
              notes: updates.notes !== undefined ? (updates.notes.trim() || undefined) : v.notes
          };
          return updated;
      });
      if (updated) {
          await InventoryService._save(STORAGE_KEYS.PAYMENT_VENDORS, next, true);
          // Sync vendorName / category onto entries if updated
          const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
          let entriesChanged = false;
          const syncedEntries = entries.map(e => {
              if (e.vendorId !== vendorId) return e;
              if (e.vendorName !== updated!.name || e.category !== updated!.category) {
                  entriesChanged = true;
                  return { ...e, vendorName: updated!.name, category: updated!.category };
              }
              return e;
          });
          if (entriesChanged) {
              await InventoryService._save(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES, syncedEntries, true);
          }
      }
      return updated;
  },

  deletePaymentVendor: async (vendorId: string): Promise<void> => {
      const vendors: PaymentVendor[] = InventoryService._get(STORAGE_KEYS.PAYMENT_VENDORS) || [];
      await InventoryService._save(STORAGE_KEYS.PAYMENT_VENDORS, vendors.filter(v => v.id !== vendorId), true);
  },

  getVendorPaymentEntries: async (): Promise<VendorPaymentEntry[]> => {
      return InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
  },

  addVendorPaymentEntry: async (input: {
      vendorId?: string;
      vendorName: string;
      category: VendorCategory;
      workDescription: string;
      billNumber?: string;
      billDate: string;
      dueDate?: string;
      totalAmount: number;
      amountPaidNow?: number;
      initialStatus?: 'TO_BE_DONE' | 'SCHEDULED' | 'PAID';
      preferredAccount: VendorPaymentAccount;
      gstBill?: boolean;
      referenceNo?: string;
      notes?: string;
      deductFromCashbook?: boolean;
  }): Promise<VendorPaymentEntry> => {
      const vendors: PaymentVendor[] = InventoryService._get(STORAGE_KEYS.PAYMENT_VENDORS) || [];
      const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];

      const cleanVendorName = (input.vendorName || '').trim().replace(/\s+/g, ' ');
      if (!cleanVendorName) throw new Error('Vendor / person name is required');

      let resolvedVendor = input.vendorId
          ? vendors.find(v => v.id === input.vendorId)
          : vendors.find(v => (v.name || '').trim().toLowerCase() === cleanVendorName.toLowerCase() && v.category === input.category);

      if (!resolvedVendor) {
          resolvedVendor = await InventoryService.addPaymentVendor({
              name: cleanVendorName,
              category: input.category,
              defaultAccount: input.preferredAccount
          });
      }

      const totalAmount = Math.max(0, Number(input.totalAmount) || 0);
      if (totalAmount <= 0) throw new Error('Amount must be greater than zero');

      const requestedPaid = input.initialStatus === 'PAID'
          ? totalAmount
          : Math.min(totalAmount, Math.max(0, Number(input.amountPaidNow) || 0));
      const balanceDue = Math.max(0, totalAmount - requestedPaid);

      let status: VendorPaymentStatus;
      if (balanceDue <= 0) {
          status = 'PAID';
      } else if (requestedPaid > 0) {
          status = 'PARTIAL';
      } else if (input.initialStatus === 'SCHEDULED') {
          status = 'SCHEDULED';
      } else {
          status = 'TO_BE_DONE';
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const installments: VendorPaymentInstallment[] = [];
      if (requestedPaid > 0) {
          installments.push({
              id: `VINST-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              date: input.billDate || todayStr,
              amount: requestedPaid,
              account: input.preferredAccount,
              referenceNo: input.referenceNo?.trim() || undefined,
              notes: requestedPaid >= totalAmount ? 'Paid in full' : 'Advance / initial payment'
          });
      }

      const newEntry: VendorPaymentEntry = {
          id: `VPAY-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          vendorId: resolvedVendor.id,
          vendorName: resolvedVendor.name,
          category: resolvedVendor.category,
          workDescription: (input.workDescription || '').trim() || `${resolvedVendor.name} Payment`,
          billNumber: input.billNumber?.trim() || undefined,
          billDate: input.billDate || todayStr,
          dueDate: input.dueDate?.trim() || undefined,
          totalAmount,
          amountPaid: requestedPaid,
          balanceDue,
          status,
          preferredAccount: input.preferredAccount,
          gstBill: Boolean(input.gstBill),
          notes: input.notes?.trim() || undefined,
          installments,
          paidAt: status === 'PAID' ? (input.billDate || todayStr) : undefined,
          createdAt: new Date().toISOString()
      };

      await InventoryService._save(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES, [newEntry, ...entries], true);

      if (requestedPaid > 0 && input.preferredAccount === 'CASH' && input.deductFromCashbook) {
          await InventoryService.addExpense(
              `Vendor Paid: ${resolvedVendor.name} - ${newEntry.workDescription}`,
              requestedPaid
          );
      }

      return newEntry;
  },

  updateVendorPaymentEntry: async (
      entryId: string,
      updates: Partial<VendorPaymentEntry>
  ): Promise<VendorPaymentEntry | null> => {
      const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
      let updated: VendorPaymentEntry | null = null;
      const next = entries.map(e => {
          if (e.id !== entryId) return e;
          const totalAmount = updates.totalAmount !== undefined ? Math.max(0, Number(updates.totalAmount) || 0) : e.totalAmount;
          const amountPaid = e.amountPaid || 0;
          const balanceDue = Math.max(0, totalAmount - amountPaid);
          let status: VendorPaymentStatus = updates.status || e.status;
          if (balanceDue <= 0) status = 'PAID';
          else if (amountPaid > 0) status = 'PARTIAL';
          else if (status === 'PAID' || status === 'PARTIAL') status = 'TO_BE_DONE';

          updated = {
              ...e,
              ...updates,
              totalAmount,
              balanceDue,
              status,
              workDescription: updates.workDescription !== undefined ? updates.workDescription.trim() : e.workDescription,
              billNumber: updates.billNumber !== undefined ? (updates.billNumber.trim() || undefined) : e.billNumber,
              dueDate: updates.dueDate !== undefined ? (updates.dueDate.trim() || undefined) : e.dueDate,
              notes: updates.notes !== undefined ? (updates.notes.trim() || undefined) : e.notes,
              paidAt: status === 'PAID' ? (e.paidAt || new Date().toISOString().slice(0, 10)) : undefined
          };
          return updated;
      });
      if (updated) {
          await InventoryService._save(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES, next, true);
      }
      return updated;
  },

  recordVendorInstallment: async (input: {
      entryId: string;
      amount: number;
      account: VendorPaymentAccount;
      date: string;
      referenceNo?: string;
      notes?: string;
      deductFromCashbook?: boolean;
  }): Promise<VendorPaymentEntry | null> => {
      const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
      const idx = entries.findIndex(e => e.id === input.entryId);
      if (idx === -1) throw new Error('Vendor payment entry not found');

      const target = { ...entries[idx] };
      const payAmt = Math.max(0, Number(input.amount) || 0);
      if (payAmt <= 0) throw new Error('Payment amount must be greater than zero');

      const inst: VendorPaymentInstallment = {
          id: `VINST-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          date: input.date || new Date().toISOString().slice(0, 10),
          amount: payAmt,
          account: input.account,
          referenceNo: input.referenceNo?.trim() || undefined,
          notes: input.notes?.trim() || undefined
      };

      const nextPaid = (target.amountPaid || 0) + payAmt;
      const nextBal = Math.max(0, (target.totalAmount || 0) - nextPaid);
      const nextStatus: VendorPaymentStatus = nextBal <= 0 ? 'PAID' : 'PARTIAL';

      const updated: VendorPaymentEntry = {
          ...target,
          amountPaid: nextPaid,
          balanceDue: nextBal,
          status: nextStatus,
          preferredAccount: nextStatus === 'PAID' ? input.account : target.preferredAccount,
          installments: [...(target.installments || []), inst],
          paidAt: nextStatus === 'PAID' ? inst.date : undefined
      };

      const nextEntries = entries.map((e, i) => (i === idx ? updated : e));
      await InventoryService._save(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES, nextEntries, true);

      if (input.account === 'CASH' && input.deductFromCashbook) {
          await InventoryService.addExpense(
              `Vendor Paid: ${updated.vendorName} - ${updated.workDescription}`,
              payAmt
          );
      }

      return updated;
  },

  deleteVendorInstallment: async (entryId: string, installmentId: string): Promise<VendorPaymentEntry | null> => {
      const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
      const idx = entries.findIndex(e => e.id === entryId);
      if (idx === -1) return null;

      const target = entries[idx];
      const remainingInst = (target.installments || []).filter(i => i.id !== installmentId);
      const nextPaid = remainingInst.reduce((s, i) => s + (Number(i.amount) || 0), 0);
      const nextBal = Math.max(0, (target.totalAmount || 0) - nextPaid);
      const nextStatus: VendorPaymentStatus = nextBal <= 0 ? 'PAID' : (nextPaid > 0 ? 'PARTIAL' : 'TO_BE_DONE');

      const updated: VendorPaymentEntry = {
          ...target,
          installments: remainingInst,
          amountPaid: nextPaid,
          balanceDue: nextBal,
          status: nextStatus,
          paidAt: nextStatus === 'PAID' ? target.paidAt : undefined
      };

      await InventoryService._save(
          STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES,
          entries.map((e, i) => (i === idx ? updated : e)),
          true
      );
      return updated;
  },

  deleteVendorPaymentEntry: async (entryId: string): Promise<void> => {
      const entries: VendorPaymentEntry[] = InventoryService._get(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES) || [];
      await InventoryService._save(STORAGE_KEYS.VENDOR_PAYMENT_ENTRIES, entries.filter(e => e.id !== entryId), true);
  }
};