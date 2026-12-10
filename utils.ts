export const getProductColorClass = (productName: string, category: string, fallbackColorStr?: string): string => {
    const nameStr = (productName || "").toLowerCase();
    const catStr = (category || "").toLowerCase();
    const fallStr = (fallbackColorStr || "").toLowerCase();
    
    // Lamination: Yellow deep yellow
    if (catStr.includes("lamination") || nameStr.includes("lamination") || fallStr.includes("lamination") || catStr.includes("lami")) {
        return "bg-yellow-400 text-yellow-950 border-yellow-600 font-bold shadow-sm bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(255,255,255,0.4)_10px,rgba(255,255,255,0.4)_20px)]";
    }
    if (catStr.includes("clothlined") || nameStr.includes("clothlined") || catStr.includes("cloth lined") || fallStr.includes("clothlined")) {
        return "bg-[#d0f0c0] text-emerald-900 border-emerald-500 bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.1)_1px,transparent_0)] bg-[length:4px_4px]";
    }
    if (catStr.includes("polynet") || nameStr.includes("polynet") || fallStr.includes("polynet")) {
        return "bg-green-700 text-white border-green-900";
    }
    
    // Brown: bit deep brown
    if (catStr.includes("brown") || nameStr.includes("brown") || fallStr.includes("brown")) {
        return "bg-[#4A2511] text-amber-50 border-[#2D1407] shadow-sm";
    }
    
    // Kraft: orangish brown
    if (catStr.includes("kraft") || nameStr.includes("kraft") || fallStr.includes("kraft")) {
        return "bg-[#C26510] text-white border-[#9A4604] shadow-sm";
    }

    const target = nameStr + " " + fallStr + " " + catStr;
    
    if (catStr.includes("colour") || catStr.includes("color") || fallStr.includes("colour") || fallStr.includes("color") || 
        target.includes("yellow") || target.includes("green") || target.includes("blue") || target.includes("pink") || target.includes("orange") || target.includes("red")) {
        if (target.includes("yellow")) return "bg-yellow-200 text-yellow-900 border-yellow-500";
        if (target.includes("green")) return "bg-green-300 text-green-900 border-green-500";
        if (target.includes("blue")) return "bg-blue-200 text-blue-900 border-blue-500";
        if (target.includes("pink")) return "bg-pink-200 text-pink-900 border-pink-500";
        if (target.includes("orange")) return "bg-orange-200 text-orange-900 border-orange-500";
        if (target.includes("red")) return "bg-red-200 text-red-900 border-red-500";
        return "bg-purple-100 text-purple-900 border-purple-400"; 
    }
    
    if (catStr.includes("white") || nameStr.includes("white") || fallStr.includes("white")) {
        return "bg-white text-gray-900 border-gray-300";
    }
    return "bg-white text-gray-900 border-gray-300";
};

export interface PaperColorTheme {
    colour: string;
    swatchHex: string;
    cardBg: string;
    cardBorder: string;
    badgeBg: string;
    badgeText: string;
    textDark: string;
    accentLight: string;
}

export const getPaperTheme = (colourStr?: string): PaperColorTheme => {
    const c = (colourStr || '').trim().toLowerCase();
    
    // 1. Lamination: Yellow deep yellow
    if (c.includes('lamination') || c.includes('lami')) {
        return {
            colour: colourStr || 'Lamination',
            swatchHex: '#EAB308', // Deep yellow
            cardBg: 'bg-[#FEFCE8]',
            cardBorder: 'border-[#EAB308]',
            badgeBg: 'bg-[#CA8A04]',
            badgeText: 'text-yellow-950 font-black',
            textDark: 'text-yellow-950',
            accentLight: 'bg-[#FEF08A]'
        };
    }
    // Polynet
    if (c.includes('polynet')) {
        return {
            colour: colourStr || 'Polynet',
            swatchHex: '#047857',
            cardBg: 'bg-[#ECFDF5]',
            cardBorder: 'border-[#059669]',
            badgeBg: 'bg-[#047857]',
            badgeText: 'text-white font-bold',
            textDark: 'text-emerald-950',
            accentLight: 'bg-[#A7F3D0]'
        };
    }
    // 2. Brown: Bit deep brown
    if (c.includes('brown')) {
        return {
            colour: colourStr || 'Brown',
            swatchHex: '#4A2511', // Bit deep brown
            cardBg: 'bg-[#F7F2EE]',
            cardBorder: 'border-[#7A3E1D]',
            badgeBg: 'bg-[#4A2511]',
            badgeText: 'text-amber-50 font-bold',
            textDark: 'text-[#2D1407]',
            accentLight: 'bg-[#EBDDD2]'
        };
    }
    // 3. Kraft: Orangish brown
    if (c.includes('kraft')) {
        return {
            colour: colourStr || 'Kraft',
            swatchHex: '#C26510', // Orangish brown
            cardBg: 'bg-[#FAF3EB]',
            cardBorder: 'border-[#D97706]',
            badgeBg: 'bg-[#C26510]',
            badgeText: 'text-white font-bold',
            textDark: 'text-[#5C2B05]',
            accentLight: 'bg-[#FCE5D4]'
        };
    }
    if (c.includes('yellow') || c.includes('canary')) {
        return {
            colour: colourStr || 'Yellow',
            swatchHex: '#EAB308',
            cardBg: 'bg-[#FEFCE8]',
            cardBorder: 'border-[#FACC15]',
            badgeBg: 'bg-[#EAB308]',
            badgeText: 'text-yellow-950',
            textDark: 'text-yellow-950',
            accentLight: 'bg-[#FEF08A]'
        };
    }
    if (c.includes('pink') || c.includes('rose')) {
        return {
            colour: colourStr || 'Pink',
            swatchHex: '#EC4899',
            cardBg: 'bg-[#FDF2F8]',
            cardBorder: 'border-[#F472B6]',
            badgeBg: 'bg-[#DB2777]',
            badgeText: 'text-white',
            textDark: 'text-pink-950',
            accentLight: 'bg-[#FCE7F3]'
        };
    }
    if (c.includes('blue') || c.includes('cyan') || c.includes('sky')) {
        return {
            colour: colourStr || 'Blue',
            swatchHex: '#0284C7',
            cardBg: 'bg-[#F0F9FF]',
            cardBorder: 'border-[#38BDF8]',
            badgeBg: 'bg-[#0284C7]',
            badgeText: 'text-white',
            textDark: 'text-sky-950',
            accentLight: 'bg-[#E0F2FE]'
        };
    }
    if (c.includes('green') || c.includes('mint')) {
        return {
            colour: colourStr || 'Green',
            swatchHex: '#059669',
            cardBg: 'bg-[#F0FDF4]',
            cardBorder: 'border-[#34D399]',
            badgeBg: 'bg-[#059669]',
            badgeText: 'text-white',
            textDark: 'text-emerald-950',
            accentLight: 'bg-[#DCFCE7]'
        };
    }
    if (c.includes('gold') || c.includes('amber')) {
        return {
            colour: colourStr || 'Golden',
            swatchHex: '#D97706',
            cardBg: 'bg-[#FFFBEB]',
            cardBorder: 'border-[#F59E0B]',
            badgeBg: 'bg-[#D97706]',
            badgeText: 'text-white',
            textDark: 'text-amber-950',
            accentLight: 'bg-[#FDE68A]'
        };
    }
    if (c.includes('cloth') || c.includes('calico')) {
        return {
            colour: colourStr || 'Clothlined',
            swatchHex: '#8C7D6B',
            cardBg: 'bg-[#F9F7F3]',
            cardBorder: 'border-[#C8BCAC]',
            badgeBg: 'bg-[#7D6E5D]',
            badgeText: 'text-white',
            textDark: 'text-[#4A3D2F]',
            accentLight: 'bg-[#E8DFD3]'
        };
    }
    if (c.includes('colour') || c.includes('color') || c.includes('purple') || c.includes('violet')) {
        return {
            colour: colourStr || 'Colour',
            swatchHex: '#9333EA',
            cardBg: 'bg-[#FAF5FF]',
            cardBorder: 'border-[#C084FC]',
            badgeBg: 'bg-[#9333EA]',
            badgeText: 'text-white',
            textDark: 'text-purple-950',
            accentLight: 'bg-[#F3E8FF]'
        };
    }
    if (c.includes('orange')) {
        return {
            colour: colourStr || 'Orange',
            swatchHex: '#EA580C',
            cardBg: 'bg-[#FFF7ED]',
            cardBorder: 'border-[#FB923C]',
            badgeBg: 'bg-[#EA580C]',
            badgeText: 'text-white',
            textDark: 'text-orange-950',
            accentLight: 'bg-[#FFEDD5]'
        };
    }
    if (c.includes('red')) {
        return {
            colour: colourStr || 'Red',
            swatchHex: '#DC2626',
            cardBg: 'bg-[#FEF2F2]',
            cardBorder: 'border-[#F87171]',
            badgeBg: 'bg-[#DC2626]',
            badgeText: 'text-white',
            textDark: 'text-red-950',
            accentLight: 'bg-[#FEE2E2]'
        };
    }
    if (c.includes('grey') || c.includes('gray')) {
        return {
            colour: colourStr || 'Grey',
            swatchHex: '#64748B',
            cardBg: 'bg-[#F8FAFC]',
            cardBorder: 'border-[#94A3B8]',
            badgeBg: 'bg-[#475569]',
            badgeText: 'text-white',
            textDark: 'text-slate-900',
            accentLight: 'bg-[#E2E8F0]'
        };
    }
    // Default White
    return {
        colour: colourStr || 'White',
        swatchHex: '#FFFFFF',
        cardBg: 'bg-white',
        cardBorder: 'border-slate-300',
        badgeBg: 'bg-slate-800',
        badgeText: 'text-white',
        textDark: 'text-slate-900',
        accentLight: 'bg-slate-100'
    };
};

export const normalizeCategory = (category?: string | null): string => {
    if (!category) return 'White';
    const c = category.trim().toLowerCase();
    if (c.includes('lamination') || c.includes('laminated')) return 'Lamination';
    if (c.includes('clothlined') || c.includes('cloth lined') || c.includes('cloth')) return 'Clothlined';
    if (c.includes('polynet')) return 'Polynet';
    if (c.includes('sticker')) return 'Sticker';
    if (c.includes('readymade')) return 'Clothlined';
    if (c.includes('white')) return 'White';
    if (c.includes('kraft')) return 'Kraft';
    if (c.includes('brown')) return 'Brown';
    if (c.includes('colour') || c.includes('color') || c.includes('pink') || c.includes('green') || c.includes('blue') || c.includes('yellow') || c.includes('orange') || c.includes('red') || c.includes('purple')) return 'Colour';
    if (c.includes('window')) return 'Window';
    return category.trim();
};

export const getCategoryDisplayName = (cat?: string | null): string => {
    const norm = normalizeCategory(cat);
    if (norm === 'Polynet' || norm === 'Sticker') {
        return norm;
    }
    return `${norm} Envelope`;
};

export const getQualityLabel = (p: { name?: string; category?: string }): string => {
    const cat = (p?.category || '').toLowerCase();
    if (cat.includes('colour') || cat.includes('color') || cat.includes('pink') || cat.includes('green') || cat.includes('blue') || cat.includes('yellow') || cat.includes('lamination') || cat.includes('clothlined') || cat.includes('polynet') || cat.includes('readymade')) {
        return 'Standard';
    }
    const name = (p?.name || '').toLowerCase();
    if (name.includes('50 gsm') || name.includes('19kg') || name.includes('50gsm')) return "50 GSM";
    if (name.includes('60 gsm') || name.includes('23kg') || name.includes('16kg') || name.includes('60gsm')) return "60 GSM";
    if (name.includes('70 gsm') || name.includes('28.8kg') || name.includes('27kg') || name.includes('70gsm')) return "70 GSM";
    if (name.includes('80 gsm') || name.includes('32.9kg') || name.includes('31kg') || name.includes('80gsm')) return "80 GSM";
    if (name.includes('90 gsm') || name.includes('36kg') || name.includes('90gsm')) return "90 GSM";
    if (name.includes('95 gsm') || name.includes('95gsm')) return "95 GSM";
    if (name.includes('100 gsm') || name.includes('100gsm')) return "100 GSM";
    if (name.includes('110 gsm') || name.includes('110gsm')) return "110 GSM";
    if (name.includes('120 gsm') || name.includes('120gsm')) return "120 GSM";
    if (name.includes('130 gsm') || name.includes('130gsm')) return "130 GSM";
    if (name.includes('140 gsm') || name.includes('140gsm')) return "140 GSM";
    if (name.includes('150 gsm') || name.includes('150gsm')) return "150 GSM";

    const match = name.match(/(\d+)\s*gsm/i);
    if (match && match[1]) {
        return `${match[1]} GSM`;
    }
    return "Standard";
};

export const getDisplaySize = (p: { name?: string; size?: string }): string => {
    if (p?.size) return p.size;
    if (!p || !p.name) return 'Standard';
    let s = p.name.split(' ')[0] || '';
    const nameLower = p.name.toLowerCase();
    if (nameLower.includes('top open') && !s.toLowerCase().includes('top')) s += ' Top Open';
    else if (nameLower.includes('side open') && !s.toLowerCase().includes('side')) s += ' Side Open';
    return s || 'Standard';
};

export const cleanSize = (s?: string | null): string => {
    if (!s) return '';
    return s.toString().toLowerCase()
        .replace(/[\u00D7\u2715×]/g, 'x')
        .replace(/[\(\)]/g, '')
        .replace(/\s+envelopes\b/g, '')
        .replace(/\s+envelope\b/g, '')
        .replace(/\s+/g, ' ')
        .trim();
};

export const normalizeProductName = (name?: string | null): string => {
    if (!name) return '';
    return cleanSize(name)
        .replace(/\s+envelopes\b/ig, '')
        .replace(/\s+envelope\b/ig, '')
        .replace(/\s+colour\b/ig, '')
        .replace(/\s+color\b/ig, '')
        .trim();
};

/**
 * Calculates the default stack height / width (in inches) for a Brown Box based on
 * paper GSM/weight and box capacity (250 pcs vs 500 pcs).
 * If 250 pcs has height H, 500 pcs has double the height (2 * H).
 * Examples from factory specification:
 * - 10x4.5 16kg (60 GSM) White (500 pcs) -> 6 inches (10x4.5x6 inches)
 * - 6x3.5 (500 pcs) -> 6 inches (6x3.5x6 inches)
 * - 12x5 31kg (80 GSM) Brown (250 pcs) -> 4.5 inches (12x5x4.5 inches)
 */
export const getDefaultBrownBoxHeightInches = (p: {
    name?: string;
    category?: string;
    size?: string;
    boxCapacity?: number | null;
    brownBoxHeightInches?: number;
}): number => {
    if (p.brownBoxHeightInches !== undefined && p.brownBoxHeightInches !== null && p.brownBoxHeightInches > 0) {
        return Number(p.brownBoxHeightInches);
    }

    const name = (p.name || '').toLowerCase();
    const cat = (p.category || '').toLowerCase();
    const capacity = p.boxCapacity || 500;
    const ratio = capacity / 250; // 1 for 250 pcs, 2 for 500 pcs

    // Base stack width in inches per 250 pieces
    let basePer250 = 3; // Default 3" per 250 pcs => 6" per 500 pcs (60 GSM / 16kg / 19kg / 23kg / Colour)

    if (name.includes('120 gsm') || name.includes('120gsm') || name.includes('130 gsm') || name.includes('140 gsm') || name.includes('150 gsm')) {
        basePer250 = 6;
    } else if (name.includes('100 gsm') || name.includes('100gsm') || name.includes('90 gsm') || name.includes('90gsm') || name.includes('36kg')) {
        basePer250 = 5;
    } else if (name.includes('80 gsm') || name.includes('80gsm') || name.includes('31kg') || name.includes('32.9kg')) {
        basePer250 = 4.5; // e.g., 12x5 31kg Brown (250 pcs) => 4.5 inches
    } else if (name.includes('70 gsm') || name.includes('70gsm') || name.includes('27kg') || name.includes('28.8kg')) {
        // For 70 GSM: 3.25" per 250 pcs or 6.5" per 500 pcs (or 4" for 250 pcs heavy)
        basePer250 = 3.25;
    } else if (name.includes('60 gsm') || name.includes('60gsm') || name.includes('16kg') || name.includes('23kg') || name.includes('50 gsm') || name.includes('19kg') || cat.includes('colour')) {
        basePer250 = 3; // 3" per 250 pcs => 6" per 500 pcs (e.g. 10x4.5 16kg White = 6 inches, 6x3.5 = 6 inches)
    }

    return Number((basePer250 * ratio).toFixed(2));
};

export const getBrownBoxDimensionString = (p: {
    name?: string;
    category?: string;
    size?: string;
    boxCapacity?: number | null;
    brownBoxHeightInches?: number;
    brownBoxDimension?: string;
}): string => {
    const rawSize = (p.size || (p.name ? p.name.split(' ')[0] : '10x4.5'))
        .replace(/top open/gi, '')
        .replace(/side open/gi, '')
        .trim();
    const heightInches = getDefaultBrownBoxHeightInches(p);
    if (p.brownBoxDimension && p.brownBoxDimension.trim()) {
        return p.brownBoxDimension.trim();
    }
    return `${rawSize}x${heightInches} inches`;
};


