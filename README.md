# Qlinic

A digital queue management app for clinics and banks. Patients get a token, see their live queue position and estimated wait, and get an alert when their turn is near.

## Features
- Digital token with name and phone
- Emergency priority (emergency cases are called first)
- Live queue, auto-refresh every 5 seconds
- Next / Complete flow for staff (one person served at a time)
- Estimated wait time based on average service time
- Cancel token and check status by token number and phone
- Browser alert and beep when your turn is near

## Tech Stack
- Backend: FastAPI, SQLite
- Frontend: React + Vite
- Deployment: Render (backend)

## Run Locally
Backend:
    pip install -r requirements.txt
    uvicorn main:app --reload

Frontend:
    cd frontend
    npm install
    npm run dev

## Current Limitations
- Alerts currently print in the server terminal; real SMS/WhatsApp is planned.
- SQLite data may reset on free hosting restarts.
- AWS services (Lambda, DynamoDB) are planned for a future phase.
