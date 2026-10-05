-- AttendEase Seed Data
-- 30 Synthetic Students, 5 Courses, and Initial Attendance History

-- 1. Insert 5 Departmental Courses
INSERT OR IGNORE INTO courses (course_id, course_name, faculty_in_charge) VALUES
('CS301', 'Data Structures', 'Prof. Dr. R. Deshmukh'),
('CS302', 'Database Management Systems', 'Prof. S. Patil'),
('CS303', 'Operating Systems', 'Prof. V. Sharma'),
('CS304', 'Computer Networks', 'Prof. A. Kulkarni'),
('CS305', 'Web Technologies', 'Prof. M. Joshi');

-- 2. Insert 30 Synthetic Students (Batch-A, Semester 5)
INSERT OR IGNORE INTO students (roll_no, full_name, semester, batch_id, contact_no) VALUES
('A01', 'Rohit Deshmukh', 5, 'Batch-A', '9822011001'),
('A02', 'Sanket Kulkarni', 5, 'Batch-A', '9822011002'),
('A03', 'Omkar Shinde', 5, 'Batch-A', '9822011003'),
('A04', 'Sneha Patil', 5, 'Batch-A', '9822011004'),
('A05', 'Pooja Kadam', 5, 'Batch-A', '9822011005'),
('A06', 'Tanvi Joshi', 5, 'Batch-A', '9822011006'),
('A07', 'Pratik Jadhav', 5, 'Batch-A', '9822011007'),
('A08', 'Shubham Pawar', 5, 'Batch-A', '9822011008'),
('A09', 'Aniket Gaikwad', 5, 'Batch-A', '9822011009'),
('A10', 'Neha More', 5, 'Batch-A', '9822011010'),
('A11', 'Kunal Salunke', 5, 'Batch-A', '9822011011'),
('A12', 'Gaurav Ingle', 5, 'Batch-A', '9822011012'),
('A13', 'Akshay Chavan', 5, 'Batch-A', '9822011013'),
('A14', 'Aditya Chavan', 5, 'Batch-A', '9822011014'),
('A15', 'Komal Wagh', 5, 'Batch-A', '9822011015'),
('A16', 'Vaibhav Bhosale', 5, 'Batch-A', '9822011016'),
('A17', 'Pallavi Kale', 5, 'Batch-A', '9822011017'),
('A18', 'Chetan Sonawane', 5, 'Batch-A', '9822011018'),
('A19', 'Rutuja Mane', 5, 'Batch-A', '9822011019'),
('A20', 'Abhishek Jagtap', 5, 'Batch-A', '9822011020'),
('A21', 'Kiran Thorat', 5, 'Batch-A', '9822011021'),
('A22', 'Priyanka Ghodke', 5, 'Batch-A', '9822011022'),
('A23', 'Mayur Gite', 5, 'Batch-A', '9822011023'),
('A24', 'Swapnil Mhaske', 5, 'Batch-A', '9822011024'),
('A25', 'Tejaswini Bagul', 5, 'Batch-A', '9822011025'),
('A26', 'Digvijay Raje', 5, 'Batch-A', '9822011026'),
('A27', 'Shraddha Nikam', 5, 'Batch-A', '9822011027'),
('A28', 'Yogesh Sutar', 5, 'Batch-A', '9822011028'),
('A29', 'Ashwini Tambe', 5, 'Batch-A', '9822011029'),
('A30', 'Harshal Borse', 5, 'Batch-A', '9822011030');

-- 3. Initial Attendance Sessions for CS301 (Data Structures)
-- Session 1: 2026-09-28
INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-28', 
       CASE WHEN roll_no IN ('A07', 'A12') THEN 'Absent' ELSE 'Present' END
FROM students;

-- Session 2: 2026-09-29
INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-29', 
       CASE WHEN roll_no IN ('A07', 'A18', 'A24') THEN 'Absent' ELSE 'Present' END
FROM students;

-- Session 3: 2026-09-30
INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-30', 
       CASE WHEN roll_no IN ('A07', 'A12', 'A20') THEN 'Absent' ELSE 'Present' END
FROM students;

-- Session 4: 2026-10-01
INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-10-01', 
       CASE WHEN roll_no IN ('A07', 'A09') THEN 'Absent' ELSE 'Present' END
FROM students;
