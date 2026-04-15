const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "null");

const myCoursesContainer = document.getElementById("myCourses");
const featuredCoursesContainer = document.getElementById("featuredCourses");
const welcomeText = document.getElementById("welcomeText");

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "login.html";
}

if (!token || !user) {
  alert("Please login first.");
  window.location.href = "login.html";
}

welcomeText.textContent = `Welcome, ${user.name || "Learner"}!`;

async function loadFeaturedCourses() {
  try {
    const allCoursesResponse = await fetch("http://localhost:5000/api/courses");
    const allCourses = await allCoursesResponse.json();

    const myCoursesResponse = await fetch("http://localhost:5000/api/my-courses", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const myCourses = await myCoursesResponse.json();

    featuredCoursesContainer.innerHTML = "";

    if (!Array.isArray(allCourses) || allCourses.length === 0) {
      featuredCoursesContainer.innerHTML = "<p>No courses available.</p>";
      return;
    }

    const enrolledCourseIds = Array.isArray(myCourses)
      ? myCourses.map(course => course.id)
      : [];

    const availableCourses = allCourses.filter(
      course => !enrolledCourseIds.includes(course.id)
    );

    if (availableCourses.length === 0) {
      featuredCoursesContainer.innerHTML = "<p>No new courses available to enroll.</p>";
      return;
    }

    availableCourses.forEach(course => {
      const card = document.createElement("div");
      card.className = "course-card";

      card.innerHTML = `
        <h3>${course.title}</h3>
        <p>${course.description}</p>
        <button onclick="enrollCourse(${course.id})">Enroll Now</button>
      `;

      featuredCoursesContainer.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    featuredCoursesContainer.innerHTML = "<p>Failed to load featured courses.</p>";
  }
}

async function loadMyCourses() {
  try {
    const response = await fetch("http://localhost:5000/api/my-courses", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const courses = await response.json();

    myCoursesContainer.innerHTML = "";

    if (!Array.isArray(courses) || courses.length === 0) {
      myCoursesContainer.innerHTML = "<p>No enrolled courses yet.</p>";
      return;
    }

    courses.forEach(course => {
      const card = document.createElement("div");
      card.className = "course-card";

      const completed = course.quiz_result_id !== null;

      card.innerHTML = `
        <h3>${course.title}</h3>
        <p>${course.description}</p>
        ${
          completed
            ? `<p style="color:green;font-weight:bold;">Status: Completed ✅</p>
               <button onclick="viewCertificate(${course.id})">View Certificate</button>`
            : `<button onclick="startCourse(${course.id})">Start Course</button>`
        }
      `;

      myCoursesContainer.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    myCoursesContainer.innerHTML = "<p>Failed to load your courses.</p>";
  }
}

async function enrollCourse(courseId) {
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
    loadFeaturedCourses();
    loadMyCourses();
  } catch (error) {
    console.error(error);
    alert("Failed to enroll in course");
  }
}

function startCourse(courseId) {
  window.location.href = `quiz.html?course=${courseId}`;
}

function viewCertificate(courseId) {
  window.location.href = `certificate.html?course=${courseId}`;
}

loadFeaturedCourses();
loadMyCourses();