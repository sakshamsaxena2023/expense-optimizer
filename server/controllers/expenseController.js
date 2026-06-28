const Expense = require('../models/Expense');
const RecurringExpense = require('../models/RecurringExpense');
const Group = require('../models/Group');
const { emitToUser, emitToGroup } = require('../config/socket');

// @desc    Get expenses (paginated for infinite scroll)
// @route   GET /api/expenses
// @access  Private
exports.getExpenses = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = { userId: req.user._id, groupId: { $exists: false } }; // Personal by default

    // If fetching group expenses
    if (req.query.groupId) {
      // Validate user belongs to this group
      const group = await Group.findOne({ _id: req.query.groupId, members: req.user._id });
      if (!group) {
        return res.status(403).json({ success: false, message: 'Not authorized to view this group' });
      }
      delete query.userId;
      query.groupId = req.query.groupId;
    }

    if (req.query.category) {
      query.category = req.query.category;
    }

    const expenses = await Expense.find(query)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email')
      .populate('paidBy', 'name email');

    const total = await Expense.countDocuments(query);

    res.status(200).json({
      success: true,
      count: expenses.length,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalCount: total,
      data: expenses
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new expense
// @route   POST /api/expenses
// @access  Private
exports.createExpense = async (req, res, next) => {
  try {
    const { amount, category, description, date, groupId, paidBy, splits } = req.body;

    let expenseData = {
      userId: req.user._id,
      amount,
      category,
      description,
      date: date || new Date()
    };

    if (groupId) {
      // Verify group membership
      const group = await Group.findOne({ _id: groupId, members: req.user._id });
      if (!group) {
        return res.status(403).json({ success: false, message: 'Not authorized to post to this group' });
      }

      expenseData.groupId = groupId;
      expenseData.paidBy = paidBy || req.user._id;
      expenseData.splits = splits || []; // Array of { userId, share }
    }

    const expense = await Expense.create(expenseData);
    await expense.populate('userId', 'name email');
    if (expense.paidBy) {
      await expense.populate('paidBy', 'name email');
    }

    // Trigger Real-time Sockets Update
    if (groupId) {
      emitToGroup(groupId, 'expense_created', expense);
    } else {
      emitToUser(req.user._id, 'expense_created', expense);
    }

    res.status(201).json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete expense
// @route   DELETE /api/expenses/:id
// @access  Private
exports.deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    // Authenticate delete permission (only owner can delete)
    if (expense.userId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ success: false, message: 'Not authorized to delete this expense' });
    }

    const groupId = expense.groupId;
    await Expense.deleteOne({ _id: req.params.id });

    // Emit live deletion
    if (groupId) {
      emitToGroup(groupId.toString(), 'expense_deleted', { id: req.params.id });
    } else {
      emitToUser(req.user._id.toString(), 'expense_deleted', { id: req.params.id });
    }

    res.status(200).json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// RECURRING EXPENSE METHODS
// ==========================================

// @desc    Get recurring expenses
// @route   GET /api/expenses/recurring
// @access  Private
exports.getRecurringExpenses = async (req, res, next) => {
  try {
    const recurrings = await RecurringExpense.find({ userId: req.user._id })
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: recurrings.length, data: recurrings });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a recurring expense template
// @route   POST /api/expenses/recurring
// @access  Private
exports.createRecurringExpense = async (req, res, next) => {
  try {
    const { amount, category, description, frequency, nextDueDate } = req.body;

    if (!amount || !category || !frequency || !nextDueDate) {
      return res.status(400).json({ success: false, message: 'Please provide amount, category, frequency, and nextDueDate' });
    }

    const recurring = await RecurringExpense.create({
      userId: req.user._id,
      amount,
      category,
      description,
      frequency,
      nextDueDate: new Date(nextDueDate)
    });

    res.status(201).json({ success: true, data: recurring });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a recurring expense
// @route   DELETE /api/expenses/recurring/:id
// @access  Private
exports.deleteRecurringExpense = async (req, res, next) => {
  try {
    const recurring = await RecurringExpense.findOne({ _id: req.params.id, userId: req.user._id });
    if (!recurring) {
      return res.status(404).json({ success: false, message: 'Recurring bill not found' });
    }

    await RecurringExpense.deleteOne({ _id: req.params.id });
    res.status(200).json({ success: true, message: 'Recurring billing cancelled' });
  } catch (error) {
    next(error);
  }
};
