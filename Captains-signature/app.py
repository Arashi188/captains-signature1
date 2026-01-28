from flask import Flask, render_template, send_from_directory, jsonify
from flask_cors import CORS
import os
from config import BASE_DIR, UPLOAD_FOLDER, ALLOWED_EXTENSIONS, DEBUG, PORT, CORS_ORIGINS
from backend.routes import api_bp
from backend.admin_routes import admin_bp
import logging

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# Create Flask app
app = Flask(__name__, 
            template_folder=os.path.join(BASE_DIR, 'frontend', 'templates'),
            static_folder=os.path.join(BASE_DIR, 'frontend'))
app.config.from_pyfile('config.py')

# Enable CORS
CORS(app, origins=CORS_ORIGINS, supports_credentials=True)

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Register blueprints
app.register_blueprint(api_bp)
app.register_blueprint(admin_bp, url_prefix='/admin')

# Serve static files
@app.route('/css/<path:filename>')
def serve_css(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'frontend', 'css'), filename)

@app.route('/js/<path:filename>')
def serve_js(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'frontend', 'js'), filename)

@app.route('/images/<path:filename>')
def serve_images(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'frontend', 'images'), filename)

@app.route('/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# Main routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/products')
def products():
    return render_template('products.html')

@app.route('/product/<int:product_id>')
def product_detail(product_id):
    return render_template('product-detail.html', product_id=product_id)

@app.route('/cart')
def cart():
    return render_template('cart.html')

@app.route('/checkout')
def checkout():
    return render_template('checkout.html')

@app.route('/order-confirmation')
def order_confirmation():
    return render_template('order-confirmation.html')

# Error handlers
@app.errorhandler(404)
def not_found_error(error):
    return render_template('errors/404.html'), 404

@app.errorhandler(500)
def internal_error(error):
    return render_template('errors/500.html'), 500

@app.route('/api/health')
def health_check():
    return jsonify({'status': 'healthy', 'service': 'captains-signature'})

if __name__ == '__main__':
    logger.info(f"Starting Captains-Signature e-commerce on port {PORT}")
    app.run(host='0.0.0.0', port=PORT, debug=DEBUG)