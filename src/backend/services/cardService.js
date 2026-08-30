import { getDatabase } from '../db/database.js';

export function parseBenefit(row) {
  try {
    return JSON.parse(row.detailsJson);
  } catch {
    return {
      id: row.id,
      name: row.businessName,
      cat: row.category,
      region: row.region,
      perk: row.perk,
      benefitText: row.benefitText,
      logo: row.logo,
    };
  }
}

export async function getCards() {
  const db = await getDatabase();
  const { rows } = await db.query("SELECT * FROM cards ORDER BY CASE id WHEN 'basic' THEN 1 WHEN 'beit-naaman-men' THEN 2 WHEN 'beit-naaman-women' THEN 3 ELSE 4 END");
  return rows;
}

export async function getBenefits() {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT * FROM benefits ORDER BY businessname');
  return rows.map(parseBenefit);
}

export async function getBenefitById(benefitId) {
  const db = await getDatabase();
  const { rows } = await db.query('SELECT * FROM benefits WHERE id = ?', [benefitId]);
  const benefit = rows[0];
  if (!benefit) {
    const error = new Error('ההטבה לא נמצאה');
    error.statusCode = 404;
    throw error;
  }
  return parseBenefit(benefit);
}

export async function getCardBenefits(cardId) {
  const db = await getDatabase();
  const { rows: cards } = await db.query('SELECT * FROM cards WHERE id = ?', [cardId]);
  const card = cards[0];
  if (!card) {
    const error = new Error('הכרטיס לא נמצא');
    error.statusCode = 404;
    throw error;
  }

  const { rows } = await db.query(`
    SELECT benefits.*
    FROM card_benefits
    JOIN benefits ON benefits.id = card_benefits.benefitid
    WHERE card_benefits.cardid = ?
    ORDER BY benefits.businessname
  `, [cardId]);

  return { card, benefits: rows.map(parseBenefit) };
}

export async function validateCardId(cardId) {
  const db = await getDatabase();
  const { rowCount } = await db.query('SELECT 1 FROM cards WHERE id = ?', [cardId]);
  return rowCount > 0;
}

export async function assignUserCard(userId, cardId) {
  const db = await getDatabase();
  await db.query('INSERT INTO user_cards (userid, cardid) VALUES (?, ?)', [userId, cardId]);
}
