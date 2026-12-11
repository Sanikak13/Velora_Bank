# Velora Bank – Full-stack educational demo

A responsive customer banking simulation using HTML/CSS/JavaScript, Node.js, Express and MongoDB Atlas.

## Features
- Customer registration with name, email, Indian +91 mobile number and password
- Password hashing with bcrypt
- JWT-protected customer API
- Customer-specific account dashboard and profile
- Multiple accounts per customer
- Simulated deposits, withdrawals and transfers between the same customer's own accounts
- Transaction history stored in MongoDB
- API rate limiting and security headers
- Ready for Render Web Service deployment

## Run locally
1. Install Node.js 20+.
2. Extract this folder and open it in VS Code.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Set `MONGO_URI` to your MongoDB Atlas connection string and set a long random `JWT_SECRET`.
6. In Atlas Network Access, allow your development IP. For Render, configure network access according to your deployment needs.
7. Run `npm start`.
8. Open http://localhost:3000 and check http://localhost:3000/api/status.

## Render
Create a **Web Service** from your GitHub repository:
- Build Command: `npm install`
- Start Command: `npm start`
- Add environment variables `MONGO_URI` and `JWT_SECRET` in Render's Environment settings. Do not commit `.env`.
- Optional Health Check Path: `/api/status`

Render runs the Express app and serves the frontend from `public/`.

## Important limitations
This is an educational banking simulation, not a real bank or payment processor. Deposits and withdrawals only modify simulated balances. No real money is accepted, held, sent, or withdrawn. Do not use real banking credentials or financial information. Before any real-world financial use, this would require professional security, legal, regulatory, audit, fraud, and payment-system work.
