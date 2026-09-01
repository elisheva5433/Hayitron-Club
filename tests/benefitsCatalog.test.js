import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesBusinessName, mergeBenefitsByPartner, normalizePartnerKey } from '../src/utils/benefitsCatalog.js';
import { BENEFITS_BUSINESSES } from '../src/data/benefitsData.js';

test('normalizePartnerKey collapses same-brand branch variants into one canonical key', () => {
  assert.equal(normalizePartnerKey('אקסוס - בני ברק'), 'אקסוס');
  assert.equal(normalizePartnerKey('אקסוס בני ברק'), 'אקסוס');
  assert.equal(normalizePartnerKey('אקסוס יחזקאל'), 'אקסוס');
  assert.equal(normalizePartnerKey('אקסוס רב שפע'), 'אקסוס');
  assert.equal(normalizePartnerKey('בזאר שטראוס - ביתר'), 'בזאר שטראוס');
  assert.equal(normalizePartnerKey('בזאר שטראוס קניון רמות ביגוד'), 'בזאר שטראוס');
  assert.equal(normalizePartnerKey('רפאלי - כל הסניפים'), 'רפאלי');
  assert.equal(normalizePartnerKey('רפאלי - רבי עקיבא'), 'רפאלי');
});

test('mergeBenefitsByPartner shows branch variants as one business', () => {
  const benefits = mergeBenefitsByPartner([
    { id: 'rafaeli-all', name: 'רפאלי - כל הסניפים', branches: [{ city: 'ירושלים' }] },
    { id: 'rafaeli-akiva', name: 'רפאלי - רבי עקיבא', branches: [{ city: 'בני ברק' }] },
  ]);

  assert.equal(benefits.length, 1);
  assert.equal(benefits[0].branches.length, 2);
});

test('multi-word business searches require every query word to match', () => {
  assert.equal(matchesBusinessName('פיצה פון', 'פ'), true);
  assert.equal(matchesBusinessName('עידן גל אופן', 'גל אופן'), true);
  assert.equal(matchesBusinessName('גלורי קידס בע"מ', 'גל אופן'), false);
  assert.equal(matchesBusinessName('פינת הגלידה', 'גל אופן'), false);
});

test('restaurant category is normalized and food businesses remain in the מזון bucket', () => {
  const foodNames = BENEFITS_BUSINESSES.filter((biz) => biz.cat === 'מזון').map((biz) => biz.name).sort();
  const expectedNames = [
    'המכירה לקהילה שלך',
    'מעיין אלפיים',
    'מחסני קרעסטיר',
    'משביר לעמו',
    'נטו חיסכון',
    'שפע ברכת השם',
    'צרכניית אחיעזר',
  ].sort();

  assert.deepEqual(foodNames, expectedNames);
  assert.equal(BENEFITS_BUSINESSES.some((biz) => biz.cat === 'מסעדנות'), false);
  assert.ok(BENEFITS_BUSINESSES.some((biz) => biz.cat === 'אוכל ומסעדנות'));
});
