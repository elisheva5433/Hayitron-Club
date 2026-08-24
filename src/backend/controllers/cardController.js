import { getCardBenefits, getCards } from '../services/cardService.js';

export async function listCardsController(req, res) {
  try {
    res.json({ cards: await getCards() });
  } catch (error) {
    res.status(500).json({ error: error.message || 'שגיאה בטעינת הכרטיסים' });
  }
}

export async function cardBenefitsController(req, res) {
  try {
    res.json(await getCardBenefits(req.params.cardId));
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת ההטבות' });
  }
}