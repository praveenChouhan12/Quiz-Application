// auth.js: register, login, logout and page protection.
// All data is saved in the browser's localStorage (demo only).

/* ---------- Storage helpers ---------- */

// Read a list from localStorage. Returns an empty list if nothing is saved yet.
function getData(key) {
  return JSON.parse(localStorage.getItem(key)) || [];
}

// Save a list or object to localStorage.
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Get the logged-in user (or null if nobody is logged in).
function currentUser() {
  return JSON.parse(localStorage.getItem('currentUser'));
}

// Show a message box on the page. type is 'error' or 'ok'.
function showMessage(text, type) {
  var box = document.getElementById('msg');
  box.textContent = text;
  box.className = 'msg ' + type;
}

// Put text into an element by its id (does nothing if the element is not on this page).
function setText(id, value) {
  var el = document.getElementById(id);
  if (el) { el.textContent = value; }
}

// Send each role to its own dashboard.
function goToDashboard(role) {
  window.location.href = role === 'teacher' ? 'teacher-dashboard.html' : 'student-dashboard.html';
}

/* ---------- Page protection ---------- */

// Call at the top of every dashboard page.
// Guests go to login. Users of the wrong role go to their own dashboard.
function requireLogin(role) {
  var user = currentUser();
  if (!user) { window.location.href = 'login.html'; return; }
  if (role && user.role !== role) { goToDashboard(user.role); return; }
  setText('userName', user.name);
}

// Log out and go back to the login page
function logout() {
  localStorage.removeItem('currentUser');
  window.location.href = 'login.html';
}

/* ---------- Demo accounts ---------- */

// Pre-made accounts: 1 teacher and 2 students. The email is the login ID.
var DEMO_USERS = [
  { name: 'Anil Verma', email: 'teacher@quizhub.com', password: 'Teacher@123', role: 'teacher', subject: 'Mathematics' },
  { name: 'Rohan Gupta', email: 'student1@quizhub.com', password: 'Student@1', role: 'student', rollNo: '101', className: '10-A' },
  { name: 'Sneha Patel', email: 'student2@quizhub.com', password: 'Student@2', role: 'student', rollNo: '102', className: '10-A' }
];

// Add any demo account that is missing from storage (safe to run on every page)
function seedDemoUsers() {
  var users = getData('users');
  var changed = false;
  for (var i = 0; i < DEMO_USERS.length; i++) {
    var exists = false;
    for (var j = 0; j < users.length; j++) {
      if (users[j].email === DEMO_USERS[i].email) { exists = true; }
    }
    if (!exists) {
      users.push(DEMO_USERS[i]);
      changed = true;
    }
  }
  if (changed) { saveData('users', users); }
}

/* ---------- Login and registration ---------- */

// Show or hide the password text
function togglePassword(inputId, button) {
  var input = document.getElementById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    button.textContent = 'Hide';
  } else {
    input.type = 'password';
    button.textContent = 'Show';
  }
}

// Create a new student account, save it, and open the student dashboard
function handleRegister(event) {
  event.preventDefault(); // stop the page from reloading

  var name = document.getElementById('name').value.trim();
  var email = document.getElementById('email').value.trim().toLowerCase();
  var rollNo = document.getElementById('rollNo').value.trim();
  var className = document.getElementById('className').value.trim();
  var password = document.getElementById('password').value;
  var confirmPass = document.getElementById('confirm').value;

  if (password.length < 6) { return showMessage('Password must be at least 6 characters.', 'error'); }
  if (password !== confirmPass) { return showMessage('Passwords do not match.', 'error'); }

  var users = getData('users');
  for (var i = 0; i < users.length; i++) {
    if (users[i].email === email) { return showMessage('This email is already registered.', 'error'); }
  }

  // Every account created here is a student. Teacher accounts are set up in advance.
  users.push({ name: name, email: email, password: password, role: 'student', rollNo: rollNo, className: className });
  saveData('users', users);
  saveData('currentUser', { name: name, email: email, role: 'student' });
  goToDashboard('student');
}

// Login form: check the email and password against saved users
function handleLogin(event) {
  event.preventDefault();
  var email = document.getElementById('email').value.trim().toLowerCase();
  var password = document.getElementById('password').value;

  var users = getData('users');
  var found = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].email === email && users[i].password === password) { found = users[i]; }
  }
  if (!found) { return showMessage('Wrong email or password.', 'error'); }

  // Remember Me: keep the email for next time
  if (document.getElementById('remember').checked) {
    localStorage.setItem('rememberedEmail', email);
  } else {
    localStorage.removeItem('rememberedEmail');
  }

  saveData('currentUser', { name: found.name, email: found.email, role: found.role });
  goToDashboard(found.role);
}

// On the login page, fill in the remembered email
if (document.getElementById('remember') && localStorage.getItem('rememberedEmail')) {
  document.getElementById('email').value = localStorage.getItem('rememberedEmail');
  document.getElementById('remember').checked = true;
}

// Make sure the demo accounts exist (runs on every page)
seedDemoUsers();
