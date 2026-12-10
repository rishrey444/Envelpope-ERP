
export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string; 
  size: string;     
  variantColor?: string; 
  price: number;
  
  // Stock Levels
  current_stock_factory: number; // Legacy total (inhouse + outside)
  current_stock_factory_inhouse?: number;
  current_stock_factory_outside?: number;
  current_stock_sticker_received?: number;
  current_stock_sticker_inhouse?: number;
  current_stock_sticker_outside?: number;
  current_stock_office: number;
  isSpecialProduct?: boolean;
  isWindow?: boolean;
  current_stock_gumming_kamran?: number;
  current_stock_gumming_gopu?: number;  // Goods in office for sale
  current_stock_window_cut?: number;     // Window punched cuttings awaiting plastic man
  current_stock_window_pasting?: number; // Cuttings with window plastic man for film pasting
  current_stock_cut: number;
      current_stock_wip: number;     // Work In Progress (Issued to makers, not yet returned)
  
  // Box Management
  current_stock_boxes: number;   // Empty boxes available for this specific product
  boxCapacity: number | null;    // null = Packed in Plastic/Loose. Number = Pcs per box (250/500)
  boxType: 'PRINTED' | 'BROWN' | 'NONE'; // New field for box classification
  brownBoxHeightInches?: number; // Stack width/height in inches (e.g. 6 for 500pcs 60GSM, 4.5 for 250pcs 80GSM)
  brownBoxDimension?: string;    // Full brown box dimension string (e.g. "10x4.5x6 inches")

  makingRate: number; 
  boxSize: number; // Legacy field
}

export enum TransferStatus {
  IN_TRANSIT = 'In Transit',
  RECEIVED = 'Received'
}

export interface TransferItem {
  productId: string;
  productName: string; 
  quantity: number;
  sourceType?: 'INHOUSE' | 'OUTSIDE';
}

export interface Transfer {
  id: string;
  source: string;
  destination: string;
  status: TransferStatus;
  date: string;
  items: TransferItem[];
  vanNumber?: string;
  driverName?: string;
  driverPhone?: string;
  dispatchedAt?: string; // ISO timestamp when factory clicked dispatch
  receivedAt?: string;   // ISO timestamp when office inbound clicked verify
  transitDurationMinutes?: number; // Calculated minutes between dispatchedAt & receivedAt
  vanFare?: number;      // Amount paid to van driver / trip cost
  farePaid?: boolean;
  notes?: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface SalePaymentRecord {
  id: string;
  date: string;
  amount: number;
  mode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
  notes?: string;
}

export interface Sale {
  id: string;
  customerName: string;
  customerId?: string;
  buyerId?: string;
  billNumber?: string;
  customerPhone?: string;
  totalAmount: number;
  paymentMode: 'CASH' | 'CREDIT' | 'WHOLESALE' | 'UPI';
  sourceLocation?: 'OFFICE' | 'FACTORY';
  dispatchStatus?: 'DELIVERED' | 'PENDING';
  externalReference?: string; 
  transportReceiptImage?: string; // Base64 string of uploaded receipt
  date: string;
  dueDate?: string;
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
  subtotal?: number;
  paymentStatus?: 'PAID' | 'PARTIAL' | 'PENDING';
  amountPaid?: number;
  balanceDue?: number;
  packStatus?: 'PACK_NOW' | 'PACK_LATER' | 'NOT_APPLICABLE' | 'PACKED';
  movedToPackingOrder?: boolean;
  paymentHistory?: SalePaymentRecord[];
  collectionCycle?: 'TODAY' | 'NEXT_DAY';
  takenWhileOut?: boolean;
  isCredit?: boolean;
  notes?: string;
  whatsappSentAt?: string;
}

export interface CollectionRunState {
  isPersonOut: boolean;
  leftAt: string | null; // ISO timestamp when collection person left
  returnedAt?: string | null; // ISO timestamp when person returned
  frozenBalances: Record<string, number>; // customerId -> balance at the moment person left
}

export interface GummingEntry {
  id: string;
  date: string;
  person: 'KAMRAN' | 'GOPU';
  productId: string;
  productName: string;
  size: string;
  quantity: number;
  ratePerThousand?: number;
  totalCost?: number;
  makerType?: 'INHOUSE' | 'OUTSIDE';
}

export interface GummingPayment {
  id: string;
  date: string;
  person: 'KAMRAN' | 'GOPU';
  amount: number;
  paymentMode: 'CASH' | 'UPI';
  notes?: string;
}

export interface WindowEntry {
  id: string;
  date: string;
  vendorName: string; // e.g. "Window Plastic Man"
  productId: string;
  productName: string;
  size: string;
  quantity: number;
  ratePerThousand?: number;
  totalCost?: number;
  type: 'SENT_TO_PLASTIC_MAN' | 'RECEIVED_FROM_PLASTIC_MAN';
  notes?: string;
}

export interface WindowPayment {
  id: string;
  date: string;
  vendorName: string;
  amount: number;
  paymentMode: 'CASH' | 'UPI';
  notes?: string;
}

export interface LaminationEntry {
  id: string;
  date: string;
  vendorName: string; // e.g. "Outside Lamination", "Vendor"
  envelopeSize: string; // '10x4.5' | '11x5' | '12x6' | '10x8' | '12x10' | '14x10' | '16x12' | '18x14' | custom
  paperType?: string; // e.g. "Yellow 95 GSM", "Kraft Paper", "White Paper"
  paperId?: string;
  reamsSent: number;
  sheetsSent: number;
  reamsReceived?: number;
  sheetsReceived?: number;
  sheetsCut?: number; // How many sheets used in cutting orders
  status: 'SENT_TO_LAMINATION' | 'RECEIVED_IN_FACTORY' | 'PARTIAL_RECEIVED' | 'IN_CUTTING' | 'COMPLETED';
  ratePerReamOrSheet?: number;
  rateType?: 'PER_REAM' | 'PER_THOUSAND' | 'PER_SHEET';
  totalCost?: number;
  notes?: string;
  mappedProductId?: string;
  mappedProductName?: string;
  createdCuttingOrderId?: string;
}

export interface LaminationPayment {
  id: string;
  date: string;
  vendorName: string;
  amount: number;
  paymentMode: 'CASH' | 'UPI';
  notes?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  currentBalance: number; 
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  date: string;
  type: 'SALE' | 'PAYMENT';
  amount: number; 
  balanceAfter: number;
  description: string; 
  referenceId?: string;
  collectionCycle?: 'TODAY' | 'NEXT_DAY';
  takenWhileOut?: boolean;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: string;
}

export type StaffRole = 'CUTTER' | 'MAKER_INHOUSE' | 'MAKER_OUTSIDE' | 'LABOUR';

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  salaryType: 'FIXED' | 'PIECE_RATE';
  fixedWeeklySalary?: number;
}

export interface ProductionEntry {
  notes?: string;
  id: string;
  date: string;
  staffId?: string;
  staffName?: string;
  cutterStaffId?: string;
  cutterStaffName?: string;
  productId: string;
  productName: string;
  quantity: number; // Pieces
  type: 'CUTTING' | 'MAKING' | 'RECEIVING' | 'DISTRIBUTION' | 'FINISHING' | 'BOX_RECEIPT' | 'BOX_RECEIVE';
  isSpecial?: boolean; // Workflow Stage
  rateApplied?: number; // Only for FINISHING
  totalCost?: number;   // Only for FINISHING
  boxesIssued?: number; // Actual boxes given
  boxesRequired?: number; // Calculated requirement
}

export interface MakerIssueBatch {
  id: string;
  date: string;
  formattedDate: string;
  formattedTime?: string;
  dateKey: string;
  relativeDate: string;
  staffId: string;
  staffName: string;
  productId: string;
  productName: string;
  isSpecial: boolean;
  issuedQty: number;
  pendingQty: number;
  boxesIssued: number;
  category?: string;
  size?: string;
}

export interface MakerHoldingData {
  name: string;
  items: Record<string, { qty: number; isSpecial: boolean; productName?: string; category?: string; size?: string }>;
  batches: MakerIssueBatch[];
  dateCategories: Array<{
    dateKey: string;
    formattedDate: string;
    relativeDate: string;
    totalPendingQty: number;
    itemCount: number;
  }>;
}

export interface PaperStock {
  id: string;
  colour: string;
  size: string;
  gsm: string;
  reams: number;
  unit?: string;
}

export interface PaperPurchase {
  id: string;
  date: string;
  colour: string;
  size: string;
  gsm: string;
  reams: number;
  unit?: string;
  paperId?: string;
  supplier?: string;
  costPerReam?: number;
  totalCost?: number;
  notes?: string;
}

export type BoxStatus = 'PENDING' | 'ORDERED' | 'RECEIVED';

export interface CuttingOutput {
  productId: string;
  productName: string;
  size?: string;
  ups?: number;
  perReamYield?: number;
  plannedQuantity: number;
  completedQuantity: number;
  outputType?: "NORMAL" | "SPECIAL";
  isWindow?: boolean;
}

export interface CuttingRecipeOutput {
  size: string;
  ups: number;
  perReamYield: number;
  isWindow?: boolean;
  outputType?: "NORMAL" | "SPECIAL";
  productId?: string;
  productName?: string;
}

export interface CuttingRecipe {
  id: string;
  dateAdded: string;
  paperSize: string;
  paperColour: string;
  paperGsm: string;
  paperUnit?: string;
  outputs: CuttingRecipeOutput[];
  timesUsed: number;
  source: 'HISTORICAL_ORDER' | 'MANUAL_TRAINED' | 'IMPORTED' | 'FACTORY_STANDARD';
  notes?: string;
}

export interface CuttingOrder {
  orderType?: "NORMAL" | "SPECIAL";
  id: string;
  dateCreated: string;
  date?: string;
  
  // Paper Details
  paperType?: string;
  paperSize?: string;
  paperGsm?: string;
  paperColour?: string;
  paperQuantity?: number;
  paperUnit?: string;
  paperId?: string;
  paperReams?: number;
  assignedCutter?: string;
  notes?: string;
  
  // Legacy / Primary single output (keep for backward compatibility)
  productId?: string;
  productName?: string;
  plannedQuantity?: number;
  completedQuantity?: number;
  
  // Multiple outputs
  outputs?: CuttingOutput[];

  status: 'PENDING' | 'PARTIAL' | 'COMPLETED';
  assignedTo?: string; 
  boxStatus?: BoxStatus;
  receivedBoxCount?: Record<string, number>; // productId -> count 
}

export type UserRole = 'ADMIN' | 'OFFICE' | 'FACTORY' | 'CUTTER';

export interface PackingOrderItem {
  productId: string;
  productName: string;
  requestedQty: number; // e.g. 10000 or 1
  requestedUnit: 'PCS' | 'CTN';
  packedPieces?: number; 
}

export interface PackingOrder {
  id: string;
  date: string;
  customerName: string;
  transportName: string;
  marking: string;
  orderType: 'WHOLESALE' | 'CASH';
  linkedSaleId?: string;
  items: PackingOrderItem[];
  status: 'PENDING' | 'PACKED';
}

// ==========================================
// ELECTION ORDER MODULE TYPES (20 Lakh Order)
// ==========================================

export interface ElectionPaperSheetDefinition {
  id: string;
  name: string; // e.g. "Paper Size 30x40 (Half-cut to 20x30 for Printing)"
  dimensions?: string; // e.g. "30x40 inches (Cut to 20x30)"
  parentDimensions?: string; // "30x40"
  printDimensions?: string;  // "20x30"
  gsm: number; // 120
  paperColor: string; // "White"
  halfCutMultiplier?: number; // 2 (1 sheet 30x40 = 2 sheets 20x30)
  isPreCutFrom30x40?: boolean;
  yields: {
    size: string; // "10x4.5", "14x10"
    piecesPerSheet: number;
  }[];
  defaultCostPerSheet?: number;
  defaultCostPerReam?: number;
  description?: string;
}

export interface ElectionEnvelopeTarget {
  id: string;
  size: string; // "10x4.5", "14x10"
  targetPieces: number; // 2,000,000 (20 Lakh)
  boxCapacity: number; // 2000 for 10x4.5, 500 for 14x10
  makingRatePer1000?: number;
  notes?: string;
}

export interface ElectionPaperInward {
  id: string;
  date: string;
  supplierName: string;
  sheetDefId: string;
  sheetDefName: string;
  gsm: number;
  fullSheetsReceived: number;
  reams: number;
  // 30x40 to 20x30 Conversion details
  paperSizeInput?: '30x40' | '20x30' | 'CUSTOM';
  reams30x40?: number;
  sheets30x40?: number;
  resultingSheets20x30?: number;
  resultingReams20x30?: number;
  ratePerSheet?: number;
  ratePerReam?: number;
  totalCost: number;
  amountPaid: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING';
  challanNo?: string;
  vehicleNo?: string;
  notes?: string;
}

export interface ElectionPrintDispatch {
  id: string;
  date: string;
  pressName: string;
  sheetDefId: string;
  sheetDefName: string;
  sheetsSent: number;
  ratePer1000Sheets?: number;
  totalEstimatedBill?: number;
  challanNo?: string;
  vehicleNo?: string;
  sheetsReceivedBack: number;
  wastageSheets: number;
  status: 'AT_PRESS' | 'PARTIAL_RECEIVED' | 'COMPLETED';
  notes?: string;
}

export interface ElectionPrintReceive {
  id: string;
  date: string;
  dispatchId: string;
  pressName: string;
  sheetDefId: string;
  sheetDefName: string;
  printedSheetsReceived: number;
  wastageSheets: number;
  challanNo?: string;
  notes?: string;
}

export interface ElectionPreLamCutting {
  id: string;
  date: string;
  cutterName: string;
  sheetDefId: string;
  sheetDefName: string;
  printedSheetsCut: number;
  yieldedPieces: {
    size: string;
    cutPiecesProduced: number;
  }[];
  notes?: string;
}

export interface ElectionLaminationDispatch {
  id: string;
  date: string;
  laminatorName: string;
  size: string; // "10x4.5" or "14x10"
  cutPiecesSent: number;
  ratePer1000?: number;
  ratePerPiece?: number;
  totalEstimatedBill?: number;
  challanNo?: string;
  piecesReceivedBack: number;
  wastagePieces: number;
  status: 'AT_LAMINATION' | 'PARTIAL_RECEIVED' | 'COMPLETED';
  notes?: string;
}

export interface ElectionLaminationReceive {
  id: string;
  date: string;
  dispatchId: string;
  laminatorName: string;
  size: string;
  laminatedPiecesReceived: number;
  wastagePieces: number;
  notes?: string;
}

export interface ElectionFinalShapeCutting {
  id: string;
  date: string;
  cuttingManName: string;
  machineName?: string;
  size: string;
  laminatedPiecesCut: number;
  readyCuttingsProduced: number;
  wastagePieces: number;
  cuttingRatePer1000?: number;
  shiftedToMakingStation?: boolean;
  shiftedQty?: number;
  shiftDate?: string;
  shiftBatchId?: string;
  notes?: string;
}

export interface ElectionMakerIssue {
  id: string;
  date: string;
  makerName: string;
  makerType: 'INSIDE' | 'OUTSIDE';
  size: string;
  cuttingsIssued: number;
  makingRatePer1000: number;
  piecesReturned: number;
  damagedPieces: number;
  status: 'WITH_MAKER' | 'PARTIAL_RETURNED' | 'COMPLETED';
  notes?: string;
}

export interface ElectionMakerReceive {
  id: string;
  date: string;
  issueId: string;
  makerName: string;
  makerType: 'INSIDE' | 'OUTSIDE';
  size: string;
  finishedEnvelopesReceived: number;
  damagedPieces: number;
  boxesPacked: number; // 2000/box for 10x4.5, 500/box for 14x10
  boxCapacityUsed: number;
  loosePieces: number;
  laborAmountCalculated: number;
  isPaid: boolean;
  notes?: string;
}

export interface ElectionVendorPayment {
  id: string;
  date: string;
  category: 'PRINTING' | 'LAMINATION' | 'PAPER_SUPPLIER' | 'MAKER' | 'CUTTER';
  vendorName: string;
  amount: number;
  paymentMode: 'CASH' | 'BANK_TRANSFER' | 'UPI' | 'CHEQUE';
  referenceNo?: string;
  linkedBillOrDispatchId?: string;
  notes?: string;
}

export interface ElectionVendorContact {
  id: string;
  name: string;
  type: 'PRINTING' | 'LAMINATION' | 'PAPER_SUPPLIER' | 'MAKER' | 'CUTTER';
  phone?: string;
  defaultRate?: number; // e.g. printing rate/1000, lam rate/1000, making rate/1000
  makerType?: 'INSIDE' | 'OUTSIDE';
  notes?: string;
}

export interface ElectionReadyProcurement {
  id: string;
  date: string;
  buyerOrSupplierName: string; // Outside buyer/supplier
  size: string; // '10x4.5' or '14x10'
  readyPiecesReceived: number;
  costPerPiece?: number;
  totalCost?: number;
  requiresBoxes: boolean; // default false (ready envelopes from outside buyer don't need boxes)
  notes?: string;
}

export interface ElectionOrderData {
  targets: ElectionEnvelopeTarget[];
  sheetDefs: ElectionPaperSheetDefinition[];
  paperInwards: ElectionPaperInward[];
  printDispatches: ElectionPrintDispatch[];
  printReceives: ElectionPrintReceive[];
  preLamCuttings: ElectionPreLamCutting[];
  laminationDispatches: ElectionLaminationDispatch[];
  laminationReceives: ElectionLaminationReceive[];
  finalShapeCuttings: ElectionFinalShapeCutting[];
  makerIssues: ElectionMakerIssue[];
  makerReceives: ElectionMakerReceive[];
  vendorPayments: ElectionVendorPayment[];
  vendors?: ElectionVendorContact[];
  readyProcurements?: ElectionReadyProcurement[];
  erpShifts?: {
    id: string;
    date: string;
    size: string;
    quantity: number;
    cuttingId?: string;
    cutterName?: string;
    notes?: string;
  }[];
}

export interface BoxOrderContact {
  id: string;
  name: string;
  phone: string;
}

export interface BoxOrderSettings {
  activeContactId: string;
  contacts: BoxOrderContact[];
  printedActiveContactId?: string;
  printedContacts?: BoxOrderContact[];
}

// ==========================================
// BILLS HISTORY BUYER DUES & FOLLOW-UPS
// ==========================================

export interface BillBuyer {
  id: string;
  name: string;
  phone: string;
  location?: string;
  transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
  busName?: string;
  transportPhone?: string;
  creditDays?: number; // Default payment terms in days (e.g. 7, 15, 30)
  openingDue: number;  // Already remaining due carried forward when adding buyer
  openingDueDate: string; // ISO date (YYYY-MM-DD or ISO string) for aging calculation
  openingPaid: number; // Cumulative payments applied against openingDue
  openingNotes?: string;
  nextFollowUpDate?: string; // YYYY-MM-DD
  lastContactedAt?: string;  // ISO timestamp
  notes?: string;
  createdAt: string;
  linkedRetailCustomerId?: string;
}

export interface BuyerPaymentAllocation {
  targetType: 'OPENING_DUE' | 'BILL' | 'ON_ACCOUNT';
  saleId?: string;
  billNumber?: string;
  amount: number;
}

export interface BuyerPaymentRecord {
  id: string;
  buyerId: string;
  buyerName: string;
  date: string; // ISO timestamp
  amount: number;
  mode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
  appliedTo: 'AUTO_FIFO' | 'OPENING_DUE' | 'BILL';
  saleId?: string;
  referenceNo?: string;
  notes?: string;
  addToCashbook?: boolean;
  allocations: BuyerPaymentAllocation[];
}

export interface PaymentFollowUp {
  id: string;
  buyerId: string;
  buyerName: string;
  date: string; // ISO timestamp when logged
  channel: 'WHATSAPP' | 'CALL' | 'VISIT' | 'OTHER';
  outcome: 'REMINDER_SENT' | 'PROMISED_TO_PAY' | 'PARTIAL_RECEIVED' | 'NO_RESPONSE' | 'DISPUTE' | 'SETTLED';
  note: string;
  promisedAmount?: number;
  promisedDate?: string; // YYYY-MM-DD
  nextFollowUpDate?: string; // YYYY-MM-DD
  dueAmountAtTime: number;
  daysDueAtTime: number;
}

// ==========================================
// VENDOR PAYMENTS & ACCOUNTS TRACKING
// ==========================================

export type VendorCategory =
  | 'LAMINATION'
  | 'BOX'
  | 'STICKER'
  | 'PRINTER'
  | 'PAPER_SUPPLIER'
  | 'GUMMING'
  | 'WINDOW_PLASTIC'
  | 'TRANSPORT'
  | 'OTHER';

export type VendorPaymentAccount = 'CURRENT_GST' | 'SAVINGS_ACCOUNT' | 'CASH';

export type VendorPaymentStatus = 'TO_BE_DONE' | 'SCHEDULED' | 'PARTIAL' | 'PAID';

export interface PaymentVendor {
  id: string;
  name: string;
  category: VendorCategory;
  phone?: string;
  defaultAccount?: VendorPaymentAccount;
  gstNumber?: string;
  upiOrBankDetails?: string;
  notes?: string;
  createdAt: string;
}

export interface VendorPaymentInstallment {
  id: string;
  date: string;
  amount: number;
  account: VendorPaymentAccount;
  referenceNo?: string;
  notes?: string;
}

export interface VendorPaymentEntry {
  id: string;
  vendorId: string;
  vendorName: string;
  category: VendorCategory;
  workDescription: string;
  billNumber?: string;
  billDate: string;
  dueDate?: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  status: VendorPaymentStatus;
  preferredAccount: VendorPaymentAccount;
  gstBill?: boolean;
  notes?: string;
  installments: VendorPaymentInstallment[];
  paidAt?: string;
  createdAt: string;
}

