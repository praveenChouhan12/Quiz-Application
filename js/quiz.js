// quiz.js: teacher quiz builder, student quiz list, and the quiz-taking page.

var questionCount = 0; // how many question boxes are on the create-quiz page

/* ---------- Teacher dashboard ---------- */

// Count students, quizzes and questions for the stat cards
function showTeacherStats() {
  var users = getData('users');
  var quizzes = getData('quizzes');
  var students = 0;
  var published = 0;
  var questions = 0;

  for (var i = 0; i < users.length; i++) {
    if (users[i].role === 'student') { students++; }
  }
  for (var j = 0; j < quizzes.length; j++) {
    if (quizzes[j].status === 'published') { published++; }
    questions += quizzes[j].questions.length;
  }

  setText('statStudents', students);
  setText('statQuizzes', quizzes.length);
  setText('statPublished', published);
  setText('statQuestions', questions);
}

/* ---------- Create quiz page ---------- */

// Read the trimmed value of an input by its id
function val(id) {
  return document.getElementById(id).value.trim();
}

// Add one question box to the form
function addQuestion() {
  questionCount++;
  var box = document.createElement('div');
  box.className = 'question-box';
  box.innerHTML =
    '<h4>Question ' + questionCount + '</h4>' +
    '<div class="form-group"><label>Question Title</label><input type="text" class="q-text"></div>' +
    '<div class="grid-2">' +
      '<div class="form-group"><label>Option A</label><input type="text" class="q-a"></div>' +
      '<div class="form-group"><label>Option B</label><input type="text" class="q-b"></div>' +
      '<div class="form-group"><label>Option C</label><input type="text" class="q-c"></div>' +
      '<div class="form-group"><label>Option D</label><input type="text" class="q-d"></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="form-group"><label>Correct Answer</label>' +
        '<select class="q-correct"><option>A</option><option>B</option><option>C</option><option>D</option></select></div>' +
      '<div class="form-group"><label>Marks</label><input type="number" class="q-marks" value="1" min="1"></div>' +
    '</div>';
  document.getElementById('questions').appendChild(box);
}

// Remove the last question box
function removeQuestion() {
  var boxes = document.querySelectorAll('.question-box');
  if (boxes.length === 0) { return; }
  boxes[boxes.length - 1].remove();
  questionCount--;
}

// Save the quiz as a 'draft' or 'published'
function saveQuiz(status) {
  if (!val('title')) { return showMessage('Please enter a quiz title.', 'error'); }

  var boxes = document.querySelectorAll('.question-box');
  if (boxes.length === 0) { return showMessage('Add at least one question.', 'error'); }

  // Read every question from the form and add up the total marks
  var questions = [];
  var totalMarks = 0;
  for (var i = 0; i < boxes.length; i++) {
    var box = boxes[i];
    var q = {
      text: box.querySelector('.q-text').value.trim(),
      options: [box.querySelector('.q-a').value, box.querySelector('.q-b').value,
                box.querySelector('.q-c').value, box.querySelector('.q-d').value],
      correct: box.querySelector('.q-correct').value,
      marks: Number(box.querySelector('.q-marks').value) || 1
    };
    if (!q.text) { return showMessage('Question ' + (i + 1) + ' needs a title.', 'error'); }
    questions.push(q);
    totalMarks += q.marks;
  }

  // Build the quiz record and save it
  var quizzes = getData('quizzes');
  quizzes.push({
    id: 'quiz' + Date.now(),
    title: val('title'),
    subject: val('subject'),
    className: val('className'),
    description: val('description'),
    duration: Number(val('duration')) || 30,
    totalMarks: totalMarks,
    passingMarks: Number(val('passingMarks')) || 0,
    startDate: val('startDate'),
    endDate: val('endDate'),
    teacher: currentUser().name,
    status: status,
    questions: questions
  });
  saveData('quizzes', quizzes);
  showMessage(status === 'published' ? 'Quiz published!' : 'Quiz saved as draft.', 'ok');
}

/* ---------- Student dashboard ---------- */

// List the published quizzes and fill the stat cards
function showStudentDashboard() {
  var user = currentUser();
  var quizzes = getData('quizzes');
  var results = getData('results');
  var available = 0;
  var attempted = 0;
  var html = '';

  for (var i = 0; i < quizzes.length; i++) {
    var quiz = quizzes[i];
    if (quiz.status !== 'published') { continue; } // skip drafts
    available++;
    html += '<div class="card"><h3>' + quiz.title + '</h3>' +
      '<p class="stat-label">' + quiz.subject + ' | ' + quiz.questions.length + ' questions | ' +
      quiz.duration + ' min | ' + quiz.totalMarks + ' marks</p>' +
      '<p style="margin-top:12px"><a class="btn btn-small" href="attempt-quiz.html?id=' + quiz.id + '">Start Quiz</a></p></div>';
  }

  // Count the quizzes this student has submitted
  for (var j = 0; j < results.length; j++) {
    if (results[j].student === user.email) { attempted++; }
  }

  setText('statAvailable', available);
  setText('statAttempted', attempted);
  document.getElementById('quizList').innerHTML = html || '<p>No quizzes are available yet.</p>';
}

/* ---------- Attempt quiz page ---------- */

var quiz = null;      // the quiz being taken
var current = 0;      // index of the question on screen
var answers = [];     // chosen letter for each question ('' means not answered)
var secondsLeft = 0;  // countdown timer in seconds
var timerId = null;
var submitted = false;

// Load the quiz named in the URL (?id=...) and start the timer
function startAttempt() {
  var id = new URLSearchParams(window.location.search).get('id');
  var quizzes = getData('quizzes');
  for (var i = 0; i < quizzes.length; i++) {
    if (quizzes[i].id === id) { quiz = quizzes[i]; }
  }
  if (!quiz) {
    document.getElementById('quizBox').innerHTML = '<h2>Quiz not found.</h2>';
    return;
  }

  for (var k = 0; k < quiz.questions.length; k++) { answers.push(''); }
  secondsLeft = quiz.duration * 60;
  showTime();
  timerId = setInterval(tick, 1000); // tick runs every second
  showQuestion();
}

// Show the current question, its four options and the number buttons
function showQuestion() {
  var q = quiz.questions[current];
  var letters = ['A', 'B', 'C', 'D'];

  setText('qNumber', 'Question ' + (current + 1) + ' of ' + quiz.questions.length);
  setText('qText', q.text);

  // The four option buttons are in the HTML; fill in their text and highlight the chosen one
  for (var i = 0; i < 4; i++) {
    var btn = document.getElementById('opt' + letters[i]);
    btn.textContent = letters[i] + '. ' + q.options[i];
    btn.className = answers[current] === letters[i] ? 'option-btn selected' : 'option-btn';
  }

  // Build the 1, 2, 3... buttons so the student can jump to any question
  var nav = '';
  for (var n = 0; n < quiz.questions.length; n++) {
    var cls = 'nav-num';
    if (answers[n]) { cls += ' done'; }
    if (n === current) { cls += ' active'; }
    nav += '<button class="' + cls + '" onclick="goTo(' + n + ')">' + (n + 1) + '</button>';
  }
  document.getElementById('qNav').innerHTML = nav;
}

// Save the answer the student clicked
function chooseAnswer(letter) {
  if (submitted) { return; }
  answers[current] = letter;
  showQuestion();
}

// Move between questions
function goTo(n) { current = n; showQuestion(); }
function nextQuestion() { if (current < quiz.questions.length - 1) { goTo(current + 1); } }
function prevQuestion() { if (current > 0) { goTo(current - 1); } }

// Runs every second: count down and submit when time is up
function tick() {
  secondsLeft--;
  showTime();
  if (secondsLeft <= 0) { submitQuiz(true); }
}

// Show the time as m:ss
function showTime() {
  var m = Math.floor(secondsLeft / 60);
  var s = secondsLeft % 60;
  setText('timer', m + ':' + (s < 10 ? '0' : '') + s);
}

// Ask for confirmation before submitting
function confirmSubmit() {
  var answered = 0;
  for (var i = 0; i < answers.length; i++) {
    if (answers[i] !== '') { answered++; }
  }
  if (confirm('You answered ' + answered + ' of ' + answers.length + ' questions. Submit now?')) {
    submitQuiz(false);
  }
}

// Mark the quiz, save the result, and show the summary
function submitQuiz(timeUp) {
  if (submitted) { return; }
  submitted = true;
  clearInterval(timerId); // stop the timer
  if (timeUp) { alert('Time is up! Your quiz has been submitted.'); }

  // Add up the marks for correct answers
  var score = 0;
  var correctCount = 0;
  var wrongCount = 0;
  for (var i = 0; i < quiz.questions.length; i++) {
    if (answers[i] === quiz.questions[i].correct) {
      score += quiz.questions[i].marks;
      correctCount++;
    } else {
      wrongCount++;
    }
  }

  var percent = Math.round(score / quiz.totalMarks * 100);
  var passed = score >= quiz.passingMarks;
  var user = currentUser();

  // Save the result so it can show on My Results later
  var results = getData('results');
  results.push({
    quizId: quiz.id, quizTitle: quiz.title, subject: quiz.subject, student: user.email,
    totalMarks: quiz.totalMarks, obtained: score, percent: percent,
    correct: correctCount, wrong: wrongCount, passed: passed,
    date: new Date().toLocaleDateString()
  });
  saveData('results', results);

  document.getElementById('quizBox').innerHTML =
    '<h2>Quiz submitted</h2>' +
    '<p>Score: ' + score + ' / ' + quiz.totalMarks + ' (' + percent + '%)</p>' +
    '<p>Correct: ' + correctCount + ' | Incorrect: ' + wrongCount + '</p>' +
    '<p class="' + (passed ? 'pass' : 'fail') + '">' + (passed ? 'PASSED' : 'FAILED') + '</p>' +
    '<p style="margin-top:20px"><a class="btn" href="student-dashboard.html">Back to Dashboard</a></p>';
}

/* ---------- Shared helpers for the pages below ---------- */

// Get only the results saved for one student (matched by email)
function resultsFor(email) {
  var all = getData('results');
  var mine = [];
  for (var i = 0; i < all.length; i++) {
    if (all[i].student === email) { mine.push(all[i]); }
  }
  return mine;
}

// Put HTML into an element by its id (does nothing if the element is not on this page)
function setHTML(id, html) {
  var el = document.getElementById(id);
  if (el) { el.innerHTML = html; }
}

/* ---------- My Results page ---------- */

// Fill the table with this student's quiz results
function showMyResults() {
  var rows = resultsFor(currentUser().email);
  var html = '';
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var status = r.passed ? 'pass' : 'fail';
    html += '<tr><td>' + r.quizTitle + '</td><td>' + r.totalMarks + '</td><td>' + r.obtained +
      '</td><td>' + r.percent + '%</td><td>' + r.correct + '</td><td>' + r.wrong + '</td>' +
      '<td><span class="badge ' + status + '">' + (r.passed ? 'Pass' : 'Fail') + '</span></td>' +
      '<td>' + r.date + '</td></tr>';
  }
  setHTML('resultRows', html || '<tr><td colspan="8">No results yet. Attempt a quiz first.</td></tr>');
}

/* ---------- All Quizzes page ---------- */

// Fill the subject dropdown once, then show the quizzes
function loadAllQuizzesPage() {
  var quizzes = getData('quizzes');
  var subjects = [];
  for (var i = 0; i < quizzes.length; i++) {
    var s = quizzes[i].subject;
    if (quizzes[i].status === 'published' && s && subjects.indexOf(s) === -1) { subjects.push(s); }
  }
  var options = '<option value="">All subjects</option>';
  for (var j = 0; j < subjects.length; j++) {
    options += '<option value="' + subjects[j] + '">' + subjects[j] + '</option>';
  }
  setHTML('subjectFilter', options);
  showAllQuizzes();
}

// Show published quizzes that match the search text and the subject filter
function showAllQuizzes() {
  var quizzes = getData('quizzes');
  var search = document.getElementById('searchBox').value.trim().toLowerCase();
  var subject = document.getElementById('subjectFilter').value;
  var html = '';
  for (var i = 0; i < quizzes.length; i++) {
    var quiz = quizzes[i];
    if (quiz.status !== 'published') { continue; }
    if (subject && quiz.subject !== subject) { continue; }
    if (search && quiz.title.toLowerCase().indexOf(search) === -1) { continue; }
    html += '<div class="card"><h3>' + quiz.title + '</h3>' +
      '<p class="stat-label">Subject: ' + quiz.subject + ' | Teacher: ' + quiz.teacher + '</p>' +
      '<p class="stat-label">' + quiz.questions.length + ' questions | ' + quiz.duration + ' min | ' +
      quiz.totalMarks + ' marks | Deadline: ' + (quiz.endDate || 'Not set') + '</p>' +
      '<p style="margin-top:12px"><a class="btn btn-small" href="attempt-quiz.html?id=' + quiz.id + '">Start Quiz</a></p></div>';
  }
  setHTML('quizList', html || '<p>No quizzes match your search.</p>');
}

/* ---------- My Performance page ---------- */

// Show average, best score, quiz history and subject-wise progress
function showMyPerformance() {
  var rows = resultsFor(currentUser().email);
  var total = 0;
  var best = 0;
  var subjects = {}; // subject name -> { sum of percents, number of quizzes }
  var html = '';

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    total += r.percent;
    if (r.percent > best) { best = r.percent; }

    var s = r.subject || 'General'; // older results were saved without a subject
    if (!subjects[s]) { subjects[s] = { sum: 0, count: 0 }; }
    subjects[s].sum += r.percent;
    subjects[s].count++;

    html += '<tr><td>' + r.quizTitle + '</td><td>' + r.percent + '%</td><td>' + r.date + '</td></tr>';
  }

  setText('avgPercent', (rows.length ? Math.round(total / rows.length) : 0) + '%');
  setText('bestScore', best + '%');
  setText('attemptCount', rows.length);
  setHTML('quizHistory', html || '<tr><td colspan="3">No quiz history yet.</td></tr>');

  // One progress bar per subject
  var bars = '';
  for (var name in subjects) {
    var pct = Math.round(subjects[name].sum / subjects[name].count);
    bars += '<div style="margin-bottom:14px"><strong>' + name + '</strong> : ' + pct + '%' +
      '<div class="bar"><div class="bar-fill" style="width:' + pct + '%"></div></div></div>';
  }
  setHTML('subjectBars', bars || '<p>No subject data yet.</p>');
}

/* ---------- Leaderboard page ---------- */

// Rank students by total marks obtained (highest first)
function showLeaderboard() {
  var users = getData('users');
  var results = getData('results');
  var me = currentUser();
  var board = [];

  for (var i = 0; i < users.length; i++) {
    if (users[i].role !== 'student') { continue; }
    var entry = { name: users[i].name, email: users[i].email, quizzes: 0, total: 0, percentSum: 0 };
    for (var j = 0; j < results.length; j++) {
      if (results[j].student === users[i].email) {
        entry.quizzes++;
        entry.total += results[j].obtained;
        entry.percentSum += results[j].percent;
      }
    }
    board.push(entry);
  }

  // sort() with this function puts the highest total first
  board.sort(function (a, b) { return b.total - a.total; });

  var html = '';
  for (var k = 0; k < board.length; k++) {
    var b = board[k];
    var avg = b.quizzes ? Math.round(b.percentSum / b.quizzes) : 0;
    var rowClass = (me && b.email === me.email) ? ' class="me"' : ''; // highlight my own row
    html += '<tr' + rowClass + '><td>' + (k + 1) + '</td><td>' + b.name + '</td><td>' + b.quizzes +
      '</td><td>' + b.total + '</td><td>' + avg + '%</td></tr>';
  }
  setHTML('leaderRows', html || '<tr><td colspan="5">No students yet.</td></tr>');
}

/* ---------- Teacher: Student Management page ---------- */

// List every registered student with attempts and average score
function showStudentManagement() {
  var users = getData('users');
  var results = getData('results');
  var html = '';
  var count = 0;

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (u.role !== 'student') { continue; }
    count++;
    var attempted = 0;
    var percentSum = 0;
    for (var j = 0; j < results.length; j++) {
      if (results[j].student === u.email) {
        attempted++;
        percentSum += results[j].percent;
      }
    }
    var avg = attempted ? Math.round(percentSum / attempted) : 0;
    html += '<tr><td>' + u.name + '</td><td>' + u.email + '</td><td>' + u.rollNo + '</td><td>' + u.className +
      '</td><td>' + attempted + '</td><td>' + avg + '%</td></tr>';
  }

  setText('statStudentCount', count);
  setHTML('studentRows', html || '<tr><td colspan="6">No students registered yet.</td></tr>');
}

/* ---------- Shared helpers for the new pages ---------- */

var editingAnnouncement = null; // id of the announcement being edited (teacher)

// Find a saved user by email
function findUser(email) {
  var users = getData('users');
  for (var i = 0; i < users.length; i++) {
    if (users[i].email === email) { return users[i]; }
  }
  return null;
}

// Save one changed user back into the users list
function updateUser(updated) {
  var users = getData('users');
  for (var i = 0; i < users.length; i++) {
    if (users[i].email === updated.email) { users[i] = updated; }
  }
  saveData('users', users);
}

// Hide the sidebar that does not match the logged-in role (pages have both)
function pickSidebar() {
  var user = currentUser();
  if (!user) { return; }
  var hide = user.role === 'teacher' ? '.student-side' : '.teacher-side';
  var el = document.querySelector(hide);
  if (el) { el.style.display = 'none'; }
}

// Fill a select dropdown with the subjects used by the given quizzes
function subjectOptions(quizzes) {
  var subjects = [];
  for (var i = 0; i < quizzes.length; i++) {
    var s = quizzes[i].subject;
    if (s && subjects.indexOf(s) === -1) { subjects.push(s); }
  }
  var options = '<option value="">All subjects</option>';
  for (var j = 0; j < subjects.length; j++) {
    options += '<option value="' + subjects[j] + '">' + subjects[j] + '</option>';
  }
  return options;
}

/* ---------- Announcements page (teacher posts, student reads) ---------- */

function setupAnnouncements() {
  pickSidebar();
  var isTeacher = currentUser().role === 'teacher';
  document.getElementById('postBox').style.display = isTeacher ? 'block' : 'none';
  renderAnnouncements();
}

// Show announcements, newest first. Teachers also get Edit and Delete buttons.
function renderAnnouncements() {
  var isTeacher = currentUser().role === 'teacher';
  var list = getData('announcements');
  var html = '';
  for (var i = list.length - 1; i >= 0; i--) {
    var a = list[i];
    html += '<div class="card"><h3>' + a.title + '</h3><p style="margin:8px 0">' + a.body + '</p>' +
      '<p class="stat-label">' + a.teacher + ' | ' + a.date + '</p>';
    if (isTeacher) {
      html += '<p style="margin-top:12px">' +
        '<button class="btn btn-outline btn-small" onclick="editAnnouncement(\'' + a.id + '\')">Edit</button> ' +
        '<button class="btn btn-danger btn-small" onclick="deleteAnnouncement(\'' + a.id + '\')">Delete</button></p>';
    }
    html += '</div>';
  }
  setHTML('announcementList', html || '<p>No announcements yet.</p>');
}

// Post a new announcement, or save changes to the one being edited
function postAnnouncement() {
  var title = val('annTitle');
  var body = val('annBody');
  if (!title || !body) { return showMessage('Please enter a title and a message.', 'error'); }

  var list = getData('announcements');
  if (editingAnnouncement) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === editingAnnouncement) { list[i].title = title; list[i].body = body; }
    }
    editingAnnouncement = null;
    showMessage('Announcement updated.', 'ok');
  } else {
    list.push({ id: 'ann' + Date.now(), title: title, body: body,
                teacher: currentUser().name, date: new Date().toLocaleDateString() });
    showMessage('Announcement posted.', 'ok');
  }
  saveData('announcements', list);

  document.getElementById('annTitle').value = '';
  document.getElementById('annBody').value = '';
  document.getElementById('postButton').textContent = 'Post Announcement';
  renderAnnouncements();
}

// Load an announcement into the form so it can be changed
function editAnnouncement(id) {
  var list = getData('announcements');
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      document.getElementById('annTitle').value = list[i].title;
      document.getElementById('annBody').value = list[i].body;
    }
  }
  editingAnnouncement = id;
  document.getElementById('postButton').textContent = 'Save Changes';
  window.scrollTo(0, 0);
}

// Delete an announcement after confirmation
function deleteAnnouncement(id) {
  if (!confirm('Delete this announcement?')) { return; }
  var list = getData('announcements');
  var kept = [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id !== id) { kept.push(list[i]); }
  }
  saveData('announcements', kept);
  renderAnnouncements();
}

/* ---------- Profile page ---------- */

// Fill the form with the saved details (teacher: subject, student: roll no. and class)
function setupProfile() {
  pickSidebar();
  var user = findUser(currentUser().email);
  document.getElementById('profName').value = user.name;
  document.getElementById('profEmail').value = user.email;
  if (user.role === 'teacher') {
    setText('profLabel1', 'Subject');
    document.getElementById('profField1').value = user.subject || '';
    document.getElementById('profField2Box').style.display = 'none';
  } else {
    setText('profLabel1', 'Roll Number');
    setText('profLabel2', 'Class');
    document.getElementById('profField1').value = user.rollNo || '';
    document.getElementById('profField2').value = user.className || '';
  }
}

// Save the changes to the user and to the logged-in session
function saveProfile() {
  var name = val('profName');
  if (!name) { return showMessage('Name cannot be empty.', 'error'); }
  var user = findUser(currentUser().email);
  user.name = name;
  if (user.role === 'teacher') {
    user.subject = val('profField1');
  } else {
    user.rollNo = val('profField1');
    user.className = val('profField2');
  }
  updateUser(user);
  saveData('currentUser', { name: user.name, email: user.email, role: user.role });
  showMessage('Profile saved.', 'ok');
}

/* ---------- Settings page ---------- */

function setupSettings() {
  pickSidebar();
  var user = findUser(currentUser().email);
  var n = user.notifications || {};
  document.getElementById('notifQuiz').checked = n.quiz !== false;       // on by default
  document.getElementById('notifAnn').checked = n.announce !== false;
  document.getElementById('notifDeadline').checked = n.deadline !== false;
}

// Save the notification checkboxes for this user
function saveNotifications() {
  var user = findUser(currentUser().email);
  user.notifications = {
    quiz: document.getElementById('notifQuiz').checked,
    announce: document.getElementById('notifAnn').checked,
    deadline: document.getElementById('notifDeadline').checked
  };
  updateUser(user);
  showMessage('Notification settings saved.', 'ok');
}

// Demo password change: checks the current password first
function changePassword() {
  var user = findUser(currentUser().email);
  var current = document.getElementById('curPass').value;
  var newPass = document.getElementById('newPass').value;
  var confirmPass = document.getElementById('confirmPass').value;
  if (current !== user.password) { return showMessage('Current password is wrong.', 'error'); }
  if (newPass.length < 6) { return showMessage('New password must be at least 6 characters.', 'error'); }
  if (newPass !== confirmPass) { return showMessage('New passwords do not match.', 'error'); }

  user.password = newPass;
  updateUser(user);
  document.getElementById('curPass').value = '';
  document.getElementById('newPass').value = '';
  document.getElementById('confirmPass').value = '';
  showMessage('Password changed (demo).', 'ok');
}

/* ---------- Teacher: Student Performance page ---------- */

// Fill the student dropdown, then show the first student
function loadStudentPerformance() {
  var users = getData('users');
  var options = '';
  for (var i = 0; i < users.length; i++) {
    if (users[i].role === 'student') {
      options += '<option value="' + users[i].email + '">' + users[i].name + '</option>';
    }
  }
  setHTML('studentSelect', options || '<option value="">No students yet</option>');
  showStudentPerformance();
}

// Show the selected student's quiz-wise scores and summary numbers
function showStudentPerformance() {
  var rows = resultsFor(document.getElementById('studentSelect').value);
  var totalMarks = 0, obtained = 0, sumPercent = 0, correct = 0, wrong = 0, passed = 0;
  var highest = 0, lowest = 101;
  var html = '';

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    totalMarks += r.totalMarks;
    obtained += r.obtained;
    sumPercent += r.percent;
    correct += r.correct;
    wrong += r.wrong;
    if (r.passed) { passed++; }
    if (r.percent > highest) { highest = r.percent; }
    if (r.percent < lowest) { lowest = r.percent; }
    html += '<tr><td>' + r.quizTitle + '</td><td>' + r.totalMarks + '</td><td>' + r.obtained + '</td><td>' +
      r.percent + '%</td><td>' + r.correct + '</td><td>' + r.wrong + '</td>' +
      '<td><span class="badge ' + (r.passed ? 'pass' : 'fail') + '">' + (r.passed ? 'Pass' : 'Fail') + '</span></td></tr>';
  }
  if (rows.length === 0) { lowest = 0; }

  setText('spTotal', totalMarks);
  setText('spObtained', obtained);
  setText('spAverage', (rows.length ? Math.round(sumPercent / rows.length) : 0) + '%');
  setText('spHighest', highest + '%');
  setText('spLowest', lowest + '%');
  setText('spPassFail', passed + ' / ' + (rows.length - passed));
  setText('spCorrectWrong', correct + ' / ' + wrong);
  setHTML('spRows', html || '<tr><td colspan="7">This student has no quiz results yet.</td></tr>');
}

/* ---------- Teacher: Quiz Reports page ---------- */

// Quiz-wise and student-wise statistics from all saved results
function showQuizReports() {
  var quizzes = getData('quizzes');
  var results = getData('results');
  var users = getData('users');
  var sum = 0, passed = 0;

  for (var k = 0; k < results.length; k++) {
    sum += results[k].percent;
    if (results[k].passed) { passed++; }
  }
  var attempts = results.length;
  setText('rAttempts', attempts);
  setText('rAverage', (attempts ? Math.round(sum / attempts) : 0) + '%');
  setText('rPassRate', (attempts ? Math.round(passed / attempts * 100) : 0) + '%');

  // One row per quiz
  var html = '';
  for (var i = 0; i < quizzes.length; i++) {
    var q = quizzes[i];
    var n = 0, s = 0, hi = 0, lo = 0, pass = 0;
    for (var j = 0; j < results.length; j++) {
      if (results[j].quizId !== q.id) { continue; }
      if (n === 0) { lo = results[j].percent; }
      n++;
      s += results[j].percent;
      if (results[j].percent > hi) { hi = results[j].percent; }
      if (results[j].percent < lo) { lo = results[j].percent; }
      if (results[j].passed) { pass++; }
    }
    html += '<tr><td>' + q.title + '</td><td>' + n + '</td><td>' + (n ? Math.round(s / n) : 0) + '%</td><td>' +
      hi + '%</td><td>' + lo + '%</td><td>' + pass + '</td><td>' + (n - pass) + '</td></tr>';
  }
  setHTML('quizRows', html || '<tr><td colspan="7">No quizzes yet.</td></tr>');

  // One row per student
  var srows = '';
  for (var u = 0; u < users.length; u++) {
    if (users[u].role !== 'student') { continue; }
    var mine = resultsFor(users[u].email);
    var total = 0;
    for (var m = 0; m < mine.length; m++) { total += mine[m].percent; }
    srows += '<tr><td>' + users[u].name + '</td><td>' + mine.length + '</td><td>' +
      (mine.length ? Math.round(total / mine.length) : 0) + '%</td></tr>';
  }
  setHTML('studentReportRows', srows || '<tr><td colspan="3">No students yet.</td></tr>');
}

/* ---------- Teacher: All Questions page ---------- */

// Fill the subject filter, then show the questions
function loadAllQuestions() {
  setHTML('qSubjectFilter', subjectOptions(getData('quizzes')));
  showAllQuestions();
}

// Show every question, filtered by the search box and subject
function showAllQuestions() {
  var quizzes = getData('quizzes');
  var search = val('qSearch').toLowerCase();
  var subject = val('qSubjectFilter');
  var html = '';

  for (var i = 0; i < quizzes.length; i++) {
    var quiz = quizzes[i];
    if (subject && quiz.subject !== subject) { continue; }
    for (var j = 0; j < quiz.questions.length; j++) {
      var q = quiz.questions[j];
      if (search && q.text.toLowerCase().indexOf(search) === -1) { continue; }
      html += '<tr><td>' + q.text + '</td><td>' + quiz.title + '</td><td>' + quiz.subject + '</td><td>' +
        q.correct + '</td><td>' + q.marks + '</td><td>' +
        '<button class="btn btn-outline btn-small" onclick="editQuestion(' + i + ',' + j + ')">Edit</button> ' +
        '<button class="btn btn-danger btn-small" onclick="deleteQuestion(' + i + ',' + j + ')">Delete</button></td></tr>';
    }
  }
  setHTML('questionRows', html || '<tr><td colspan="6">No questions found.</td></tr>');
}

// Recalculate a quiz's total marks from its questions
function recalcTotal(quiz) {
  var total = 0;
  for (var k = 0; k < quiz.questions.length; k++) { total += quiz.questions[k].marks; }
  quiz.totalMarks = total;
}

// Edit the question text, correct answer and marks (options stay as they are)
function editQuestion(i, j) {
  var quizzes = getData('quizzes');
  var q = quizzes[i].questions[j];
  var text = prompt('Question title:', q.text);
  if (text === null) { return; }
  var correct = prompt('Correct answer (A, B, C or D):', q.correct);
  if (correct === null) { return; }
  var marks = prompt('Marks:', q.marks);
  if (marks === null) { return; }

  q.text = text.trim() || q.text;
  var letter = correct.trim().toUpperCase();
  if (['A', 'B', 'C', 'D'].indexOf(letter) !== -1) { q.correct = letter; }
  q.marks = Number(marks) || q.marks;

  recalcTotal(quizzes[i]);
  saveData('quizzes', quizzes);
  showAllQuestions();
}

// Delete one question from its quiz
function deleteQuestion(i, j) {
  if (!confirm('Delete this question?')) { return; }
  var quizzes = getData('quizzes');
  quizzes[i].questions.splice(j, 1);
  recalcTotal(quizzes[i]);
  saveData('quizzes', quizzes);
  showAllQuestions();
}
