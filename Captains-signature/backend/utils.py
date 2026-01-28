import re
import hashlib
import secrets
import logging
from config import ADMIN_WHATSAPP_NUMBER, WHATSAPP_API_URL
from urllib.parse import quote

logger = logging.getLogger(__name__)

def hash_password(password):
    """Hash password using scrypt."""
    salt = secrets.token_hex(16)
    key = hashlib.scrypt(
        password.encode('utf-8'),
        salt=salt.encode('utf-8'),
        n=32768,
        r=8,
        p=1,
        dklen=32
    )
    return f"scrypt:32768:8:1${salt}${key.hex()}"

def verify_password(password, hashed):
    """Verify password against hash."""
    try:
        algorithm, params, salt, stored_hash = hashed.split('$')
        if algorithm != 'scrypt':
            return False
        
        n, r, p = map(int, params.split(':'))
        key = hashlib.scrypt(
            password.encode('utf-8'),
            salt=salt.encode('utf-8'),
            n=n,
            r=r,
            p=p,
            dklen=32
        )
        return key.hex() == stored_hash
    except Exception as e:
        logger.error(f"Error verifying password: {e}")
        return False

def validate_email(email):
    """Validate email format."""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def validate_phone(phone):
    """Validate Nigerian phone number."""
    # Remove any non-digit characters
    phone = re.sub(r'\D', '', phone)
    
    # Check if it's a valid Nigerian number
    if len(phone) == 11 and phone.startswith('0'):
        return phone
    elif len(phone) == 13 and phone.startswith('234'):
        return '0' + phone[3:]
    elif len(phone) == 10 and phone.startswith('7') or phone.startswith('8') or phone.startswith('9'):
        return '0' + phone
    
    return None

def validate_order_data(data):
    """Validate order data."""
    errors = []
    
    # Required fields
    required_fields = ['customer_name', 'customer_phone', 'customer_address', 'customer_state', 'payment_method']
    for field in required_fields:
        if not data.get(field):
            errors.append(f"{field.replace('_', ' ').title()} is required")
    
    # Validate email if provided
    if data.get('customer_email'):
        if not validate_email(data['customer_email']):
            errors.append('Invalid email format')
    
    # Validate phone
    phone = validate_phone(data.get('customer_phone', ''))
    if not phone:
        errors.append('Invalid Nigerian phone number')
    else:
        data['customer_phone'] = phone
    
    # Validate payment method
    if data.get('payment_method') not in ['online', 'delivery']:
        errors.append('Invalid payment method')
    
    return {
        'valid': len(errors) == 0,
        'errors': errors,
        'data': data
    }

def send_whatsapp_notification(order_details):
    """Send order notification to admin via WhatsApp."""
    try:
        # Format message
        message_lines = [
            "🛍️ *NEW ORDER - CAPTAINS SIGNATURE*",
            "",
            f"📦 *Order Number:* {order_details['order_number']}",
            f"👤 *Customer:* {order_details['customer_name']}",
            f"📞 *Phone:* {order_details['customer_phone']}",
            f"📍 *Address:* {order_details['customer_address']}, {order_details['customer_state']}",
            "",
            "📋 *Order Items:*"
        ]
        
        for item in order_details['items']:
            message_lines.append(f"   • {item['product_name']} x{item['quantity']} - ₦{item['product_price'] * item['quantity']:,.2f}")
        
        message_lines.extend([
            "",
            f"💰 *Subtotal:* ₦{order_details['subtotal']:,.2f}",
            f"🚚 *Delivery Fee:* ₦{order_details['delivery_fee']:,.2f}",
            f"💵 *Total:* ₦{order_details['total_amount']:,.2f}",
            f"💳 *Payment Method:* {'Pay Before Delivery (Online)' if order_details['payment_method'] == 'online' else 'Pay on Delivery'}",
            "",
            f"⏰ *Order Time:* {order_details.get('order_time', 'Now')}"
        ])
        
        message = '\n'.join(message_lines)
        
        # Create WhatsApp URL
        whatsapp_url = f"{WHATSAPP_API_URL}?phone={ADMIN_WHATSAPP_NUMBER}&text={quote(message)}"
        
        # Log the URL (in production, you might want to actually send it)
        logger.info(f"WhatsApp notification URL: {whatsapp_url}")
        
        # In a real implementation, you might use Twilio WhatsApp API or similar
        # For now, we'll just log it and return the URL
        
        return {
            'success': True,
            'whatsapp_url': whatsapp_url,
            'message': 'WhatsApp notification prepared'
        }
        
    except Exception as e:
        logger.error(f"Error creating WhatsApp notification: {e}")
        return {
            'success': False,
            'error': str(e)
        }

def format_currency(amount):
    """Format amount as Nigerian Naira."""
    return f"₦{amount:,.2f}"

def sanitize_input(text):
    """Sanitize user input to prevent XSS."""
    if not text:
        return ''
    
    # Remove script tags and dangerous attributes
    text = re.sub(r'<script.*?>.*?</script>', '', text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r'on\w+=".*?"', '', text)
    text = re.sub(r'on\w+=\'.*?\'', '', text)
    text = re.sub(r'on\w+=.*?(?=\s|>)', '', text)
    
    # Escape HTML special characters
    text = (text.replace('&', '&amp;')
                .replace('<', '&lt;')
                .replace('>', '&gt;')
                .replace('"', '&quot;')
                .replace("'", '&#39;'))
    
    return text

def generate_order_summary(items):
    """Generate order summary text."""
    if not items:
        return "No items in order"
    
    summary = []
    for item in items:
        line = f"{item.get('product_name', 'Unknown')}"
        if item.get('size'):
            line += f" (Size: {item['size']})"
        if item.get('color'):
            line += f" (Color: {item['color']})"
        line += f" x{item.get('quantity', 1)}"
        summary.append(line)
    
    return ', '.join(summary)