(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SwissPostCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-6;

  // Official Swiss Post (Die Post) domestic private-customer tariffs (2025–2026)
  const LIMITS = Object.freeze({
    b5: Object.freeze({ length: 25.0, width: 17.6, thickStd: 2.0, thickMax: 5.0, weightStd: 100, weightMidi: 500 }),
    b4: Object.freeze({ length: 35.3, width: 25.0, thickMax: 2.0, weightMax: 1000 }),
    parcel: Object.freeze({ length: 100.0, width: 60.0, height: 60.0, weightMax: 30000 }),
    sperrgut: Object.freeze({ length: 250.0, girthMax: 400.0, weightMax: 30000 })
  });

  const RATES = Object.freeze({
    standard_b5: Object.freeze({ economy: 1.00, priority: 1.20 }),
    midi_b5: Object.freeze({ economy: 1.40, priority: 1.70 }),
    gross_b4: Object.freeze({ economy: 2.00, priority: 2.50 }),
    letter_thick_surcharge: 2.00,
    postpac_2: Object.freeze({ economy: 9.00, priority: 10.50, maxG: 2000 }),
    postpac_10: Object.freeze({ economy: 12.00, priority: 13.50, maxG: 10000 }),
    postpac_30: Object.freeze({ economy: 21.00, priority: 22.50, maxG: 30000 }),
    sperrgut: Object.freeze({ economy: 31.00, priority: 32.50, maxG: 30000 }),
    online_discount: 1.50
  });

  const PRESETS = Object.freeze({
    b5_std: Object.freeze({ lengthCm: 22, widthCm: 16, heightCm: 1.0, weightG: 80, irregular: false }),
    b5_midi: Object.freeze({ lengthCm: 24, widthCm: 17, heightCm: 1.5, weightG: 350, irregular: false }),
    b4_large: Object.freeze({ lengthCm: 32, widthCm: 23, heightCm: 1.5, weightG: 650, irregular: false }),
    pac_2: Object.freeze({ lengthCm: 35, widthCm: 25, heightCm: 12, weightG: 1500, irregular: false }),
    pac_10: Object.freeze({ lengthCm: 55, widthCm: 38, heightCm: 28, weightG: 6000, irregular: false }),
    pac_30: Object.freeze({ lengthCm: 80, widthCm: 50, heightCm: 40, weightG: 18000, irregular: false }),
    sperrgut: Object.freeze({ lengthCm: 120, widthCm: 35, heightCm: 25, weightG: 8000, irregular: false })
  });

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function normalizeInput(raw = {}) {
    return {
      lengthCm: round2(clamp(raw.lengthCm, 0.1, 500, 22)),
      widthCm: round2(clamp(raw.widthCm, 0.1, 500, 16)),
      heightCm: round2(clamp(raw.heightCm, 0.1, 500, 1.0)),
      weightG: Math.round(clamp(raw.weightG, 1, 100000, 80)),
      speed: raw.speed === 'priority' ? 'priority' : 'economy',
      onlineLabel: Boolean(raw.onlineLabel),
      irregular: Boolean(raw.irregular)
    };
  }

  function standardParcelTierForWeight(weightG) {
    if (weightG <= RATES.postpac_2.maxG) return { tierId: 'postpac_2', rates: RATES.postpac_2 };
    if (weightG <= RATES.postpac_10.maxG) return { tierId: 'postpac_10', rates: RATES.postpac_10 };
    return { tierId: 'postpac_30', rates: RATES.postpac_30 };
  }

  function evaluateShipment(raw = {}) {
    const input = normalizeInput(raw);
    const dims = [input.lengthCm, input.widthCm, input.heightCm].sort((a, b) => b - a);
    const [d1, d2, d3] = dims; // d1 >= d2 >= d3
    const gurtmassCm = round2(d1 + 2 * (d2 + d3));
    const w = input.weightG;

    // 1. Over Swiss Post domestic maximum limits (> 250 cm, Gurtmass > 400 cm, or > 30 kg)
    const overReasons = [];
    if (d1 > LIMITS.sperrgut.length + EPS) overReasons.push('length_over_250');
    if (gurtmassCm > LIMITS.sperrgut.girthMax + EPS) overReasons.push('gurtmass_over_400');
    if (w > LIMITS.sperrgut.weightMax) overReasons.push('weight_over_30kg');

    if (overReasons.length > 0) {
      return {
        input,
        sortedDims: dims,
        gurtmassCm,
        productId: 'over_limit',
        category: 'over_limit',
        status: 'over',
        economyBase: null,
        priorityBase: null,
        economyFinal: null,
        priorityFinal: null,
        selectedPrice: null,
        onlineEligible: false,
        onlineDiscountApplied: 0,
        thicknessSurcharge: 0,
        bulkyReasons: [],
        overReasons,
        jumpReason: null,
        equivalentParcelDiff: null,
        tierWeightCapG: LIMITS.sperrgut.weightMax,
        weightHeadroomG: LIMITS.sperrgut.weightMax - w
      };
    }

    // 2. Letter eligibility checks (non-irregular only)
    const fitsB5Footprint = !input.irregular && d1 <= LIMITS.b5.length + EPS && d2 <= LIMITS.b5.width + EPS;
    const fitsB4Footprint = !input.irregular && d1 <= LIMITS.b4.length + EPS && d2 <= LIMITS.b4.width + EPS;

    // 2a. B5 Standard / Midi (<= 2 cm thick, <= 500 g)
    if (fitsB5Footprint && d3 <= LIMITS.b5.thickStd + EPS && w <= LIMITS.b5.weightMidi) {
      const isStd = w <= LIMITS.b5.weightStd;
      const productId = isStd ? 'standard_b5' : 'midi_b5';
      const base = RATES[productId];
      const cap = isStd ? LIMITS.b5.weightStd : LIMITS.b5.weightMidi;
      return {
        input,
        sortedDims: dims,
        gurtmassCm,
        productId,
        category: 'letter',
        status: 'letter',
        economyBase: base.economy,
        priorityBase: base.priority,
        economyFinal: base.economy,
        priorityFinal: base.priority,
        selectedPrice: base[input.speed],
        onlineEligible: false,
        onlineDiscountApplied: 0,
        thicknessSurcharge: 0,
        bulkyReasons: [],
        overReasons: [],
        jumpReason: null,
        equivalentParcelDiff: null,
        tierWeightCapG: cap,
        weightHeadroomG: cap - w
      };
    }

    // 2b. B5 with thickness surcharge (2.0 < d3 <= 5.0 cm, <= 500 g)
    if (fitsB5Footprint && d3 > LIMITS.b5.thickStd + EPS && d3 <= LIMITS.b5.thickMax + EPS && w <= LIMITS.b5.weightMidi) {
      const isStd = w <= LIMITS.b5.weightStd;
      const base = isStd ? RATES.standard_b5 : RATES.midi_b5;
      const sur = RATES.letter_thick_surcharge;
      const eco = round2(base.economy + sur);
      const pri = round2(base.priority + sur);
      const cap = isStd ? LIMITS.b5.weightStd : LIMITS.b5.weightMidi;
      return {
        input,
        sortedDims: dims,
        gurtmassCm,
        productId: isStd ? 'standard_b5_thick' : 'midi_b5_thick',
        category: 'letter_surcharge',
        status: 'surcharge',
        economyBase: eco,
        priorityBase: pri,
        economyFinal: eco,
        priorityFinal: pri,
        selectedPrice: input.speed === 'priority' ? pri : eco,
        onlineEligible: false,
        onlineDiscountApplied: 0,
        thicknessSurcharge: sur,
        bulkyReasons: [],
        overReasons: [],
        jumpReason: 'b5_thickness',
        equivalentParcelDiff: null,
        tierWeightCapG: cap,
        weightHeadroomG: cap - w
      };
    }

    // 2c. B4 Grossbrief (<= 35.3 x 25 x 2 cm, <= 1000 g)
    if (fitsB4Footprint && d3 <= LIMITS.b4.thickMax + EPS && w <= LIMITS.b4.weightMax) {
      const base = RATES.gross_b4;
      return {
        input,
        sortedDims: dims,
        gurtmassCm,
        productId: 'gross_b4',
        category: 'letter',
        status: 'letter',
        economyBase: base.economy,
        priorityBase: base.priority,
        economyFinal: base.economy,
        priorityFinal: base.priority,
        selectedPrice: base[input.speed],
        onlineEligible: false,
        onlineDiscountApplied: 0,
        thicknessSurcharge: 0,
        bulkyReasons: [],
        overReasons: [],
        jumpReason: null,
        equivalentParcelDiff: null,
        tierWeightCapG: LIMITS.b4.weightMax,
        weightHeadroomG: LIMITS.b4.weightMax - w
      };
    }

    // 3. Sperrgut (Bulky goods) check: irregular OR d1 > 100 cm OR d2 > 60 cm
    const bulkyReasons = [];
    if (input.irregular) bulkyReasons.push('irregular_shape');
    if (d1 > LIMITS.parcel.length + EPS) bulkyReasons.push('length_over_100');
    if (d2 > LIMITS.parcel.width + EPS) bulkyReasons.push('width_over_60');

    const discount = input.onlineLabel ? RATES.online_discount : 0;

    if (bulkyReasons.length > 0) {
      const ecoBase = RATES.sperrgut.economy;
      const priBase = RATES.sperrgut.priority;
      const ecoFinal = round2(ecoBase - discount);
      const priFinal = round2(priBase - discount);
      const stdTier = standardParcelTierForWeight(w);
      const diff = round2(ecoBase - stdTier.rates.economy);
      return {
        input,
        sortedDims: dims,
        gurtmassCm,
        productId: 'sperrgut',
        category: 'bulky',
        status: 'bulky',
        economyBase: ecoBase,
        priorityBase: priBase,
        economyFinal: ecoFinal,
        priorityFinal: priFinal,
        selectedPrice: input.speed === 'priority' ? priFinal : ecoFinal,
        onlineEligible: true,
        onlineDiscountApplied: discount,
        thicknessSurcharge: 0,
        bulkyReasons,
        overReasons: [],
        jumpReason: 'bulky_tier',
        equivalentParcelDiff: diff > 0 ? diff : null,
        tierWeightCapG: RATES.sperrgut.maxG,
        weightHeadroomG: RATES.sperrgut.maxG - w
      };
    }

    // 4. Standard PostPac Parcel (<= 100 x 60 x 60 cm, <= 30 kg)
    const { tierId, rates } = standardParcelTierForWeight(w);
    const ecoFinal = round2(rates.economy - discount);
    const priFinal = round2(rates.priority - discount);

    // Detect why an envelope-sized item jumped into PostPac parcel
    let jumpReason = null;
    if (fitsB4Footprint && w <= LIMITS.b4.weightMax && d3 > LIMITS.b4.thickMax + EPS) {
      jumpReason = fitsB5Footprint && w <= LIMITS.b5.weightMidi ? 'b5_over_5cm' : 'b4_over_2cm';
    } else if (fitsB4Footprint && w > LIMITS.b4.weightMax && d3 <= LIMITS.b4.thickMax + EPS) {
      jumpReason = 'letter_over_1kg';
    }

    return {
      input,
      sortedDims: dims,
      gurtmassCm,
      productId: tierId,
      category: 'parcel',
      status: 'parcel',
      economyBase: rates.economy,
      priorityBase: rates.priority,
      economyFinal: ecoFinal,
      priorityFinal: priFinal,
      selectedPrice: input.speed === 'priority' ? priFinal : ecoFinal,
      onlineEligible: true,
      onlineDiscountApplied: discount,
      thicknessSurcharge: 0,
      bulkyReasons: [],
      overReasons: [],
      jumpReason,
      equivalentParcelDiff: null,
      tierWeightCapG: rates.maxG,
      weightHeadroomG: rates.maxG - w
    };
  }

  return {
    LIMITS,
    RATES,
    PRESETS,
    normalizeInput,
    evaluateShipment
  };
});
