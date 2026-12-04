const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getAllPayments,
  recordPayment,
  getAllCustomers,
  toggleCustomerStatus,
  resetCustomerPassword,
  getDashboardReports,
  getActivityLogs,
  exportReportsPdf,
} = require('../controllers/adminController');
const {
  getAllTechnicians,
  createTechnician,
  updateTechnician,
  assignTechnician,
  getTechnicianJobs,
  toggleTechnicianStatus,
} = require('../controllers/technicianController');
const { getAllReviews } = require('../controllers/reviewController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Shared notification routes (Customer, Technician & Admin)
router.get('/notifications', protect, getMyNotifications);
router.put('/notifications/read-all', protect, markAllNotificationsRead);
router.put('/notifications/:id/read', protect, markNotificationRead);

// Admin-only routes
router.get('/payments', protect, adminOnly, getAllPayments);
router.post('/payments', protect, adminOnly, recordPayment);
router.get('/customers', protect, adminOnly, getAllCustomers);
router.put('/customers/:id/status', protect, adminOnly, toggleCustomerStatus);
router.put('/customers/:id/reset-password', protect, adminOnly, resetCustomerPassword);
router.get('/reports', protect, adminOnly, getDashboardReports);
router.get('/activity-logs', protect, adminOnly, getActivityLogs);
router.get('/reports/pdf', protect, adminOnly, exportReportsPdf);
router.get('/reviews', protect, adminOnly, getAllReviews);

// Admin Technician Management & Dispatch
router.get('/technicians', protect, adminOnly, getAllTechnicians);
router.get('/technicians/:id/jobs', protect, adminOnly, getTechnicianJobs);
router.post('/technicians', protect, adminOnly, createTechnician);
router.put('/technicians/:id', protect, adminOnly, updateTechnician);
router.put('/requests/:id/assign', protect, adminOnly, assignTechnician);
router.put('/technicians/:id/status', protect, adminOnly, toggleTechnicianStatus);

module.exports = router;