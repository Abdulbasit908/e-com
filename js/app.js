import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


/* 🔹 Firebase Config */
const firebaseConfig = {
  apiKey: "AIzaSyB6vzkDlUWQcK17s1AT9fcYDrxDC5-85FQ",
  authDomain: "ecom-app-5d1b2.firebaseapp.com",
  projectId: "ecom-app-5d1b2",
  storageBucket: "ecom-app-5d1b2.firebasestorage.app",
  messagingSenderId: "167430424282",
  appId: "1:167430424282:web:7a16fa3bde2db32b7cc7e3"
};

/* 🔹 Initialize Firebase */
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


/* =========================
   SIGN UP (USER ONLY)
========================= */
window.signup = async function () {
  let email = document.getElementById("signupEmail").value;
  let password = document.getElementById("signupPassword").value;

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      email: email
    });

    // ✅ Flag set
    localStorage.setItem("justSignedUp", "true");

    alert("Account created successfully");
    window.location.replace("login.html");

  } catch (error) {
    alert(error.message);
  }
};



/* =========================
   LOGIN (USER ONLY)
========================= */
window.login = function () {
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  signInWithEmailAndPassword(auth, email, password)
    .then(() => {
      alert("Login successful");
      window.location.href = "index.html";
    })
    .catch(() => {
      alert("Invalid email or password");
    });
};

/* =========================
   PAGE PROTECTION
========================= */
let authChecked = false;

onAuthStateChanged(auth, (user) => {

  if (authChecked) return;
  authChecked = true;

  const loader = document.getElementById("loader");
  if (loader) loader.style.display = "none";

  const path = window.location.pathname;
  const justSignedUp = localStorage.getItem("justSignedUp");

  // ✅ USER LOGGED IN
  if (user) {

    // 🚫 Prevent auto redirect after signup
    if (justSignedUp) {
      localStorage.removeItem("justSignedUp");
      return;
    }

    if (path.includes("login.html") || path.includes("signUp.html")) {
      window.location.replace("index.html");
    }
  }

  // ❌ USER NOT LOGGED IN
  else {
    if (!path.includes("login.html") && !path.includes("signUp.html")) {
      window.location.replace("login.html");
    }
  }

});



/* =========================
   LOGOUT
========================= */
window.logout = function () {
  signOut(auth).then(() => {
    window.location.href = "login.html";
  });
};
