import { Router } from 'express';
import { getStudentReport, getCourseReport } from '../controllers/reportsController.js';

const router = Router();

router.get('/students', getStudentReport);
router.get('/courses', getCourseReport);

export default router;
