const express = require('express');
const { getGroups, createGroup, getGroupById, getGroupSettlements } = require('../controllers/groupController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .get(protect, getGroups)
  .post(protect, createGroup);

router.route('/:id')
  .get(protect, getGroupById);

router.route('/:id/settlements')
  .get(protect, getGroupSettlements);

module.exports = router;
