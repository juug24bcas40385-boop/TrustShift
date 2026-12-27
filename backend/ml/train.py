"""
TrustShift ML Training & Evaluation Pipeline.

Trains and compares Logistic Regression, Random Forest, and Multinomial Naive Bayes
on a labelled CSV dataset (`text,label` where 1 = BEC/phishing, 0 = legitimate)
using TF-IDF features. Saves the best model by F1-score, the fitted vectorizer,
and honest evaluation metrics (precision, recall, F1, confusion matrix).

Usage:
    python -m ml.train
    python -m ml.train --dataset path/to/your_dataset.csv --dataset-label "Custom Corpus"
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB

from ml.preprocessor import preprocess_email_text

ML_DIR = Path(__file__).resolve().parent
DEFAULT_DATASET = ML_DIR / "dataset.csv"
DEFAULT_DATASET_LABEL = (
    "Synthetic starter BEC/legitimate dataset (80 samples) — replace with a real "
    "enterprise corpus for production accuracy"
)


def train_and_evaluate(
    dataset_path: Path = DEFAULT_DATASET,
    dataset_label: str = DEFAULT_DATASET_LABEL,
    test_size: float = 0.25,
    random_state: int = 42,
) -> dict:
    if not dataset_path.exists():
        raise FileNotFoundError(f"Dataset not found: {dataset_path}")

    df = pd.read_csv(dataset_path)
    if "text" not in df.columns or "label" not in df.columns:
        raise ValueError("Dataset CSV must contain 'text' and 'label' columns.")

    df = df.dropna(subset=["text", "label"]).copy()
    df["clean_text"] = df["text"].astype(str).apply(preprocess_email_text)
    df["label"] = df["label"].astype(int)
    df = df[df["clean_text"].str.len() > 0]

    if len(df) < 20 or df["label"].nunique() < 2:
        raise ValueError("Dataset must contain at least 20 valid rows across both classes (0 and 1).")

    X_train, X_test, y_train, y_test = train_test_split(
        df["clean_text"].values,
        df["label"].values,
        test_size=test_size,
        random_state=random_state,
        stratify=df["label"].values,
    )

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=3000,
        min_df=1,
        sublinear_tf=True,
        stop_words="english",
    )
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    candidates = {
        "Logistic Regression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=random_state
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=200,
            max_depth=16,
            class_weight="balanced",
            random_state=random_state,
        ),
        "Multinomial Naive Bayes": MultinomialNB(alpha=0.5),
    }

    comparison = {}
    best_name = None
    best_model = None
    best_f1 = -1.0

    for name, clf in candidates.items():
        clf.fit(X_train_vec, y_train)
        preds = clf.predict(X_test_vec)
        cm = confusion_matrix(y_test, preds, labels=[0, 1])

        metrics = {
            "accuracy": round(float(accuracy_score(y_test, preds)), 4),
            "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, preds, zero_division=0)), 4),
            "confusion_matrix": cm.tolist(),
            "confusion_matrix_labels": ["legitimate (0)", "bec_phishing (1)"],
        }
        comparison[name] = metrics

        if metrics["f1_score"] > best_f1 or (
            metrics["f1_score"] == best_f1 and name == "Logistic Regression"
        ):
            best_f1 = metrics["f1_score"]
            best_name = name
            best_model = clf

    model_path = ML_DIR / "model.joblib"
    vec_path = ML_DIR / "vectorizer.joblib"
    metrics_path = ML_DIR / "metrics.json"

    joblib.dump(best_model, model_path)
    joblib.dump(vectorizer, vec_path)

    report = {
        "trained": True,
        "selected_model": best_name,
        "dataset_file": dataset_path.name,
        "dataset_label": dataset_label,
        "is_synthetic_starter": dataset_path.resolve() == DEFAULT_DATASET.resolve(),
        "total_samples": int(len(df)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "class_distribution": {
            "legitimate": int((df["label"] == 0).sum()),
            "bec_phishing": int((df["label"] == 1).sum()),
        },
        "vocabulary_size": int(len(vectorizer.vocabulary_)),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "model_comparison": comparison,
        "selected_metrics": comparison[best_name],
        "disclaimer": (
            "Metrics reflect performance on the held-out split of the configured dataset only. "
            "If using the synthetic starter dataset, scores are NOT representative of real-world "
            "enterprise email traffic and should be retrained on a verified labelled corpus."
        ),
    }

    metrics_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Train TrustShift BEC ML classifier.")
    parser.add_argument("--dataset", type=str, default=str(DEFAULT_DATASET))
    parser.add_argument("--dataset-label", type=str, default=DEFAULT_DATASET_LABEL)
    args = parser.parse_args()

    report = train_and_evaluate(
        dataset_path=Path(args.dataset), dataset_label=args.dataset_label
    )
    print(f"Trained and selected: {report['selected_model']}")
    print(json.dumps(report["selected_metrics"], indent=2))
    print("\nModel comparison:")
    for name, m in report["model_comparison"].items():
        print(
            f"  - {name:24s} | Acc={m['accuracy']:.3f} | Prec={m['precision']:.3f} | "
            f"Rec={m['recall']:.3f} | F1={m['f1_score']:.3f}"
        )


if __name__ == "__main__":
    main()
