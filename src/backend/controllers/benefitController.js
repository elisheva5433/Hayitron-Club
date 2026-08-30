import { getBenefitById, getBenefits } from '../services/cardService.js';

export async function listBenefitsController(req, res) {
  try {
    res.json({ benefits: await getBenefits() });
  } catch (error) {
    res.status(500).json({ error: error.message || 'שגיאה בטעינת ההטבות' });
  }
}

export async function benefitDetailsController(req, res) {
  try {
    res.json({ benefit: await getBenefitById(req.params.benefitId) });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת ההטבה' });
  }
}