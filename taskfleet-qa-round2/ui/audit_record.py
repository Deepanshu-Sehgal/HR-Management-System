def save_audit_event(store, event):
    try:
        store.write(event)
    except Exception:
        pass
