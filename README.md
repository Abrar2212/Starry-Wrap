# 🌟 Starry-Wrap

**Starry-Wrap** is a premium, high-performance, full-stack inventory and business management dashboard designed for modern e-commerce and retail operations. It provides a state-of-the-art admin interface to manage products, track stock, upload media, and handle authentication with lightning-fast, optimistic UI updates.

---

## 🚀 Features

- **Robust Authentication**: Secure JWT-based authentication with HTTP-only cookies, password hashing (bcrypt), and 6-digit OTP email verification via Brevo.
- **Lightning-Fast Media Management**: Concurrent, parallel image uploading to Cloudinary supporting up to 10 photos per product with 0ms optimistic UI state deletion and additions.
- **Advanced Inventory Control**: Track stock levels, low-stock thresholds, pricing, product categories, and rich descriptions.
- **Optimistic UI (0-Latency)**: Frontend React components use optimistic state mutations for instant, 0-millisecond visual feedback when deleting images, updating stock, or switching active products.
- **Premium Glassmorphism Design**: Custom, tailwind-free CSS architecture featuring dynamic hover effects, smooth transitions, high-contrast badges, and floating cards.
- **High-Performance API**: Optimized SQL queries, correlated subqueries for fallback media, and Express compression for <60ms API response times.

---

## 🛠️ Technology Stack

### Frontend (Client)
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite (Lightning fast HMR & optimized production bundles)
- **Styling**: Vanilla CSS (Custom design system, glassmorphism, responsive grid/flex layouts)
- **Icons**: FontAwesome (`@fortawesome/react-fontawesome`)

### Backend (Server)
- **Runtime**: Node.js
- **Framework**: Express.js with TypeScript
- **Database**: MySQL (Hosted on Aiven) with `mysql2` connection pooling
- **Media Storage**: Cloudinary (integrated via `multer` memory storage for direct streaming)
- **Email Delivery**: Brevo (formerly Sendinblue) v3 Transactional REST API
- **Security**: JWT (`jsonwebtoken`), `bcrypt`, CORS, HTTP-Only Cookies

---

## 🏗️ Architecture & Structure

The repository is structured as a **Monorepo** containing both the React frontend and the Express backend.

### Project Structure

```text
starry-wrap/
├── client/                     # Frontend React Application
│   ├── public/                 # Static assets
│   └── src/
│       ├── components/         # Reusable UI elements (AuthModal, ProductOverview, etc.)
│       ├── App.tsx             # Main React Router shell
│       ├── App.css             # Core design system and global styles
│       ├── config.ts           # Frontend environment configuration
│       └── main.tsx            # React DOM entry point
│
├── server/                     # Backend Express Application
│   └── src/
│       ├── config/             # Environment variables and configuration (env.ts)
│       ├── domain/             # Core business entities and rules
│       ├── infrastructure/     # External integrations (MySQL schemas, connection pools)
│       ├── interfaces/         # Express routes (auth, inventory, dashboard), middlewares
│       ├── shared/             # Shared utilities (AppError, Cloudinary service, Brevo email)
│       ├── app.ts              # Express application configuration (cors, json, compression)
│       └── server.ts           # Server entry point
```

### Backend Design Pattern
The server follows a **Domain-Driven Design (DDD)** inspired layered architecture:
1. **Interfaces Layer**: Receives HTTP requests, validates input (Zod), and formats JSON responses.
2. **Infrastructure Layer**: Handles database connections, raw SQL queries, and schema definitions.
3. **Shared Services**: Manages external API integrations like Cloudinary (image hosting) and Brevo (transactional emails).

---

## 💻 Local Development

### Prerequisites
- Node.js (v18+)
- MySQL Database
- Cloudinary Account
- Brevo Account

### 1. Clone & Install
```bash
# Install frontend dependencies
cd client
npm install

# Install backend dependencies
cd ../server
npm install
```

### 2. Environment Setup
Create a `.env` file in the `server/` directory:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
JWT_ACCESS_SECRET=your_super_secret_jwt_key
JWT_REFRESH_SECRET=your_super_secret_refresh_key

# MySQL Database
DB_HOST=your_mysql_host
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=starry_wrap

# Brevo Transactional Email
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_authorized_sender_email@gmail.com
BREVO_SENDER_NAME=Starry Wrap

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### 3. Run the App
```bash
# Terminal 1: Run the backend server (from /server)
npm run dev

# Terminal 2: Run the frontend client (from /client)
npm run dev
```

---

## 🌐 Production Deployment
- **Frontend**: Built as static HTML/CSS/JS via Vite (`npm run build`) and served via a static site host (e.g., Render, Vercel, Netlify).
- **Backend**: Compiled to JavaScript (`tsc`) and deployed as a Node.js web service on Render.
- **Database**: Managed Aiven MySQL instance.
