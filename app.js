/***********************
 * FIREBASE
 ***********************/
const auth = firebase.auth();
const db = firebase.firestore();

let currentUser = null;

/***********************
 * APP STATE
 ***********************/
let trackers = {};
let currentTracker = null;

/***********************
 * CALENDAR STRUCTURE
 ***********************/
const calendarData = {
  January: 31,
  February: 29,
  March: 31,
  April: 30,
  May: 31,
  June: 30,
  July: 31,
  August: 31,
  September: 30,
  October: 31,
  November: 30,
  December: 31
};

const months = Object.keys(calendarData);
let currentMonthIndex = new Date().getMonth();

/***********************
 * DOM REFERENCES
 ***********************/
const calendar = document.getElementById("calendar");
const logoutBtn = document.getElementById("logoutBtn");
const goalsView = document.getElementById("goalsView");
const calendarView = document.getElementById("calendarView");
/***********************
 * AI GOAL SUGGESTIONS
 ***********************/
function generateAIGoalSuggestions() {
  const verbs = [
    "Worked on",
    "Showed up for",
    "Spent time on",
    "Practiced",
    "Focused on",
    "Made progress on"
  ];

  const activities = [
    "my physical health",
    "my mental health",
    "reading",
    "learning something new",
    "creating something",
    "mindfulness",
    "personal growth"
  ];

  const styles = [
    "at least once",
    "intentionally",
    "even if briefly",
    "without pressure",
    "with consistency"
  ];

  const suggestions = new Set();

  while (suggestions.size < 6) {
    const goal =
      `${pick(verbs)} ${pick(activities)} ${pick(styles)}`;
    suggestions.add(capitalize(goal));
  }

  return Array.from(suggestions);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/***********************
 * AUTH
 ***********************/
document.getElementById("loginBtn").addEventListener("click", async () => {
  showAuthError("");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showAuthError("Please enter email and password.");
    return;
  }

  if (password.length < 6) {
    showAuthError("Password must be at least 6 characters.");
    return;
  }

  try {
    // ✅ FIRST: try creating account
    await auth.createUserWithEmailAndPassword(email, password);
  } catch (error) {
    if (error.code === "auth/email-already-in-use") {
      // ✅ Account exists → try login
      try {
        await auth.signInWithEmailAndPassword(email, password);
      } catch (loginError) {
        showAuthError(getReadableAuthError(loginError));
      }
    } else {
      // Other signup error
      showAuthError(getReadableAuthError(error));
    }
  }
});



document
  .getElementById("forgotPasswordBtn")
  .addEventListener("click", async () => {
    const email = document.getElementById("email").value.trim();
    if (!email) {
      showAuthError("Please enter your email first.");
      return;
    }

    try {
      await auth.sendPasswordResetEmail(email);
      showAuthError("Password reset link sent. Check your email.");
    } catch (error) {
      showAuthError(getReadableAuthError(error));
    }
  });

logoutBtn.addEventListener("click", async () => {
  await auth.signOut();
});

/***********************
 * AUTH STATE
 ***********************/
auth.onAuthStateChanged(async user => {
  if (!user) {
    currentUser = null;

    document.getElementById("auth").style.display = "flex";
    document.querySelector(".app-header").style.display = "none";
    logoutBtn.style.display = "none";
    goalsView.style.display = "none";
    calendarView.style.display = "none";

    return;
  }

  currentUser = user;

  document.getElementById("auth").style.display = "none";
  document.querySelector(".app-header").style.display = "block";
  logoutBtn.style.display = "block";

  await loadTrackersFromCloud();
});

/***********************
 * CLOUD
 ***********************/
async function loadTrackersFromCloud() {
  const snap = await db
    .collection("users")
    .doc(currentUser.uid)
    .collection("trackers")
    .get();

  trackers = {};
  snap.forEach(doc => {
    trackers[doc.id] = doc.data();
  });

  renderGoals();
  openGoalsView();
}

function saveTrackers() {
  if (!currentUser || !currentTracker) return;

  db.collection("users")
    .doc(currentUser.uid)
    .collection("trackers")
    .doc(currentTracker)
    .set(trackers[currentTracker]);
}

/***********************
 * GOALS VIEW
 ***********************/
function renderGoals() {
  goalsView.innerHTML = "";

  Object.keys(trackers).forEach(name => {
    const card = document.createElement("div");
    card.className = "goal-card";
    card.innerText = name;

    card.addEventListener("click", () => {
      currentTracker = name;
      currentMonthIndex = new Date().getMonth();
      openCalendarView();
    });

    goalsView.appendChild(card);
  });

  const suggestions = generateAIGoalSuggestions();

  suggestions.forEach(name => {
    const card = document.createElement("div");
    card.className = "goal-card suggestion";
    card.innerText = name;

    card.addEventListener("click", async () => {
      trackers[name] = {};
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("trackers")
        .doc(name)
        .set({});

      currentTracker = name;
      openCalendarView();
    });

    goalsView.appendChild(card);
  });

  const addCard = document.createElement("div");
  addCard.className = "goal-card add";
  addCard.innerText = "+ New goal";

  addCard.addEventListener("click", () => {
    const name = prompt("Name your goal:");
    if (!name || trackers[name]) return;

    trackers[name] = {};
    db.collection("users")
      .doc(currentUser.uid)
      .collection("trackers")
      .doc(name)
      .set({});

    renderGoals();
  });

  goalsView.appendChild(addCard);
}

function openGoalsView() {
  currentTracker = null;
  goalsView.style.display = "grid";
  calendarView.style.display = "none";
  document.getElementById("currentGoal").innerText = "";
}

function openCalendarView() {
  goalsView.style.display = "none";
  calendarView.style.display = "block";
  document.getElementById("currentGoal").innerText =
    `Goal: ${currentTracker}`;
  renderCalendar();
}

/***********************
 * CALENDAR
 ***********************/
function renderCalendar() {
  if (!currentTracker) return;

  calendar.innerHTML = "";

  const month = months[currentMonthIndex];
  const days = calendarData[month];

  document.getElementById("monthLabel").innerText = month;

  const grid = document.createElement("div");
  grid.className = "dates-grid";

  for (let day = 1; day <= days; day++) {
    const dateItem = document.createElement("div");
    dateItem.className = "date-item";
    dateItem.innerText = day;

    const dateId = `${month}-${day}`;

    if (trackers[currentTracker][dateId]) {
      dateItem.classList.add("done");
    }

    dateItem.addEventListener("click", () => {
      if (trackers[currentTracker][dateId]) return;

      trackers[currentTracker][dateId] = true;
      saveTrackers();
      dateItem.classList.add("done");
    });

    grid.appendChild(dateItem);
  }

  calendar.appendChild(grid);
}

/***********************
 * NAVIGATION
 ***********************/
document.getElementById("backBtn").addEventListener("click", openGoalsView);

document.getElementById("prevMonth").addEventListener("click", () => {
  currentMonthIndex =
    (currentMonthIndex - 1 + months.length) % months.length;
  renderCalendar();
});

document.getElementById("nextMonth").addEventListener("click", () => {
  currentMonthIndex =
    (currentMonthIndex + 1) % months.length;
  renderCalendar();
});

document.getElementById("resetGoalBtn").addEventListener("click", async () => {
  if (!currentTracker) return;

  const ok = confirm(
    "This will clear all marked dates for this goal. Continue?"
  );
  if (!ok) return;

  trackers[currentTracker] = {};

  await db
    .collection("users")
    .doc(currentUser.uid)
    .collection("trackers")
    .doc(currentTracker)
    .set({});

  renderCalendar();
});

document.getElementById("deleteGoalBtn").addEventListener("click", async () => {
  if (!currentTracker) return;

  const ok = confirm(
    `Delete "${currentTracker}" permanently? This cannot be undone.`
  );
  if (!ok) return;

  await db
    .collection("users")
    .doc(currentUser.uid)
    .collection("trackers")
    .doc(currentTracker)
    .delete();

  delete trackers[currentTracker];
  currentTracker = null;

  renderGoals();
  openGoalsView();
});

/***********************
 * HELPERS
 ***********************/
function showAuthError(message) {
  document.getElementById("authError").innerText = message;
}

function getReadableAuthError(error) {
  switch (error.code) {
    case "auth/wrong-password":
      return "Incorrect password.";
    case "auth/user-not-found":
      return "No account found with this email.";
    case "auth/email-already-in-use":
      return "Email already registered.";
    case "auth/invalid-email":
      return "Invalid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Try later.";
    case "auth/invalid-login-credentials":
      return "Incorrect email or password.";
    default:
      return "Authentication failed.";
  }
}
