// Admin Dashboard JavaScript

class AdminDashboard {
    constructor() {
        this.currentUser = null;
        this.products = [];
        this.orders = [];
        this.deliveryFees = [];
        this.init();
    }

    async init() {
        // Check if user is logged in
        await this.checkAuth();
        
        // Load initial data
        await this.loadDashboardStats();
        await this.loadRecentOrders();
        
        // Initialize event listeners
        this.initEventListeners();
        
        // Initialize based on current page
        this.initPage();
    }

    async checkAuth() {
        try {
            // Check if we're on login page
            if (window.location.pathname.includes('/login')) {
                return;
            }
            
            // Try to load dashboard stats (will fail if not authenticated)
            await this.loadDashboardStats();
        } catch (error) {
            // Redirect to login if not authenticated
            window.location.href = '/admin/login';
        }
    }

    async loadDashboardStats() {
        try {
            const response = await fetch('/admin/api/dashboard/stats');
            const data = await response.json();
            
            if (data.success) {
                this.updateStats(data.stats);
                this.updateRecentOrders(data.recent_orders);
                this.updateRevenueChart(data.monthly_revenue);
            }
        } catch (error) {
            console.error('Error loading dashboard stats:', error);
            throw error; // Re-throw to trigger redirect
        }
    }

    updateStats(stats) {
        // Update stats cards
        document.querySelectorAll('.stat-card').forEach(card => {
            const type = card.dataset.stat;
            if (stats[type]) {
                const valueElement = card.querySelector('h3');
                if (valueElement) {
                    if (type === 'total_revenue') {
                        valueElement.textContent = `₦${stats[type].toLocaleString()}`;
                    } else {
                        valueElement.textContent = stats[type].toLocaleString();
                    }
                }
            }
        });
    }

    updateRecentOrders(orders) {
        const container = document.querySelector('.recent-orders');
        if (!container) return;

        container.innerHTML = orders.map(order => `
            <div class="order-item">
                <div class="order-info">
                    <div class="order-number">${order.order_number}</div>
                    <div class="order-customer">${order.customer_name}</div>
                </div>
                <div class="order-amount">₦${parseFloat(order.total_amount).toLocaleString()}</div>
                <div class="order-date">${new Date(order.created_at).toLocaleDateString()}</div>
            </div>
        `).join('');
    }

    updateRevenueChart(monthlyData) {
        const ctx = document.getElementById('revenueChart');
        if (!ctx) return;

        // Reverse to show oldest to newest
        const data = monthlyData.reverse();
        
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.map(item => item.month),
                datasets: [{
                    label: 'Monthly Revenue (₦)',
                    data: data.map(item => item.revenue),
                    borderColor: '#3182ce',
                    backgroundColor: 'rgba(49, 130, 206, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return '₦' + value.toLocaleString();
                            }
                        }
                    }
                }
            }
        });
    }

    async loadProducts() {
        try {
            const response = await fetch('/admin/api/products');
            const data = await response.json();
            
            if (data.success) {
                this.products = data.products;
                this.renderProducts();
            }
        } catch (error) {
            console.error('Error loading products:', error);
            this.showError('Failed to load products');
        }
    }

    renderProducts() {
        const container = document.querySelector('.products-table tbody');
        if (!container) return;

        container.innerHTML = this.products.map(product => `
            <tr data-id="${product.id}">
                <td>
                    <img src="${product.image_url || '/images/placeholder-product.jpg'}" 
                         alt="${product.name}" 
                         class="product-thumbnail">
                </td>
                <td>${product.name}</td>
                <td>${product.category}</td>
                <td>
                    <span class="price">₦${parseFloat(product.price).toLocaleString()}</span>
                    ${product.discount_price ? 
                        `<br><span class="discount-price">₦${parseFloat(product.discount_price).toLocaleString()}</span>` : ''}
                </td>
                <td>${product.stock_quantity}</td>
                <td>
                    <span class="status-badge ${product.is_active ? 'status-active' : 'status-inactive'}">
                        ${product.is_active ? 'Active' : 'Inactive'}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-admin btn-edit" onclick="admin.editProduct(${product.id})">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn-admin btn-delete" onclick="admin.deleteProduct(${product.id})">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    async loadOrders() {
        try {
            const response = await fetch('/admin/api/orders');
            const data = await response.json();
            
            if (data.success) {
                this.orders = data.orders;
                this.renderOrders();
            }
        } catch (error) {
            console.error('Error loading orders:', error);
            this.showError('Failed to load orders');
        }
    }

    renderOrders() {
        const container = document.querySelector('.orders-table tbody');
        if (!container) return;

        container.innerHTML = this.orders.map(order => `
            <tr data-id="${order.id}">
                <td>${order.order_number}</td>
                <td>${order.customer_name}<br><small>${order.customer_phone}</small></td>
                <td>
                    ${order.product_names.slice(0, 2).join(', ')}
                    ${order.product_names.length > 2 ? `... (+${order.product_names.length - 2} more)` : ''}
                </td>
                <td>₦${parseFloat(order.total_amount).toLocaleString()}</td>
                <td>
                    <span class="status-badge status-${order.order_status}">
                        ${order.order_status}
                    </span>
                </td>
                <td>
                    <span class="payment-status ${order.is_paid ? 'paid' : 'pending'}">
                        ${order.is_paid ? 'Paid' : 'Pending'}
                    </span>
                </td>
                <td>${new Date(order.created_at).toLocaleDateString()}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-admin btn-view" onclick="admin.viewOrder('${order.order_number}')">
                            <i class="fas fa-eye"></i> View
                        </button>
                        <button class="btn-admin btn-edit" onclick="admin.updateOrderStatus('${order.order_number}')">
                            <i class="fas fa-edit"></i> Status
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    async loadDeliveryFees() {
        try {
            const response = await fetch('/admin/api/delivery-fees');
            const data = await response.json();
            
            if (data.success) {
                this.deliveryFees = data.delivery_fees;
                this.renderDeliveryFees();
            }
        } catch (error) {
            console.error('Error loading delivery fees:', error);
            this.showError('Failed to load delivery fees');
        }
    }

    renderDeliveryFees() {
        const container = document.querySelector('.delivery-fees-table tbody');
        if (!container) return;

        container.innerHTML = this.deliveryFees.map(fee => `
            <tr data-state="${fee.state_name}">
                <td>${fee.state_name}</td>
                <td>
                    <input type="number" 
                           class="fee-input" 
                           value="${parseFloat(fee.delivery_fee)}" 
                           data-original="${parseFloat(fee.delivery_fee)}">
                </td>
                <td>
                    <span class="status-badge ${fee.is_active ? 'status-active' : 'status-inactive'}">
                        ${fee.is_active ? 'Active' : 'Inactive'}
                    </span>
                </td>
                <td>
                    <button class="btn-admin btn-save" 
                            onclick="admin.saveDeliveryFee('${fee.state_name}')"
                            style="display: none;">
                        <i class="fas fa-save"></i> Save
                    </button>
                </td>
            </tr>
        `).join();

        // Add change listeners
        container.querySelectorAll('.fee-input').forEach(input => {
            input.addEventListener('change', function() {
                const original = parseFloat(this.dataset.original);
                const current = parseFloat(this.value);
                
                if (original !== current) {
                    this.parentElement.parentElement.querySelector('.btn-save').style.display = 'inline-block';
                } else {
                    this.parentElement.parentElement.querySelector('.btn-save').style.display = 'none';
                }
            });
        });
    }

    async saveDeliveryFee(state) {
        const input = document.querySelector(`tr[data-state="${state}"] .fee-input`);
        if (!input) return;

        const fee = parseFloat(input.value);
        
        try {
            const response = await fetch('/admin/api/delivery-fees', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ state, fee })
            });
            
            const data = await response.json();
            
            if (data.success) {
                input.dataset.original = fee;
                input.parentElement.parentElement.querySelector('.btn-save').style.display = 'none';
                this.showSuccess('Delivery fee updated');
            } else {
                this.showError(data.error || 'Failed to update delivery fee');
            }
        } catch (error) {
            console.error('Error saving delivery fee:', error);
            this.showError('Failed to save delivery fee');
        }
    }

    async editProduct(productId) {
        try {
            const response = await fetch(`/api/products/${productId}`);
            const data = await response.json();
            
            if (data.success) {
                this.showProductModal(data.product);
            }
        } catch (error) {
            console.error('Error loading product:', error);
            this.showError('Failed to load product details');
        }
    }

    showProductModal(product = null) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${product ? 'Edit Product' : 'Add New Product'}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="product-form" enctype="multipart/form-data">
                        <input type="hidden" name="id" value="${product?.id || ''}">
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Product Name *</label>
                                <input type="text" name="name" value="${product?.name || ''}" required>
                            </div>
                            <div class="form-group">
                                <label>Category *</label>
                                <select name="category" required>
                                    <option value="">Select Category</option>
                                    <option value="Clothing" ${product?.category === 'Clothing' ? 'selected' : ''}>Clothing</option>
                                    <option value="Shoes" ${product?.category === 'Shoes' ? 'selected' : ''}>Shoes</option>
                                    <option value="Accessories" ${product?.category === 'Accessories' ? 'selected' : ''}>Accessories</option>
                                </select>
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>Description</label>
                            <textarea name="description" rows="3">${product?.description || ''}</textarea>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Price (₦) *</label>
                                <input type="number" name="price" step="0.01" value="${product?.price || ''}" required>
                            </div>
                            <div class="form-group">
                                <label>Discount Price (₦)</label>
                                <input type="number" name="discount_price" step="0.01" value="${product?.discount_price || ''}">
                            </div>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Stock Quantity *</label>
                                <input type="number" name="stock_quantity" value="${product?.stock_quantity || 0}" required>
                            </div>
                            <div class="form-group">
                                <label>Featured</label>
                                <select name="is_featured">
                                    <option value="0" ${product?.is_featured ? '' : 'selected'}>No</option>
                                    <option value="1" ${product?.is_featured ? 'selected' : ''}>Yes</option>
                                </select>
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>Product Image</label>
                            <div class="file-upload">
                                <input type="file" name="image" accept="image/*">
                                <div class="file-upload-label">
                                    <i class="fas fa-cloud-upload-alt"></i>
                                    <span>Click to upload product image</span>
                                </div>
                            </div>
                            ${product?.image_url ? `
                                <div class="current-image">
                                    <img src="${product.image_url}" alt="Current Image" style="max-width: 200px; margin-top: 1rem;">
                                </div>
                            ` : ''}
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn-admin btn-cancel" onclick="this.closest('.modal').remove()">Cancel</button>
                    <button class="btn-admin btn-primary" onclick="admin.saveProduct()">Save Product</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Initialize file upload
        const fileUpload = modal.querySelector('.file-upload');
        const fileInput = modal.querySelector('input[type="file"]');
        
        fileUpload.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', function() {
            if (this.files.length > 0) {
                fileUpload.querySelector('span').textContent = this.files[0].name;
            }
        });
    }

    async saveProduct() {
        const form = document.querySelector('#product-form');
        if (!form) return;

        const formData = new FormData(form);
        const productId = formData.get('id');
        
        try {
            const url = productId ? `/admin/api/products/${productId}` : '/admin/api/products';
            const method = productId ? 'PUT' : 'POST';
            
            // For PUT requests, convert FormData to JSON
            let body;
            if (method === 'PUT') {
                const data = {};
                formData.forEach((value, key) => {
                    if (key !== 'image') { // Don't include image in JSON
                        data[key] = value;
                    }
                });
                body = JSON.stringify(data);
            } else {
                body = formData;
            }
            
            const response = await fetch(url, {
                method: method,
                headers: method === 'POST' ? {} : { 'Content-Type': 'application/json' },
                body: body
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showSuccess(productId ? 'Product updated' : 'Product created');
                document.querySelector('.modal').remove();
                await this.loadProducts();
            } else {
                this.showError(data.error || 'Failed to save product');
            }
        } catch (error) {
            console.error('Error saving product:', error);
            this.showError('Failed to save product');
        }
    }

    async deleteProduct(productId) {
        if (!confirm('Are you sure you want to delete this product?')) {
            return;
        }

        try {
            const response = await fetch(`/admin/api/products/${productId}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showSuccess('Product deleted');
                await this.loadProducts();
            } else {
                this.showError(data.error || 'Failed to delete product');
            }
        } catch (error) {
            console.error('Error deleting product:', error);
            this.showError('Failed to delete product');
        }
    }

    async viewOrder(orderNumber) {
        try {
            const response = await fetch(`/admin/api/orders/${orderNumber}`);
            const data = await response.json();
            
            if (data.success) {
                this.showOrderModal(data.order, data.items);
            }
        } catch (error) {
            console.error('Error loading order:', error);
            this.showError('Failed to load order details');
        }
    }

    showOrderModal(order, items) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Order #${order.order_number}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="order-details">
                        <div class="detail-section">
                            <h4>Customer Information</h4>
                            <p><strong>Name:</strong> ${order.customer_name}</p>
                            <p><strong>Phone:</strong> ${order.customer_phone}</p>
                            ${order.customer_email ? `<p><strong>Email:</strong> ${order.customer_email}</p>` : ''}
                            <p><strong>Address:</strong> ${order.customer_address}, ${order.customer_state}</p>
                        </div>
                        
                        <div class="detail-section">
                            <h4>Order Items</h4>
                            <table class="order-items-table">
                                <thead>
                                    <tr>
                                        <th>Product</th>
                                        <th>Price</th>
                                        <th>Qty</th>
                                        <th>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${items.map(item => `
                                        <tr>
                                            <td>${item.product_name}</td>
                                            <td>₦${parseFloat(item.product_price).toLocaleString()}</td>
                                            <td>${item.quantity}</td>
                                            <td>₦${parseFloat(item.total_price).toLocaleString()}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                        
                        <div class="detail-section">
                            <h4>Order Summary</h4>
                            <div class="summary-row">
                                <span>Subtotal:</span>
                                <span>₦${parseFloat(order.subtotal).toLocaleString()}</span>
                            </div>
                            <div class="summary-row">
                                <span>Delivery Fee:</span>
                                <span>₦${parseFloat(order.delivery_fee).toLocaleString()}</span>
                            </div>
                            <div class="summary-row total">
                                <span>Total Amount:</span>
                                <span>₦${parseFloat(order.total_amount).toLocaleString()}</span>
                            </div>
                        </div>
                        
                        <div class="detail-section">
                            <h4>Order Status</h4>
                            <div class="status-info">
                                <p><strong>Payment Method:</strong> ${order.payment_method === 'online' ? 'Pay Before Delivery' : 'Pay on Delivery'}</p>
                                <p><strong>Payment Status:</strong> 
                                    <span class="status-badge ${order.is_paid ? 'status-paid' : 'status-pending'}">
                                        ${order.is_paid ? 'Paid' : 'Pending'}
                                    </span>
                                </p>
                                <p><strong>Order Status:</strong> 
                                    <span class="status-badge status-${order.order_status}">
                                        ${order.order_status}
                                    </span>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }

    async updateOrderStatus(orderNumber) {
        const status = prompt('Enter new status (pending, processing, shipped, delivered, cancelled):');
        if (!status) return;

        try {
            const response = await fetch(`/admin/api/orders/${orderNumber}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showSuccess('Order status updated');
                await this.loadOrders();
            } else {
                this.showError(data.error || 'Failed to update order status');
            }
        } catch (error) {
            console.error('Error updating order status:', error);
            this.showError('Failed to update order status');
        }
    }

    initPage() {
        const path = window.location.pathname;
        
        if (path.includes('/products')) {
            this.loadProducts();
        } else if (path.includes('/orders')) {
            this.loadOrders();
        } else if (path.includes('/delivery-fees')) {
            this.loadDeliveryFees();
        }
    }

    initEventListeners() {
        // Logout button
        const logoutBtn = document.querySelector('.logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = '/admin/logout';
            });
        }

        // Add product button
        const addProductBtn = document.querySelector('.add-product-btn');
        if (addProductBtn) {
            addProductBtn.addEventListener('click', () => {
                this.showProductModal();
            });
        }

        // Search functionality
        const searchInput = document.querySelector('.search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchProducts(e.target.value);
            });
        }
    }

    async searchProducts(query) {
        try {
            const response = await fetch(`/admin/api/products?search=${encodeURIComponent(query)}`);
            const data = await response.json();
            
            if (data.success) {
                this.products = data.products;
                this.renderProducts();
            }
        } catch (error) {
            console.error('Error searching products:', error);
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
            <span>${message}</span>
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// Initialize admin dashboard
const admin = new AdminDashboard();
window.admin = admin;

// Chart.js library (include in your HTML)
// <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>