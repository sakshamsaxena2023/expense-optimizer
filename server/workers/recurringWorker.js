const { Queue, Worker } = require('bullmq');
const { getRedisConnectionOptions, redisUrl } = require('../config/redis');
const RecurringExpense = require('../models/RecurringExpense');
const Expense = require('../models/Expense');
const { emitToUser } = require('../config/socket');
const IORedis = require('ioredis');

const connection = new IORedis(redisUrl, getRedisConnectionOptions());

// 1. Define the queue
const recurringQueue = new Queue('recurringExpenses', { connection });

// Helper to advance the due date based on frequency
const calculateNextDueDate = (currentDate, frequency) => {
  const next = new Date(currentDate);
  if (frequency === 'daily') {
    next.setDate(next.getDate() + 1);
  } else if (frequency === 'weekly') {
    next.setDate(next.getDate() + 7);
  } else if (frequency === 'monthly') {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
};

// 2. Define the worker task processing logic
const processRecurringChecks = async () => {
  console.log('[WORKER] Scanning database for due recurring expenses...');
  const now = new Date();
  
  // Find all active recurring expenses that are due
  const dueBills = await RecurringExpense.find({
    active: true,
    nextDueDate: { $lte: now }
  });

  console.log(`[WORKER] Found ${dueBills.length} due recurring bills.`);

  let processedCount = 0;

  for (const bill of dueBills) {
    try {
      // Create actual expense entry
      const expense = await Expense.create({
        userId: bill.userId,
        amount: bill.amount,
        category: bill.category,
        description: `${bill.description} (Auto-Recurring Payment)`,
        date: bill.nextDueDate
      });

      // Advance due date
      const nextDate = calculateNextDueDate(bill.nextDueDate, bill.frequency);
      bill.nextDueDate = nextDate;
      await bill.save();

      // Emit real-time update to user
      emitToUser(bill.userId.toString(), 'expense_created', expense);
      emitToUser(bill.userId.toString(), 'recurring_processed', {
        billId: bill._id,
        nextDueDate: nextDate,
        amount: bill.amount,
        category: bill.category
      });

      processedCount++;
      console.log(`[WORKER] Auto-generated expense for SKU/Category "${bill.category}" of amount ${bill.amount}`);
    } catch (err) {
      console.error(`[WORKER] Error processing bill ID ${bill._id}:`, err.message);
    }
  }

  return { processed: processedCount };
};

// 3. Initialize the Worker
const startRecurringWorker = () => {
  const worker = new Worker('recurringExpenses', async (job) => {
    console.log(`[WORKER] Starting job ${job.id}: ${job.name}`);
    if (job.name === 'checkRecurringBills') {
      const results = await processRecurringChecks();
      return results;
    }
  }, {
    connection,
    concurrency: 2
  });

  worker.on('completed', (job, result) => {
    console.log(`[WORKER] Job ${job.id} completed. Generated ${result.processed} expenses.`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[WORKER] Job ${job.id} failed:`, err.message);
  });

  // Schedule repeat check once a day (cron: midnight)
  recurringQueue.add('checkRecurringBills', {}, {
    repeat: {
      cron: '0 0 * * *'
    },
    jobId: 'daily-recurring-check'
  }).then(() => {
    console.log('Daily repeat check scheduled successfully.');
  }).catch(err => {
    console.error('Failed to schedule daily check:', err.message);
  });

  console.log('BullMQ Recurring Expense Worker boot complete.');
  return { worker, queue: recurringQueue };
};

module.exports = {
  startRecurringWorker,
  processRecurringChecks
};
