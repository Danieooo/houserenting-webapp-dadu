const express = require('express');
const router = express.Router();
const protect = require('../middlewares/authMiddleware');
const { getSettings, updateSettings } = require('../controllers/settingsController');

router.use(protect);
const archive = require('../controllers/archiveController');
router.get('/archive', archive.list);
router.put('/archive/:type/:id', archive.restore);
router.get('/', getSettings);
router.put('/', updateSettings);

module.exports = router;
