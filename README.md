# E-Commerce Web Service

Just a simple e-commerce app I built. Has a backend API (Node/Express) and a React frontend.

## Project Structure

```
.
 backend/          # Node.js/Express API
 frontend/         # React application
 README.md
```

## Features

- User signup/login (basic auth with tokens)
- Browse products/items
- Shopping cart - add items, view what's in there
- Create orders from your cart
- View your order history

## What You Need

- Node.js (I used v14, but newer versions should work fine)
- npm (or yarn if you prefer)

## Getting Started

### Backend

1. Go into the backend folder:
```bash
cd backend
```

2. Install stuff:
```bash
npm install
```

3. Fire it up:
```bash
npm start
```

Server runs on `http://localhost:3001`

The SQLite database gets created automatically when you first run it. I've set it up to add some sample items so you can test things out right away.

### Frontend

1. Open another terminal (keep the backend running) and go to frontend:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start it:
```bash
npm start
```

Should open in your browser at `http://localhost:3000`

## API Endpoints

### Users
- `POST /users` - Sign up a new user
- `GET /users` - Get all users (probably not needed in production but useful for testing)
- `POST /users/login` - Login, returns a token

### Items
- `POST /items` - Create an item (admin stuff)
- `GET /items` - Get all items

### Carts
- `POST /carts` - Add item to cart (need token)
- `GET /carts` - Get all carts for the logged in user (need token)
- `GET /carts/items` - Get the actual items in your cart (need token)

### Orders
- `POST /orders` - Checkout - creates order from your cart (need token)
- `GET /orders` - Get all your orders (need token)

**Important:** For cart and order endpoints, you need to send the token in the header. You can use either:
```
Authorization: <token>
```
or
```
x-token: <token>
```
Both work, I added support for both just in case.

## Database

SQLite database with these tables:

- **users**: id, username, password, token, cart_id, created_at
- **items**: id, name, status, created_at
- **carts**: id, user_id, name, status, created_at
- **cart_items**: cart_id, item_id (junction table)
- **orders**: id, cart_id, user_id, created_at

Pretty straightforward setup. Each user can only have one active cart at a time.

## How It Works

1. Sign up or login to get a token
2. Browse items on the List Items page
3. Click items to add them to your cart
4. Check your cart by clicking the Cart button
5. Hit Checkout to turn your cart into an order
6. View all your past orders in Order History

## Testing

I included a Postman collection (`postman_collection.json`) you can import to test the API. Makes it way easier than using curl or whatever.

When testing endpoints that need auth, just add the token in the Headers:
- Key: `Authorization` or `x-token` (either works)
- Value: your token from login

## Random Notes

- SQLite database is created automatically, no setup needed
- Sample items are seeded on first run
- One active cart per user (makes things simpler)
- Token required for cart/order stuff obviously
- Backend runs on port 3001, frontend on 3000
