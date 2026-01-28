import os
from datetime import timedelta

# Base directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Flask Configuration
SECRET_KEY = 'captains-signature-secret-key-2024'
DEBUG = True
PORT = 5000

# Database Configuration
DATABASE_PATH = os.path.join(BASE_DIR, 'database', 'captains_signature.db')
SQLALCHEMY_DATABASE_URI = f'sqlite:///{DATABASE_PATH}'
SQLALCHEMY_TRACK_MODIFICATIONS = False

# File Upload Configuration
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'uploads', 'products')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max file size

# Admin Configuration
ADMIN_USERNAME = 'admin'
ADMIN_PASSWORD_HASH = 'scrypt:32768:8:1$6hqHvqgB$d3c5c4f8e7d6c5b4a3b2c1d0e9f8a7b6c5d4e3f2g1h0i9j8k7l6m5n4o3p2q1r0'  # Admin123!

# Payment Configuration (Paystack)
PAYSTACK_PUBLIC_KEY = 'pk_test_YOUR_PUBLIC_KEY'
PAYSTACK_SECRET_KEY = 'sk_test_YOUR_SECRET_KEY'
PAYSTACK_BASE_URL = 'https://api.paystack.co'

# WhatsApp Configuration
ADMIN_WHATSAPP_NUMBER = '+2348123456789'  # Replace with actual admin number
WHATSAPP_API_URL = 'https://api.whatsapp.com/send'

# Delivery Configuration
DEFAULT_DELIVERY_FEE = 2000  # Default delivery fee in Naira
FREE_DELIVERY_THRESHOLD = 50000  # Free delivery for orders above ₦50,000

# Session Configuration
PERMANENT_SESSION_LIFETIME = timedelta(hours=24)
SESSION_COOKIE_SECURE = False  # Set to True in production with HTTPS
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'

# CORS Configuration
CORS_ORIGINS = ['http://localhost:5000']

# Nigerian States with Delivery Fees
NIGERIAN_STATES = {
    'Lagos': 1500,
    'Abuja': 2000,
    'Rivers': 2500,
    'Kano': 3000,
    'Oyo': 2000,
    'Delta': 2500,
    'Kaduna': 2500,
    'Ogun': 1800,
    'Ondo': 2200,
    'Enugu': 2300,
    'Plateau': 2800,
    'Akwa Ibom': 2700,
    'Cross River': 2700,
    'Edo': 2400,
    'Imo': 2500,
    'Abia': 2400,
    'Anambra': 2300,
    'Bauchi': 3200,
    'Benue': 2800,
    'Borno': 3500,
    'Bayelsa': 2600,
    'Ebonyi': 2400,
    'Ekiti': 2200,
    'Gombe': 3100,
    'Jigawa': 3300,
    'Katsina': 3200,
    'Kebbi': 3400,
    'Kogi': 2600,
    'Kwara': 2500,
    'Nasarawa': 2700,
    'Niger': 2900,
    'Osun': 2100,
    'Sokoto': 3600,
    'Taraba': 3000,
    'Yobe': 3400,
    'Zamfara': 3500
}