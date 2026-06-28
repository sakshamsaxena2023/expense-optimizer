const express = require('express');
const { getDashboardSummary, getCategoryBreakdown, getDailySpendingCurve } = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', protect, getDashboardSummary);
router.get('/categories', protect, getCategoryBreakdown);
router.get('/spending-curve', protect, getDailySpendingCurve);

module.exports = router;
