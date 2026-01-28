// Cart-specific JavaScript

class CartManager {
    constructor() {
        this.cart = [];
        this.init();
    }

    async init() {
        await this.loadCart();
        this.renderCart();
        this.initEventListeners();
    }

    async loadCart() {
        try {
            const response = await fetch('/api/cart');
            const data = await response.json();
            
            if (data.success) {
                this.cart = data.items || [];
                this.updateCartCount();
            }
        } catch (error) {
            console.error('Error loading cart:', error);
            this.showError('Failed to load cart');
        }
    }

    async updateQuantity(productId, size, color, change) {
        const item = this.cart.find(item => 
            item.product_id === productId && 
            item.size === size && 
            item.color === color
        );
        
        if (!item) return;
        
        const newQuantity = item.quantity + change;
        
        if (newQuantity < 1) {
            await this.removeItem(productId, size, color);
            return;
        }
        
        try {
            const response = await fetch('/api/cart', {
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
                await this.loadCart();
                this.renderCart();
                this.showSuccess('Quantity updated');
            }
        } catch (error) {
            console.error('Error updating quantity:', error);
            this.showError('Failed to update quantity');
        }
    }

    async removeItem(productId, size, color) {
        try {
            let url = `/api/cart/item/${productId}`;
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
                await this.loadCart();
                this.renderCart();
                this.showSuccess('Item removed from cart');
            }
        } catch (error) {
            console.error('Error removing item:', error);
            this.showError('Failed to remove item');
        }
    }

    async clearCart() {
        try {
            const response = await fetch('/api/cart/clear', {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.cart = [];
                this.renderCart();
                this.updateCartCount();
                this.showSuccess('Cart cleared');
            }
        } catch (error) {
            console.error('Error clearing cart:', error);
            this.showError('Failed to clear cart');
        }
    }

    renderCart() {
        const container = document.querySelector('.cart-items');
        if (!container) return;

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-shopping-cart"></i>
                    <h3>Your cart is empty</h3>
                    <p>Looks like you haven't added any items to your cart yet.</p>
                    <a href="/products" class="btn btn-primary">
                        <i class="fas fa-shopping-bag"></i> Start Shopping
                    </a>
                </div>
            `;
            document.querySelector('.cart-summary')?.remove();
            return;
        }

        container.innerHTML = this.cart.map(item => `
            <div class="cart-item" data-id="${item.product_id}">
                <div class="cart-item-image">
                    <img src="${item.image_url || '/images/placeholder-product.jpg'}" 
                         alt="${item.product_name}"
                         loading="lazy">
                </div>
                <div class="cart-item-details">
                    <h4><a href="/product/${item.product_id}">${item.product_name}</a></h4>
                    ${item.size ? `<p class="item-option">Size: ${item.size}</p>` : ''}
                    ${item.color ? `<p class="item-option">Color: ${item.color}</p>` : ''}
                    <p class="item-price">₦${item.product_price.toLocaleString()} each</p>
                </div>
                <div class="quantity-control">
                    <button class="quantity-btn" 
                            onclick="cartManager.updateQuantity(${item.product_id}, '${item.size || ''}', '${item.color || ''}', -1)">
                        <i class="fas fa-minus"></i>
                    </button>
                    <input type="number" 
                           class="quantity-input" 
                           value="${item.quantity}" 
                           min="1" 
                           max="${item.stock_quantity}"
                           onchange="cartManager.updateQuantityDirect(${item.product_id}, '${item.size || ''}', '${item.color || ''}', this.value)">
                    <button class="quantity-btn" 
                            onclick="cartManager.updateQuantity(${item.product_id}, '${item.size || ''}', '${item.color || ''}', 1)">
                        <i class="fas fa-plus"></i>
                    </button>
                </div>
                <div class="cart-item-price">
                    ₦${(item.product_price * item.quantity).toLocaleString()}
                </div>
                <button class="remove-item" 
                        onclick="cartManager.removeItem(${item.product_id}, '${item.size || ''}', '${item.color || ''}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `).join('');

        this.updateSummary();
    }

    async updateQuantityDirect(productId, size, color, quantity) {
        const qty = parseInt(quantity);
        if (isNaN(qty) || qty < 1) return;
        
        try {
            const response = await fetch('/api/cart', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: productId,
                    quantity: qty,
                    size: size,
                    color: color
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                await this.loadCart();
                this.renderCart();
            }
        } catch (error) {
            console.error('Error updating quantity:', error);
        }
    }

    updateSummary() {
        const subtotal = this.cart.reduce((sum, item) => 
            sum + (item.product_price * item.quantity), 0
        );
        
        const summaryContainer = document.querySelector('.cart-summary');
        if (!summaryContainer) {
            this.createSummaryContainer();
        }
        
        const container = document.querySelector('.cart-summary') || this.createSummaryContainer();
        
        container.innerHTML = `
            <h3>Order Summary</h3>
            <div class="summary-details">
                <div class="summary-row">
                    <span>Subtotal (${this.cart.reduce((sum, item) => sum + item.quantity, 0)} items)</span>
                    <span>₦${subtotal.toLocaleString()}</span>
                </div>
                <div class="summary-row">
                    <span>Estimated Delivery</span>
                    <span>Calculated at checkout</span>
                </div>
                <div class="summary-row total">
                    <span>Total</span>
                    <span>₦${subtotal.toLocaleString()}</span>
                </div>
            </div>
            <div class="cart-actions">
                <a href="/products" class="btn btn-outline">
                    <i class="fas fa-arrow-left"></i> Continue Shopping
                </a>
                <a href="/checkout" class="btn btn-primary">
                    Proceed to Checkout <i class="fas fa-arrow-right"></i>
                </a>
            </div>
            <div class="cart-note">
                <i class="fas fa-info-circle"></i>
                Delivery fees will be calculated based on your location at checkout.
            </div>
        `;
    }

    createSummaryContainer() {
        const container = document.createElement('div');
        container.className = 'cart-summary';
        document.querySelector('.cart-container').appendChild(container);
        return container;
    }

    updateCartCount() {
        const totalItems = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        
        // Update cart count in header
        const cartCountElements = document.querySelectorAll('.cart-count');
        cartCountElements.forEach(element => {
            element.textContent = totalItems;
            element.style.display = totalItems > 0 ? 'flex' : 'none';
        });
        
        // Update cart count in page title
        const pageTitle = document.querySelector('.cart-title');
        if (pageTitle && totalItems > 0) {
            pageTitle.textContent = `Your Cart (${totalItems} item${totalItems !== 1 ? 's' : ''})`;
        }
    }

    initEventListeners() {
        // Clear cart button
        const clearCartBtn = document.querySelector('.clear-cart');
        if (clearCartBtn) {
            clearCartBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to clear your cart?')) {
                    this.clearCart();
                }
            });
        }

        // Continue shopping button
        const continueShoppingBtn = document.querySelector('.continue-shopping');
        if (continueShoppingBtn) {
            continueShoppingBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.history.back();
            });
        }

        // Checkout button
        const checkoutBtn = document.querySelector('.btn-checkout');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (this.cart.length === 0) {
                    this.showError('Your cart is empty');
                    return;
                }
                window.location.href = '/checkout';
            });
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        // Check if notification system exists
        if (window.app && window.app.showToast) {
            window.app.showToast(message, type);
            return;
        }

        // Fallback notification
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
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

// Initialize cart manager
const cartManager = new CartManager();
window.cartManager = cartManager;