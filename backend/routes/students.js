import { Router } from 'express';
import {
  getAllStudents,
  getStudentByRollNo,
  createStudent,
  updateStudent,
  deleteStudent
} from '../controllers/studentsController.js';

const router = Router();

router.get('/', getAllStudents);
router.post('/', createStudent);
router.get('/:roll_no', getStudentByRollNo);
router.put('/:roll_no', updateStudent);
router.delete('/:roll_no', deleteStudent);

export default router;
