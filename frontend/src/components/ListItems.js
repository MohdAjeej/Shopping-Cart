import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './ListItems.css';

const API_BASE_URL = 'http://localhost:3001';

function ListItems({ token, user, onLogout }) {
  const [items, setItems] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchItems();
    fetchCartItems();
  }, []); // empty deps - only run once on mount

  const fetchItems = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/items`);
      setItems(response.data);
    } catch (error) {
      console.error('Error fetching items:', error);
      window.alert('Failed to load items'); // TODO: maybe use a toast library instead?
    } finally {
      setLoading(false);
    }
  };

  const fetchCartItems = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/carts/items`, {
        headers: {
          'Authorization': token,
          'x-token': token // sending both just in case
        }
      });
      setCartItems(response.data);
    } catch (error) {
      console.error('Error fetching cart items:', error);
      // not showing alert here since it's called on mount, don't want to spam
    }
  };

  const handleAddToCart = async (itemId) => {
    try {
      await axios.post(
        `${API_BASE_URL}/carts`,
        { item_id: itemId },
        {
          headers: {
            'Authorization': token,
            'x-token': token
          }
        }
      );
      await fetchCartItems(); // refresh the cart
      window.alert('Item added to cart!');
    } catch (error) {
      if (error.response) {
        window.alert(error.response.data.error || 'Failed to add item to cart');
      } else {
        window.alert('Network error');
      }
    }
  };

  const handleViewCart = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/carts/items`, {
        headers: {
          'Authorization': token,
          'x-token': token
        }
      });
      
      await fetchCartItems(); // update state
      
      if (response.data.length === 0) {
        window.alert('Your cart is empty');
      } else {
        const cartInfo = response.data.map(item => 
          `${item.item_name} (Item ID: ${item.item_id})`
        ).join('\n');
        window.alert('Items in your cart:\n\n' + cartInfo);
      }
    } catch (error) {
      window.alert('Failed to load cart items');
    }
  };

  const handleViewOrderHistory = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/orders`, {
        headers: {
          'Authorization': token,
          'x-token': token
        }
      });
      
      if (response.data.length === 0) {
        window.alert('No orders found');
      } else {
        // building a nice formatted string for the alert
        let orderInfo = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
        orderInfo += '    YOUR ORDER HISTORY\n';
        orderInfo += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n';
        
        response.data.forEach((order, index) => {
          const orderDate = new Date(order.created_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
          
          orderInfo += `📦 Order #${order.id}\n`;
          orderInfo += `📅 Date: ${orderDate}\n`;
          
          if (order.items && order.items.length > 0) {
            orderInfo += `🛍️ Items (${order.items.length}):\n`;
            order.items.forEach((item, itemIndex) => {
              orderInfo += `   ${itemIndex + 1}. ${item}\n`;
            });
          } else {
            orderInfo += `🛍️ Items: No items found\n`;
          }
          
          if (index < response.data.length - 1) {
            orderInfo += '\n─────────────────────────────\n\n';
          }
        });
        
        window.alert(orderInfo);
      }
    } catch (error) {
      window.alert('Failed to load order history');
    }
  };

  const handleCheckout = async () => {
    try {
      // get the active cart first
      const cartResponse = await axios.get(`${API_BASE_URL}/carts`, {
        headers: {
          'Authorization': token,
          'x-token': token
        }
      });

      const activeCart = cartResponse.data.find(cart => cart.status === 'active');
      
      if (!activeCart) {
        window.alert('No active cart found');
        return;
      }

      // need to get cart items before creating the order
      const cartItemsResponse = await axios.get(`${API_BASE_URL}/carts/items`, {
        headers: {
          'Authorization': token,
          'x-token': token
        }
      });

      if (!cartItemsResponse.data || cartItemsResponse.data.length === 0) {
        window.alert('Your cart is empty. Please add items before checkout.');
        return;
      }

      const orderedItems = cartItemsResponse.data.map(item => item.item_name);

      // create the order
      const orderResponse = await axios.post(
        `${API_BASE_URL}/orders`,
        { cart_id: activeCart.id },
        {
          headers: {
            'Authorization': token,
            'x-token': token
          }
        }
      );
      
      setCartItems([]); // clear cart after successful order
      
      // format the success message
      const orderDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      let successMessage = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
      successMessage += '    ✅ ORDER SUCCESSFUL!\n';
      successMessage += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n';
      successMessage += `📦 Order #${orderResponse.data.id}\n`;
      successMessage += `📅 Date: ${orderDate}\n\n`;
      successMessage += `🛍️ Items Ordered (${orderedItems.length}):\n`;
      orderedItems.forEach((item, index) => {
        successMessage += `   ${index + 1}. ${item}\n`;
      });
      successMessage += '\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
      successMessage += 'Thank you for your purchase!';

      window.alert(successMessage);
    } catch (error) {
      if (error.response) {
        window.alert(error.response.data.error || 'Failed to create order');
      } else {
        window.alert('Network error');
      }
    }
  };

  if (loading) {
    return <div className="loading">Loading items...</div>;
  }

  // simple icon mapping - could expand this later
  const getItemIcon = (itemName) => {
    const icons = {
      'Laptop': '💻',
      'Mouse': '🖱️',
      'Keyboard': '⌨️',
      'Monitor': '🖥️',
      'Headphones': '🎧'
    };
    return icons[itemName] || '📦'; // default icon
  };

  return (
    <div className="list-items-container">
      <div className="header">
        <div className="header-content">
          <div className="welcome-section">
            <h1>Welcome back, <span className="username">{user.username}</span>!</h1>
            <p className="subtitle">Discover amazing products and start shopping</p>
          </div>
          <div className="header-buttons">
            <button onClick={handleViewCart} className="btn-cart">
              <span className="btn-icon">🛒</span>
              <span>Cart</span>
              {cartItems.length > 0 && (
                <span className="cart-badge">{cartItems.length}</span>
              )}
            </button>
            <button onClick={handleViewOrderHistory} className="btn-orders">
              <span className="btn-icon">📋</span>
              <span>Orders</span>
            </button>
            <button onClick={handleCheckout} className="btn-checkout">
              <span className="btn-icon">💳</span>
              <span>Checkout</span>
            </button>
            <button onClick={onLogout} className="btn-logout">
              <span className="btn-icon">🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      <div className="items-section">
        <div className="section-header">
          <h2>🛍️ Available Products</h2>
          <p className="section-subtitle">Click on any product to add it to your cart</p>
        </div>
        <div className="items-grid">
          {items.map(item => {
            const isInCart = cartItems.some(cartItem => cartItem.item_id === item.id);
            return (
              <div 
                key={item.id} 
                className={`item-card ${isInCart ? 'in-cart' : ''}`} 
                onClick={() => handleAddToCart(item.id)}
              >
                {isInCart && (
                  <div className="cart-indicator">
                    <span className="cart-checkmark">✓</span>
                    <span className="cart-label">In Cart</span>
                  </div>
                )}
                <div className="item-icon">{getItemIcon(item.name)}</div>
                <div className="item-content">
                  <div className="item-name">{item.name}</div>
                  <div className="item-status-badge">
                    <span className={`status-dot ${item.status === 'available' ? 'available' : ''}`}></span>
                    {item.status}
                  </div>
                </div>
                <div className={`item-action ${isInCart ? 'in-cart-action' : ''}`}>
                  <span className="add-to-cart-text">
                    {isInCart ? 'Already in Cart' : 'Add to Cart'}
                  </span>
                  <span className="add-icon">{isInCart ? '✓' : '+'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ListItems;
