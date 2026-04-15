const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user"));

if (!token || !user) {
  alert("Please login first.");
  window.location.href = "login.html";
}

if (user.role !== "admin") {
  alert("Access denied. Admin only.");
  window.location.href = "dashboard.html";
}

async function createCourse() {
  const title = document.getElementById("courseTitle").value.trim();
  const description = document.getElementById("courseDescription").value.trim();

  if (!title || !description) {
    alert("Please enter both course title and description.");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/admin/courses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ title, description })
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.error || "Failed to create course");
      return;
    }

    alert(data.message || "Course created successfully");

    document.getElementById("courseTitle").value = "";
    document.getElementById("courseDescription").value = "";
  } catch (error) {
    console.error(error);
    alert("Failed to create course");
  }
}

async function addQuiz() {
  const courseId = document.getElementById("quizCourseId").value.trim();
  const question = document.getElementById("question").value.trim();
  const option_a = document.getElementById("optionA").value.trim();
  const option_b = document.getElementById("optionB").value.trim();
  const option_c = document.getElementById("optionC").value.trim();
  const option_d = document.getElementById("optionD").value.trim();
  const correct_answer = document.getElementById("correctAnswer").value.trim().toUpperCase();

  if (!courseId || !question || !option_a || !option_b || !option_c || !option_d || !correct_answer) {
    alert("Please fill in all quiz fields.");
    return;
  }

  if (!["A", "B", "C", "D"].includes(correct_answer)) {
    alert("Correct answer must be A, B, C, or D.");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/admin/quizzes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        courseId,
        question,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer
      })
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.error || "Failed to add quiz question");
      return;
    }

    alert(data.message || "Quiz question added successfully");

    document.getElementById("quizCourseId").value = "";
    document.getElementById("question").value = "";
    document.getElementById("optionA").value = "";
    document.getElementById("optionB").value = "";
    document.getElementById("optionC").value = "";
    document.getElementById("optionD").value = "";
    document.getElementById("correctAnswer").value = "";
  } catch (error) {
    console.error(error);
    alert("Failed to add quiz question");
  }
}

async function loadUsers() {
  try {
    const response = await fetch("http://localhost:5000/api/admin/users", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const users = await response.json();
    const usersList = document.getElementById("usersList");

    usersList.innerHTML = "";

    if (!response.ok) {
      alert(users.error || "Failed to load users");
      return;
    }

    if (!Array.isArray(users) || users.length === 0) {
      usersList.innerHTML = "<p>No users found.</p>";
      return;
    }

    users.forEach((user) => {
      const div = document.createElement("div");
      div.className = "user-row";

      div.innerHTML = `
        <strong>ID:</strong> ${user.id} |
        <strong>Name:</strong> ${user.name || "N/A"} |
        <strong>Email:</strong> ${user.email} |
        <strong>Role:</strong> ${user.role}
        <button onclick="deleteUser(${user.id})" style="margin-left:10px;">Delete</button>
      `;

      usersList.appendChild(div);
    });
  } catch (error) {
    console.error(error);
    alert("Failed to load users");
  }
}

function logoutAdmin() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "login.html";
}
async function deleteUser(userId) {
  const confirmDelete = confirm("Are you sure you want to delete this user?");
  if (!confirmDelete) return;

  try {
    const response = await fetch(`http://localhost:5000/api/admin/users/${userId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    alert(data.message || data.error);

    loadUsers();
  } catch (error) {
    console.error(error);
    alert("Failed to delete user");
  }
}






async function loadCourses() {
  try {
    const response = await fetch("http://localhost:5000/api/courses");
    const courses = await response.json();

    const coursesList = document.getElementById("coursesList");
    coursesList.innerHTML = "";

    courses.forEach(course => {
      const div = document.createElement("div");
      div.className = "user-row";

      div.innerHTML = `
        <strong>ID:</strong> ${course.id} |
        <strong>Title:</strong> ${course.title}
        <button onclick="deleteCourse(${course.id})" style="margin-left:10px;">Delete</button>
      `;

      coursesList.appendChild(div);
    });

  } catch (error) {
    console.error(error);
    alert("Failed to load courses");
  }
}

async function deleteCourse(courseId) {

  const confirmDelete = confirm("Are you sure you want to delete this course?");
  if (!confirmDelete) return;

  try {

    const response = await fetch(`http://localhost:5000/api/admin/courses/${courseId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    alert(data.message || data.error);

    loadCourses();

  } catch (error) {
    console.error(error);
    alert("Failed to delete course");
  }
}