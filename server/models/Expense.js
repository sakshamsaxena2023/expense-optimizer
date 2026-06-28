const mongoose = require('mongoose');

const SplitSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  share: {
    type: Number,
    required: true,
    min: [0, 'Share cannot be negative']
  }
}, { _id: false });

const ExpenseSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Owner ID is required']
  },
  amount: {
    type: Number,
    required: [true, 'Please specify an amount'],
    min: [0.01, 'Amount must be greater than zero']
  },
  category: {
    type: String,
    required: [true, 'Please specify a category'],
    trim: true,
    index: true // Index category for query breakdowns
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  date: {
    type: Date,
    default: Date.now
  },
  // Splitwise details
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    index: true // Index for fast group aggregation lookup
  },
  paidBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  splits: [SplitSchema]
}, {
  timestamps: true
});

// Single-field and compound indexing for optimization
ExpenseSchema.index({ userId: 1, date: -1 });
ExpenseSchema.index({ groupId: 1, date: -1 });

module.exports = mongoose.model('Expense', ExpenseSchema);
