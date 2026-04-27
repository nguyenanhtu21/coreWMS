# CoreWMS Authentication System

This project implements a user authentication system using FastAPI (backend) and Next.js (frontend) with PostgreSQL database.

## Features

- User authentication with user_id and password
- Password hashing with bcrypt
- JWT token-based authentication
- First login password change requirement
- Password expiry after 3 months
- Login failure lockout after 5 attempts
- Password expiry warnings

## Backend Setup (FastAPI)

1. Navigate to the backend directory:
   ```bash
   cd apps/api
   ```

2. Activate virtual environment:
   ```bash
   venv\Scripts\activate  # Windows
   ```

3. Install dependencies:
   ```bash
   pip install fastapi uvicorn sqlalchemy psycopg2-binary passlib[bcrypt] python-jose[cryptography] python-multipart
   ```

4. Update database URL in `core/database.py`:
   ```python
   SQLALCHEMY_DATABASE_URL = "postgresql://username:password@localhost/dbname"
   ```

5. Run the server:
   ```bash
   uvicorn main:app --reload
   ```

## Frontend Setup (Next.js)

1. Navigate to the frontend directory:
   ```bash
   cd apps/web
   ```

2. Install dependencies:
   ```bash
   npm install axios jwt-decode
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

## Database Schema

The `users` table includes the following fields:
- user_id (unique)
- password_hash
- full_name
- employee_id (unique)
- email (unique)
- phone
- is_active
- is_locked
- expired_at
- last_login_at
- login_failed_count
- must_change_password
- default_warehouse_id
- locale
- timezone
- created_at
- updated_at
- created_by
- updated_by

## API Endpoints

- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/change-password` - Change password
- `GET /api/v1/auth/me` - Get current user info
- `GET /api/v1/auth/password-expiry` - Check password expiry status

## Usage

1. Start the backend server on port 8000
2. Start the frontend server on port 3000
3. Access the application at http://localhost:3000
4. Login with user_id and password
5. On first login, change password as required
6. System will warn about password expiry and lock account after 5 failed attempts