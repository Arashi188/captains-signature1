import requests
import logging
from config import PAYSTACK_PUBLIC_KEY, PAYSTACK_SECRET_KEY, PAYSTACK_BASE_URL

logger = logging.getLogger(__name__)

class PaymentHandler:
    """Handle Paystack payment integration."""
    
    def __init__(self):
        self.public_key = PAYSTACK_PUBLIC_KEY
        self.secret_key = PAYSTACK_SECRET_KEY
        self.base_url = PAYSTACK_BASE_URL
        self.headers = {
            'Authorization': f'Bearer {self.secret_key}',
            'Content-Type': 'application/json'
        }
    
    def initialize_payment(self, email, amount, order_number, metadata=None):
        """Initialize Paystack payment."""
        try:
            url = f"{self.base_url}/transaction/initialize"
            
            payload = {
                'email': email,
                'amount': int(amount),  # Amount in kobo
                'reference': f'CAPTAINS_{order_number}',
                'callback_url': f'http://localhost:5000/order-confirmation?order={order_number}',
                'metadata': metadata or {}
            }
            
            response = requests.post(url, json=payload, headers=self.headers)
            response_data = response.json()
            
            if response_data.get('status'):
                return {
                    'authorization_url': response_data['data']['authorization_url'],
                    'reference': response_data['data']['reference'],
                    'access_code': response_data['data']['access_code']
                }
            
            logger.error(f"Paystack initialization failed: {response_data}")
            return None
            
        except Exception as e:
            logger.error(f"Error initializing payment: {e}")
            return None
    
    def verify_payment(self, reference):
        """Verify Paystack payment."""
        try:
            url = f"{self.base_url}/transaction/verify/{reference}"
            
            response = requests.get(url, headers=self.headers)
            response_data = response.json()
            
            if response_data.get('status') and response_data['data']['status'] == 'success':
                return {
                    'success': True,
                    'data': response_data['data'],
                    'message': 'Payment verified successfully'
                }
            
            return {
                'success': False,
                'data': response_data.get('data'),
                'message': response_data.get('message', 'Payment verification failed')
            }
            
        except Exception as e:
            logger.error(f"Error verifying payment: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def create_customer(self, email, first_name=None, last_name=None, phone=None):
        """Create Paystack customer."""
        try:
            url = f"{self.base_url}/customer"
            
            payload = {
                'email': email,
                'first_name': first_name or '',
                'last_name': last_name or '',
                'phone': phone or ''
            }
            
            response = requests.post(url, json=payload, headers=self.headers)
            response_data = response.json()
            
            if response_data.get('status'):
                return {
                    'success': True,
                    'customer_code': response_data['data']['customer_code'],
                    'id': response_data['data']['id']
                }
            
            return {
                'success': False,
                'message': response_data.get('message', 'Failed to create customer')
            }
            
        except Exception as e:
            logger.error(f"Error creating customer: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def charge_authorization(self, email, amount, authorization_code):
        """Charge authorization code."""
        try:
            url = f"{self.base_url}/transaction/charge_authorization"
            
            payload = {
                'email': email,
                'amount': int(amount),
                'authorization_code': authorization_code
            }
            
            response = requests.post(url, json=payload, headers=self.headers)
            return response.json()
            
        except Exception as e:
            logger.error(f"Error charging authorization: {e}")
            return None