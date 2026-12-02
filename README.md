# Multi-Vendor E-Commerce Marketplace Dashboard

A full-stack multi-vendor e-commerce marketplace dashboard that allows administrators to manage sellers and sellers to manage their products and orders.

## Features

### Admin
- Secure admin login
- Admin dashboard with revenue and order statistics
- View and manage sellers
- Activate, suspend, and manage seller accounts
- View seller products and order details

### Seller
- Secure seller login
- Seller dashboard
- Add and manage products
- View product inventory
- View customer orders
- Update order fulfillment status:
  - Pending
  - Processing
  - Shipped
  - Delivered
  - Cancelled

### Security
- JWT-based authentication
- Password hashing with bcrypt
- Role-based access control
- Seller-specific data access

## Technologies Used

- Frontend: React.js, Vite, Tailwind CSS
- Backend: Node.js, Express.js
- Database: PostgreSQL
- Database Hosting: Supabase
- Authentication: JWT and bcrypt

## Project Structure

```text
multi-vendor-marketplace/
├── client/
│   └── src/
├── server/
│   ├── src/
│   ├── test/
│   ├── schema.sql
│   └── package.json
├── README.md
└── .gitignore
```

## Setup Instructions

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd multi-vendor-marketplace
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

### 3. Configure environment variables

Create a `.env` file inside the `server` folder.

Add your own configuration:

```env
DATABASE_URL=YOUR_SUPABASE_DATABASE_URL
JWT_SECRET=YOUR_RANDOM_SECRET
PORT=5000
CLIENT_URL=http://localhost:5173
ADMIN_NAME=Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=YOUR_ADMIN_PASSWORD
```

### 4. Initialize the database

Configure your Supabase PostgreSQL database.

Run the seed command only on a fresh database because the current seed script drops and recreates the project tables.

```bash
npm run seed
```

This also creates sample seller accounts.

Sample seller login:

- Email: ananya@stylesutra.test
- Password: Seller@123

### 5. Start the backend

From the `server` folder:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

### 6. Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

### 7. Start the frontend

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

## Project Highlights

This project demonstrates full-stack development, REST API integration, database management, authentication, role-based authorization, and seller-specific order fulfillment.

## Author

S Sudheer

B.Tech Computer Science and Engineering

Annamacharya Institute of Technology and Sciences, Tirupati
