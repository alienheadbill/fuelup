import { describe, expect, it } from 'vitest';
import { ocrNumber, parseNutritionLabel, servingGrams } from '../src/lib/labelParser';

const US = `Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
Calories 230
% Daily Value*
Total Fat 8g 10%
Saturated Fat 1g 5%
Trans Fat 0g
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Includes 10g Added Sugars 20%
Protein 3g`;

describe('nutrition label parser', () => {
  it('reads a standard US label', () => {
    const v = parseNutritionLabel(US);
    expect(v).toMatchObject({ calories: 230, fat: 8, carbs: 37, protein: 3, servingsPerContainer: 8, per100g: false, found: 4 });
    expect(v.servingSize).toBe('2/3 cup (55g)');
  });
  it('copes with OCR mistakes', () => {
    const v = parseNutritionLabel(`Nutrition Facts\nServing Size 1 bar (40 g)\nCalories 19O\nTota1 Fat 7 g\nTotal Carbohydrate 29q\nProtein 3q`);
    expect(v).toMatchObject({ calories: 190, carbs: 29, protein: 3 });
    expect(servingGrams(v.servingSize)).toBe(40);
  });
  it('handles the big calories number on its own line and the old format', () => {
    const v = parseNutritionLabel(`Servings Per Container About 6\nCalories\n250\nCalories from Fat 110\nTotal Fat 12g\nTotal Carb. 31g\nProtein 4g`);
    expect(v).toMatchObject({ calories: 250, fat: 12, carbs: 31, protein: 4, servingsPerContainer: 6 });
  });
  it('reads a European per-100 g table', () => {
    const v = parseNutritionLabel(`Nutrition information\nPer 100 g\nEnergy 2252 kJ / 539 kcal\nFat 30.9 g\nof which saturates 10.6 g\nCarbohydrate 57.5 g\nProtein 6,3 g`);
    expect(v).toMatchObject({ calories: 539, fat: 30.9, carbs: 57.5, protein: 6.3, per100g: true });
  });
  it('returns nulls when nothing is readable', () => {
    expect(parseNutritionLabel('a blurry photo of a cereal box').found).toBe(0);
  });
  it('repairs a "g" misread as 9 in the serving size', () => {
    const v = parseNutritionLabel('Serving size 2/3 cup (559)\nCalories 230');
    expect(v.servingSize).toBe('2/3 cup (55g)');
    expect(servingGrams(v.servingSize)).toBe(55);
  });
  it('fixes OCR digits', () => {
    expect(ocrNumber('2O0')).toBe(200);
    expect(ocrNumber('l5')).toBe(15);
    expect(ocrNumber('6,3')).toBe(6.3);
    expect(ocrNumber('abc')).toBeNull();
  });
});
