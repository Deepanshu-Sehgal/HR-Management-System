-- ==========================================
-- STUDENT MANAGEMENT SYSTEM
-- DBMS PROJECT - MYSQL
-- ==========================================
 
-- 1. CREATE DATABASE
CREATE DATABASE IF NOT EXISTS StudentDB;
USE StudentDB;
 
-- ==========================================
-- 2. CREATE SCHEMA / TABLES
-- ==========================================
 
CREATE TABLE Department (
    dept_id INT PRIMARY KEY AUTO_INCREMENT,
    dept_name VARCHAR(100) NOT NULL UNIQUE
);
 
CREATE TABLE Student (
    student_id INT PRIMARY KEY AUTO_INCREMENT,
    student_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    age INT NOT NULL CHECK (age >= 16),
    dept_id INT,
    admission_date DATE DEFAULT (CURRENT_DATE),
 
    CONSTRAINT fk_student_department
    FOREIGN KEY (dept_id)
    REFERENCES Department(dept_id)
);
 
CREATE TABLE Course (
    course_id INT PRIMARY KEY AUTO_INCREMENT,
    course_name VARCHAR(100) NOT NULL,
    credits INT NOT NULL CHECK (credits > 0)
);
 
CREATE TABLE Enrollment (
    enrollment_id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    marks DECIMAL(5,2) CHECK (marks BETWEEN 0 AND 100),
 
    FOREIGN KEY (student_id)
    REFERENCES Student(student_id),
 
    FOREIGN KEY (course_id)
    REFERENCES Course(course_id),
 
    UNIQUE(student_id, course_id)
);
 
-- ==========================================
-- 3. INSERT DATA
-- ==========================================
 
INSERT INTO Department (dept_name)
VALUES
('Computer Science'),
('Information Technology'),
('Electronics');
 
INSERT INTO Student
(student_name, email, age, dept_id)
VALUES
('Rahul', 'rahul@gmail.com', 21, 1),
('Priya', 'priya@gmail.com', 22, 2),
('Aman', 'aman@gmail.com', 20, 1),
('Simran', 'simran@gmail.com', 23, 3);
 
INSERT INTO Course (course_name, credits)
VALUES
('Database Management', 4),
('Java Programming', 3),
('Computer Networks', 3);
 
INSERT INTO Enrollment
(student_id, course_id, marks)
VALUES
(1, 1, 85),
(2, 2, 90),
(3, 1, 78),
(4, 3, 88);
 
-- ==========================================
-- 4. BASIC SQL QUERIES
-- ==========================================
 
-- Display all students
SELECT * FROM Student;
 
-- Display all departments
SELECT * FROM Department;
 
-- Display all courses
SELECT * FROM Course;
 
-- Display all enrollments
SELECT * FROM Enrollment;
 
-- Search student by ID
SELECT * FROM Student
WHERE student_id = 1;
 
-- Display students older than 20
SELECT * FROM Student
WHERE age > 20;
 
-- Sort students by name
SELECT * FROM Student
ORDER BY student_name ASC;
 
-- Count total students
SELECT COUNT(*) AS Total_Students
FROM Student;
 
-- Find maximum marks
SELECT MAX(marks) AS Highest_Marks
FROM Enrollment;
 
-- Find average marks
SELECT AVG(marks) AS Average_Marks
FROM Enrollment;
 
-- ==========================================
-- 5. JOIN QUERIES
-- ==========================================
 
-- Student with department name
SELECT
    s.student_id,
    s.student_name,
    s.email,
    d.dept_name
FROM Student s
INNER JOIN Department d
ON s.dept_id = d.dept_id;
 
-- Student with course and marks
SELECT
    s.student_name,
    c.course_name,
    e.marks
FROM Enrollment e
JOIN Student s
ON e.student_id = s.student_id
JOIN Course c
ON e.course_id = c.course_id;
 
-- ==========================================
-- 6. UPDATE QUERIES
-- ==========================================
 
UPDATE Student
SET age = 23
WHERE student_id = 1;
 
UPDATE Enrollment
SET marks = 95
WHERE student_id = 1
AND course_id = 1;
 
-- ==========================================
-- 7. DELETE QUERY
-- ==========================================
 
-- Delete an enrollment
DELETE FROM Enrollment
WHERE student_id = 4
AND course_id = 3;
 
-- ==========================================
-- 8. TRANSACTIONS
-- ==========================================
 
-- Transaction with COMMIT
START TRANSACTION;
 
INSERT INTO Enrollment
(student_id, course_id, marks)
VALUES (1, 2, 75);
 
UPDATE Enrollment
SET marks = 92
WHERE student_id = 1
AND course_id = 1;
 
COMMIT;
 
-- Transaction with ROLLBACK
START TRANSACTION;
 
UPDATE Student
SET age = 25
WHERE student_id = 2;
 
ROLLBACK;
 
-- ==========================================
-- 9. DATA INTEGRITY TESTING
-- ==========================================
 
-- Duplicate email (expected to fail)
-- INSERT INTO Student
-- (student_name, email, age, dept_id)
-- VALUES ('John', 'rahul@gmail.com', 20, 1);
 
-- Invalid age (expected to fail)
-- INSERT INTO Student
-- (student_name, email, age, dept_id)
-- VALUES ('David', 'david@gmail.com', 12, 1);
 
-- Invalid department ID (expected to fail)
-- INSERT INTO Student
-- (student_name, email, age, dept_id)
-- VALUES ('Sam', 'sam@gmail.com', 20, 99);
 
-- Invalid marks (expected to fail)
-- INSERT INTO Enrollment
-- (student_id, course_id, marks)
-- VALUES (1, 1, 150);
 
-- ==========================================
-- 10. CREATE VIEW
-- ==========================================
 
CREATE VIEW StudentDetails AS
SELECT
    s.student_id,
    s.student_name,
    s.email,
    s.age,
    d.dept_name
FROM Student s
JOIN Department d
ON s.dept_id = d.dept_id;
 
-- Display view
SELECT * FROM StudentDetails;
 
-- ==========================================
-- 11. STORED PROCEDURE
-- ==========================================
 
DELIMITER //
 
CREATE PROCEDURE GetAllStudents()
BEGIN
    SELECT * FROM Student;
END //
 
DELIMITER ;
 
-- Execute procedure
CALL GetAllStudents();
 
-- ==========================================
-- 12. GROUP BY AND HAVING
-- ==========================================
 
SELECT
    d.dept_name,
    COUNT(s.student_id) AS Total_Students
FROM Department d
LEFT JOIN Student s
ON d.dept_id = s.dept_id
GROUP BY d.dept_name;
 
SELECT
    student_id,
    AVG(marks) AS Average_Marks
FROM Enrollment
GROUP BY student_id
HAVING AVG(marks) > 80;
 
-- ==========================================
-- 13. FINAL DATABASE REPORT
-- ==========================================
 
SELECT
    s.student_id,
    s.student_name,
    d.dept_name,
    c.course_name,
    e.marks
FROM Student s
JOIN Department d
ON s.dept_id = d.dept_id
JOIN Enrollment e
ON s.student_id = e.student_id
JOIN Course c
ON e.course_id = c.course_id;
 
-- ==========================================
-- END OF PROJECT
-- ==========================================
