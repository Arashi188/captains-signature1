from flask import Blueprint, request, jsonify, session, render_template, redirect, url_for
import os
import logging
from werkzeug.utils import secure_filename
from config import ADMIN_USERNAME, ADMIN_PASSWORD_HASH, UPLOAD_FOLDER, ALLOWED_EXTENSIONS
from backend.models import Product, Order, DeliveryFee, AdminLog
from backend.utils import hash_password, verify_password
from functools import wraps

admin_bp = Blueprint('admin', __name__)
logger = logging.getLogger(__name__)

def login_required(f):
    """Decorator to require admin login."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'admin_logged_in' not in session:
            return redirect(url_for('admin.login'))
        return f(*args, **kwargs)
    return decorated_function

def admin_only(f):
    """Decorator to restrict to admin users."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return jsonify({'success': False, 'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def log_admin_action(action, details=None):
    """Helper to log admin actions."""
    if 'admin_username' in session:
        AdminLog.log_action(
            session['admin_username'],
            action,
            details,
            request.remote_addr
        )

# Admin pages
@admin_bp.route('/')
@login_required
def admin_dashboard():
    """Admin dashboard page."""
    return render_template('admin/dashboard.html')

@admin_bp.route('/login', methods=['GET', 'POST'])
def login():
    """Admin login page."""
    if request.method == 'GET':
        if 'admin_logged_in' in session:
            return redirect(url_for('admin.admin_dashboard'))
        return render_template('admin/login.html')
    
    # Handle POST login
    username = request.form.get('username')
    password = request.form.get('password')
    
    if username == ADMIN_USERNAME and verify_password(password, ADMIN_PASSWORD_HASH):
        session['admin_logged_in'] = True
        session['admin_username'] = username
        log_admin_action('login', 'Admin logged in')
        return redirect(url_for('admin.admin_dashboard'))
    
    return render_template('admin/login.html', error='Invalid credentials')

@admin_bp.route('/logout')
@login_required
def logout():
    """Admin logout."""
    log_admin_action('logout', 'Admin logged out')
    session.pop('admin_logged_in', None)
    session.pop('admin_username', None)
    return redirect(url_for('admin.login'))

@admin_bp.route('/products')
@login_required
def products_page():
    """Products management page."""
    return render_template('admin/products.html')

@admin_bp.route('/orders')
@login_required
def orders_page():
    """Orders management page."""
    return render_template('admin/orders.html')

@admin_bp.route('/delivery-fees')
@login_required
def delivery_fees_page():
    """Delivery fees management page."""
    return render_template('admin/delivery-fees.html')

# Admin API routes
@admin_bp.route('/api/products', methods=['GET'])
@admin_only
def admin_get_products():
    """Get all products for admin."""
    try:
        search = request.args.get('search', '')
        category = request.args.get('category', '')
        
        with Product.get_connection() as conn:
            cursor = conn.cursor()
            query = "SELECT * FROM products WHERE 1=1"
            params = []
            
            if search:
                query += " AND (name LIKE ? OR description LIKE ?)"
                params.extend([f'%{search}%', f'%{search}%'])
            
            if category:
                query += " AND category = ?"
                params.append(category)
            
            query += " ORDER BY created_at DESC"
            cursor.execute(query, params)
            products = [dict(row) for row in cursor.fetchall()]
            
        return jsonify({'success': True, 'products': products})
    except Exception as e:
        logger.error(f"Error getting products for admin: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/products', methods=['POST'])
@admin_only
def admin_create_product():
    """Create new product."""
    try:
        data = request.form.to_dict()
        
        # Handle file upload
        if 'image' in request.files:
            image = request.files['image']
            if image and image.filename:
                if allowed_file(image.filename):
                    filename = secure_filename(image.filename)
                    image_path = os.path.join(UPLOAD_FOLDER, filename)
                    image.save(image_path)
                    data['image_url'] = f'/uploads/products/{filename}'
        
        # Convert price values to float
        for price_field in ['price', 'discount_price']:
            if price_field in data and data[price_field]:
                data[price_field] = float(data[price_field])
        
        # Convert stock quantity to int
        if 'stock_quantity' in data:
            data['stock_quantity'] = int(data['stock_quantity'])
        
        # Create product
        product_id = Product.create(data)
        
        if product_id:
            log_admin_action('create_product', f'Created product ID: {product_id}')
            return jsonify({'success': True, 'product_id': product_id})
        
        return jsonify({'success': False, 'error': 'Failed to create product'}), 500
    except Exception as e:
        logger.error(f"Error creating product: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/products/<int:product_id>', methods=['PUT'])
@admin_only
def admin_update_product(product_id):
    """Update product."""
    try:
        data = request.get_json()
        
        # Update product
        success = Product.update(product_id, data)
        
        if success:
            log_admin_action('update_product', f'Updated product ID: {product_id}')
            return jsonify({'success': True, 'message': 'Product updated'})
        
        return jsonify({'success': False, 'error': 'Product not found'}), 404
    except Exception as e:
        logger.error(f"Error updating product: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/products/<int:product_id>', methods=['DELETE'])
@admin_only
def admin_delete_product(product_id):
    """Delete product."""
    try:
        success = Product.delete(product_id)
        
        if success:
            log_admin_action('delete_product', f'Deleted product ID: {product_id}')
            return jsonify({'success': True, 'message': 'Product deleted'})
        
        return jsonify({'success': False, 'error': 'Product not found'}), 404
    except Exception as e:
        logger.error(f"Error deleting product: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/orders', methods=['GET'])
@admin_only
def admin_get_orders():
    """Get all orders for admin."""
    try:
        status = request.args.get('status', '')
        limit = request.args.get('limit', 50, type=int)
        
        with Order.get_connection() as conn:
            cursor = conn.cursor()
            query = """
                SELECT o.*, 
                       GROUP_CONCAT(oi.product_name) as product_names,
                       SUM(oi.quantity) as total_items
                FROM orders o
                LEFT JOIN order_items oi ON o.id = oi.order_id
                WHERE 1=1
            """
            params = []
            
            if status:
                query += " AND o.order_status = ?"
                params.append(status)
            
            query += " GROUP BY o.id ORDER BY o.created_at DESC LIMIT ?"
            params.append(limit)
            
            cursor.execute(query, params)
            orders = []
            
            for row in cursor.fetchall():
                order = dict(row)
                order['product_names'] = order['product_names'].split(',') if order['product_names'] else []
                orders.append(order)
        
        return jsonify({'success': True, 'orders': orders})
    except Exception as e:
        logger.error(f"Error getting orders for admin: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/orders/<order_number>', methods=['GET'])
@admin_only
def admin_get_order(order_number):
    """Get order details."""
    try:
        order = Order.get_by_number(order_number)
        if not order:
            return jsonify({'success': False, 'error': 'Order not found'}), 404
        
        items = Order.get_items(order['id'])
        
        return jsonify({
            'success': True,
            'order': order,
            'items': items
        })
    except Exception as e:
        logger.error(f"Error getting order: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/orders/<order_number>/status', methods=['PUT'])
@admin_only
def admin_update_order_status(order_number):
    """Update order status."""
    try:
        data = request.get_json()
        status = data.get('status')
        
        if not status:
            return jsonify({'success': False, 'error': 'Status is required'}), 400
        
        with Order.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                UPDATE orders 
                SET order_status = ?, updated_at = CURRENT_TIMESTAMP
                WHERE order_number = ?
            """, (status, order_number))
            conn.commit()
            
            if cursor.rowcount > 0:
                log_admin_action('update_order_status', 
                               f'Updated order {order_number} to {status}')
                return jsonify({'success': True, 'message': 'Order status updated'})
        
        return jsonify({'success': False, 'error': 'Order not found'}), 404
    except Exception as e:
        logger.error(f"Error updating order status: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/delivery-fees', methods=['GET'])
@admin_only
def admin_get_delivery_fees():
    """Get all delivery fees."""
    try:
        fees = DeliveryFee.get_all()
        return jsonify({'success': True, 'delivery_fees': fees})
    except Exception as e:
        logger.error(f"Error getting delivery fees: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/delivery-fees', methods=['PUT'])
@admin_only
def admin_update_delivery_fees():
    """Update delivery fees."""
    try:
        data = request.get_json()
        state = data.get('state')
        fee = data.get('fee')
        
        if not state or fee is None:
            return jsonify({'success': False, 'error': 'State and fee are required'}), 400
        
        success = DeliveryFee.update(state, float(fee))
        
        if success:
            log_admin_action('update_delivery_fee', f'Updated {state} fee to ₦{fee}')
            return jsonify({'success': True, 'message': 'Delivery fee updated'})
        
        return jsonify({'success': False, 'error': 'Failed to update delivery fee'}), 500
    except Exception as e:
        logger.error(f"Error updating delivery fees: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/api/dashboard/stats', methods=['GET'])
@admin_only
def admin_dashboard_stats():
    """Get dashboard statistics."""
    try:
        with Order.get_connection() as conn:
            cursor = conn.cursor()
            
            # Total orders
            cursor.execute("SELECT COUNT(*) as total FROM orders")
            total_orders = cursor.fetchone()['total']
            
            # Total revenue
            cursor.execute("SELECT SUM(total_amount) as revenue FROM orders WHERE is_paid = 1")
            total_revenue = cursor.fetchone()['revenue'] or 0
            
            # Pending orders
            cursor.execute("SELECT COUNT(*) as pending FROM orders WHERE order_status = 'pending'")
            pending_orders = cursor.fetchone()['pending']
            
            # Low stock products
            cursor.execute("SELECT COUNT(*) as low_stock FROM products WHERE stock_quantity <= 10 AND is_active = 1")
            low_stock = cursor.fetchone()['low_stock']
            
            # Recent orders
            cursor.execute("""
                SELECT order_number, customer_name, total_amount, created_at
                FROM orders
                ORDER BY created_at DESC
                LIMIT 5
            """)
            recent_orders = [dict(row) for row in cursor.fetchall()]
            
            # Monthly revenue
            cursor.execute("""
                SELECT strftime('%Y-%m', created_at) as month,
                       SUM(total_amount) as revenue
                FROM orders
                WHERE is_paid = 1
                GROUP BY strftime('%Y-%m', created_at)
                ORDER BY month DESC
                LIMIT 6
            """)
            monthly_revenue = [dict(row) for row in cursor.fetchall()]
        
        return jsonify({
            'success': True,
            'stats': {
                'total_orders': total_orders,
                'total_revenue': float(total_revenue),
                'pending_orders': pending_orders,
                'low_stock_products': low_stock
            },
            'recent_orders': recent_orders,
            'monthly_revenue': monthly_revenue
        })
    except Exception as e:
        logger.error(f"Error getting dashboard stats: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

def allowed_file(filename):
    """Check if file extension is allowed."""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS