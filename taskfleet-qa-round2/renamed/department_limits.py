def department_limit(department):
    return {'Engineering': 20, 'HR': 15}.get(department, 10)
