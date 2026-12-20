
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getFirestore,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC9n370LgwhlG8JOfYQrrNrWv_mtj-TrE",
  authDomain: "gayo26.firebaseapp.com",
  projectId: "gayo26",
  storageBucket: "gayo26.firebasestorage.app",
  messagingSenderId: "121112465269",
  appId: "1:121112465269:web:3deaa0d87980d51f22cd3c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const announcementsList = document.getElementById("announcementsList");

const announcementsQuery = query(
  collection(db, "announcements"),
  orderBy("createdAt", "desc"),
  limit(20)
);

function showEmptyState(title, message) {
  announcementsList.replaceChildren();

  const empty = document.createElement("div");
  empty.className = "gayo-chat-empty";

  const icon = document.createElement("div");
  icon.className = "gayo-chat-empty-icon";
  icon.textContent = "✦";

  const heading = document.createElement("h3");
  heading.textContent = title;

  const text = document.createElement("p");
  text.textContent = message;

  empty.append(icon, heading, text);
  announcementsList.appendChild(empty);
}

function formatTime(timestamp) {
  if (!timestamp?.toDate) return "JUST NOW";

  return timestamp.toDate().toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function createMessage(data) {
  const messageRow = document.createElement("article");
  messageRow.className = "gayo-chat-message";

  const avatar = document.createElement("div");
  avatar.className = "gayo-chat-avatar";
  avatar.textContent = "P";

  const messageBody = document.createElement("div");
  messageBody.className = "gayo-chat-body";

  const messageHeader = document.createElement("div");
  messageHeader.className = "gayo-chat-userline";

  const username = document.createElement("span");
  username.className = "gayo-chat-username";
  username.textContent = "PINKNOIR";

  const adminBadge = document.createElement("span");
  adminBadge.className = "gayo-chat-admin";
  adminBadge.textContent = "ADMIN";

  const timestamp = document.createElement("span");
  timestamp.className = "gayo-chat-time";
  timestamp.textContent = formatTime(data.createdAt);

  messageHeader.append(username, adminBadge, timestamp);

  const bubble = document.createElement("div");
  bubble.className = "gayo-chat-bubble";

  if (data.title) {
    const title = document.createElement("h3");
    title.className = "gayo-chat-title";
    title.textContent = data.title;
    bubble.appendChild(title);
  }

  const messageText = document.createElement("p");
  messageText.className = "gayo-chat-text";
  messageText.textContent = data.message || "";

  bubble.appendChild(messageText);

  messageBody.append(messageHeader, bubble);
  messageRow.append(avatar, messageBody);

  return messageRow;
}

onSnapshot(
  announcementsQuery,
  snapshot => {
    announcementsList.replaceChildren();

    if (snapshot.empty) {
      showEmptyState(
        "No updates yet",
        "PINKNOIR will post event updates here."
      );
      return;
    }

    // Show the newest 20 messages in chronological order.
    const messages = [...snapshot.docs].reverse();

    messages.forEach(doc => {
      announcementsList.appendChild(createMessage(doc.data()));
    });
  },
  error => {
    console.error("Firebase announcement error:", error);

    showEmptyState(
      "Updates unavailable",
      "Please refresh the page in a moment."
    );
  }
);
