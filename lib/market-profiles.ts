import type { MarketProfile, MarketId } from "@/types";

export const MARKET_PROFILES: Record<MarketId, MarketProfile> = {
  IN: {
    id: "IN",
    label: "India",
    currencySymbol: "₹",
    currencyCode: "INR",
    unitSystem: "metric",
    areaUnit: "sq ft",
    tiers: [
      "Economy (₹500–1,000/sq ft)",
      "Mid-range (₹1,000–2,500/sq ft)",
      "Premium (₹2,500–5,000/sq ft)",
      "Luxury (₹5,000+/sq ft)",
    ],
    culturalRules: [
      {
        key: "vastu",
        label: "Vastu Shastra compliance",
        description: "Flag rooms/layouts that violate Vastu direction rules",
        defaultEnabled: true,
      },
      {
        key: "pooja_room",
        label: "Pooja room placement",
        description: "Reserve NE corner for prayer room per Vastu guidelines",
        defaultEnabled: true,
      },
      {
        key: "shoe_rack_placement",
        label: "Shoe rack placement",
        description: "Keep shoe storage away from North / NE as per convention",
        defaultEnabled: false,
      },
    ],
  },
  US: {
    id: "US",
    label: "United States",
    currencySymbol: "$",
    currencyCode: "USD",
    unitSystem: "imperial",
    areaUnit: "sq ft",
    tiers: [
      "Budget ($50–100/sq ft)",
      "Mid-range ($100–250/sq ft)",
      "High-end ($250–500/sq ft)",
      "Luxury ($500+/sq ft)",
    ],
    culturalRules: [
      {
        key: "feng_shui",
        label: "Feng Shui principles",
        description: "Apply Bagua map and chi-flow recommendations",
        defaultEnabled: false,
      },
    ],
  },
  UK: {
    id: "UK",
    label: "United Kingdom",
    currencySymbol: "£",
    currencyCode: "GBP",
    unitSystem: "metric",
    areaUnit: "m²",
    tiers: [
      "Budget (£500–1,000/m²)",
      "Mid-range (£1,000–2,500/m²)",
      "High-end (£2,500–5,000/m²)",
      "Luxury (£5,000+/m²)",
    ],
    culturalRules: [],
  },
  AE: {
    id: "AE",
    label: "UAE",
    currencySymbol: "AED",
    currencyCode: "AED",
    unitSystem: "metric",
    areaUnit: "sq ft",
    tiers: [
      "Standard (AED 300–600/sq ft)",
      "Premium (AED 600–1,200/sq ft)",
      "Luxury (AED 1,200–2,500/sq ft)",
      "Ultra-luxury (AED 2,500+/sq ft)",
    ],
    culturalRules: [
      {
        key: "majlis",
        label: "Majlis / guest reception room",
        description: "Include dedicated formal guest room separate from family areas",
        defaultEnabled: true,
      },
      {
        key: "prayer_room",
        label: "Musalla / prayer space",
        description: "Allocate a dedicated prayer nook facing Qibla direction",
        defaultEnabled: true,
      },
    ],
  },
  SG: {
    id: "SG",
    label: "Singapore",
    currencySymbol: "S$",
    currencyCode: "SGD",
    unitSystem: "metric",
    areaUnit: "m²",
    tiers: [
      "Budget (S$200–400/m²)",
      "Mid-range (S$400–800/m²)",
      "High-end (S$800–1,500/m²)",
      "Luxury (S$1,500+/m²)",
    ],
    culturalRules: [
      {
        key: "feng_shui",
        label: "Feng Shui principles",
        description: "Apply Bagua map and chi-flow recommendations",
        defaultEnabled: true,
      },
    ],
  },
};

export const MARKET_LIST = Object.values(MARKET_PROFILES);

export function getMarket(id: MarketId): MarketProfile {
  return MARKET_PROFILES[id];
}

export const DESIGN_STYLES = [
  "Contemporary",
  "Modern",
  "Traditional",
  "Minimalist",
  "Industrial",
  "Scandinavian",
  "Bohemian",
  "Art Deco",
  "Rustic / Farmhouse",
  "Transitional",
];

export const PROPERTY_TYPES: Record<string, string[]> = {
  Residential: ["Apartment", "Villa / Bungalow", "Studio", "Penthouse", "Row House"],
  Commercial: ["Office", "Retail / Showroom", "Café / Restaurant", "Co-working Space"],
  Hospitality: ["Hotel Room", "Suite", "Lobby", "Spa"],
};

export const FREE_PROJECT_LIMIT = 3;
