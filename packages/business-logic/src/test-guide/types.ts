/** Topics on /test-guide, in the order they are shown. */
export const TEST_GUIDE_GROUPS = {
  blood: "Blood count",
  sugar: "Sugar and diabetes",
  cholesterol: "Cholesterol",
  liver: "Liver and digestion",
  kidney: "Kidney",
  minerals: "Salts and minerals",
  thyroid: "Thyroid",
  vitamins: "Vitamins and iron",
  hormones: "Hormones and fertility",
  heart: "Heart and clotting",
  infection: "Infection",
  immune: "Joints and immunity",
  urine: "Urine and stool",
} as const;

export type TestGuideGroup = keyof typeof TEST_GUIDE_GROUPS;

export type TestGuideRange = { who: string; value: string };

/** One test, explained for patients. Our own wording; ranges are checked against the sources. */
export type TestGuideEntry = {
  slug: string;
  name: string;
  /** Other names people see on a report or search for. */
  aka: string[];
  group: TestGuideGroup;
  sample: string;
  prepare: string;
  measures: string;
  why: string[];
  ranges: TestGuideRange[];
  /** What a high result can mean. For yes/no tests: what a positive result can mean. */
  high: string[];
  /** What a low result can mean. For yes/no tests: what a negative result means. */
  low: string[];
  /** The answer is positive or negative, not a number. */
  yesNo?: boolean;
  seeDoctor: string;
  /** Done only in a hospital, so no booking link. */
  hospitalOnly?: boolean;
  /** Speciality slug of the doctor to ask. */
  speciality: string;
  /** Key in LAB_TESTS when patients can track this result. */
  trackKey?: string;
  /** Pages the facts were checked against. */
  sources: string[];
};
