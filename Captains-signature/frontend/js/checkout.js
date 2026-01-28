// Checkout page JavaScript

class CheckoutManager {
    constructor() {
        this.cart = [];
        this.states = [];
        this.selectedState = '';
        this.deliveryFee = 0;
        this.paymentMethod = 'delivery';
        this.init();
    }

    async init() {
        await this.loadCart();
        await this.loadStates();
        this.initForm();
        this.renderOrderSummary();
        this.calculateDelivery();
    }

    async loadCart() {
        try {
            const response = await fetch('/api/cart');
            const data = await response.json();
            
            if (data.success) {
                this.cart = data.items || [];
            } else {
                this.showError('Failed to load cart');
                this.redirectToCart();
            }
        } catch (error) {
            console.error('Error loading cart:', error);
            this.showError('Failed to load cart');
            this.redirectToCart();
        }
    }

    async loadStates() {
        try {
            const response = await fetch('/api/delivery/states');
            const data = await response.json();
            
            if (data.success) {
                this.states = data.states;
                this.populateStateSelect();
            }
        } catch (error) {
            console.error('Error loading states:', error);
        }
    }

    populateStateSelect() {
        const select = document.getElementById('state');
        if (!select) return;

        select.innerHTML = '<option value="">Select State</option>' +
            this.states.map(state => `
                <option value="${state.name}">
                    ${state.name} - ₦${state.fee.toLocaleString()}
                </option>
            `).join('');
    }

    initForm() {
        const form = document.getElementById('checkout-form');
        if (!form) return;

        // State change handler
        const stateSelect = document.getElementById('state');
        if (stateSelect) {
            stateSelect.addEventListener('change', (e) => {
                this.selectedState = e.target.value;
                this.calculateDelivery();
            });
        }

        // Payment method handler
        document.querySelectorAll('.payment-method').forEach(method => {
            method.addEventListener('click', (e) => {
                this.paymentMethod = e.currentTarget.dataset.method;
                
                // Update UI
                document.querySelectorAll('.payment-method').forEach(m => {
                    m.classList.remove('active');
                });
                e.currentTarget.classList.add('active');
                
                // Update hidden input
                document.getElementById('payment-method').value = this.paymentMethod;
            });
        });

        // Form validation
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.submitOrder();
        });

        // Auto-save form data
        this.initAutoSave();
    }

    initAutoSave() {
        const form = document.getElementById('checkout-form');
        if (!form) return;

        const inputs = form.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            // Load saved data
            const savedValue = localStorage.getItem(`checkout_${input.name}`);
            if (savedValue) {
                input.value = savedValue;
            }

            // Save on change
            input.addEventListener('input', (e) => {
                localStorage.setItem(`checkout_${input.name}`, e.target.value);
            });
        });
    }

    async calculateDelivery() {
        if (!this.selectedState) {
            this.deliveryFee = 0;
            this.renderOrderSummary();
            return;
        }

        const subtotal = this.getSubtotal();
        
        try {
            const response = await fetch('/api/delivery/calculate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    state: this.selectedState,
                    subtotal: subtotal
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.deliveryFee = data.delivery_fee;
                this.renderOrderSummary();
                
                // Show free delivery message if applicable
                if (data.qualifies_for_free_delivery) {
                    this.showFreeDeliveryMessage();
                }
            }
        } catch (error) {
            console.error('Error calculating delivery:', error);
            this.deliveryFee = 2000; // Default fee
            this.renderOrderSummary();
        }
    }

    getSubtotal() {
        return this.cart.reduce((sum, item) => 
            sum + (item.product_price * item.quantity), 0
        );
    }

    getTotal() {
        return this.getSubtotal() + this.deliveryFee;
    }

    renderOrderSummary() {
        const container = document.querySelector('.checkout-summary');
        if (!container) return;

        const subtotal = this.getSubtotal();
        const total = this.getTotal();

        container.innerHTML = `
            <h3>Order Summary</h3>
            <div class="order-items">
                ${this.cart.map(item => `
                    <div class="order-item">
                        <div class="item-info">
                            <div class="item-name">${item.product_name} x${item.quantity}</div>
                            ${item.size ? `<div class="item-option">Size: ${item.size}</div>` : ''}
                            ${item.color ? `<div class="item-option">Color: ${item.color}</div>` : ''}
                        </div>
                        <div class="item-price">₦${(item.product_price * item.quantity).toLocaleString()}</div>
                    </div>
                `).join('')}
            </div>
            <div class="summary-details">
                <div class="summary-row">
                    <span>Subtotal</span>
                    <span>₦${subtotal.toLocaleString()}</span>
                </div>
                <div class="summary-row">
                    <span>Delivery Fee</span>
                    <span id="delivery-fee-display">
                        ${this.selectedState ? `₦${this.deliveryFee.toLocaleString()}` : 'Select state'}
                    </span>
                </div>
                ${this.deliveryFee === 0 && this.selectedState ? `
                    <div class="free-delivery-notice">
                        <i class="fas fa-shipping-fast"></i>
                        Free delivery on orders over ₦50,000!
                    </div>
                ` : ''}
                <div class="summary-row total">
                    <span>Total</span>
                    <span>₦${total.toLocaleString()}</span>
                </div>
            </div>
            <div class="payment-summary">
                <div class="payment-method-summary">
                    <strong>Payment Method:</strong>
                    <span id="selected-payment-method">${this.paymentMethod === 'online' ? 'Pay Before Delivery' : 'Pay on Delivery'}</span>
                </div>
                ${this.paymentMethod === 'online' ? `
                    <div class="payment-note">
                        <i class="fas fa-credit-card"></i>
                        You will be redirected to Paystack for secure payment
                    </div>
                ` : `
                    <div class="payment-note">
                        <i class="fas fa-money-bill-wave"></i>
                        Pay when your order arrives
                    </div>
                `}
            </div>
        `;
    }

    async submitOrder() {
        if (!this.validateForm()) {
            return;
        }

        if (this.cart.length === 0) {
            this.showError('Your cart is empty');
            this.redirectToCart();
            return;
        }

        const form = document.getElementById('checkout-form');
        const formData = new FormData(form);
        const orderData = Object.fromEntries(formData.entries());
        
        // Add calculated totals
        orderData.subtotal = this.getSubtotal();
        orderData.delivery_fee = this.deliveryFee;
        orderData.total_amount = this.getTotal();

        // Show loading state
        this.showLoading(true);

        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(orderData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Clear saved form data
                this.clearSavedFormData();
                
                // Clear cart
                await fetch('/api/cart/clear', { method: 'POST' });
                
                if (data.payment_required) {
                    // Redirect to payment
                    window.location.href = data.payment_url;
                } else {
                    // Redirect to confirmation
                    window.location.href = `/order-confirmation?order=${data.order_number}`;
                }
            } else {
                this.showLoading(false);
                this.showError(data.error || 'Failed to create order');
            }
        } catch (error) {
            console.error('Error submitting order:', error);
            this.showLoading(false);
            this.showError('An error occurred. Please try again.');
        }
    }

    validateForm() {
        const requiredFields = [
            'customer_name',
            'customer_phone',
            'customer_address',
            'customer_state',
            'payment_method'
        ];

        let isValid = true;
        let firstInvalidField = null;

        requiredFields.forEach(fieldName => {
            const field = document.querySelector(`[name="${fieldName}"]`);
            if (!field || !field.value.trim()) {
                isValid = false;
                if (!firstInvalidField) {
                    firstInvalidField = field;
                }
                
                field.classList.add('error');
                field.addEventListener('input', () => {
                    field.classList.remove('error');
                }, { once: true });
            }
        });

        // Validate phone number
        const phoneField = document.querySelector('[name="customer_phone"]');
        if (phoneField && phoneField.value.trim()) {
            const phoneRegex = /^[0-9]{11}$/;
            if (!phoneRegex.test(phoneField.value.trim())) {
                isValid = false;
                this.showError('Please enter a valid 11-digit phone number');
                phoneField.classList.add('error');
            }
        }

        // Validate email if provided
        const emailField = document.querySelector('[name="customer_email"]');
        if (emailField && emailField.value.trim()) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(emailField.value.trim())) {
                isValid = false;
                this.showError('Please enter a valid email address');
                emailField.classList.add('error');
            }
        }

        if (!isValid && firstInvalidField) {
            firstInvalidField.focus();
            this.showError('Please fill in all required fields');
        }

        return isValid;
    }

    showFreeDeliveryMessage() {
        const message = document.createElement('div');
        message.className = 'free-delivery-alert';
        message.innerHTML = `
            <i class="fas fa-gift"></i>
            <div>
                <strong>Free Delivery!</strong>
                <span>Your order qualifies for free delivery</span>
            </div>
        `;
        
        const container = document.querySelector('.checkout-container');
        if (container) {
            const form = document.querySelector('.checkout-form');
            if (form) {
                container.insertBefore(message, form);
                
                // Remove after 10 seconds
                setTimeout(() => {
                    message.style.opacity = '0';
                    setTimeout(() => message.remove(), 300);
                }, 10000);
            }
        }
    }

    showLoading(show) {
        const submitBtn = document.querySelector('#checkout-form button[type="submit"]');
        if (!submitBtn) return;

        if (show) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
        } else {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Complete Order';
        }
    }

    showError(message) {
        // Use app's toast if available
        if (window.app && window.app.showToast) {
            window.app.showToast(message, 'error');
            return;
        }

        // Fallback error display
        const errorDiv = document.createElement('div');
        errorDiv.className = 'checkout-error';
        errorDiv.innerHTML = `
            <i class="fas fa-exclamation-circle"></i>
            <span>${message}</span>
        `;
        
        const form = document.getElementById('checkout-form');
        if (form) {
            form.insertBefore(errorDiv, form.firstChild);
            
            setTimeout(() => {
                errorDiv.remove();
            }, 5000);
        }
    }

    clearSavedFormData() {
        const form = document.getElementById('checkout-form');
        if (!form) return;

        const inputs = form.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            localStorage.removeItem(`checkout_${input.name}`);
        });
    }

    redirectToCart() {
        setTimeout(() => {
            window.location.href = '/cart';
        }, 2000);
    }
}

// Initialize checkout manager
const checkoutManager = new CheckoutManager();
window.checkoutManager = checkoutManager;