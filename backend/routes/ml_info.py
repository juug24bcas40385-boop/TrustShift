from flask import Blueprint, jsonify
from ml.predictor import predictor
from services.security import login_required

ml_bp = Blueprint("ml", __name__, url_prefix="/api/ml")


@ml_bp.get("/status")
@login_required
def ml_status(user):
    return jsonify(predictor.get_status())
