/**
 * Ready-made lines for recall campaigns, tied to the Indian health calendar.
 * `months` are 1–12; a template is "in season" in those months.
 */
export type SeasonalTemplate = {
  key: string;
  label: string;
  months: number[];
  text: string;
};

export const SEASONAL_TEMPLATES: SeasonalTemplate[] = [
  {
    key: "monsoon_fever",
    label: "Monsoon fevers",
    months: [6, 7, 8, 9],
    text: "Dengue and malaria rise in the rains. If you have fever or body ache, come in early for a check and a quick test.",
  },
  {
    key: "flu_shot",
    label: "Flu vaccine",
    months: [3, 4, 9, 10],
    text: "The yearly flu vaccine is in. Book a short visit to get yours, especially if you are over 50 or have diabetes or asthma.",
  },
  {
    key: "summer_heat",
    label: "Summer heat",
    months: [4, 5, 6],
    text: "Hot days ahead. Drink plenty of water and watch for dizziness. Book a visit if you are on BP or sugar medicines and feel unwell.",
  },
  {
    key: "winter_breathing",
    label: "Winter breathing",
    months: [11, 12, 1, 2],
    text: "Cold air and smog can make asthma and cough worse. Book a check if your breathing is harder than usual.",
  },
  {
    key: "festive_sugar",
    label: "Festive season sugar check",
    months: [10, 11, 12, 1],
    text: "Festivals bring sweets. If you have diabetes, a quick sugar and HbA1c check keeps you on track.",
  },
  {
    key: "school_checkup",
    label: "Back to school",
    months: [3, 4, 5, 6],
    text: "New school year: book your child's check-up, eye test and vaccine catch-up before term starts.",
  },
  {
    key: "yearly_checkup",
    label: "Yearly health check",
    months: [],
    text: "It's been a while since your last visit. A yearly check with BP, sugar and cholesterol takes under an hour.",
  },
];

/** In-season templates first (for the IST month), then the rest; each flagged. */
export function templatesForMonth(month: number) {
  const tagged = SEASONAL_TEMPLATES.map((t) => ({
    ...t,
    inSeason: t.months.includes(month),
  }));
  return [
    ...tagged.filter((t) => t.inSeason),
    ...tagged.filter((t) => !t.inSeason),
  ];
}
