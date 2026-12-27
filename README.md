# TrustShift — AI-Based Business Email Compromise & Payment Fraud Detection System

TrustShift is a full-stack cybersecurity web application designed to detect Business Email Compromise (BEC), supplier impersonation, suspicious payment requests, and unauthorized bank account, IFSC, or UPI changes **before** finance teams release funds.

---

## Key Features

- **5-Module Hybrid Fraud Detection Engine**
  1. **Payment Detail Change Detection**: Extracts and compares bank account numbers, IFSC codes, and UPI IDs against trusted supplier records. Never auto-approves updated financial details.
  2. **Sender Identity Analysis**: Checks sender vs. reply-to mismatches, domain mismatches, free-email impersonation, suspicious TLDs, and lookalike/homoglyph domains (e.g., `rn` → `m`, `1` → `l`, edit distance).
  3. **Email Content Analysis (NLP + ML)**: Flags urgency, secrecy/bypass-verification language ("do not call"), bank-change phrases, and suspicious redirects alongside a scikit-learn TF-IDF classifier.
  4. **Payment Behavior Analysis**: Compares requested payment amounts (auto-extracted from ₹/INR/Rs./$/USD or explicitly entered) against typical supplier payment baselines.
  5. **Explainable Risk Scoring (0–100)**: Deduplicates overlapping indicators to prevent double-counting and separates **Rule-Based Heuristic Score** from **ML Score Contribution**.
     - `0–29`: **LOW**
     - `30–59`: **MEDIUM**
     - `60–79`: **HIGH**
     - `80–100`: **CRITICAL**
- **Real Authentication & RBAC**: User registration (`Finance Analyst`, `Security Analyst`, `Administrator`), scrypt password hashing, HTTP-only session cookies, CSRF tokens, rate limiting, and audit logging.
- **Supplier Management**: CRUD records with masked bank account, IFSC, and UPI displays plus per-supplier analysis and payment-change history.
- **Security Alerts & Investigation Timeline**: Automatically creates alerts for Medium/High/Critical emails with status workflows (`open`, `investigating`, `resolved`) and analyst investigation notes.
- **Analytics & Safe CSV Export**: All dashboard and report metrics come strictly from live SQLite records (zero hardcoded statistics). CSV exports neutralize formula-injection characters (`=`, `+`, `-`, `@`).
- **Responsive Mobile-First UI**: Tested for mobile (`375px`, `390px`), tablet (`768px`), and desktop (`1440px`) viewports with collapsible sidebar drawer and card-based responsive tables.

---

## Project Structure

```text
trustshift/
├── backend/
│   ├── app.py                  # Flask application factory & security middleware
│   ├── config.py               # Environment-driven configuration
│   ├── requirements.txt        # Python dependencies
│   ├── .env.example            # Example environment variables
│   ├── models/                 # SQLAlchemy models (7 tables)
│   ├── routes/                 # REST API blueprints
│   ├── services/               # Auth, CSRF, audit logging, validators
│   ├── detection/              # 5-module fraud detection engine
│   ├── ml/                     # Preprocessor, starter dataset, trainer, predictor
│   ├── database/               # SQLite database directory
│   └── tests/                  # Pytest test suite
├── frontend/
│   ├── src/
│   │   ├── components/         # Layout, badges, gauge, modals, route guards
│   │   ├── pages/              # Landing, Auth, Dashboard, Analyzer, Results, etc.
│   │   ├── services/           # Centralized API client with CSRF handling
│   │   ├── hooks/              # AuthContext & ToastContext
│   │   └── styles/             # Tailwind CSS styles
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Database Tables (SQLite / SQLAlchemy)

1. `users`
2. `suppliers`
3. `email_analyses`
4. `payment_changes`
5. `security_alerts`
6. `investigation_notes`
7. `audit_logs`

---

## Machine Learning Transparency

The repository includes `backend/ml/dataset.csv`, a **synthetic starter dataset of 80 labelled emails** (40 legitimate, 40 BEC/payment-fraud) used solely so the training pipeline runs out of the box.

Running `python -m ml.train` compares:
- Logistic Regression
- Random Forest
- Multinomial Naive Bayes

It evaluates precision, recall, F1-score, accuracy, and confusion matrix on a stratified held-out test split, saves the best model (`model.joblib`), vectorizer (`vectorizer.joblib`), and `metrics.json`.

> **Important:** Metrics on the synthetic starter dataset are **not** representative of real-world enterprise email traffic. To train on a verified enterprise corpus (`text,label` CSV where `1` = BEC/phishing, `0` = legitimate):
> ```bash
> cd backend
> python -m ml.train --dataset path/to/your_corpus.csv --dataset-label "Verified Enterprise Corpus"
> ```

If model artifacts are absent, TrustShift clearly displays that the ML model is not yet trained and runs in transparent rule-based heuristic mode.

---

## Installation & Running Locally

### 1. Backend Setup (Python 3.11+)

```bash
cd trustshift/backend
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Windows: copy .env.example .env
# Edit .env and set a strong SECRET_KEY for production

# Train the ML classifier (generates model.joblib, vectorizer.joblib, metrics.json)
python -m ml.train

# Run automated tests
python -m pytest -v

# Start the Flask API server (http://127.0.0.1:5000)
python app.py
```

### 2. Frontend Setup (Node.js 18+)

```bash
cd trustshift/frontend
npm install      # Windows PowerShell if scripts restricted: npm.cmd install
npm run dev      # Opens Vite dev server at http://localhost:5173
```

The Vite dev server proxies `/api/*` requests directly to Flask at `http://127.0.0.1:5000`.

### 3. Production Build

```bash
cd trustshift/frontend
npm run build
```

---

## Security Notes

- Always set a strong random `SECRET_KEY` and `SESSION_COOKIE_SECURE=true` behind HTTPS in production.
- Uploaded `.eml`/`.txt` files are parsed strictly as untrusted plain text; links and attachments are never opened or executed.
- Bank account numbers, IFSC codes, and UPI IDs are masked in API responses and UI displays.
- Sensitive values and passwords are never written to `audit_logs` or plaintext logs.
- No SMTP server is configured in local mode; password reset requests return safe non-enumerating guidance to contact an Administrator.
