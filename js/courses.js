const token = localStorage.getItem("token");
const coursesContainer = document.getElementById("coursesContainer");

async function loadCourses() {
  try {
    const response = await fetch("http://localhost:5000/api/courses");
    const courses = await response.json();

    coursesContainer.innerHTML = "";

    if (!Array.isArray(courses) || courses.length === 0) {
      coursesContainer.innerHTML = "<p>No courses available.</p>";
      return;
    }

    courses.forEach(course => {
      const card = document.createElement("div");
      card.className = "course-card";

      card.innerHTML = `
        <h3>${course.title}</h3>
        <p>${course.description}</p>
        <p><strong>Instructor:</strong> ${course.instructor || "N/A"}</p>
        <button onclick="enrollCourse(${course.id})">Enroll</button>
      `;

      coursesContainer.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    coursesContainer.innerHTML = "<p>Failed to load courses.</p>";
  }
}

async function enrollCourse(courseId) {
  if (!token) {
    alert("Please login first.");
    window.location.href = "login.html";
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/enroll", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ courseId })
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.error || "Enrollment failed");
      return;
    }

    alert("Enrollment successful!");
  } catch (error) {
    console.error(error);
    alert("Cannot connect to backend.");
  }
}

loadCourses();