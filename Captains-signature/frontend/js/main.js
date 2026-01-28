// Main JavaScript for Captains-Signature Website

class CaptainsSignature {
    constructor() {
        this.apiBaseUrl = '/api';
        this.cart = [];
        this.products = [];
        this.init();
    }

    async init() {
        // Check for saved cart
        await this.loadCart();
        
        // Initialize components
        this.initEventListeners();
        this.updateCartCount();
        
        // Load products if on products page
        if (document.querySelector('.products-grid')) {
            await this.loadProducts();
        }
        
        // Load product detail if on product page
        if (document.querySelector('.product-detail')) {
            await this.loadProductDetail();
        }
        
        // Initialize cart page
        if (document.querySelector('.cart-items')) {
            await this.initCartPage();
        }
        
        // Initialize checkout page
        if (document.querySelector('.checkout-form')) {
            await this.initCheckoutPage();
        }
    }

    async loadProducts(category = null) {
        try {
            const url = category 
                ? `${this.apiBaseUrl}/products?category=${category}`
                : `${this.apiBaseUrl}/products`;
            
            const response = await fetch(url);
            const data = await response.json();
            
            if (data.success) {
                this.products = data.products;
                this.renderProducts(data.products);
            }
        } catch (error) {
            console.error('Error loading products:', error);
            this.showToast('Error loading products', 'error');
        }
    }

    renderProducts(products) {
        const container = document.querySelector('.products-grid');
        if (!container) return;

        container.innerHTML = products.map(product => `
            <div class="product-card" data-id="${product.id}">
                <div class="product-image">
                    <img src="${product.image_url || '/images/placeholder-product.jpg'}" 
                         alt="${product.name}" 
                         loading="lazy">
                    ${product.discount_price ? 
                        `<span class="product-badge">Sale</span>` : ''}
                    ${product.is_featured ? 
                        `<span class="product-badge" style="background-color: var(--accent-color);">Featured</span>` : ''}
                </div>
                <div class="product-info">
                    <div class="product-category">${product.category}</div>
                    <h3 class="product-title">${product.name}</h3>
                    <div class="product-price">
                        <span class="current-price">
                            ₦${product.discount_price ? product.discount_price.toLocaleString() : product.price.toLocaleString()}
                        </span>
                        ${product.discount_price ? 
                            `<span class="original-price">₦${product.price.toLocaleString()}</span>
                             <span class="discount">
                                ${Math.round((1 - product.discount_price / product.price) * 100)}% OFF
                             </span>` : ''}
                    </div>
                    <div class="product-actions">
                        <button class="btn-add-to-cart" onclick="app.addToCart(${product.id})">
                            <i class="fas fa-shopping-cart"></i> Add to Cart
                        </button>
                        <a href="/product/${product.id}" class="btn-view">
                            <i class="fas fa-eye"></i> View
                        </a>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async loadProductDetail() {
        const productId = window.location.pathname.split('/').pop();
        if (!productId) return;

        try {
            const response = await fetch(`${this.apiBaseUrl}/products/${productId}`);
            const data = await response.json();
            
            if (data.success) {
                this.renderProductDetail(data.product);
            }
        } catch (error) {
            console.error('Error loading product detail:', error);
            this.showToast('Error loading product details', 'error');
        }
    }

    renderProductDetail(product) {
        const container = document.querySelector('.product-detail-grid');
        if (!container) return;

        container.innerHTML = `
            <div class="product-gallery">
                <div class="main-image">
                    <img src="${product.image_url || '/images/placeholder-product.jpg'}" 
                         alt="${product.name}">
                </div>
            </div>
            <div class="product-info-detail">
                <h1>${product.name}</h1>
                <div class="product-price-detail">
                    ₦${product.discount_price ? product.discount_price.toLocaleString() : product.price.toLocaleString()}
                    ${product.discount_price ? 
                        `<span class="original-price" style="font-size: 1rem; color: var(--gray-medium); text-decoration: line-through; margin-left: 10px;">
                            ₦${product.price.toLocaleString()}
                        </span>
                        <span class="discount" style="color: var(--danger-color); margin-left: 10px;">
                            ${Math.round((1 - product.discount_price / product.price) * 100)}% OFF
                        </span>` : ''}
                </div>
                <div class="product-description">
                    ${product.description || 'No description available.'}
                </div>
                
                ${product.size ? `
                <div class="product-options">
                    <div class="option-group">
                        <label>Size:</label>
                        <div class="option-buttons" id="size-options">
                            ${product.size.split(',').map(size => `
                                <button class="option-btn" data-value="${size.trim()}">${size.trim()}</button>
                            `).join('')}
                        </div>
                    </div>
                </div>` : ''}
                
                ${product.color ? `
                <div class="option-group">
                    <label>Color:</label>
                    <div class="option-buttons" id="color-options">
                        ${product.color.split(',').map(color => `
                            <button class="option-btn" data-value="${color.trim()}">${color.trim()}</button>
                        `).join('')}
                    </div>
                </div>` : ''}
                
                <div class="product-quantity">
                    <div class="quantity-selector">
                        <button class="quantity-decrease" onclick="app.updateQuantity(-1)">-</button>
                        <input type="number" id="product-quantity" value="1" min="1" max="${product.stock_quantity}">
                        <button class="quantity-increase" onclick="app.updateQuantity(1)">+</button>
                    </div>
                    <span class="stock-info">${product.stock_quantity} items in stock</span>
                </div>
                
                <div class="product-actions">
                    <button class="btn btn-primary" onclick="app.addToCart(${product.id}, true)">
                        <i class="fas fa-shopping-cart"></i> Add to Cart
                    </button>
                </div>
            </div>
        `;

        // Initialize option buttons
        this.initOptionButtons();
    }

    initOptionButtons() {
        const optionButtons = document.querySelectorAll('.option-btn');
        optionButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Remove active class from siblings
                e.target.parentElement.querySelectorAll('.option-btn').forEach(b => {
                    b.classList.remove('active');
                });
                // Add active class to clicked button
                e.target.classList.add('active');
            });
        });
    }

    async loadCart() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/cart`);
            const data = await response.json();
            
            if (data.success) {
                this.cart = data.items || [];
            }
        } catch (error) {
            console.error('Error loading cart:', error);
        }
    }

    async addToCart(productId, fromDetailPage = false) {
        try {
            const quantity = fromDetailPage 
                ? parseInt(document.getElementById('product-quantity')?.value || 1)
                : 1;
            
            const size = fromDetailPage
                ? document.querySelector('#size-options .option-btn.active')?.dataset.value
                : null;
            
            const color = fromDetailPage
                ? document.querySelector('#color-options .option-btn.active')?.dataset.value
                : null;
            
            const response = await fetch(`${this.apiBaseUrl}/cart`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: productId,
                    quantity: quantity,
                    size: size,
                    color: color
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.cart = await this.getCartItems();
                this.updateCartCount();
                this.showToast('Product added to cart!', 'success');
                
                // Update cart page if we're on it
                if (document.querySelector('.cart-items')) {
                    await this.initCartPage();
                }
            } else {
                this.showToast(data.error || 'Failed to add to cart', 'error');
            }
        } catch (error) {
            console.error('Error adding to cart:', error);
            this.showToast('Error adding to cart', 'error');
        }
    }

    async getCartItems() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/cart`);
            const data = await response.json();
            return data.success ? data.items : [];
        } catch (error) {
            console.error('Error getting cart items:', error);
            return [];
        }
    }

    async removeFromCart(productId, size = null, color = null) {
        try {
            let url = `${this.apiBaseUrl}/cart/item/${productId}`;
            const params = new URLSearchParams();
            
            if (size) params.append('size', size);
            if (color) params.append('color', color);
            
            if (params.toString()) {
                url += `?${params.toString()}`;
            }
            
            const response = await fetch(url, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.cart = await this.getCartItems();
                this.updateCartCount();
                this.showToast('Item removed from cart', 'success');
                
                if (document.querySelector('.cart-items')) {
                    await this.initCartPage();
                }
            }
        } catch (error) {
            console.error('Error removing from cart:', error);
            this.showToast('Error removing item', 'error');
        }
    }

    async updateCartItemQuantity(productId, newQuantity, size = null, color = null) {
        if (newQuantity < 1) {
            await this.removeFromCart(productId, size, color);
            return;
        }
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/cart`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: productId,
                    quantity: newQuantity,
                    size: size,
                    color: color
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.cart = await this.getCartItems();
                this.updateCartCount();
                
                if (document.querySelector('.cart-items')) {
                    await this.initCartPage();
                }
            }
        } catch (error) {
            console.error('Error updating cart:', error);
            this.showToast('Error updating quantity', 'error');
        }
    }

    async initCartPage() {
        this.cart = await this.getCartItems();
        this.renderCartItems();
        this.updateCartSummary();
    }

    renderCartItems() {
        const container = document.querySelector('.cart-items');
        if (!container) return;

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-shopping-cart" style="font-size: 3rem; color: var(--gray-light); margin-bottom: 1rem;"></i>
                    <h3>Your cart is empty</h3>
                    <p>Add some products to your cart to see them here</p>
                    <a href="/products" class="btn btn-primary" style="margin-top: 1rem;">
                        <i class="fas fa-shopping-bag"></i> Continue Shopping
                    </a>
                </div>
            `;
            document.querySelector('.cart-summary')?.remove();
            return;
        }

        container.innerHTML = this.cart.map(item => `
            <div class="cart-item">
                <div class="cart-item-image">
                    <img src="${item.image_url || '/images/placeholder-product.jpg'}" 
                         alt="${item.product_name}">
                </div>
                <div class="cart-item-details">
                    <h4>${item.product_name}</h4>
                    ${item.size ? `<p>Size: ${item.size}</p>` : ''}
                    ${item.color ? `<p>Color: ${item.color}</p>` : ''}
                    <p>₦${item.product_price.toLocaleString()} each</p>
                </div>
                <div class="quantity-control">
                    <button class="quantity-btn" 
                            onclick="app.updateCartItemQuantity(${item.product_id}, ${item.quantity - 1}, '${item.size || ''}', '${item.color || ''}')">
                        -
                    </button>
                    <input type="number" 
                           class="quantity-input" 
                           value="${item.quantity}" 
                           min="1" 
                           max="${item.stock_quantity}"
                           onchange="app.updateCartItemQuantity(${item.product_id}, this.value, '${item.size || ''}', '${item.color || ''}')">
                    <button class="quantity-btn" 
                            onclick="app.updateCartItemQuantity(${item.product_id}, ${item.quantity + 1}, '${item.size || ''}', '${item.color || ''}')">
                        +
                    </button>
                </div>
                <div class="cart-item-price">
                    ₦${(item.product_price * item.quantity).toLocaleString()}
                </div>
                <button class="remove-item" 
                        onclick="app.removeFromCart(${item.product_id}, '${item.size || ''}', '${item.color || ''}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `).join('');
    }

    updateCartSummary() {
        const subtotal = this.cart.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
        
        const summaryContainer = document.querySelector('.cart-summary');
        if (!summaryContainer) return;

        summaryContainer.innerHTML = `
            <h3>Order Summary</h3>
            <div class="summary-row">
                <span>Subtotal</span>
                <span>₦${subtotal.toLocaleString()}</span>
            </div>
            <div class="summary-row">
                <span>Delivery Fee</span>
                <span id="delivery-fee">Calculated at checkout</span>
            </div>
            <div class="summary-row total">
                <span>Total</span>
                <span id="cart-total">₦${subtotal.toLocaleString()}</span>
            </div>
            <a href="/checkout" class="btn btn-primary btn-block" style="margin-top: 1.5rem;">
                Proceed to Checkout
            </a>
        `;
    }

    async initCheckoutPage() {
        await this.loadStates();
        this.initCheckoutForm();
        this.updateCheckoutSummary();
    }

    async loadStates() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/delivery/states`);
            const data = await response.json();
            
            if (data.success) {
                const select = document.getElementById('state');
                if (select) {
                    select.innerHTML = '<option value="">Select State</option>' +
                        data.states.map(state => `
                            <option value="${state.name}">
                                ${state.name} - ₦${state.fee.toLocaleString()}
                            </option>
                        `).join('');
                }
            }
        } catch (error) {
            console.error('Error loading states:', error);
        }
    }

    initCheckoutForm() {
        const form = document.getElementById('checkout-form');
        if (!form) return;

        // State change handler
        const stateSelect = document.getElementById('state');
        if (stateSelect) {
            stateSelect.addEventListener('change', async () => {
                await this.calculateDelivery();
            });
        }

        // Payment method handler
        const paymentMethods = document.querySelectorAll('.payment-method');
        paymentMethods.forEach(method => {
            method.addEventListener('click', () => {
                paymentMethods.forEach(m => m.classList.remove('active'));
                method.classList.add('active');
                document.getElementById('payment-method').value = method.dataset.method;
            });
        });

        // Form submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.submitOrder();
        });
    }

    async calculateDelivery() {
        const state = document.getElementById('state')?.value;
        if (!state) return;

        const subtotal = this.cart.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/delivery/calculate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    state: state,
                    subtotal: subtotal
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.updateCheckoutSummary(data.delivery_fee);
            }
        } catch (error) {
            console.error('Error calculating delivery:', error);
        }
    }

    updateCheckoutSummary(deliveryFee = 0) {
        const subtotal = this.cart.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
        const total = subtotal + deliveryFee;
        
        const summaryContainer = document.querySelector('.checkout-summary');
        if (!summaryContainer) return;

        summaryContainer.innerHTML = `
            <h3>Order Summary</h3>
            <div class="summary-items">
                ${this.cart.map(item => `
                    <div class="summary-item">
                        <span>${item.product_name} x${item.quantity}</span>
                        <span>₦${(item.product_price * item.quantity).toLocaleString()}</span>
                    </div>
                `).join('')}
            </div>
            <div class="summary-row">
                <span>Subtotal</span>
                <span>₦${subtotal.toLocaleString()}</span>
            </div>
            <div class="summary-row">
                <span>Delivery Fee</span>
                <span>₦${deliveryFee.toLocaleString()}</span>
            </div>
            <div class="summary-row total">
                <span>Total</span>
                <span>₦${total.toLocaleString()}</span>
            </div>
        `;
    }

    async submitOrder() {
        const form = document.getElementById('checkout-form');
        if (!form) return;

        const formData = new FormData(form);
        const orderData = Object.fromEntries(formData.entries());
        
        // Add cart items to order data
        orderData.items = this.cart;
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(orderData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                if (data.payment_required) {
                    // Redirect to Paystack payment
                    window.location.href = data.payment_url;
                } else {
                    // Redirect to order confirmation
                    window.location.href = `/order-confirmation?order=${data.order_number}`;
                }
            } else {
                this.showToast(data.error || 'Failed to create order', 'error');
            }
        } catch (error) {
            console.error('Error submitting order:', error);
            this.showToast('Error submitting order', 'error');
        }
    }

    updateCartCount() {
        const count = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        const cartCountElements = document.querySelectorAll('.cart-count');
        
        cartCountElements.forEach(element => {
            element.textContent = count;
            element.style.display = count > 0 ? 'flex' : 'none';
        });
    }

    updateQuantity(change) {
        const input = document.getElementById('product-quantity');
        if (!input) return;
        
        let quantity = parseInt(input.value) + change;
        const max = parseInt(input.max) || 99;
        
        quantity = Math.max(1, Math.min(quantity, max));
        input.value = quantity;
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        document.body.appendChild(toast);
        
        // Show toast
        setTimeout(() => toast.classList.add('show'), 10);
        
        // Remove toast after 5 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 5000);
    }

    initEventListeners() {
        // Category filter
        document.querySelectorAll('.category-filter').forEach(button => {
            button.addEventListener('click', async (e) => {
                const category = e.target.dataset.category;
                await this.loadProducts(category);
                
                // Update active state
                document.querySelectorAll('.category-filter').forEach(btn => {
                    btn.classList.remove('active');
                });
                e.target.classList.add('active');
            });
        });

        // Mobile menu toggle
        const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
        if (mobileMenuToggle) {
            mobileMenuToggle.addEventListener('click', () => {
                document.querySelector('.nav-links').classList.toggle('show');
            });
        }

        // Search functionality
        const searchInput = document.querySelector('.search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterProducts(e.target.value);
            });
        }
    }

    filterProducts(searchTerm) {
        const filtered = this.products.filter(product =>
            product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            product.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            product.category.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        this.renderProducts(filtered);
    }
}

// Initialize app
const app = new CaptainsSignature();

// Export for use in other scripts
window.app = app;