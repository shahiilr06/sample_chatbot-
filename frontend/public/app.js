const form = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const messages = document.getElementById("messages");
const sendButton = document.getElementById("send-button");

const history = [];

function addMessage(role, content) {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  const paragraph = document.createElement("p");
  paragraph.textContent = content;
  article.appendChild(paragraph);
  messages.appendChild(article);
  messages.scrollTop = messages.scrollHeight;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const content = input.value.trim();
  if (!content) return;

  input.value = "";
  input.focus();
  addMessage("user", content);
  history.push({ role: "user", content });

  sendButton.disabled = true;
  const loading = document.createElement("article");
  loading.className = "message assistant";
  loading.textContent = "Thinking...";
  messages.appendChild(loading);
  messages.scrollTop = messages.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history }),
    });

    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      throw new Error(data.detail || "The chatbot request failed.");
    }

    const assistantMessage = data.message.content;
    history.push({ role: "assistant", content: assistantMessage });
    addMessage("assistant", assistantMessage);
  } catch (error) {
    loading.remove();
    addMessage("assistant", error.message);
  } finally {
    sendButton.disabled = false;
  }
});
