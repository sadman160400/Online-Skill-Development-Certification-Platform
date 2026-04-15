const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const db = require("./db");
const authMiddleware = require("./authMiddleware");
const { adminOnly } = require("./authMiddleware");

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey";

require("dotenv").config();
const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// ================= MIDDLEWARE =================
app.use(cors());
app.use(express.json());

// ================= BASIC ROUTES =================
app.get("/", (req, res) => {
  res.send("Skill Development Platform backend is running.");
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "success",
    message: "API is working properly"
  });
});

// ================= AUTH ROUTES =================

// Register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        error: "Name, email and password are required"
      });
    }

    db.query(
      "SELECT id FROM users WHERE email = ?",
      [email],
      async (err, results) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        if (results.length > 0) {
          return res.status(409).json({
            error: "Email already registered"
          });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.query(
          "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
          [name, email, hashedPassword],
          (insertErr, result) => {
            if (insertErr) {
              return res.status(500).json({ error: insertErr.message });
            }

            res.status(201).json({
              message: "User registered successfully",
              userId: result.insertId
            });
          }
        );
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: "Email and password are required"
    });
  }

  db.query(
    "SELECT * FROM users WHERE email = ?",
    [email],
    async (err, results) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (results.length === 0) {
        return res.status(401).json({
          error: "Invalid email or password"
        });
      }

      const user = results[0];
      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        return res.status(401).json({
          error: "Invalid email or password"
        });
      }

      const token = jwt.sign(
        {
          id: user.id,
          role: user.role,
          email: user.email
        },
        JWT_SECRET,
        { expiresIn: "7d" }
      );

      res.json({
        message: "Login successful",
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    }
  );
});

// Current logged-in user
app.get("/api/auth/me", authMiddleware, (req, res) => {
  const userId = req.user.id;

  db.query(
    "SELECT id, name, email, role FROM users WHERE id = ?",
    [userId],
    (err, results) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({
        user: results[0]
      });
    }
  );
});

// ================= COURSE ROUTES =================

// Get all courses
app.get("/api/courses", (req, res) => {
  db.query("SELECT * FROM courses", (err, results) => {
    if (err) {
      return res.status(500).json({
        error: "Database error",
        details: err.message
      });
    }

    res.json(results);
  });
});

// Enroll in course
app.post("/api/enroll", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { courseId } = req.body;

  if (!courseId) {
    return res.status(400).json({
      error: "Course ID is required"
    });
  }

  db.query(
    "SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?",
    [userId, courseId],
    (err, results) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (results.length > 0) {
        return res.status(409).json({
          error: "Already enrolled in this course"
        });
      }

      db.query(
        "INSERT INTO enrollments (user_id, course_id) VALUES (?, ?)",
        [userId, courseId],
        (insertErr, result) => {
          if (insertErr) {
            return res.status(500).json({ error: insertErr.message });
          }

          res.status(201).json({
            message: "Enrollment successful",
            enrollmentId: result.insertId
          });
        }
      );
    }
  );
});

// Get logged-in user's courses
app.get("/api/my-courses", authMiddleware, (req, res) => {
  const userId = req.user.id;

  const sql = `
    SELECT 
      courses.id,
      courses.title,
      courses.description,
      courses.instructor,
      MAX(qr.id) AS quiz_result_id
    FROM enrollments
    JOIN courses ON enrollments.course_id = courses.id
    LEFT JOIN quiz_results qr
      ON qr.course_id = courses.id AND qr.user_id = enrollments.user_id
    WHERE enrollments.user_id = ?
    GROUP BY courses.id, courses.title, courses.description, courses.instructor
  `;

  db.query(sql, [userId], (err, results) => {
    if (err) {
      return res.status(500).json({
        error: "Database error"
      });
    }

    res.json(results);
  });
});

// ================= QUIZ ROUTES =================

// Get quiz questions by course
app.get("/api/quizzes/:courseId", authMiddleware, (req, res) => {
  const { courseId } = req.params;

  const sql = `
    SELECT id, question, option_a, option_b, option_c, option_d
    FROM quizzes
    WHERE course_id = ?
  `;

  db.query(sql, [courseId], (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json(results);
  });
});

// Submit quiz
app.post("/api/quizzes/submit", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { courseId, answers } = req.body;

  if (!courseId || !answers || !Array.isArray(answers)) {
    return res.status(400).json({
      error: "courseId and answers are required"
    });
  }

  db.query(
    "SELECT id, correct_answer FROM quizzes WHERE course_id = ?",
    [courseId],
    (err, questions) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (questions.length === 0) {
        return res.status(404).json({
          error: "No quiz found for this course"
        });
      }

      let score = 0;

      questions.forEach((question) => {
        const userAnswer = answers.find(
          (answer) => answer.questionId === question.id
        );

        if (userAnswer && userAnswer.answer === question.correct_answer) {
          score++;
        }
      });

      const totalQuestions = questions.length;

      db.query(
        "INSERT INTO quiz_results (user_id, course_id, score, total_questions) VALUES (?, ?, ?, ?)",
        [userId, courseId, score, totalQuestions],
        (insertErr, result) => {
          if (insertErr) {
            return res.status(500).json({ error: insertErr.message });
          }

          res.json({
            message: "Quiz submitted successfully",
            score,
            totalQuestions,
            resultId: result.insertId
          });
        }
      );
    }
  );
});

// ================= CERTIFICATE ROUTES =================

// Generate certificate
app.post("/api/certificates/generate", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { courseId } = req.body;

  if (!courseId) {
    return res.status(400).json({
      error: "courseId is required"
    });
  }

  const checkQuizSql = `
    SELECT * FROM quiz_results
    WHERE user_id = ? AND course_id = ?
  `;

  db.query(checkQuizSql, [userId, courseId], (err, quizResults) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (quizResults.length === 0) {
      return res.status(400).json({
        error: "You must complete the quiz before generating a certificate"
      });
    }

    const checkCertificateSql = `
      SELECT * FROM certificates
      WHERE user_id = ? AND course_id = ?
    `;

    db.query(
      checkCertificateSql,
      [userId, courseId],
      (checkErr, existingCertificates) => {
        if (checkErr) {
          return res.status(500).json({ error: checkErr.message });
        }

        if (existingCertificates.length > 0) {
          return res.json({
            message: "Certificate already exists",
            certificateCode: existingCertificates[0].certificate_code
          });
        }

        const certificateCode = `CERT-${userId}-${courseId}-${Date.now()}`;

        const insertCertificateSql = `
          INSERT INTO certificates (user_id, course_id, certificate_code)
          VALUES (?, ?, ?)
        `;

        db.query(
          insertCertificateSql,
          [userId, courseId, certificateCode],
          (insertErr) => {
            if (insertErr) {
              return res.status(500).json({ error: insertErr.message });
            }

            res.json({
              message: "Certificate generated successfully",
              certificateCode
            });
          }
        );
      }
    );
  });
});

// Get certificates for logged-in user
app.get("/api/certificates", authMiddleware, (req, res) => {
  const userId = req.user.id;

  const sql = `
    SELECT 
      c.id,
      c.course_id,
      c.certificate_code,
      c.issued_at,
      courses.title
    FROM certificates c
    JOIN courses ON c.course_id = courses.id
    WHERE c.user_id = ?
  `;

  db.query(sql, [userId], (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json(results);
  });
});

// ================= ADMIN ROUTES =================

// Admin dashboard summary
app.get("/api/admin/dashboard", authMiddleware, adminOnly, (req, res) => {
  const queries = {
    totalUsers: "SELECT COUNT(*) AS count FROM users",
    totalCourses: "SELECT COUNT(*) AS count FROM courses",
    totalEnrollments: "SELECT COUNT(*) AS count FROM enrollments",
    totalCertificates: "SELECT COUNT(*) AS count FROM certificates"
  };

  db.query(queries.totalUsers, (err1, usersResult) => {
    if (err1) return res.status(500).json({ error: err1.message });

    db.query(queries.totalCourses, (err2, coursesResult) => {
      if (err2) return res.status(500).json({ error: err2.message });

      db.query(queries.totalEnrollments, (err3, enrollmentsResult) => {
        if (err3) return res.status(500).json({ error: err3.message });

        db.query(queries.totalCertificates, (err4, certificatesResult) => {
          if (err4) return res.status(500).json({ error: err4.message });

          res.json({
            totalUsers: usersResult[0].count,
            totalCourses: coursesResult[0].count,
            totalEnrollments: enrollmentsResult[0].count,
            totalCertificates: certificatesResult[0].count
          });
        });
      });
    });
  });
});

// Admin create course
app.post("/api/admin/courses", authMiddleware, adminOnly, (req, res) => {
  const { title, description } = req.body;

  if (!title || !description) {
    return res.status(400).json({
      error: "Title and description are required"
    });
  }

  const sql = `
    INSERT INTO courses (title, description)
    VALUES (?, ?)
  `;

  db.query(sql, [title, description], (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json({
      message: "Course created successfully"
    });
  });
});

// Admin add quiz question
app.post("/api/admin/quizzes", authMiddleware, adminOnly, (req, res) => {
  const {
    courseId,
    question,
    option_a,
    option_b,
    option_c,
    option_d,
    correct_answer
  } = req.body;

  if (
    !courseId ||
    !question ||
    !option_a ||
    !option_b ||
    !option_c ||
    !option_d ||
    !correct_answer
  ) {
    return res.status(400).json({
      error: "All fields are required"
    });
  }

  const sql = `
    INSERT INTO quizzes
    (course_id, question, option_a, option_b, option_c, option_d, correct_answer)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [courseId, question, option_a, option_b, option_c, option_d, correct_answer],
    (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({
        message: "Quiz question added successfully"
      });
    }
  );
});

// Admin delete course
app.delete("/api/admin/courses/:id", authMiddleware, adminOnly, (req, res) => {
  const courseId = req.params.id;

  db.query(
    "DELETE FROM courses WHERE id = ?",
    [courseId],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          error: "Course not found"
        });
      }

      res.json({
        message: "Course deleted successfully"
      });
    }
  );
});

// Admin view users
app.get("/api/admin/users", authMiddleware, adminOnly, (req, res) => {
  const sql = "SELECT id, name, email, role FROM users";

  db.query(sql, (err, users) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json(users);
  });
});
// Admin delete user
app.delete("/api/admin/users/:id", authMiddleware, adminOnly, (req, res) => {
  const userId = req.params.id;

  db.query(
    "DELETE FROM users WHERE id = ?",
    [userId],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          error: "User not found"
        });
      }

      res.json({
        message: "User deleted successfully"
      });
    }
  );
});
app.get("/api/admin/users", authMiddleware, adminOnly, (req, res) => {
  const sql = `SELECT id, name, email, role FROM users`;

  db.query(sql, (err, users) => {
    if (err) return res.status(500).json({ error: err.message });

    res.json(users);
  });
});

app.post("/api/chat", (req, res) => {
  const userMessage = req.body.message.toLowerCase();

  let reply = "Sorry, I didn't understand that.";

  if (userMessage.includes("course")) {
    reply = "You can browse courses from the Courses page.";
  } 
  else if (userMessage.includes("enroll")) {
    reply = "Click 'Enroll' on a course to join it.";
  } 
  else if (userMessage.includes("quiz")) {
    reply = "After enrolling, click 'Start Course' to take the quiz.";
  } 
  else if (userMessage.includes("certificate")) {
    reply = "You will get a certificate after passing the quiz.";
  } 
  else if (userMessage.includes("login")) {
    reply = "Click Login and enter your email and password.";
  }

  res.json({ reply });
});
app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }

    const response = await openai.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: `
You are a helpful AI assistant for an Online Skill Development & Certification Platform.
Answer briefly and clearly.
Help users with:
- registration and login
- course enrollment
- dashboard usage
- quizzes
- certificates
- admin panel basics

If asked something unrelated, politely bring the conversation back to the platform.
              `
            }
          ]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: message
            }
          ]
        }
      ]
    });

    res.json({
      reply: response.output_text || "Sorry, I could not generate a response."
    });
  } catch (error) {
    console.error("OpenAI chat error:", error);
    res.status(500).json({
      error: "Failed to get AI response"
    });
  }
});


// ================= SERVER =================
app.listen(5000, () => {
  console.log("Server started on port 5000");
});