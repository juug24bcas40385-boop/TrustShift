import json
from pathlib import Path
import joblib
from ml.preprocessor import preprocess_email_text

ML_DIR = Path(__file__).resolve().parent


class EmailMLPredictor:
    """Safely loads and serves the trained scikit-learn BEC/phishing classifier."""

    def __init__(self) -> None:
        self.model = None
        self.vectorizer = None
        self.metrics = None
        self.loaded = False
        self._load_artifacts()

    def _load_artifacts(self) -> None:
        model_path = ML_DIR / "model.joblib"
        vec_path = ML_DIR / "vectorizer.joblib"
        metrics_path = ML_DIR / "metrics.json"

        self.model = None
        self.vectorizer = None
        self.metrics = None
        self.loaded = False

        if metrics_path.exists():
            try:
                self.metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                self.metrics = None

        if model_path.exists() and vec_path.exists():
            try:
                self.model = joblib.load(model_path)
                self.vectorizer = joblib.load(vec_path)
                self.loaded = True
            except Exception:
                self.model = None
                self.vectorizer = None
                self.loaded = False

    def reload(self) -> None:
        self._load_artifacts()

    def get_status(self) -> dict:
        if not self.loaded:
            return {
                "trained": False,
                "mode": "demo_untrained",
                "selected_model": None,
                "message": (
                    "ML model artifacts are not yet trained. Run `python -m ml.train` "
                    "in backend/ to train the classifier. Detection currently uses rule-based "
                    "heuristics only."
                ),
                "metrics": None,
            }
        return {
            "trained": True,
            "mode": "trained_model",
            "selected_model": (self.metrics or {}).get("selected_model", type(self.model).__name__),
            "is_synthetic_starter": (self.metrics or {}).get("is_synthetic_starter", False),
            "dataset_label": (self.metrics or {}).get("dataset_label", "Configured dataset"),
            "trained_at": (self.metrics or {}).get("trained_at"),
            "metrics": self.metrics,
        }

    def predict(self, text: str) -> dict:
        if not self.loaded or self.model is None or self.vectorizer is None:
            return {
                "mode": "demo_untrained",
                "prediction": "unavailable",
                "probability": None,
                "model_name": None,
                "dataset_label": None,
                "is_synthetic_starter": False,
                "note": (
                    "ML model not trained yet; using transparent rule-based heuristic analysis only."
                ),
            }

        cleaned = preprocess_email_text(text)
        if not cleaned or len(cleaned) < 5:
            return {
                "mode": "trained_model",
                "prediction": "insufficient_text",
                "probability": None,
                "model_name": (self.metrics or {}).get("selected_model", type(self.model).__name__),
                "dataset_label": (self.metrics or {}).get("dataset_label", "Configured dataset"),
                "is_synthetic_starter": (self.metrics or {}).get("is_synthetic_starter", False),
                "note": "Email text is too short for reliable ML classification.",
            }

        try:
            vec = self.vectorizer.transform([cleaned])
            pred = int(self.model.predict(vec)[0])
            prob = None
            if hasattr(self.model, "predict_proba"):
                proba = self.model.predict_proba(vec)[0]
                # Class 1 is BEC/phishing
                prob = round(float(proba[1]), 4)
            return {
                "mode": "trained_model",
                "prediction": "phishing" if pred == 1 else "legitimate",
                "probability": prob,
                "model_name": (self.metrics or {}).get("selected_model", type(self.model).__name__),
                "dataset_label": (self.metrics or {}).get("dataset_label", "Configured dataset"),
                "is_synthetic_starter": (self.metrics or {}).get("is_synthetic_starter", False),
                "note": (
                    "Prediction comes from the trained scikit-learn TF-IDF classifier."
                    + (
                        " Note: trained on the starter synthetic dataset."
                        if (self.metrics or {}).get("is_synthetic_starter")
                        else ""
                    )
                ),
            }
        except Exception:
            return {
                "mode": "demo_untrained",
                "prediction": "unavailable",
                "probability": None,
                "model_name": None,
                "dataset_label": None,
                "is_synthetic_starter": False,
                "note": "ML prediction failed safely; falling back to rule-based analysis.",
            }


predictor = EmailMLPredictor()
