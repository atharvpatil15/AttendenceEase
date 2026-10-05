import { Router } from 'express';
import {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse
} from '../controllers/coursesController.js';

const router = Router();

router.get('/', getAllCourses);
router.post('/', createCourse);
router.get('/:course_id', getCourseById);
router.put('/:course_id', updateCourse);
router.delete('/:course_id', deleteCourse);

export default router;
