const token = localStorage.getItem("token");
const quizContainer = document.getElementById("quizContainer");
const submitQuizBtn = document.getElementById("submitQuizBtn");
const resultBox = document.getElementById("resultBox");

const params = new URLSearchParams(window.location.search);
const courseId = params.get("course");

let quizQuestions = [];

if (!token) {
  alert("Please login first.");
  window.location.href = "login.html";
}

if (!courseId) {
  quizContainer.innerHTML = "<p>No course selected.</p>";
  submitQuizBtn.style.display = "none";
}

async function loadQuiz() {
  try {
    const response = await fetch(`http://localhost:5000/api/quizzes/${courseId}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      quizContainer.innerHTML = `<p>${data.error || "Failed to load quiz."}</p>`;
      submitQuizBtn.style.display = "none";
      return;
    }

    quizQuestions = data;

    if (quizQuestions.length === 0) {
      quizContainer.innerHTML = "<p>No quiz questions found for this course.</p>";
      submitQuizBtn.style.display = "none";
      return;
    }

    quizContainer.innerHTML = "";

    quizQuestions.forEach((q, index) => {
      const questionDiv = document.createElement("div");
      questionDiv.className = "quiz-question";

      questionDiv.innerHTML = `
        <h3>Q${index + 1}. ${q.question}</h3>

        <label>
          <input type="radio" name="question_${q.id}" value="A">
          ${q.option_a}
        </label><br>

        <label>
          <input type="radio" name="question_${q.id}" value="B">
          ${q.option_b}
        </label><br>

        <label>
          <input type="radio" name="question_${q.id}" value="C">
          ${q.option_c}
        </label><br>

        <label>
          <input type="radio" name="question_${q.id}" value="D">
          ${q.option_d}
        </label><br><br>
      `;

      quizContainer.appendChild(questionDiv);
    });

    submitQuizBtn.style.display = "inline-block";
  } catch (error) {
    console.error(error);
    quizContainer.innerHTML = "<p>Something went wrong while loading quiz.</p>";
    submitQuizBtn.style.display = "none";
  }
}

async function submitQuiz() {
  const answers = [];

  quizQuestions.forEach((q) => {
    const selected = document.querySelector(`input[name="question_${q.id}"]:checked`);

    if (selected) {
      answers.push({
        questionId: q.id,
        answer: selected.value
      });
    }
  });

  if (answers.length !== quizQuestions.length) {
    alert("Please answer all questions before submitting.");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/quizzes/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        courseId,
        answers
      })
    });

    const data = await response.json();

    if (!response.ok) {
      resultBox.innerHTML = `<p>${data.error || "Quiz submission failed."}</p>`;
      return;
    }

    const passed = data.score >= Math.ceil(data.totalQuestions * 0.6);

    resultBox.innerHTML = `
      <h2>Quiz Result</h2>
      <p>Your Score: ${data.score} / ${data.totalQuestions}</p>
      <p>Status: <strong>${passed ? "Passed" : "Failed"}</strong></p>
    `;

    submitQuizBtn.style.display = "none";

    if (passed) {
      setTimeout(async () => {
        try {
          const certResponse = await fetch("http://localhost:5000/api/certificates/generate", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              courseId: Number(courseId)
            })
          });

          const certData = await certResponse.json();

          if (!certResponse.ok) {
            alert(certData.error || "Certificate generation failed.");
            return;
          }

          window.location.href = `certificate.html?course=${courseId}`;
        } catch (error) {
          console.error(error);
          alert("Failed to generate certificate.");
        }
      }, 1500);
    }
  } catch (error) {
    console.error(error);
    resultBox.innerHTML = "<p>Something went wrong while submitting quiz.</p>";
  }
}

submitQuizBtn.addEventListener("click", submitQuiz);

loadQuiz();