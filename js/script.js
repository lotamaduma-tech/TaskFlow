// ======================================================
// TASKFLOW V1.0
// Part 1 - Foundation
// ======================================================



// ==========================================
// HTML ELEMENTS
// ==========================================

const form = document.getElementById("taskForm");
const input = document.getElementById("taskInput");
const priority = document.getElementById("priority");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");

const searchInput = document.getElementById("searchInput");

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

        year: "numeric"

    });

    currentTime.textContent = now.toLocaleTimeString("en-GB", {

        hour: "2-digit",

        minute: "2-digit",

        second: "2-digit"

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

    if (storedTasks) {

        tasks = JSON.parse(storedTasks);

    }

}



// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateStats() {

    const total = tasks.length;

    const completed = tasks.filter(task => task.completed).length;

    const pending = total - completed;

    totalTasks.textContent = total;

    completedTasks.textContent = completed;

    pendingTasks.textContent = pending;

}



// ==========================================
// EMPTY STATE
// ==========================================

function toggleEmptyState() {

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

        minute: "2-digit"

    });

}



// ==========================================
// INITIALIZE APP
// ==========================================

loadTasks();

updateStats();

toggleEmptyState();

// ======================================================
// PART 2 - TASK FUNCTIONS
// ======================================================



// ==========================================
// CREATE TASK ELEMENT
// ==========================================

function createTask(task) {

    const li = document.createElement("li");

    li.className = "task";

    if (task.completed) {

        li.classList.add("completed");

    }

    li.innerHTML = `

        <div class="left">

            <input type="checkbox" ${task.completed ? "checked" : ""}>

            <div>

                <h3>${task.name}</h3>

                <span class="priority ${task.priority.toLowerCase()}">

                    ${task.priority}

                </span>

                <small class="created-time">

                    Created at ${task.createdAt}

                </small>

            </div>

        </div>

        <div class="actions">

            <i class="fa-solid fa-pen edit-btn" ></i>

            <i class="fa-solid fa-trash delete-btn"></i>

        </div>

    `;



    // ==========================
    // CHECKBOX
    // ==========================

    const checkbox = li.querySelector("input");

    checkbox.addEventListener("change", function () {

        task.completed = checkbox.checked;

        li.classList.toggle("completed", checkbox.checked);

        saveTasks();

        updateStats();

    });



    // ==========================
    // DELETE
    // ==========================

    const deleteBtn = li.querySelector(".delete-btn");

    deleteBtn.addEventListener("click", function () {

        tasks = tasks.filter(item => item.id !== task.id);

        saveTasks();

        updateStats();

        toggleEmptyState();

        li.remove();

    });



    // ==========================
    // EDIT
    // ==========================

    const editBtn = li.querySelector(".edit-btn");

    editBtn.addEventListener("click", function () {

        const newTask = prompt("Edit your task:", task.name);

        if (newTask === null) return;

        if (newTask.trim() === "") return;

        task.name = newTask.trim();

        li.querySelector("h3").textContent = task.name;

        saveTasks();

    });



    taskList.appendChild(li);

}





// ==========================================
// DISPLAY ALL TASKS
// ==========================================

function renderTasks() {

    taskList.innerHTML = "";

    tasks.forEach(task => {

        createTask(task);

    });

}





// ==========================================
// ADD TASK
// ==========================================

form.addEventListener("submit", function (e) {

    e.preventDefault();

    const taskName = input.value.trim();

    if (taskName === "") return;

    const task = {

        id: Date.now(),

        name: taskName,

        priority: priority.value,

        completed: false,

        createdAt: getCurrentTime()

    };

    tasks.push(task);

    saveTasks();

    renderTasks();

    updateStats();

    toggleEmptyState();

    input.value = "";

    input.focus();

});




// ==========================================
// LOAD SAVED TASKS
// ==========================================

renderTasks();

updateStats();

toggleEmptyState();

// ======================================================
// PART 3 - SEARCH, THEME & INITIALIZATION
// ======================================================



// ==========================================
// LIVE SEARCH
// ==========================================

searchInput.addEventListener("keyup", function () {

    const searchValue = searchInput.value.toLowerCase();

    const allTasks = document.querySelectorAll(".task");

    allTasks.forEach(task => {

        const taskName = task.querySelector("h3").textContent.toLowerCase();

        if (taskName.includes(searchValue)) {

            task.style.display = "flex";

        } else {

            task.style.display = "none";

        }

    });

});



// ==========================================
// DARK MODE
// ==========================================

function loadTheme() {

    const savedTheme = localStorage.getItem("theme");

    if (savedTheme === "dark") {

        document.body.classList.add("dark-mode");

        themeBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;

    }

}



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