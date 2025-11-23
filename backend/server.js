const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Database setup
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Initialize database
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    token VARCHAR(255),
    cart_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cart_id) REFERENCES carts(id)
  )`);

  // Items table
  db.run(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'available',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Carts table
  db.run(`CREATE TABLE IF NOT EXISTS carts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name VARCHAR(255) DEFAULT 'My Cart',
    status VARCHAR(50) DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Cart items junction table
  db.run(`CREATE TABLE IF NOT EXISTS cart_items (
    cart_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    PRIMARY KEY (cart_id, item_id),
    FOREIGN KEY (cart_id) REFERENCES carts(id),
    FOREIGN KEY (item_id) REFERENCES items(id)
  )`);

  // Orders table
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cart_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cart_id) REFERENCES carts(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Insert sample items if they don't exist
  db.get("SELECT COUNT(*) as count FROM items", (err, row) => {
    if (row.count === 0) {
      const sampleItems = [
        ['Laptop', 'available'],
        ['Mouse', 'available'],
        ['Keyboard', 'available'],
        ['Monitor', 'available'],
        ['Headphones', 'available']
      ];
      const stmt = db.prepare("INSERT INTO items (name, status) VALUES (?, ?)");
      sampleItems.forEach(item => stmt.run(item));
      stmt.finalize();
    }
  });
});

// Helper function to generate token
function generateToken() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// Middleware to verify token
function verifyToken(req, res, next) {
  const token = req.headers.authorization || req.headers['x-token'];
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }
  
  db.get("SELECT * FROM users WHERE token = ?", [token], (err, user) => {
    if (err || !user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

// USER ENDPOINTS

// POST /users - Create new user
app.post('/users', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run(
      "INSERT INTO users (username, password) VALUES (?, ?)",
      [username, hashedPassword],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Username already exists' });
          }
          return res.status(500).json({ error: err.message });
        }
        
        res.status(201).json({
          id: this.lastID,
          username: username,
          message: 'User created successfully'
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /users - List all users
app.get('/users', (req, res) => {
  db.all("SELECT id, username, created_at FROM users", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// POST /users/login - Login user
app.post('/users/login', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  db.get("SELECT * FROM users WHERE username = ?", [username], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid username/password' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid username/password' });
    }

    // Generate new token (single device login)
    const token = generateToken();
    
    db.run("UPDATE users SET token = ? WHERE id = ?", [token, user.id], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        token: token,
        user: {
          id: user.id,
          username: user.username
        }
      });
    });
  });
});

// ITEM ENDPOINTS

// POST /items - Create item
app.post('/items', (req, res) => {
  const { name, status } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Item name required' });
  }

  db.run(
    "INSERT INTO items (name, status) VALUES (?, ?)",
    [name, status || 'available'],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        id: this.lastID,
        name: name,
        status: status || 'available'
      });
    }
  );
});

// GET /items - List all items
app.get('/items', (req, res) => {
  db.all("SELECT * FROM items", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// CART ENDPOINTS

// POST /carts - Create/add items to cart
app.post('/carts', verifyToken, (req, res) => {
  const { item_id } = req.body;
  const userId = req.user.id;

  if (!item_id) {
    return res.status(400).json({ error: 'item_id required' });
  }

  // Check if user has a cart
  db.get("SELECT * FROM carts WHERE user_id = ? AND status = 'active'", [userId], (err, cart) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    let cartId;
    
    if (!cart) {
      // Create new cart
      db.run(
        "INSERT INTO carts (user_id, name, status) VALUES (?, ?, ?)",
        [userId, 'My Cart', 'active'],
        function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          cartId = this.lastID;
          
          // Update user's cart_id
          db.run("UPDATE users SET cart_id = ? WHERE id = ?", [cartId, userId], (err) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            addItemToCart(cartId, item_id, res);
          });
        }
      );
    } else {
      cartId = cart.id;
      addItemToCart(cartId, item_id, res);
    }
  });
});

function addItemToCart(cartId, itemId, res) {
  // Check if item already in cart
  db.get("SELECT * FROM cart_items WHERE cart_id = ? AND item_id = ?", [cartId, itemId], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (existing) {
      return res.status(400).json({ error: 'Item already in cart' });
    }

    // Add item to cart
    db.run(
      "INSERT INTO cart_items (cart_id, item_id) VALUES (?, ?)",
      [cartId, itemId],
      function(err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        res.status(201).json({
          message: 'Item added to cart',
          cart_id: cartId,
          item_id: itemId
        });
      }
    );
  });
}

// GET /carts - List all carts
app.get('/carts', verifyToken, (req, res) => {
  const userId = req.user.id;
  
  db.all(
    `SELECT c.*, 
     GROUP_CONCAT(ci.item_id) as item_ids
     FROM carts c
     LEFT JOIN cart_items ci ON c.id = ci.cart_id
     WHERE c.user_id = ?
     GROUP BY c.id`,
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

// ORDER ENDPOINTS

// POST /orders - Convert cart to order
app.post('/orders', verifyToken, (req, res) => {
  const { cart_id } = req.body;
  const userId = req.user.id;

  if (!cart_id) {
    return res.status(400).json({ error: 'cart_id required' });
  }

  // Verify cart belongs to user
  db.get("SELECT * FROM carts WHERE id = ? AND user_id = ?", [cart_id, userId], (err, cart) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found' });
    }

    // Check if cart has items
    db.get("SELECT COUNT(*) as count FROM cart_items WHERE cart_id = ?", [cart_id], (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (row.count === 0) {
        return res.status(400).json({ error: 'Cart is empty' });
      }

      // Create order
      db.run(
        "INSERT INTO orders (cart_id, user_id) VALUES (?, ?)",
        [cart_id, userId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          const orderId = this.lastID;
          
          // Update cart status
          db.run("UPDATE carts SET status = 'ordered' WHERE id = ?", [cart_id], (err) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            
            // Clear user's cart_id
            db.run("UPDATE users SET cart_id = NULL WHERE id = ?", [userId], (err) => {
              if (err) {
                return res.status(500).json({ error: err.message });
              }
              
              res.status(201).json({
                id: orderId,
                cart_id: cart_id,
                user_id: userId,
                message: 'Order created successfully'
              });
            });
          });
        }
      );
    });
  });
});

// GET /orders - List all orders with items
app.get('/orders', verifyToken, (req, res) => {
  const userId = req.user.id;
  
  db.all(
    `SELECT o.id, o.cart_id, o.user_id, o.created_at,
     GROUP_CONCAT(i.name) as item_names,
     GROUP_CONCAT(i.id) as item_ids
     FROM orders o
     JOIN carts c ON o.cart_id = c.id
     LEFT JOIN cart_items ci ON c.id = ci.cart_id
     LEFT JOIN items i ON ci.item_id = i.id
     WHERE o.user_id = ?
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Format the response to include items as an array
      const formattedOrders = rows.map(order => ({
        id: order.id,
        cart_id: order.cart_id,
        user_id: order.user_id,
        created_at: order.created_at,
        items: order.item_names ? order.item_names.split(',') : [],
        item_ids: order.item_ids ? order.item_ids.split(',').map(id => parseInt(id)) : []
      }));
      
      res.json(formattedOrders);
    }
  );
});

// Get cart items for a user
app.get('/carts/items', verifyToken, (req, res) => {
  const userId = req.user.id;
  
  db.all(
    `SELECT ci.cart_id, ci.item_id, i.name as item_name
     FROM cart_items ci
     JOIN carts c ON ci.cart_id = c.id
     JOIN items i ON ci.item_id = i.id
     WHERE c.user_id = ? AND c.status = 'active'`,
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

