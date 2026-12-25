# Qlinic

A digital queue management app for clinics and banks. Patients get a token, see their live queue position and estimated wait, and get alerted when their turn is near. Staff call and complete patients from a simple console.

## Live Demo

- **Patient page:** https://qlinic-1.onrender.com
- **Staff page:** https://qlinic-1.onrender.com/staff
- **Backend API docs:** https://qlinic-api.onrender.com/docs
- **Demo video:** https://youtu.be/pCbj0x44ggY

## Features

- Digital token with name and phone
- Optional doctor selection with specialty and fee
- Doctor availability (waiting count, Available / Busy)
- Emergency priority (emergency cases are called first)
- Live queue, auto-refresh every 5 seconds
- Staff console with Call next and Complete (one patient served at a time)
- Estimated wait time based on average service time
- Cancel token and check status by token number and phone
- Browser alert and beep when your turn is near

## Tech Stack

- **Backend:** Python, FastAPI, SQLite, Uvicorn
- **Frontend:** React, Vite, React Router
- **Deployment:** Render (backend as Web Service, frontend as Static Site)
- **AWS:** Not used in the current version. Planned: Amazon SNS for SMS alerts, DynamoDB for storage, S3 with CloudFront for hosting.

## Project Structure

```
queueless/
├── main.py              # FastAPI backend (tokens, queue, doctors)
├── requirements.txt
└── frontend/
    └── src/
        ├── App.jsx      # Router, shared layout, polling
        ├── api.js       # API base URL and helpers
        ├── pages/
        │   ├── PatientPage.jsx
        │   └── StaffPage.jsx
        └── components/
            ├── DoctorCard.jsx
            ├── StatusBadge.jsx
            └── Toast.jsx
```

## Run Locally

**Backend**

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Open http://127.0.0.1:8000/docs

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. To use the local backend, set `API` in `frontend/src/api.js` to `http://127.0.0.1:8000`.

## Current Limitations

- Alerts show in the browser and print in the server terminal; real SMS is planned.
- SQLite data on free hosting can reset on restart, so doctors may need to be added again.
- Free Render services sleep when idle, so the first load can take about 50 seconds.

## Future Scope

- Real SMS alerts with Amazon SNS
- Persistent database with DynamoDB
- Walk-back timer for patients who step out
- Turn swap with staff approval

## Author

Vipul Arora, Winter Hacks (WeMakeDevs, AWS Builder Center)
