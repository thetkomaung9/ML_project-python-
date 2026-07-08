# ML Project Python

## Portfolio Regime Advisor Local Dashboard

Backend package:

```text
ML_project-main/프로그램제작/portfolio_regime_advisor_backend_v0_2_yahoo_fallback_package
```

Terminal 1:

```bash
cd ML_project-main/프로그램제작/portfolio_regime_advisor_backend_v0_2_yahoo_fallback_package
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export PYTHONPATH=$PWD:$PYTHONPATH
python scripts/prepare_prediction_data.py --clean
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Optional backend data override:

```bash
export PRA_INPUT_DIR=/path/to/flat/predictions
```

Terminal 2:

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. The frontend calls `http://127.0.0.1:8000/dashboard?assets=QQQ,SPY,AAPL,SOXX,NVDA&horizon=10D` by default. Change `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local` if the backend runs elsewhere.
