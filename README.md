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

| Category | Technology |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Database Hosting | Supabase |
| Authentication | JWT, bcrypt |

## Project Structure

```text
Multi-Vendor-Marketplace/
├── client/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
│
├── server/
│   ├── src/
│   ├── test/
│   ├── schema.sql
│   ├── package.json
│   └── package-lock.json
│
├── screenshots/
├── README.md
└── .gitignore
```

## Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/sudheer2662005/Multi-Vendor-Marketplace.git

cd Multi-Vendor-Marketplace
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
```

### 3. Configure Environment Variables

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

Never commit your actual `.env` file or expose database credentials and secret keys.

### 4. Initialize the Database

Configure your Supabase PostgreSQL database.

Run the seed command only on a fresh database because the current seed script drops and recreates the project tables.

```bash
npm run seed
```

This also creates sample seller accounts.

**Sample Seller Login:**

- Email: `ananya@stylesutra.test`
- Password: `Seller@123`

### 5. Start the Backend

From the `server` folder:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

### 6. Install Frontend Dependencies

Open another terminal in the project root:

```bash
cd client
npm install
```

### 7. Start the Frontend

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

## Project Highlights

- Full-stack web application development
- REST API integration
- PostgreSQL database management using Supabase
- Secure authentication and authorization
- Role-based admin and seller dashboards
- Seller-specific product and order management
- Order fulfillment status tracking

## Screenshots

Project screenshots are available in the `screenshots/` directory.

## Author

**S Sudheer**

B.Tech – Computer Science and Engineering

Annamacharya Institute of Technology and Sciences, Tirupati

---

⭐ If you find this project interesting, consider giving the repository a star!
