// Admin Dashboard - Database Functionality
// Uses Firebase from app.js (window.db)

import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc,
  doc, 
  deleteDoc, 
  updateDoc,
  query,
  where,
  serverTimestamp,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Wait for Firebase to be ready
let db = null;
function waitForFirebase() {
  return new Promise((resolve) => {
    const checkDb = setInterval(() => {
      if (window.db) {
        db = window.db;
        clearInterval(checkDb);
        resolve();
      }
    }, 100);
    setTimeout(() => clearInterval(checkDb), 5000);
  });
}

// Show the requested page and hide others
function showPageByName(name) {
  const pages = document.querySelectorAll('.page');
  pages.forEach(p => p.classList.add('hidden'));

  const targetId = `${name}-page`;
  const target = document.getElementById(targetId);
  if (target) target.classList.remove('hidden');

  // update active nav item
  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.dataset.page === name) item.classList.add('active');
    else item.classList.remove('active');
  });

  // Load data when page is shown
  if (name === 'dashboard') loadDashboardData();
  else if (name === 'users') loadUsers();
  else if (name === 'categories') loadCategories();
  else if (name === 'products') loadProducts();
  else if (name === 'orders') loadOrders();
}

// Editing state
let editingCategoryId = null;
let editingProductId = null;

// Helpers to update modal UI when editing vs adding
function setCategoryModalForEdit(isEdit) {
  const title = document.querySelector('#addCategoryModal .modal-header h2');
  const btn = document.querySelector('#addCategoryModal .btn-primary');
  if (title) title.textContent = isEdit ? 'Edit Category' : 'Add Category';
  if (btn) btn.textContent = isEdit ? 'Save Changes' : 'Add Category';
}

function setProductModalForEdit(isEdit) {
  const title = document.querySelector('#addProductModal .modal-header h2');
  const btn = document.querySelector('#addProductModal .btn-primary');
  if (title) title.textContent = isEdit ? 'Edit Product' : 'Add Product';
  if (btn) btn.textContent = isEdit ? 'Save Changes' : 'Add Product';
}

// Attach nav listeners
function initSidebarNavigation() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      if (page) showPageByName(page);
    });
  });

  // initial page
  // prefer hash like #users or default to dashboard
  const hash = window.location.hash.replace('#', '');
  if (hash) showPageByName(hash);
  else showPageByName('dashboard');
}

// Sidebar menu toggle (for responsive)
function initMenuToggle() {
  const btn = document.getElementById('menuToggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    document.querySelector('.admin-container')?.classList.toggle('collapsed');
  });
}

// Modals used in the dashboard (lightweight)
window.toggleProfileMenu = function () {
  alert('Profile menu (placeholder)');
};

// ========== MODALS ==========
window.openAddCategoryModal = function () {
  editingCategoryId = null;
  setCategoryModalForEdit(false);
  document.getElementById('addCategoryModal')?.classList.remove('hidden');
  document.getElementById('modalOverlay')?.classList.remove('hidden');
};
window.closeAddCategoryModal = function () {
  editingCategoryId = null;
  setCategoryModalForEdit(false);
  document.getElementById('addCategoryModal')?.classList.add('hidden');
  document.getElementById('modalOverlay')?.classList.add('hidden');
  document.getElementById('categoryName').value = '';
  document.getElementById('categoryDesc').value = '';
};
window.openAddProductModal = function () {
  editingProductId = null;
  setProductModalForEdit(false);
  document.getElementById('addProductModal')?.classList.remove('hidden');
  document.getElementById('modalOverlay')?.classList.remove('hidden');
  awaitLoadCategoriesForSelect();
};
window.closeAddProductModal = function () {
  editingProductId = null;
  setProductModalForEdit(false);
  document.getElementById('addProductModal')?.classList.add('hidden');
  document.getElementById('modalOverlay')?.classList.add('hidden');
  document.getElementById('productName').value = '';
  document.getElementById('productCategory').value = '';
  document.getElementById('productPrice').value = '';
  document.getElementById('productStock').value = '';
  document.getElementById('productDesc').value = '';
};
window.closeAllModals = function () {
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  document.getElementById('modalOverlay')?.classList.add('hidden');
};

// ========== DASHBOARD ==========
async function loadDashboardData() {
  try {
    // Get total users
    const usersSnap = await getDocs(collection(db, 'users'));
    document.getElementById('totalUsers').textContent = usersSnap.size;

    // Get total categories
    const categoriesSnap = await getDocs(collection(db, 'categories'));
    document.getElementById('totalCategories').textContent = categoriesSnap.size;

    // Get total products
    const productsSnap = await getDocs(collection(db, 'products'));
    document.getElementById('totalProducts').textContent = productsSnap.size;

    // Get total orders
    const ordersSnap = await getDocs(collection(db, 'orders'));
    document.getElementById('totalOrders').textContent = ordersSnap.size;

    // Load recent orders
    loadRecentOrders();
  } catch (error) {
    console.error('Error loading dashboard data:', error);
  }
}

async function loadRecentOrders() {
  try {
    const ordersSnap = await getDocs(collection(db, 'orders'));
    const tbody = document.getElementById('recentOrdersBody');
    tbody.innerHTML = '';

    if (ordersSnap.empty) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No orders yet</td></tr>';
      return;
    }

    const orders = [];
    ordersSnap.forEach(doc => {
      orders.push({ id: doc.id, ...doc.data() });
    });

    // Sort by date (newest first) and take last 5
    orders.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0));
    orders.slice(0, 5).forEach(order => {
      const date = order.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A';
      tbody.innerHTML += `
        <tr>
          <td>${order.id.substring(0, 8)}</td>
          <td>${order.userEmail || 'N/A'}</td>
          <td>Rs ${order.total || 0}</td>
          <td><span class="badge badge-${order.status || 'pending'}">${order.status || 'pending'}</span></td>
          <td>${date}</td>
        </tr>
      `;
    });
  } catch (error) {
    console.error('Error loading recent orders:', error);
  }
}

// ========== USERS MANAGEMENT ==========
async function loadUsers() {
  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '';

    if (usersSnap.empty) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No users found</td></tr>';
      return;
    }

    usersSnap.forEach(doc => {
      const user = doc.data();
      const date = user.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A';
      tbody.innerHTML += `
        <tr>
          <td>${doc.id.substring(0, 8)}</td>
          <td>${user.email}</td>
          <td><span class="badge badge-${user.role}">${user.role}</span></td>
          <td>${date}</td>
          <td>
            <button onclick="deleteUser('${doc.id}')" class="btn-delete">Delete</button>
            ${user.role !== 'admin' ? `<button onclick="makeAdmin('${doc.id}')" class="btn-action">Make Admin</button>` : ''}
          </td>
        </tr>
      `;
    });
  } catch (error) {
    console.error('Error loading users:', error);
  }
}

window.deleteUser = async function (uid) {
  if (!confirm('Are you sure you want to delete this user?')) return;
  try {
    await deleteDoc(doc(db, 'users', uid));
    alert('User deleted successfully');
    loadUsers();
  } catch (error) {
    alert('Error deleting user: ' + error.message);
  }
};

window.makeAdmin = async function (uid) {
  if (!confirm('Make this user an admin?')) return;
  try {
    await updateDoc(doc(db, 'users', uid), { role: 'admin' });
    alert('User promoted to admin');
    loadUsers();
  } catch (error) {
    alert('Error updating user: ' + error.message);
  }
};

// ========== CATEGORIES MANAGEMENT ==========
async function loadCategoriesForSelect() {
  try {
    const snap = await getDocs(collection(db, 'categories'));
    const select = document.getElementById('productCategory');
    select.innerHTML = '<option value="">Select Category</option>';
    snap.forEach(doc => {
      select.innerHTML += `<option value="${doc.id}">${doc.data().name}</option>`;
    });
  } catch (error) {
    console.error('Error loading categories:', error);
  }
}

// wrapper ensuring categories are loaded before showing product modal
async function awaitLoadCategoriesForSelect() {
  await loadCategoriesForSelect();
}

async function loadCategories() {
  try {
    const snap = await getDocs(collection(db, 'categories'));
    const tbody = document.getElementById('categoriesTableBody');
    tbody.innerHTML = '';

    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No categories found</td></tr>';
      return;
    }

    snap.forEach(doc => {
      const cat = doc.data();
      const date = cat.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A';
      tbody.innerHTML += `
        <tr>
          <td>${doc.id.substring(0, 8)}</td>
          <td>${cat.name}</td>
          <td>${cat.description || '-'}</td>
          <td>${cat.productCount || 0}</td>
          <td>${date}</td>
          <td>
            <button onclick="editCategory('${doc.id}')" class="btn-edit">Edit</button>
            <button onclick="deleteCategory('${doc.id}')" class="btn-delete">Delete</button>
          </td>
        </tr>
      `;
    });
  } catch (error) {
    console.error('Error loading categories:', error);
  }
}

window.addCategory = async function (e) {
  e.preventDefault();
  const name = document.getElementById('categoryName')?.value.trim();
  const description = document.getElementById('categoryDesc')?.value.trim();
  
  if (!name) { alert('Enter category name'); return; }
  
  try {
    if (editingCategoryId) {
      // Update existing
      await updateDoc(doc(db, 'categories', editingCategoryId), {
        name,
        description
      });
      alert('Category updated successfully');
      editingCategoryId = null;
      setCategoryModalForEdit(false);
    } else {
      await addDoc(collection(db, 'categories'), {
        name,
        description,
        productCount: 0,
        createdAt: serverTimestamp()
      });
      alert('Category added successfully');
    }
    closeAddCategoryModal();
    loadCategories();
  } catch (error) {
    alert('Error adding category: ' + error.message);
  }
};

window.deleteCategory = async function (catId) {
  if (!confirm('Delete this category?')) return;
  try {
    await deleteDoc(doc(db, 'categories', catId));
    alert('Category deleted');
    loadCategories();
  } catch (error) {
    alert('Error: ' + error.message);
  }
};

window.editCategory = function (catId) {
  // Prefill category modal for editing
  (async () => {
    try {
      const catDoc = await getDoc(doc(db, 'categories', catId));
      if (!catDoc.exists()) { alert('Category not found'); return; }
      const data = catDoc.data();
      editingCategoryId = catId;
      document.getElementById('categoryName').value = data.name || '';
      document.getElementById('categoryDesc').value = data.description || '';
      setCategoryModalForEdit(true);
      document.getElementById('addCategoryModal')?.classList.remove('hidden');
      document.getElementById('modalOverlay')?.classList.remove('hidden');
    } catch (error) {
      console.error('Error opening edit category:', error);
      alert('Error opening category for edit');
    }
  })();
};

// ========== PRODUCTS MANAGEMENT ==========
async function loadProducts() {
  try {
    const snap = await getDocs(collection(db, 'products'));
    const tbody = document.getElementById('productsTableBody');
    tbody.innerHTML = '';

    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No products found</td></tr>';
      return;
    }

    snap.forEach(doc => {
      const prod = doc.data();
      const date = prod.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A';
      tbody.innerHTML += `
        <tr>
          <td>${doc.id.substring(0, 8)}</td>
          <td>${prod.name}</td>
          <td>${prod.category || '-'}</td>
          <td>Rs ${prod.price || 0}</td>
          <td>${prod.stock || 0}</td>
          <td>${date}</td>
          <td>
            <button onclick="editProduct('${doc.id}')" class="btn-edit">Edit</button>
            <button onclick="deleteProduct('${doc.id}')" class="btn-delete">Delete</button>
          </td>
        </tr>
      `;
    });
  } catch (error) {
    console.error('Error loading products:', error);
  }
}

window.addProduct = async function (e) {
  e.preventDefault();
  const name = document.getElementById('productName')?.value.trim();
  const categoryId = document.getElementById('productCategory')?.value;
  const price = parseFloat(document.getElementById('productPrice')?.value || 0);
  const stock = parseInt(document.getElementById('productStock')?.value || 0);
  const description = document.getElementById('productDesc')?.value.trim();
  
  if (!name || !categoryId || !price || !stock) { 
    alert('Please fill all required fields'); 
    return; 
  }
  
  try {
    // Get category name
    const catRef = doc(db, 'categories', categoryId);
    const catDoc = await getDoc(catRef);
    const categoryName = catDoc.exists() ? catDoc.data().name : 'Unknown';

    if (editingProductId) {
      // editing existing product
      const prodRef = doc(db, 'products', editingProductId);
      const prodDoc = await getDoc(prodRef);
      const prevData = prodDoc.exists() ? prodDoc.data() : null;

      await updateDoc(prodRef, {
        name,
        category: categoryName,
        categoryId,
        price,
        stock,
        description
      });

      // If category changed, adjust counts
      if (prevData && prevData.categoryId && prevData.categoryId !== categoryId) {
        // decrement previous
        try {
          const prevCatRef = doc(db, 'categories', prevData.categoryId);
          const prevCatDoc = await getDoc(prevCatRef);
          if (prevCatDoc.exists()) {
            await updateDoc(prevCatRef, { productCount: Math.max((prevCatDoc.data().productCount || 1) - 1, 0) });
          }
        } catch (e) { console.warn('Failed to decrement prev category count', e); }

        // increment new
        try {
          await updateDoc(catRef, { productCount: (catDoc.data().productCount || 0) + 1 });
        } catch (e) { console.warn('Failed to increment new category count', e); }
      }

      alert('Product updated successfully');
      editingProductId = null;
      setProductModalForEdit(false);
    } else {
      await addDoc(collection(db, 'products'), {
        name,
        category: categoryName,
        categoryId,
        price,
        stock,
        description,
        createdAt: serverTimestamp()
      });
      // Update product count in category
      await updateDoc(catRef, { productCount: (catDoc.data().productCount || 0) + 1 });
      alert('Product added successfully');
    }

    closeAddProductModal();
    loadProducts();
  } catch (error) {
    alert('Error adding product: ' + error.message);
  }
};

window.deleteProduct = async function (prodId) {
  if (!confirm('Delete this product?')) return;
  try {
    await deleteDoc(doc(db, 'products', prodId));
    alert('Product deleted');
    loadProducts();
  } catch (error) {
    alert('Error: ' + error.message);
  }
};

window.editProduct = function (prodId) {
  (async () => {
    try {
      const prodRef = doc(db, 'products', prodId);
      const prodDoc = await getDoc(prodRef);
      if (!prodDoc.exists()) { alert('Product not found'); return; }
      const data = prodDoc.data();
      editingProductId = prodId;
      await loadCategoriesForSelect();
      document.getElementById('productName').value = data.name || '';
      document.getElementById('productCategory').value = data.categoryId || '';
      document.getElementById('productPrice').value = data.price || '';
      document.getElementById('productStock').value = data.stock || '';
      document.getElementById('productDesc').value = data.description || '';
      setProductModalForEdit(true);
      document.getElementById('addProductModal')?.classList.remove('hidden');
      document.getElementById('modalOverlay')?.classList.remove('hidden');
    } catch (error) {
      console.error('Error opening edit product:', error);
      alert('Error opening product for edit');
    }
  })();
};

// ========== ORDERS MANAGEMENT ==========
async function loadOrders() {
  try {
    const snap = await getDocs(collection(db, 'orders'));
    const tbody = document.getElementById('ordersTableBody');
    tbody.innerHTML = '';

    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No orders found</td></tr>';
      return;
    }

    const orders = [];
    snap.forEach(doc => {
      orders.push({ id: doc.id, ...doc.data() });
    });

    // Sort by date (newest first)
    orders.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0));

    orders.forEach(order => {
      const date = order.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A';
      const itemCount = order.items?.length || 0;
      tbody.innerHTML += `
        <tr>
          <td>${order.id.substring(0, 8)}</td>
          <td>${order.userEmail || 'N/A'}</td>
          <td>Rs ${order.total || 0}</td>
          <td>${itemCount} items</td>
          <td><span class="badge badge-${order.status || 'pending'}">${order.status || 'pending'}</span></td>
          <td>${date}</td>
          <td>
            <button onclick="updateOrderStatus('${order.id}')" class="btn-action">Update</button>
            <button onclick="viewOrderDetails('${order.id}')" class="btn-edit">View</button>
          </td>
        </tr>
      `;
    });
  } catch (error) {
    console.error('Error loading orders:', error);
  }
}

window.updateOrderStatus = async function (orderId) {
  const newStatus = prompt('Enter new status (pending, processing, delivered, cancelled):');
  if (!newStatus) return;
  
  try {
    await updateDoc(doc(db, 'orders', orderId), { status: newStatus });
    alert('Order status updated');
    loadOrders();
  } catch (error) {
    alert('Error: ' + error.message);
  }
};

window.viewOrderDetails = async function (orderId) {
  try {
    const orderDoc = await getDoc(doc(db, 'orders', orderId));
    if (!orderDoc.exists()) { alert('Order not found'); return; }
    
    const order = orderDoc.data();
    const items = order.items?.map(i => `${i.name} (${i.quantity}x Rs ${i.price})`).join('\n') || 'No items';
    alert(`Order Details:\n\nID: ${orderId}\nUser: ${order.userEmail}\nTotal: Rs ${order.total}\nStatus: ${order.status}\n\nItems:\n${items}`);
  } catch (error) {
    alert('Error: ' + error.message);
  }
};

// Override logout to use Firebase
window.logout = async function () {
  try {
    const { signOut } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js");
    const { getAuth } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js");
    const auth = getAuth();
    await signOut(auth);
    localStorage.removeItem('justSignedUp');
    sessionStorage.clear();
    window.location.href = 'login.html';
  } catch (error) {
    console.error('Logout error:', error);
    window.location.href = 'login.html';
  }
};

// Initialize when DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  // Wait for Firebase to be initialized from app.js
  await waitForFirebase();
  
  initSidebarNavigation();
  initMenuToggle();
  
  // Load initial dashboard data
  loadDashboardData();
});

export {};
