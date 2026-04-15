const API_BASE = "http://localhost:5000";

function goToLogin() {
  window.location.href = "login.html";
}

function goToRegister() {
  window.location.href = "register.html";
}

async function registerUser(event) {
  event.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();
  const messageBox = document.getElementById("message");

  try {
    const response = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      messageBox.textContent = data.error || "Registration failed";
      messageBox.style.color = "red";
      return;
    }

    messageBox.textContent = "Registration successful! Redirecting to login...";
    messageBox.style.color = "green";

    setTimeout(() => {
      window.location.href = "login.html";
    }, 1200);
  } catch (error) {
    console.error(error);
    messageBox.textContent = "Cannot connect to server";
    messageBox.style.color = "red";
  }
}

async function loginUser(event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();
  const messageBox = document.getElementById("message");

  try {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      messageBox.textContent = data.error || "Login failed";
      messageBox.style.color = "red";
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    messageBox.textContent = "Login successful! Redirecting...";
    messageBox.style.color = "green";

    setTimeout(() => {
      if (data.user.role === "admin") {
        window.location.href = "admin.html";
      } else {
        window.location.href = "dashboard.html";
      }
    }, 1000);
  } catch (error) {
    console.error(error);
    messageBox.textContent = "Cannot connect to server";
    messageBox.style.color = "red";
  }
}