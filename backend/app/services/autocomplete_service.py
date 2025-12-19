def mocked_suggestion(code):
    """
    Mock suggestions to demo autocomplete
    """
    text = (code or "").strip().lower()

    if text.endswith("import numpy"):
        return " as np"

    if text.endswith("import pandas"):
        return " as pd"

    return ""
