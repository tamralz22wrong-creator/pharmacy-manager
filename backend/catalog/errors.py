from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Return one predictable shape: {"detail": str, "errors": {field: [str]}}."""
    response = exception_handler(exc, context)
    if response is None:
        return response
    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        detail = data["detail"]
        response.data = {"detail": str(detail), "errors": {}}
    elif isinstance(data, dict):
        first = next(iter(data.values()), "")
        if isinstance(first, (list, tuple)) and first:
            first = first[0]
        response.data = {"detail": str(first) or "بيانات غير صحيحة.", "errors": data}
    elif isinstance(data, list):
        response.data = {"detail": str(data[0]) if data else "بيانات غير صحيحة.", "errors": {"non_field_errors": data}}
    return response
