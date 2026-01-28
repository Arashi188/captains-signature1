-- Products Table
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    subcategory TEXT,
    price DECIMAL(10, 2) NOT NULL,
    discount_price DECIMAL(10, 2),
    stock_quantity INTEGER DEFAULT 0,
    size TEXT,
    color TEXT,
    material TEXT,
    image_url TEXT,
    thumbnail_url TEXT,
    is_featured BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    customer_state TEXT NOT NULL,
    customer_city TEXT,
    customer_notes TEXT,
    subtotal DECIMAL(10, 2) NOT NULL,
    delivery_fee DECIMAL(10, 2) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_method TEXT NOT NULL,
    payment_status TEXT DEFAULT 'pending',
    payment_reference TEXT,
    order_status TEXT DEFAULT 'pending',
    delivery_status TEXT DEFAULT 'pending',
    is_paid BOOLEAN DEFAULT 0,
    whatsapp_sent BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    product_price DECIMAL(10, 2) NOT NULL,
    quantity INTEGER NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    size TEXT,
    color TEXT,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Cart Sessions Table
CREATE TABLE IF NOT EXISTS cart_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT UNIQUE NOT NULL,
    items TEXT, -- JSON string of cart items
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Delivery Fees Table
CREATE TABLE IF NOT EXISTS delivery_fees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state_name TEXT UNIQUE NOT NULL,
    delivery_fee DECIMAL(10, 2) NOT NULL,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Admin Logs Table
CREATE TABLE IF NOT EXISTS admin_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_username TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default delivery fees
INSERT OR REPLACE INTO delivery_fees (state_name, delivery_fee) VALUES
('Lagos', 1500),
('Abuja', 2000),
('Rivers', 2500),
('Kano', 3000),
('Oyo', 2000),
('Delta', 2500),
('Kaduna', 2500),
('Ogun', 1800),
('Ondo', 2200),
('Enugu', 2300),
('Plateau', 2800),
('Akwa Ibom', 2700),
('Cross River', 2700),
('Edo', 2400),
('Imo', 2500),
('Abia', 2400),
('Anambra', 2300),
('Bauchi', 3200),
('Benue', 2800),
('Borno', 3500),
('Bayelsa', 2600),
('Ebonyi', 2400),
('Ekiti', 2200),
('Gombe', 3100),
('Jigawa', 3300),
('Katsina', 3200),
('Kebbi', 3400),
('Kogi', 2600),
('Kwara', 2500),
('Nasarawa', 2700),
('Niger', 2900),
('Osun', 2100),
('Sokoto', 3600),
('Taraba', 3000),
('Yobe', 3400),
('Zamfara', 3500);

-- Insert sample products
INSERT OR REPLACE INTO products (name, description, category, subcategory, price, discount_price, stock_quantity, size, color, material, image_url, is_featured) VALUES
('Premium Cotton T-Shirt', '100% premium cotton t-shirt with crew neck and short sleeves. Perfect for casual wear.', 'Clothing', 'T-Shirts', 4500, 3999, 50, 'M,L,XL,XXL', 'Black,White,Navy', 'Cotton', '/uploads/products/tshirt1.jpg', 1),
('Designer Casual Shirt', 'Modern fit casual shirt with button-down collar. Ideal for semi-formal occasions.', 'Clothing', 'Shirts', 8500, 7499, 30, 'S,M,L,XL', 'Blue,White,Gray', 'Cotton Blend', '/uploads/products/shirt1.jpg', 1),
('Slim Fit Chinos', 'Stretch slim fit chino pants with modern cut. Comfortable for all-day wear.', 'Clothing', 'Pants', 12000, 10999, 25, '30,32,34,36', 'Beige,Khaki,Navy', 'Poly-Cotton', '/uploads/products/chinos1.jpg', 1),
('Leather Casual Shoes', 'Genuine leather casual shoes with cushioned insole. Perfect for everyday wear.', 'Shoes', 'Casual', 15000, 12999, 20, '40,41,42,43,44', 'Brown,Black', 'Genuine Leather', '/uploads/products/shoes1.jpg', 1),
('Designer Wristwatch', 'Elegant minimalist watch with leather strap. Water resistant up to 50m.', 'Accessories', 'Watches', 25000, 21999, 15, 'One Size', 'Silver,Gold,Rose Gold', 'Stainless Steel', '/uploads/products/watch1.jpg', 1),
('Premium Leather Belt', 'Genuine leather belt with stainless steel buckle. Adjustable for perfect fit.', 'Accessories', 'Belts', 6000, 5499, 40, 'M,L,XL', 'Brown,Black', 'Genuine Leather', '/uploads/products/belt1.jpg', 0),
('Hooded Sweatshirt', 'Warm and comfortable hooded sweatshirt with front pocket. Perfect for cooler weather.', 'Clothing', 'Sweatshirts', 9500, 8499, 35, 'M,L,XL,XXL', 'Gray,Navy,Black', 'Cotton Blend', '/uploads/products/hoodie1.jpg', 1),
('Running Sneakers', 'Lightweight running shoes with breathable mesh and cushioned sole.', 'Shoes', 'Sneakers', 13000, 11999, 30, '41,42,43,44,45', 'White,Black,Blue', 'Mesh & Synthetic', '/uploads/products/sneakers1.jpg', 1),
('Designer Sunglasses', 'UV protection sunglasses with polarized lenses. Stylish and functional.', 'Accessories', 'Sunglasses', 8000, 6999, 25, 'One Size', 'Black,Brown,Tortoise', 'Acetate', '/uploads/products/sunglasses1.jpg', 0),
('Formal Blazer', 'Modern fit formal blazer with notch lapel. Perfect for business and special occasions.', 'Clothing', 'Blazers', 35000, 29999, 15, '40,42,44,46', 'Navy,Black,Gray', 'Wool Blend', '/uploads/products/blazer1.jpg', 1);