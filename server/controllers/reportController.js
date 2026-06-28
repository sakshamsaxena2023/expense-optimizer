const Expense = require('../models/Expense');
const mongoose = require('mongoose');

// Helper to get start and end dates of the current month
const getCurrentMonthBounds = () => {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  
  return { start, end };
};

// @desc    Get dashboard metrics (Monthly totals, Category breakdowns, daily curves)
// @route   GET /api/reports/dashboard
// @access  Private
exports.getDashboardSummary = async (req, res, next) => {
  try {
    const { start, end } = getCurrentMonthBounds();
    const userId = req.user._id;

    // 1. Calculate total spending this month
    const totalSpent = await Expense.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          groupId: { $exists: false },
          date: { $gte: start, $lt: end }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);

    // 2. Fetch last 5 personal transactions
    const recentExpenses = await Expense.find({
      userId,
      groupId: { $exists: false }
    })
      .sort({ date: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        totalSpent: totalSpent[0]?.total || 0,
        recentExpenses
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get category-wise breakdown for current month (Pie Chart data)
// @route   GET /api/reports/categories
// @access  Private
exports.getCategoryBreakdown = async (req, res, next) => {
  try {
    const { start, end } = getCurrentMonthBounds();
    const userId = req.user._id;

    const breakdown = await Expense.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          groupId: { $exists: false },
          date: { $gte: start, $lt: end }
        }
      },
      {
        $group: {
          _id: '$category',
          value: { $sum: '$amount' }
        }
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          value: { $round: ['$value', 2] }
        }
      },
      {
        $sort: { value: -1 }
      }
    ]);

    res.status(200).json({ success: true, data: breakdown });
  } catch (error) {
    next(error);
  }
};

// @desc    Get daily spending curve for current month (Area/Bar Chart data)
// @route   GET /api/reports/spending-curve
// @access  Private
exports.getDailySpendingCurve = async (req, res, next) => {
  try {
    const { start, end } = getCurrentMonthBounds();
    const userId = req.user._id;

    const curve = await Expense.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          groupId: { $exists: false },
          date: { $gte: start, $lt: end }
        }
      },
      {
        $group: {
          // Group by formatted day "YYYY-MM-DD"
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          amount: { $sum: '$amount' }
        }
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          amount: { $round: ['$amount', 2] }
        }
      },
      {
        $sort: { date: 1 }
      }
    ]);

    res.status(200).json({ success: true, data: curve });
  } catch (error) {
    next(error);
  }
};
