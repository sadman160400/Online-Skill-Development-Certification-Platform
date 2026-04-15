const API_BASE = "http://localhost:5000";

const chatFab = document.getElementById("chatFab");
const chatWidget = document.getElementById("chatWidget");
const chatMinBtn = document.getElementById("chatMinBtn");
const chatCloseBtn = document.getElementById("chatCloseBtn");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");

chatFab.addEventListener("click", () => {
  chatWidget.classList.add("chat-open");
});

chatMinBtn.addEventListener("click", () => {
  chatWidget.classList.remove("chat-open");
});

chatCloseBtn.addEventListener("click", () => {
  chatWidget.classList.remove("chat-open");
});

chatSendBtn.addEventListener("click", sendMessage);

chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

function addMessage(text, type) {
  const div = document.createElement("div");
  div.className = type === "user" ? "user-bubble" : "bot-bubble";
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessage() {
  const message = chatInput.value.trim();
  if (!message) return;

  addMessage(message, "user");
  chatInput.value = "";

  try {
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message })
    });

    const data = await response.json();
    addMessage(data.reply || "No reply received.", "bot");
  } catch (error) {
    console.error(error);
    addMessage("Server error. Please try again.", "bot");
  }
}