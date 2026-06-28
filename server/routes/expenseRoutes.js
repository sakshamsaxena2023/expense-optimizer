const express = require('express');
const {
  getExpenses,
  createExpense,
  deleteExpense,
  getRecurringExpenses,
  createRecurringExpense,
  deleteRecurringExpense
} = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .get(protect, getExpenses)
  .post(protect, createExpense);

router.route('/recurring')
  .get(protect, getRecurringExpenses)
  .post(protect, createRecurringExpense);

router.route('/recurring/:id')
  .delete(protect, deleteRecurringExpense);

router.route('/:id')
  .delete(protect, deleteExpense);

module.exports = router;
