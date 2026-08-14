// ======================================================
// TASKFLOW v1.2
// Categories + Search + Filtering + Reminders
// Browser Notifications
// ======================================================

// ==========================================
// HTML ELEMENTS
// ==========================================

const form = document.getElementById("taskForm");

const input = document.getElementById("taskInput");

const priority = document.getElementById("priority");

const category = document.getElementById("category");

const reminderTime = document.getElementById("reminderTime");

const taskList = document.getElementById("taskList");

const emptyState = document.getElementById("emptyState");

const searchInput = document.getElementById("searchInput");

const categoryFilter = document.getElementById("categoryFilter");

const totalTasks = document.getElementById("totalTasks");

const completedTasks = document.getElementById("completedTasks");

const pendingTasks = document.getElementById("pendingTasks");

const currentDate = document.getElementById("currentDate");

const currentTime = document.getElementById("currentTime");

const themeBtn = document.getElementById("themeBtn");

// ==========================================
// APP DATA
// ==========================================

let tasks = [];

// ==========================================
// LIVE DATE & TIME
// ==========================================

function updateDateTime() {
  const now = new Date();

  currentDate.textContent = now.toLocaleDateString("en-GB", {
    weekday: "long",

    day: "numeric",

    month: "long",

    year: "numeric",
  });

  currentTime.textContent = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",

    minute: "2-digit",

    second: "2-digit",
  });
}

updateDateTime();

setInterval(updateDateTime, 1000);

// ==========================================
// LOCAL STORAGE
// ==========================================

function saveTasks() {
  localStorage.setItem("taskflow_tasks", JSON.stringify(tasks));
}

function loadTasks() {
  const storedTasks = localStorage.getItem("taskflow_tasks");

  if (!storedTasks) {
    tasks = [];

    return;
  }

  try {
    tasks = JSON.parse(storedTasks);

    if (!Array.isArray(tasks)) {
      tasks = [];

      return;
    }

    // Make older tasks compatible
    tasks = tasks.map((task) => {
      return {
        ...task,

        category: task.category || "Personal",

        reminderTime: task.reminderTime || null,

        lastNotified: task.lastNotified || null,
      };
    });
  } catch (error) {
    console.error("Could not load tasks:", error);

    tasks = [];
  }
}

// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateStats() {
  const total = tasks.length;

  const completed = tasks.filter((task) => task.completed).length;

  const pending = total - completed;

  totalTasks.textContent = total;

  completedTasks.textContent = completed;

  pendingTasks.textContent = pending;
}

// ==========================================
// EMPTY STATE
// ==========================================

function toggleEmptyState() {
  if (!emptyState) return;

  if (tasks.length === 0) {
    emptyState.style.display = "block";
  } else {
    emptyState.style.display = "none";
  }
}

// ==========================================
// FORMAT TASK TIME
// ==========================================

function getCurrentTime() {
  return new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ==========================================
// NOTIFICATION PERMISSION
// ==========================================

async function requestNotificationPermission() {
  // Browser doesn't support notifications
  if (!("Notification" in window)) {
    console.log("This browser does not support notifications.");

    return;
  }

  // Permission already decided
  if (Notification.permission !== "default") {
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    console.log("Notification permission:", permission);
  } catch (error) {
    console.error("Notification permission error:", error);
  }
}

// ==========================================
// SEND NOTIFICATION
// ==========================================

function sendNotification(task) {
  const message = `Time for: ${task.name}`;

  // Browser notification
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("TaskFlow Reminder ⏰", {
        body: message,
      });
    } catch (error) {
      console.error("Could not send notification:", error);
    }
  } else {
    // Fallback when notifications are unavailable
    alert(`⏰ TaskFlow Reminder\n\n${message}`);
  }
}

// ==========================================
// CHECK TASK REMINDERS
// ==========================================

function checkReminders() {
  if (tasks.length === 0) {
    return;
  }

  const now = new Date();

  const currentHour = String(now.getHours()).padStart(2, "0");

  const currentMinute = String(now.getMinutes()).padStart(2, "0");

  const currentTime = `${currentHour}:${currentMinute}`;

  let tasksChanged = false;

  tasks.forEach((task) => {
    // No reminder set
    if (!task.reminderTime) {
      return;
    }

    // Don't remind for completed tasks
    if (task.completed) {
      return;
    }

    // Reminder time hasn't arrived
    if (task.reminderTime !== currentTime) {
      return;
    }

    // Already notified during this minute
    if (task.lastNotified === currentTime) {
      return;
    }

    sendNotification(task);

    task.lastNotified = currentTime;

    tasksChanged = true;
  });

  if (tasksChanged) {
    saveTasks();
  }
}

// Check every 5 seconds
setInterval(checkReminders, 5000);

// ==========================================
// CREATE TASK ELEMENT
// ==========================================

function createTask(task) {
  const li = document.createElement("li");

  li.className = "task";

  if (task.completed) {
    li.classList.add("completed");
  }

  // Support older tasks
  const taskCategory = task.category || "Personal";

  const taskPriority = task.priority || "Low";

  const reminderText = task.reminderTime
    ? `Reminder at ${task.reminderTime}`
    : "";

  li.innerHTML = `

        <div class="left">

            <input
                type="checkbox"
                ${task.completed ? "checked" : ""}
            >

            <div>

                <h3>${task.name}</h3>

                <div class="task-meta">

                    <span class="priority ${taskPriority.toLowerCase()}">

                        ${taskPriority}

                    </span>

                    <span class="category ${taskCategory.toLowerCase()}">

                        ${taskCategory}

                    </span>

                </div>

                <small class="created-time">

                    Created at ${task.createdAt}

                    ${reminderText ? ` • ${reminderText}` : ""}

                </small>

            </div>

        </div>

        <div class="actions">

            <i class="fa-solid fa-pen edit-btn"></i>

            <i class="fa-solid fa-trash delete-btn"></i>

        </div>

    `;

  // ==========================================
  // COMPLETE TASK
  // ==========================================

  const checkbox = li.querySelector("input");

  checkbox.addEventListener("change", function () {
    task.completed = checkbox.checked;

    li.classList.toggle("completed", checkbox.checked);

    saveTasks();

    updateStats();
  });

  // ==========================================
  // DELETE TASK
  // ==========================================

  const deleteBtn = li.querySelector(".delete-btn");

  deleteBtn.addEventListener("click", function () {
    tasks = tasks.filter((item) => item.id !== task.id);

    saveTasks();

    updateStats();

    toggleEmptyState();

    renderTasks();
  });

  // ==========================================
  // EDIT TASK
  // ==========================================

  const editBtn = li.querySelector(".edit-btn");

  editBtn.addEventListener("click", function () {
    const newTask = prompt("Edit your task:", task.name);

    if (newTask === null) {
      return;
    }

    if (newTask.trim() === "") {
      return;
    }

    task.name = newTask.trim();

    saveTasks();

    renderTasks();
  });

  taskList.appendChild(li);
}

// ==========================================
// FILTER + SEARCH
// ==========================================

function getFilteredTasks() {
  const searchValue = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const selectedCategory = categoryFilter ? categoryFilter.value : "All";

  return tasks.filter((task) => {
    const taskName = (task.name || "").toLowerCase();

    const taskCategory = task.category || "Personal";

    const matchesSearch = taskName.includes(searchValue);

    const matchesCategory =
      selectedCategory === "All" || taskCategory === selectedCategory;

    return matchesSearch && matchesCategory;
  });
}

// ==========================================
// DISPLAY TASKS
// ==========================================

function renderTasks() {
  taskList.innerHTML = "";

  const filteredTasks = getFilteredTasks();

  filteredTasks.forEach((task) => {
    createTask(task);
  });
}

// ==========================================
// ADD TASK
// ==========================================

form.addEventListener("submit", async function (e) {
  e.preventDefault();

  const taskName = input.value.trim();

  if (taskName === "") {
    return;
  }

  // Ask for notification permission
  // only when the user sets a reminder
  if (reminderTime && reminderTime.value) {
    await requestNotificationPermission();
  }

  // ==================================
  // CREATE TASK
  // ==================================

  const task = {
    id: Date.now(),

    name: taskName,

    priority: priority.value,

    category: category.value,

    reminderTime:
      reminderTime && reminderTime.value ? reminderTime.value : null,

    completed: false,

    createdAt: getCurrentTime(),

    lastNotified: null,
  };

  tasks.push(task);

  saveTasks();

  renderTasks();

  updateStats();

  toggleEmptyState();

  // ==================================
  // RESET FORM
  // ==================================

  input.value = "";

  if (reminderTime) {
    reminderTime.value = "";
  }

  input.focus();
});

// ==========================================
// LIVE SEARCH
// ==========================================

if (searchInput) {
  searchInput.addEventListener("input", function () {
    renderTasks();
  });
}

// ==========================================
// CATEGORY FILTER
// ==========================================

if (categoryFilter) {
  categoryFilter.addEventListener("change", function () {
    renderTasks();
  });
}

// ==========================================
// DARK MODE
// ==========================================

function loadTheme() {
  const savedTheme = localStorage.getItem("theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");

    if (themeBtn) {
      themeBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
    }
  }
}

if (themeBtn) {
  themeBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
      localStorage.setItem("theme", "dark");

      themeBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
    } else {
      localStorage.setItem("theme", "light");

      themeBtn.innerHTML = `<i class="fa-solid fa-moon"></i>`;
    }
  });
}

// ==========================================
// INITIALIZE APP
// ==========================================

function initializeApp() {
  loadTasks();

  renderTasks();

  updateStats();

  toggleEmptyState();

  loadTheme();
}

initializeApp();
