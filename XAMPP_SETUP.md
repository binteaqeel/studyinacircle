# Running StudyCircle with PHP + MySQL on XAMPP

Follow these exact steps to run all 8 StudyCircle screens with the PHP backend and MySQL database inside XAMPP.

## 1. Install & Start XAMPP
1. Download and install **XAMPP** (PHP 8.0+).
2. Open **XAMPP Control Panel**.
3. Click **Start** next to **Apache** and **Start** next to **MySQL**.

## 2. Create the MySQL Database & Tables
1. Open your browser and go to: `http://localhost/phpmyadmin`
2. Click the **Import** tab at the top.
3. Click **Choose File** and select `backend-php/database.sql` from this project.
4. Scroll down and click **Import** (or **Go**).
5. You will see a new database named **`studycircle`** with these **6 tables**:
   - `users` — student accounts, degree/semester, study goals, intent, profile details
   - `courses` — `CS 201`, `MATH 204`, `PHYS 101` and their topics
   - `user_courses` — which courses each student is enrolled in + needs help / can help topics
   - `user_availability` — weekly Mon–Fri availability blocks
   - `study_sessions` — incoming requests, sent proposals, upcoming sessions, and completed history
   - `user_sessions` — hashed login session tokens (Bearer auth)

## 3. Copy the PHP Backend into `htdocs`
1. Copy the contents of `backend-php/` into:
   ```
   C:\xampp\htdocs\studycircle\
   ```
   (On macOS: `/Applications/XAMPP/xamppfiles/htdocs/studycircle/`)
2. Inside `C:\xampp\htdocs\studycircle\`, you should see:
   ```
   .htaccess
   .env.example
   config.php
   database.sql
   api/
     auth.php
     courses.php
     health.php
     partners.php
     profile.php
     sessions.php
   ```
3. Optional: copy `.env.example` to `.env` if your MySQL user/password is different from XAMPP's default (`root` with empty password).
4. Verify Apache + PHP + MySQL by opening:
   ```
   http://localhost/studycircle/api/health.php
   ```
   You should see `"ok": true` and row counts for all tables.

## 4. Connect the React Frontend to XAMPP
1. Copy `.env.example` at the project root to `.env` and confirm:
   ```env
   VITE_API_BASE_URL="http://localhost/studycircle/api"
   ```
2. Run the frontend locally:
   ```bash
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` (or `http://localhost:3000`).
4. **Sign in / Create account**:
   - Click **Create account** to register a new student saved straight to MySQL `users` (password hashed with bcrypt).
   - Or click **Sign in → Continue with university SSO** to log into the seeded **Alex Morgan** demo student on `localhost` and explore all pre-loaded partners, incoming requests, upcoming session, and 4 completed history sessions.

## 5. Build & Serve Everything Directly from XAMPP (Optional)
If you want Apache to serve the compiled React app too (no Vite dev server needed):
1. Set `VITE_API_BASE_URL="http://localhost/studycircle/api"` in `.env`.
2. Run `npm run build`.
3. Copy the contents of `dist/` into `C:\xampp\htdocs\studycircle\`.
4. Open `http://localhost/studycircle/` in your browser.
