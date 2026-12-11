// Core domain model for FuelUp. All persisted records are plain JSON-serialisable objects
// so they can be exported, imported and (later) synchronised without transformation.

/** Local calendar date, `YYYY-MM-DD`. */
export type DateKey = string;
/** 24-hour local clock time, `HH:MM`. */
export type ClockTime = string;

export type ShiftType = 'morning' | 'evening' | 'off';
export type BlockId = 'breakfast' | 'am_snack' | 'lunch' | 'pm_snack' | 'dinner' | 'evening_snack';
/** What kind of food suits an eating block. */
export type SlotKind = 'breakfast' | 'meal' | 'snack' | 'drink';

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface BlockTemplate {
  id: BlockId;
  label: string;
  time: ClockTime;
  enabled: boolean;
  /** Slot kinds acceptable for this block, most preferred first. */
  kinds: SlotKind[];
}

/**
 * A kind of day. `morning` and `evening` are the first and second work-shift slots (their names
 * and hours are user-defined and may be any times, including overnight); `off` is a day off.
 */
export interface ShiftDefinition {
  type: ShiftType;
  label: string;
  /** Work hours, null for days off. An end earlier than the start means an overnight shift. */
  start: ClockTime | null;
  end: ClockTime | null;
  /** Typical wake and bed times on this kind of day; used to suggest eating times. */
  wake: ClockTime | null;
  bed: ClockTime | null;
  /** Unused shift slots are hidden (the day-off slot is always enabled). */
  enabled: boolean;
  blocks: BlockTemplate[];
}

export type PatternPreset = 'fixed' | 'weekends' | 'varies' | 'none';

/**
 * Repeating shift pattern of 1–4 weeks. `cycle[0]` is the Monday of `anchorDate`'s week.
 */
export interface ShiftPattern {
  anchorDate: DateKey; // always a Monday
  /** One entry per day, Monday first; length is a multiple of 7 (1–4 weeks). */
  cycle: ShiftType[];
  preset?: PatternPreset;
}

export interface BlockOverride {
  time?: ClockTime;
  enabled?: boolean;
}

export interface DayOverride {
  date: DateKey;
  shift?: ShiftType;
  blocks?: Partial<Record<BlockId, BlockOverride>>;
  note?: string;
}

export interface TargetChange {
  date: DateKey;
  calories: number | null;
  protein: number | null;
  note: string;
}

export interface Profile {
  name: string;
  age: number | null;
  heightIn: number | null;
  startWeightLb: number | null;
  milestones: number[];
  /** Optional goal weight (no deadline). */
  goalWeightLb?: number | null;
}

export interface ReminderSettings {
  enabled: boolean;
  leadMinutes: number;
  /** Tracking mode: nudge after this many hours without eating (0 = off). */
  gapHours: number;
}

/** 'track' = just log food and weight (default); 'schedule' = eating blocks, meal plan and shifts. */
export type AppMode = 'track' | 'schedule';

export interface PlannerSettings {
  maxPrepMinutes: number | null;
  /** On work days, blocks during the shift only use meals marked available at work / portable. */
  workBlocksUseWorkMeals: boolean;
  /** Dinner leftovers become the next day's lunch when the recipe is leftover-friendly. */
  chainLeftovers: boolean;
  /** Prefer recipes using what is already in the pantry and saved leftovers. */
  preferPantry: boolean;
}

export interface Settings {
  id: 'settings';
  schemaVersion: number;
  onboarded: boolean;
  safetyAcknowledgedAt: string | null;
  profile: Profile;
  /** Clinician-directed daily calorie target. Null until the user enters one. Never changed automatically. */
  calorieTarget: number | null;
  proteinTarget: number | null;
  targetNote: string;
  targetHistory: TargetChange[];
  shifts: Record<ShiftType, ShiftDefinition>;
  pattern: ShiftPattern;
  /** Hour (0-6) before which food is counted toward the previous day — useful after late shifts. */
  dayStartHour: number;
  theme: 'system' | 'light' | 'dark';
  reminders: ReminderSettings;
  planner: PlannerSettings;
  mode: AppMode;
  movement: MovementSettings;
}

export type FoodCategory = 'breakfast' | 'protein' | 'carb' | 'fruit' | 'vegetable' | 'snack_drink' | 'other';
/**
 * preferred/tolerated/disliked describe taste. allergy and restriction are hard exclusions
 * and are shown as warnings rather than as preferences.
 */
export type Preference = 'preferred' | 'tolerated' | 'disliked' | 'allergy' | 'restriction';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  preference: Preference;
  /** Words matched against ingredient names (lowercase). Used for dislikes, allergies and restrictions. */
  keywords: string[];
  preparations: string[];
  notes: string;
  custom?: boolean;
}

export type Aisle = 'produce' | 'meat' | 'dairy' | 'bakery' | 'frozen' | 'pantry' | 'drinks' | 'other';

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  /** Estimated nutrition for one `unit`. */
  per: Nutrition;
  aisle: Aisle;
}

export interface RecipeIngredient {
  ingredientId: string;
  qty: number;
  note?: string;
  optional?: boolean;
}

export type RecipeTag =
  | 'portable'
  | 'no-cook'
  | 'make-ahead'
  | 'leftover-friendly'
  | 'calorie-dense'
  | 'milk-based'
  | 'low-appetite'
  | 'work-friendly'
  | 'freezer';

export interface Recipe {
  id: string;
  name: string;
  description: string;
  kinds: SlotKind[];
  prepMinutes: number;
  /** Number of servings the ingredient list yields. */
  yield: number;
  servingSize: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  storage: string;
  substitutions: string[];
  tags: RecipeTag[];
  /** Preference food ids featured in this recipe. */
  foodIds: string[];
  /** Manually entered per-serving nutrition (custom recipes); otherwise computed from ingredients. */
  nutritionOverride?: Nutrition;
  custom?: boolean;
}

export interface RecipeMeta {
  recipeId: string;
  favorite: boolean;
  availableAtWork: boolean;
  hidden: boolean;
}

export interface PlanEntry {
  id: string; // `${date}|${blockId}`
  date: DateKey;
  blockId: BlockId;
  recipeId: string | null;
  /** Servings to eat. */
  servings: number;
  locked: boolean;
  source: 'generated' | 'manual' | 'leftover';
  leftoverId?: string;
}

export type PortionKey = 'few_bites' | 'quarter' | 'half' | 'three_quarter' | 'full' | 'custom';

export interface LogEntry {
  id: string;
  date: DateKey;
  blockId: BlockId | null;
  loggedAt: string; // ISO timestamp
  recipeId: string | null;
  name: string;
  /** Servings that were served (planned amount). */
  servings: number;
  portion: PortionKey;
  /** Fraction of the served amount actually eaten (0..2). */
  fraction: number;
  /** Nutrition actually consumed. */
  nutrition: Nutrition;
  note: string;
  /** Logged from the food list (builtin id, "off:…" online, or "mine:…" custom). */
  foodId?: string;
  /** Food name without the amount, for recognising it again later. */
  foodName?: string;
  /** Label of one serving, for custom/online foods. */
  foodLabel?: string;
  /** Amount as entered, e.g. 2 + "slice". */
  amount?: number;
  unit?: string;
}

export interface Leftover {
  id: string;
  recipeId: string | null;
  name: string;
  servings: number;
  /** Nutrition for the whole saved amount. */
  nutrition: Nutrition;
  savedAt: string;
  useBy: DateKey;
  status: 'available' | 'eaten' | 'discarded';
  /** Plan block it was saved from, if any. */
  fromPlanId?: string;
}

export interface WeightEntry {
  id: string;
  date: DateKey;
  weightLb: number;
  note: string;
}

export interface JournalEntry {
  date: DateKey;
  hunger: number | null; // 1-5
  interest: number | null; // 1-5
  energy: number | null; // 1-5
  sleepHours: number | null;
  caffeine: number | null; // servings
  cannabis: boolean | null;
  coldExtremities: boolean | null;
  nausea: boolean | null;
  earlyFullness: boolean | null;
  /** How stiff the body felt on waking, 1 (loose) – 5 (very stiff). */
  stiffness?: number | null;
  notes: string;
}

export type MovementSlot = 'wake' | 'midshift' | 'aftershift' | 'afternoon' | 'winddown';

export interface MovementSettings {
  /** Show movement suggestions on Today and the Move screen. */
  enabled: boolean;
  /** Include routine times in the calendar (.ics) export. */
  includeInCalendar: boolean;
  /** Offer the light bodyweight routine on days off (off by default; check with care team). */
  suggestStrength: boolean;
  /** Minutes before breakfast for the wake-up routine. */
  wakeLeadMinutes: number;
}

/** A completed (or partly completed) routine. */
export interface MovementSession {
  id: string;
  date: DateKey;
  routineId: string;
  slot: MovementSlot | null;
  completedAt: string;
  stepsDone: number;
  stepsTotal: number;
}

export interface PantryItem {
  id: string;
  ingredientId: string | null;
  name: string;
  /** Null means "have enough" without tracking an amount. */
  qty: number | null;
  unit: string;
}

export interface GroceryItem {
  id: string;
  ingredientId: string | null;
  name: string;
  qty: number | null;
  unit: string;
  aisle: Aisle;
  checked: boolean;
  manual: boolean;
}

export interface BackupFile {
  app: 'fuelup';
  schemaVersion: number;
  exportedAt: string;
  data: BackupData;
}

export interface BackupData {
  settings: Settings[];
  foods: FoodItem[];
  recipes: Recipe[];
  recipeMeta: RecipeMeta[];
  plan: PlanEntry[];
  logs: LogEntry[];
  leftovers: Leftover[];
  weights: WeightEntry[];
  journal: JournalEntry[];
  pantry: PantryItem[];
  grocery: GroceryItem[];
  overrides: DayOverride[];
  movement: MovementSession[];
}
