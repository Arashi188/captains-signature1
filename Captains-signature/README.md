# Captains-Signature E-commerce Website

A modern, professional e-commerce platform for men's fashion.

## Features
- Modern, responsive design
- Product catalog (Clothing, Shoes, Accessories)
- Shopping cart functionality
- Guest checkout system
- Nigerian state-based delivery fees
- Paystack payment integration
- WhatsApp order notifications
- Admin dashboard for product/order management

## Setup Instructions

### 1. Prerequisites
- Python 3.9 or higher
- pip (Python package manager)

### 2. Installation

```bash
# Clone or extract the project
cd captains-signature

# Create virtual environment (optional but recommended)
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Initialize the database
python database/init_db.py

# Run the application
python app.py"# Captains-signature" 
