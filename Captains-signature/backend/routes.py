from flask import Blueprint, request, jsonify, session
import uuid
import logging
from backend.models import Product, Order, Cart, DeliveryFee
from backend.payment_handler import PaymentHandler
from backend.utils import send_whatsapp_notification, validate_order_data
from config import NIGERIAN_STATES, FREE_DELIVERY_THRESHOLD

api_bp = Blueprint('api', __name__)
logger = logging.getLogger(__name__)

# Initialize session for guest users
@api_bp.before_app_request
def before_request():
    if 'session_id' not in session:
        session['session_id'] = str(uuid.uuid4())

# Product routes
@api_bp.route('/api/products', methods=['GET'])
def get_products():
    """Get all products with optional filtering."""
    try:
        category = request.args.get('category')
        featured = request.args.get('featured', 'false').lower() == 'true'
        limit = request.args.get('limit', type=int)
        
        products = Product.get_all(limit=limit, category=category, featured=featured)
        return jsonify({'success': True, 'products': products})
    except Exception as e:
        logger.error(f"Error getting products: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/products/<int:product_id>', methods=['GET'])
def get_product(product_id):
    """Get product by ID."""
    try:
        product = Product.get_by_id(product_id)
        if product:
            return jsonify({'success': True, 'product': product})
        return jsonify({'success': False, 'error': 'Product not found'}), 404
    except Exception as e:
        logger.error(f"Error getting product {product_id}: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/products/categories', methods=['GET'])
def get_categories():
    """Get all product categories."""
    try:
        with Product.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT DISTINCT category FROM products WHERE is_active = 1")
            categories = [row['category'] for row in cursor.fetchall()]
            return jsonify({'success': True, 'categories': categories})
    except Exception as e:
        logger.error(f"Error getting categories: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

# Cart routes
@api_bp.route('/api/cart', methods=['GET'])
def get_cart():
    """Get cart items for current session."""
    try:
        session_id = session.get('session_id')
        if not session_id:
            return jsonify({'success': True, 'items': []})
        
        items = Cart.get_session(session_id)
        return jsonify({'success': True, 'items': items})
    except Exception as e:
        logger.error(f"Error getting cart: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/cart', methods=['POST'])
def update_cart():
    """Add or update item in cart."""
    try:
        data = request.get_json()
        product_id = data.get('product_id')
        quantity = data.get('quantity', 1)
        size = data.get('size')
        color = data.get('color')
        
        if not product_id:
            return jsonify({'success': False, 'error': 'Product ID is required'}), 400
        
        # Get product details
        product = Product.get_by_id(product_id)
        if not product:
            return jsonify({'success': False, 'error': 'Product not found'}), 404
        
        if product['stock_quantity'] < quantity:
            return jsonify({'success': False, 'error': 'Insufficient stock'}), 400
        
        session_id = session.get('session_id')
        items = Cart.get_session(session_id)
        
        # Check if product already in cart
        item_found = False
        for item in items:
            if (item['product_id'] == product_id and 
                item.get('size') == size and 
                item.get('color') == color):
                item['quantity'] = quantity
                item_found = True
                break
        
        if not item_found:
            items.append({
                'product_id': product_id,
                'product_name': product['name'],
                'product_price': float(product['discount_price'] or product['price']),
                'image_url': product['image_url'],
                'quantity': quantity,
                'size': size,
                'color': color,
                'stock_quantity': product['stock_quantity']
            })
        
        # Save cart
        Cart.save_session(session_id, items)
        
        return jsonify({
            'success': True,
            'message': 'Cart updated',
            'item_count': len(items)
        })
    except Exception as e:
        logger.error(f"Error updating cart: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/cart/item/<int:product_id>', methods=['DELETE'])
def remove_from_cart(product_id):
    """Remove item from cart."""
    try:
        size = request.args.get('size')
        color = request.args.get('color')
        
        session_id = session.get('session_id')
        items = Cart.get_session(session_id)
        
        # Filter out the item to remove
        new_items = []
        for item in items:
            if not (item['product_id'] == product_id and 
                   item.get('size') == size and 
                   item.get('color') == color):
                new_items.append(item)
        
        # Save updated cart
        Cart.save_session(session_id, new_items)
        
        return jsonify({
            'success': True,
            'message': 'Item removed from cart',
            'item_count': len(new_items)
        })
    except Exception as e:
        logger.error(f"Error removing from cart: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/cart/clear', methods=['POST'])
def clear_cart():
    """Clear all items from cart."""
    try:
        session_id = session.get('session_id')
        Cart.clear_session(session_id)
        return jsonify({'success': True, 'message': 'Cart cleared'})
    except Exception as e:
        logger.error(f"Error clearing cart: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

# Delivery routes
@api_bp.route('/api/delivery/states', methods=['GET'])
def get_states():
    """Get all Nigerian states with delivery fees."""
    try:
        delivery_fees = DeliveryFee.get_all()
        states = [{
            'name': fee['state_name'],
            'fee': float(fee['delivery_fee'])
        } for fee in delivery_fees]
        
        return jsonify({'success': True, 'states': states})
    except Exception as e:
        logger.error(f"Error getting states: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/delivery/calculate', methods=['POST'])
def calculate_delivery():
    """Calculate delivery fee for state and cart total."""
    try:
        data = request.get_json()
        state = data.get('state')
        subtotal = data.get('subtotal', 0)
        
        if not state:
            return jsonify({'success': False, 'error': 'State is required'}), 400
        
        # Get delivery fee
        delivery_fee = DeliveryFee.get_by_state(state)
        
        # Apply free delivery threshold
        if subtotal >= FREE_DELIVERY_THRESHOLD:
            delivery_fee = 0
        
        return jsonify({
            'success': True,
            'delivery_fee': float(delivery_fee),
            'free_delivery_threshold': FREE_DELIVERY_THRESHOLD,
            'qualifies_for_free_delivery': subtotal >= FREE_DELIVERY_THRESHOLD
        })
    except Exception as e:
        logger.error(f"Error calculating delivery: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

# Order routes
@api_bp.route('/api/orders', methods=['POST'])
def create_order():
    """Create new order."""
    try:
        data = request.get_json()
        
        # Validate order data
        validation_result = validate_order_data(data)
        if not validation_result['valid']:
            return jsonify({'success': False, 'errors': validation_result['errors']}), 400
        
        # Get cart items
        session_id = session.get('session_id')
        cart_items = Cart.get_session(session_id)
        
        if not cart_items:
            return jsonify({'success': False, 'error': 'Cart is empty'}), 400
        
        # Calculate subtotal
        subtotal = sum(item['product_price'] * item['quantity'] for item in cart_items)
        
        # Calculate delivery fee
        delivery_fee = DeliveryFee.get_by_state(data['customer_state'])
        if subtotal >= FREE_DELIVERY_THRESHOLD:
            delivery_fee = 0
        
        total_amount = subtotal + delivery_fee
        
        # Prepare order data
        order_data = {
            'customer_name': data['customer_name'],
            'customer_email': data.get('customer_email'),
            'customer_phone': data['customer_phone'],
            'customer_address': data['customer_address'],
            'customer_state': data['customer_state'],
            'customer_city': data.get('customer_city'),
            'customer_notes': data.get('customer_notes'),
            'subtotal': subtotal,
            'delivery_fee': delivery_fee,
            'total_amount': total_amount,
            'payment_method': data['payment_method']
        }
        
        # Create order
        order_number = Order.create(order_data, cart_items)
        
        if not order_number:
            return jsonify({'success': False, 'error': 'Failed to create order'}), 500
        
        # Clear cart
        Cart.clear_session(session_id)
        
        # Prepare order details for WhatsApp
        order_details = {
            'order_number': order_number,
            'customer_name': data['customer_name'],
            'customer_phone': data['customer_phone'],
            'customer_address': data['customer_address'],
            'customer_state': data['customer_state'],
            'items': cart_items,
            'subtotal': subtotal,
            'delivery_fee': delivery_fee,
            'total_amount': total_amount,
            'payment_method': data['payment_method']
        }
        
        # Send WhatsApp notification
        try:
            send_whatsapp_notification(order_details)
        except Exception as e:
            logger.error(f"Failed to send WhatsApp notification: {e}")
        
        # If online payment, initialize payment
        if data['payment_method'] == 'online':
            payment_handler = PaymentHandler()
            payment_data = payment_handler.initialize_payment(
                email=data.get('customer_email', 'customer@example.com'),
                amount=total_amount * 100,  # Convert to kobo
                order_number=order_number
            )
            
            if payment_data:
                return jsonify({
                    'success': True,
                    'order_number': order_number,
                    'payment_required': True,
                    'payment_url': payment_data['authorization_url'],
                    'payment_reference': payment_data['reference']
                })
        
        return jsonify({
            'success': True,
            'order_number': order_number,
            'payment_required': False,
            'message': 'Order created successfully. Pay on delivery.'
        })
        
    except Exception as e:
        logger.error(f"Error creating order: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@api_bp.route('/api/orders/<order_number>/verify', methods=['GET'])
def verify_order_payment(order_number):
    """Verify order payment status."""
    try:
        order = Order.get_by_number(order_number)
        if not order:
            return jsonify({'success': False, 'error': 'Order not found'}), 404
        
        # If payment is online and pending, verify with Paystack
        if order['payment_method'] == 'online' and order['payment_status'] == 'pending':
            payment_handler = PaymentHandler()
            if order['payment_reference']:
                verification = payment_handler.verify_payment(order['payment_reference'])
                
                if verification['success']:
                    # Update order payment status
                    with Order.get_connection() as conn:
                        cursor = conn.cursor()
                        cursor.execute("""
                            UPDATE orders 
                            SET payment_status = 'paid', 
                                is_paid = 1,
                                updated_at = CURRENT_TIMESTAMP
                            WHERE order_number = ?
                        """, (order_number,))
                        conn.commit()
                    
                    order['payment_status'] = 'paid'
                    order['is_paid'] = 1
        
        return jsonify({
            'success': True,
            'order': order,
            'payment_verified': order.get('is_paid', 0) == 1
        })
        
    except Exception as e:
        logger.error("Error verifying order payment: %s", e)
        return jsonify({'success': False, 'error': str(e)}), 500

# Health check
@api_bp.route('/api/health', methods=['GET'])
def api_health():
    """API health check."""
    return jsonify({
        'status': 'healthy',
        'service': 'captains-signature-api',
        'timestamp': datetime.now().isoformat()
    })