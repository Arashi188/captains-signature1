import sqlite3
import json
from datetime import datetime
from config import DATABASE_PATH
import logging

logger = logging.getLogger(__name__)

class Database:
    """Database connection handler."""
    
    @staticmethod
    def get_connection():
        """Get database connection with row factory."""
        conn = sqlite3.connect(DATABASE_PATH)
        conn.row_factory = sqlite3.Row
        return conn

class Product:
    """Product model."""
    
    @staticmethod
    def get_all(limit=None, category=None, featured=False):
        """Get all products with optional filters."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            query = "SELECT * FROM products WHERE is_active = 1"
            params = []
            
            if category:
                query += " AND category = ?"
                params.append(category)
            
            if featured:
                query += " AND is_featured = 1"
            
            query += " ORDER BY created_at DESC"
            
            if limit:
                query += " LIMIT ?"
                params.append(limit)
            
            cursor.execute(query, params)
            return [dict(row) for row in cursor.fetchall()]
    
    @staticmethod
    def get_by_id(product_id):
        """Get product by ID."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM products WHERE id = ? AND is_active = 1", (product_id,))
            row = cursor.fetchone()
            return dict(row) if row else None
    
    @staticmethod
    def create(data):
        """Create new product."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            query = """
                INSERT INTO products (name, description, category, subcategory, price, discount_price, 
                stock_quantity, size, color, material, image_url, thumbnail_url, is_featured)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            params = (
                data['name'], data['description'], data['category'], data.get('subcategory'),
                data['price'], data.get('discount_price'), data.get('stock_quantity', 0),
                data.get('size'), data.get('color'), data.get('material'),
                data.get('image_url'), data.get('thumbnail_url'), data.get('is_featured', 0)
            )
            cursor.execute(query, params)
            conn.commit()
            return cursor.lastrowid
    
    @staticmethod
    def update(product_id, data):
        """Update product."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            fields = []
            params = []
            
            for key, value in data.items():
                if key != 'id':
                    fields.append(f"{key} = ?")
                    params.append(value)
            
            params.append(product_id)
            query = f"UPDATE products SET {', '.join(fields)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
            cursor.execute(query, params)
            conn.commit()
            return cursor.rowcount > 0
    
    @staticmethod
    def delete(product_id):
        """Soft delete product."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (product_id,))
            conn.commit()
            return cursor.rowcount > 0

class Order:
    """Order model."""
    
    @staticmethod
    def generate_order_number():
        """Generate unique order number."""
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        import random
        random_str = ''.join(random.choices('ABCDEFGHIJKLMNOPQRSTUVWXYZ', k=4))
        return f'CS{timestamp}{random_str}'
    
    @staticmethod
    def create(order_data, items):
        """Create new order with items."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            
            # Create order
            order_number = Order.generate_order_number()
            query = """
                INSERT INTO orders (order_number, customer_name, customer_email, customer_phone,
                customer_address, customer_state, customer_city, customer_notes, subtotal,
                delivery_fee, total_amount, payment_method, payment_status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            params = (
                order_number,
                order_data['customer_name'],
                order_data.get('customer_email'),
                order_data['customer_phone'],
                order_data['customer_address'],
                order_data['customer_state'],
                order_data.get('customer_city'),
                order_data.get('customer_notes'),
                order_data['subtotal'],
                order_data['delivery_fee'],
                order_data['total_amount'],
                order_data['payment_method'],
                'pending' if order_data['payment_method'] == 'online' else 'pending_delivery'
            )
            
            cursor.execute(query, params)
            order_id = cursor.lastrowid
            
            # Create order items
            for item in items:
                item_query = """
                    INSERT INTO order_items (order_id, product_id, product_name, product_price,
                    quantity, total_price, size, color)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """
                item_params = (
                    order_id,
                    item['product_id'],
                    item['product_name'],
                    item['product_price'],
                    item['quantity'],
                    item['total_price'],
                    item.get('size'),
                    item.get('color')
                )
                cursor.execute(item_query, item_params)
                
                # Update product stock
                cursor.execute("UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?",
                             (item['quantity'], item['product_id']))
            
            conn.commit()
            return order_number
    
    @staticmethod
    def get_all(limit=100):
        """Get all orders."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT o.*, COUNT(oi.id) as item_count 
                FROM orders o
                LEFT JOIN order_items oi ON o.id = oi.order_id
                GROUP BY o.id
                ORDER BY o.created_at DESC
                LIMIT ?
            """, (limit,))
            return [dict(row) for row in cursor.fetchall()]
    
    @staticmethod
    def get_by_number(order_number):
        """Get order by order number."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM orders WHERE order_number = ?", (order_number,))
            row = cursor.fetchone()
            return dict(row) if row else None
    
    @staticmethod
    def get_items(order_id):
        """Get order items."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM order_items WHERE order_id = ?", (order_id,))
            return [dict(row) for row in cursor.fetchall()]

class Cart:
    """Shopping cart model."""
    
    @staticmethod
    def save_session(session_id, items):
        """Save cart session."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            items_json = json.dumps(items)
            
            cursor.execute("""
                INSERT OR REPLACE INTO cart_sessions (session_id, items, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            """, (session_id, items_json))
            conn.commit()
    
    @staticmethod
    def get_session(session_id):
        """Get cart session."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT items FROM cart_sessions WHERE session_id = ?", (session_id,))
            row = cursor.fetchone()
            return json.loads(row['items']) if row else []
    
    @staticmethod
    def clear_session(session_id):
        """Clear cart session."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM cart_sessions WHERE session_id = ?", (session_id,))
            conn.commit()

class DeliveryFee:
    """Delivery fee model."""
    
    @staticmethod
    def get_all():
        """Get all delivery fees."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM delivery_fees WHERE is_active = 1 ORDER BY state_name")
            return [dict(row) for row in cursor.fetchall()]
    
    @staticmethod
    def get_by_state(state):
        """Get delivery fee by state."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT delivery_fee FROM delivery_fees WHERE state_name = ? AND is_active = 1", (state,))
            row = cursor.fetchone()
            return row['delivery_fee'] if row else 2000  # Default
    
    @staticmethod
    def update(state, fee):
        """Update delivery fee for state."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT OR REPLACE INTO delivery_fees (state_name, delivery_fee, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            """, (state, fee))
            conn.commit()
            return cursor.rowcount > 0

class AdminLog:
    """Admin activity log model."""
    
    @staticmethod
    def log_action(username, action, details=None, ip_address=None):
        """Log admin action."""
        with Database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO admin_logs (admin_username, action, details, ip_address)
                VALUES (?, ?, ?, ?)
            """, (username, action, details, ip_address))
            conn.commit()