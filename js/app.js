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
  getDoc,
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

// 🔹 Expose db globally for admin.js
window.db = db;

/* 🔹 Store current user role */
let currentUserRole = null;


/* =========================
   SIGN UP (USER ONLY)
========================= */
window.signup = async function () {
  let email = document.getElementById("signupEmail").value.trim();
  let password = document.getElementById("signupPassword").value;
  let confirmPassword = document.getElementById("signupConfirmPassword")?.value;

  // ✅ Input Validation
  if (!email || !password || !confirmPassword) {
    alert("Please fill in all fields");
    return;
  }

  if (password.length < 6) {
    alert("Password must be at least 6 characters");
    return;
  }

  if (password !== confirmPassword) {
    alert("Passwords do not match");
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    alert("Please enter a valid email");
    return;
  }

  const signupBtn = document.querySelector("[onclick='signup()']");
  if (signupBtn) signupBtn.disabled = true;

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // 🔹 Store user with ROLE = "user" (security: only admins can have admin role)
    await setDoc(doc(db, "users", user.uid), {
      email: email,
      role: "user", // Default role - only admin can change this
      createdAt: serverTimestamp()
    });

    // ✅ Flag set
    localStorage.setItem("justSignedUp", "true");

    alert("Account created successfully");
    window.location.replace("login.html");

  } catch (error) {
    if (error.code === "auth/email-already-in-use") {
      alert("Email already registered. Please login.");
      window.location.href= "login.html"
    } else if (error.code === "auth/weak-password") {
      alert("Password is too weak. Use a stronger password.");
    } else {
      alert("Signup failed: " + error.message);
    }
    if (signupBtn) signupBtn.disabled = false;
  }
};

/* =========================
   FETCH USER ROLE FROM FIRESTORE
========================= */
async function fetchUserRole(uid) {
  try {
    const userDoc = await getDoc(doc(db, "users", uid));
    if (userDoc.exists()) {
      return userDoc.data().role || "user"; // Default to user if role not set
    }
    // If the Firestore user document does not exist, indicate that explicitly
    return null;
  } catch (error) {
    console.error("Error fetching user role:", error);
    return null;
  }
}

/* =========================
   LOGIN (USER ONLY)
========================= */
window.login = async function () {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  // ✅ Input Validation
  if (!email || !password) {
    alert("Please enter email and password");
    return;
  }

  const loginBtn = document.querySelector("[onclick='login()']");
  if (loginBtn) loginBtn.disabled = true;

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // 🔹 Fetch user role from Firestore (secure server-side verification)
    const role = await fetchUserRole(user.uid);

    // If the Firestore user document was deleted, block login and sign the user out
    if (role === null) {
      try { await signOut(auth); } catch (e) { /* ignore */ }
      if (loginBtn) loginBtn.disabled = false;
      alert('This account has been removed. Contact admin.');
      return;
    }

    currentUserRole = role;
    // Store role in sessionStorage (not localStorage for security)
    sessionStorage.setItem("userRole", role);

    alert("Login successful");
    
    // 🔹 Redirect based on role
    if (role === "admin") {
      window.location.href = "Admindashboard.html";
    } else {
      window.location.href = "index.html";
    }
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      alert("Email not registered. Please sign up.");
    } else if (error.code === "auth/wrong-password") {
      alert("Incorrect password. Please try again.");
    } else {
      alert("Login failed: " + error.message);
    }
    if (loginBtn) loginBtn.disabled = false;
  }
};

/* =========================
   PAGE PROTECTION WITH ROLE-BASED ACCESS
========================= */
let authChecked = false;

// Helper function to get current page name
function getCurrentPageName() {
  const path = window.location.pathname || window.location.href;
  const parts = path.split('/');
  return parts[parts.length - 1].toLowerCase();
}

onAuthStateChanged(auth, async (user) => {

  if (authChecked) return;
  authChecked = true;

  // 🔹 Keep loader visible while checking auth
  const loader = document.getElementById("loader");

  try {
    const currentPage = getCurrentPageName();
    const justSignedUp = localStorage.getItem("justSignedUp");

    // ✅ PUBLIC PAGES (No protection needed)
    const publicPages = ["login.html", "signup.html", "signin.html", ""];
    const isPublicPage = publicPages.includes(currentPage);

    // 🔹 ADMIN PAGES
    const adminPages = ["admindashboard.html"];
    const isAdminPage = adminPages.includes(currentPage);

    // 🔹 PROTECTED PAGES (require login)
    const protectedPages = ["index.html", "cart.html"];
    const isProtectedPage = protectedPages.includes(currentPage);

    // ✅ USER LOGGED IN
    if (user) {
      // 🚫 Prevent auto redirect after signup
      if (justSignedUp) {
        localStorage.removeItem("justSignedUp");
        if (loader) loader.style.display = "none";
        return;
      }

      // 🔹 Fetch user role from Firestore (secure server-side verification)
      const role = await fetchUserRole(user.uid);

      // If Firestore user document is missing (deleted by admin), sign out and block access
      if (role === null) {
        try { await signOut(auth); } catch (e) { console.error('Sign out failed:', e); }
        localStorage.removeItem("justSignedUp");
        sessionStorage.removeItem("userRole");
        currentUserRole = null;
        alert('Your account has been removed. Redirecting to login.');
        window.location.replace('login.html');
        return;
      }

      currentUserRole = role;
      sessionStorage.setItem("userRole", role);

      // Redirect logged-in users away from login/signup pages
      if (isPublicPage && !protectedPages.includes(currentPage)) {
        if (loader) loader.style.display = "none";
        if (role === "admin") {
          window.location.replace("Admindashboard.html");
        } else {
          window.location.replace("index.html");
        }
        return;
      }

      // 🔹 ROLE-BASED ACCESS CONTROL
      // Prevent users from accessing admin pages
      if (isAdminPage && role !== "admin") {
        if (loader) loader.style.display = "none";
        alert("Access denied. Admin only.");
        window.location.replace("index.html");
        return;
      }

      // Prevent admins from accessing user pages (except index)
      if (!isAdminPage && role === "admin" && currentPage !== "index.html") {
        if (loader) loader.style.display = "none";
        window.location.replace("Admindashboard.html");
        return;
      }

      // ✅ User is authorized - hide loader and show content
      if (loader) loader.style.display = "none";
      // Show content for regular pages
      document.querySelectorAll("header, section, footer").forEach(el => {
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
      });
      document.body.style.overflow = "auto";
      // Show admin container
      const adminContainer = document.querySelector(".admin-container");
      if (adminContainer) adminContainer.classList.add("auth-verified");
    }

    // ❌ USER NOT LOGGED IN
    else {
      // Clear role
      currentUserRole = null;
      sessionStorage.removeItem("userRole");
      
      // 🚫 Block access to protected and admin pages
      if (isProtectedPage || isAdminPage) {
        console.log("🔐 Redirecting to login - Current page:", currentPage);
        if (loader) loader.style.display = "flex"; // Keep loader visible while redirecting
        window.location.replace("login.html");
        return;
      }

      // ✅ Public page - hide loader and show content
      if (loader) loader.style.display = "none";
      // Show content
      document.querySelectorAll("header, section, footer").forEach(el => {
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
      });
      document.body.style.overflow = "auto";
    }
  } catch (error) {
    console.error("Auth check error:", error);
    if (loader) loader.style.display = "none";
  }

});



/* =========================
   LOGOUT
========================= */
window.logout = async function () {
  try {
    await signOut(auth);
    
    // 🔹 Clear security data
    localStorage.removeItem("justSignedUp");
    sessionStorage.removeItem("userRole");
    currentUserRole = null;
    
    window.location.href = "login.html";
  } catch (error) {
    alert("Logout failed: " + error.message);
  }
};

/* =========================
   CHECK IF USER IS ADMIN (Frontend helper)
========================= */
function isUserAdmin() {
  return currentUserRole === "admin" || sessionStorage.getItem("userRole") === "admin";
};