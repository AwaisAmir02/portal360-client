export type IndustryStandardKey = "ANZSIC_2006";

export const INDUSTRY_STANDARDS: Array<{ key: IndustryStandardKey; label: string; desc: string }> = [
  {
    key: "ANZSIC_2006",
    label: "ANZSIC 2006",
    desc: "Australian & NZ Standard Industrial Classification (Division + Subdivision)",
  },
];

export type IndustrySubdivision = {
  code: string; // 2-digit subdivision code, e.g. "70"
  title: string;
};

export type IndustryDivision = {
  code: string; // letter, e.g. "M"
  title: string;
  subdivisions: IndustrySubdivision[];
};

/**
 * ANZSIC 2006 divisions + subdivisions (2-digit).
 * Source: ABS “Division and subdivision codes and titles” (ANZSIC 2006 Rev 2.0).
 */
export const ANZSIC_2006_DIVISIONS: IndustryDivision[] = [
  {
    code: "A",
    title: "Agriculture, Forestry and Fishing",
    subdivisions: [
      { code: "01", title: "Agriculture" },
      { code: "02", title: "Aquaculture" },
      { code: "03", title: "Forestry and Logging" },
      { code: "04", title: "Fishing, Hunting and Trapping" },
      { code: "05", title: "Agriculture, Forestry and Fishing Support Services" },
    ],
  },
  {
    code: "B",
    title: "Mining",
    subdivisions: [
      { code: "06", title: "Coal Mining" },
      { code: "07", title: "Oil and Gas Extraction" },
      { code: "08", title: "Metal Ore Mining" },
      { code: "09", title: "Non-Metallic Mineral Mining and Quarrying" },
      { code: "10", title: "Exploration and Other Mining Support Services" },
    ],
  },
  {
    code: "C",
    title: "Manufacturing",
    subdivisions: [
      { code: "11", title: "Food Product Manufacturing" },
      { code: "12", title: "Beverage and Tobacco Product Manufacturing" },
      { code: "13", title: "Textile, Leather, Clothing and Footwear Manufacturing" },
      { code: "14", title: "Wood Product Manufacturing" },
      { code: "15", title: "Pulp, Paper and Converted Paper Product Manufacturing" },
      { code: "16", title: "Printing (including the Reproduction of Recorded Media)" },
      { code: "17", title: "Petroleum and Coal Product Manufacturing" },
      { code: "18", title: "Basic Chemical and Chemical Product Manufacturing" },
      { code: "19", title: "Polymer Product and Rubber Product Manufacturing" },
      { code: "20", title: "Non-Metallic Mineral Product Manufacturing" },
      { code: "21", title: "Primary Metal and Metal Product Manufacturing" },
      { code: "22", title: "Fabricated Metal Product Manufacturing" },
      { code: "23", title: "Transport Equipment Manufacturing" },
      { code: "24", title: "Machinery and Equipment Manufacturing" },
      { code: "25", title: "Furniture and Other Manufacturing" },
    ],
  },
  {
    code: "D",
    title: "Electricity, Gas, Water and Waste Services",
    subdivisions: [
      { code: "26", title: "Electricity Supply" },
      { code: "27", title: "Gas Supply" },
      { code: "28", title: "Water Supply, Sewerage and Drainage Services" },
      { code: "29", title: "Waste Collection, Treatment and Disposal Services" },
    ],
  },
  {
    code: "E",
    title: "Construction",
    subdivisions: [
      { code: "30", title: "Building Construction" },
      { code: "31", title: "Heavy and Civil Engineering Construction" },
      { code: "32", title: "Construction Services" },
    ],
  },
  {
    code: "F",
    title: "Wholesale Trade",
    subdivisions: [
      { code: "33", title: "Basic Material Wholesaling" },
      { code: "34", title: "Machinery and Equipment Wholesaling" },
      { code: "35", title: "Motor Vehicle and Motor Vehicle Parts Wholesaling" },
      { code: "36", title: "Grocery, Liquor and Tobacco Product Wholesaling" },
      { code: "37", title: "Other Goods Wholesaling" },
      { code: "38", title: "Commission-Based Wholesaling" },
    ],
  },
  {
    code: "G",
    title: "Retail Trade",
    subdivisions: [
      { code: "39", title: "Motor Vehicle and Motor Vehicle Parts Retailing" },
      { code: "40", title: "Fuel Retailing" },
      { code: "41", title: "Food Retailing" },
      { code: "42", title: "Other Store-Based Retailing" },
      { code: "43", title: "Non-Store Retailing and Retail Commission-Based Buying and/or Selling" },
    ],
  },
  {
    code: "H",
    title: "Accommodation and Food Services",
    subdivisions: [
      { code: "44", title: "Accommodation" },
      { code: "45", title: "Food and Beverage Services" },
    ],
  },
  {
    code: "I",
    title: "Transport, Postal and Warehousing",
    subdivisions: [
      { code: "46", title: "Road Transport" },
      { code: "47", title: "Rail Transport" },
      { code: "48", title: "Water Transport" },
      { code: "49", title: "Air and Space Transport" },
      { code: "50", title: "Other Transport" },
      { code: "51", title: "Postal and Courier Pick-up and Delivery Services" },
      { code: "52", title: "Transport Support Services" },
      { code: "53", title: "Warehousing and Storage Services" },
    ],
  },
  {
    code: "J",
    title: "Information Media and Telecommunications",
    subdivisions: [
      { code: "54", title: "Publishing (except Internet and Music Publishing)" },
      { code: "55", title: "Motion Picture and Sound Recording Activities" },
      { code: "56", title: "Broadcasting (except Internet)" },
      { code: "57", title: "Internet Publishing and Broadcasting" },
      { code: "58", title: "Telecommunications Services" },
      { code: "59", title: "Internet Service Providers, Web Search Portals and Data Processing Services" },
      { code: "60", title: "Library and Other Information Services" },
    ],
  },
  {
    code: "K",
    title: "Financial and Insurance Services",
    subdivisions: [
      { code: "62", title: "Finance" },
      { code: "63", title: "Insurance and Superannuation Funds" },
      { code: "64", title: "Auxiliary Finance and Insurance Services" },
    ],
  },
  {
    code: "L",
    title: "Rental, Hiring and Real Estate Services",
    subdivisions: [
      { code: "66", title: "Rental and Hiring Services (except Real Estate)" },
      { code: "67", title: "Property Operators and Real Estate Services" },
    ],
  },
  {
    code: "M",
    title: "Professional, Scientific and Technical Services",
    subdivisions: [
      { code: "69", title: "Professional, Scientific and Technical Services (Except Computer System Design and Related Services)" },
      { code: "70", title: "Computer System Design and Related Services" },
    ],
  },
  {
    code: "N",
    title: "Administrative and Support Services",
    subdivisions: [
      { code: "72", title: "Administrative Services" },
      { code: "73", title: "Building Cleaning, Pest Control and Other Support Services" },
    ],
  },
  {
    code: "O",
    title: "Public Administration and Safety",
    subdivisions: [
      { code: "75", title: "Public Administration" },
      { code: "76", title: "Defence" },
      { code: "77", title: "Public Order, Safety and Regulatory Services" },
    ],
  },
  {
    code: "P",
    title: "Education and Training",
    subdivisions: [
      { code: "80", title: "Preschool and School Education" },
      { code: "81", title: "Tertiary Education" },
      { code: "82", title: "Adult, Community and Other Education" },
    ],
  },
  {
    code: "Q",
    title: "Health Care and Social Assistance",
    subdivisions: [
      { code: "84", title: "Hospitals" },
      { code: "85", title: "Medical and Other Health Care Services" },
      { code: "86", title: "Residential Care Services" },
      { code: "87", title: "Social Assistance Services" },
    ],
  },
  {
    code: "R",
    title: "Arts and Recreation Services",
    subdivisions: [
      { code: "89", title: "Heritage Activities" },
      { code: "90", title: "Creative and Performing Arts Activities" },
      { code: "91", title: "Sport and Recreation Activities" },
      { code: "92", title: "Gambling Activities" },
    ],
  },
  {
    code: "S",
    title: "Other Services",
    subdivisions: [
      { code: "94", title: "Repair and Maintenance" },
      { code: "95", title: "Personal and Other Services" },
      { code: "96", title: "Private Households Employing Staff and Undifferentiated Goods- and Service-Producing Activities of Households for Own Use" },
    ],
  },
];

export function formatIndustryValue(opts: { standard: IndustryStandardKey; code: string; title: string }) {
  return `${opts.standard}:${opts.code} ${opts.title}`;
}

export function parseIndustryValue(v: unknown): { standard?: string; code?: string; title?: string } {
  if (typeof v !== "string") return {};
  const s = v.trim();
  const m = /^([A-Z0-9_]+):(\d{2})\s+(.+)$/.exec(s);
  if (!m) return {};
  return { standard: m[1], code: m[2], title: m[3] };
}

