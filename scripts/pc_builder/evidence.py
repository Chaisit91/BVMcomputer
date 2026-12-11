"""Runtime shares optional-field/evidence validation with the cleaner."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from catalog_extensions import apply_evidence
