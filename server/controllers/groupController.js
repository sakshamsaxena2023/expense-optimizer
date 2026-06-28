const Group = require('../models/Group');
const Expense = require('../models/Expense');
const User = require('../models/User');

// @desc    Get all groups the logged-in user belongs to
// @route   GET /api/groups
// @access  Private
exports.getGroups = async (req, res, next) => {
  try {
    const groups = await Group.find({ members: req.user._id })
      .populate('members', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: groups.length, data: groups });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new group
// @route   POST /api/groups
// @access  Private
exports.createGroup = async (req, res, next) => {
  try {
    const { name, members } = req.body;

    if (!name || !members || members.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide name and members' });
    }

    // Ensure the creator is included in the members list
    const memberIds = [...new Set([...members, req.user._id.toString()])];

    const group = await Group.create({
      name,
      members: memberIds
    });

    await group.populate('members', 'name email');

    res.status(201).json({ success: true, data: group });
  } catch (error) {
    next(error);
  }
};

// @desc    Get group details
// @route   GET /api/groups/:id
// @access  Private
exports.getGroupById = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, members: req.user._id })
      .populate('members', 'name email');

    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found or unauthorized' });
    }

    res.status(200).json({ success: true, data: group });
  } catch (error) {
    next(error);
  }
};

// @desc    Calculate Simplified Splitwise Settlements (Who owes whom how much)
// @route   GET /api/groups/:id/settlements
// @access  Private
exports.getGroupSettlements = async (req, res, next) => {
  try {
    const groupId = req.params.id;

    // 1. Verify group membership
    const group = await Group.findOne({ _id: groupId, members: req.user._id })
      .populate('members', 'name email');
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found or unauthorized' });
    }

    // 2. Fetch all expenses in this group
    const expenses = await Expense.find({ groupId });

    // Initialize balance map for each member
    const balanceMap = {};
    group.members.forEach(member => {
      balanceMap[member._id.toString()] = {
        userId: member._id,
        name: member.name,
        email: member.email,
        netBalance: 0
      };
    });

    // 3. Aggregate net balance for each user
    expenses.forEach(exp => {
      const payerId = exp.paidBy.toString();
      const amount = exp.amount;

      // Payer is credited the amount they paid
      if (balanceMap[payerId]) {
        balanceMap[payerId].netBalance += amount;
      }

      // Debtors are debited their share
      exp.splits.forEach(split => {
        const debtorId = split.userId.toString();
        if (balanceMap[debtorId]) {
          balanceMap[debtorId].netBalance -= split.share;
        }
      });
    });

    // 4. Separate into debtors and creditors
    const debtors = [];
    const creditors = [];

    Object.values(balanceMap).forEach(user => {
      // Avoid floating-point errors close to zero (e.g. 0.0001)
      if (Math.abs(user.netBalance) > 0.01) {
        if (user.netBalance < 0) {
          debtors.push({ ...user, balance: user.netBalance });
        } else {
          creditors.push({ ...user, balance: user.netBalance });
        }
      }
    });

    // 5. Greedy debt simplification algorithm
    const settlements = [];

    // Loop until we settle all debts
    while (debtors.length > 0 && creditors.length > 0) {
      // Sort debtors ascending (biggest debtor first, i.e. most negative balance)
      debtors.sort((a, b) => a.balance - b.balance);
      // Sort creditors descending (biggest creditor first, i.e. most positive balance)
      creditors.sort((a, b) => b.balance - a.balance);

      const debtor = debtors[0];
      const creditor = creditors[0];

      // Settle the minimum of the debt or credit
      const settleAmount = parseFloat(Math.min(-debtor.balance, creditor.balance).toFixed(2));

      if (settleAmount > 0) {
        settlements.push({
          from: debtor.userId,
          fromName: debtor.name,
          to: creditor.userId,
          toName: creditor.name,
          amount: settleAmount
        });

        debtor.balance += settleAmount;
        creditor.balance -= settleAmount;
      }

      // Remove from list if balance is settled
      if (Math.abs(debtor.balance) < 0.01) {
        debtors.shift();
      }
      if (Math.abs(creditor.balance) < 0.01) {
        creditors.shift();
      }
    }

    res.status(200).json({
      success: true,
      balances: Object.values(balanceMap).map(u => ({
        userId: u.userId,
        name: u.name,
        netBalance: parseFloat(u.netBalance.toFixed(2))
      })),
      settlements
    });
  } catch (error) {
    next(error);
  }
};
